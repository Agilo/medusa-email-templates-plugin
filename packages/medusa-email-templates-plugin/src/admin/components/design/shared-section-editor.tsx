import { ArrowLeft, InformationCircle, SquaresPlus } from '@medusajs/icons';
import {
  Alert,
  Button,
  Checkbox,
  Container,
  DropdownMenu,
  Heading,
  IconButton,
  Label,
  Skeleton,
  Switch,
  Text,
  toast,
  usePrompt,
} from '@medusajs/ui';
import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  useEmailDesignConfiguration,
  useSaveEmailDesignConfiguration,
} from '../../hooks/use-email-design-configuration';
import { useFillHeight } from '../../hooks/use-element-size';
import { useEmailTemplates } from '../../hooks/use-email-templates';
import { getApiErrorMessage } from '../../lib/api-error';
import {
  countSharedSections,
  formatTemplateCount,
} from '../../lib/shared-section-usage';
import type {
  EmailDesignThemeOptions,
  EmailTemplateDetail,
} from '../../lib/types';
import { resolveSharedEmailSectionHtml } from '../../../lib/shared-email-sections';
import {
  SECTION_BAND_CLASS,
  type SharedEmailSection,
} from '../../../lib/shared-email-sections';
import { ColorField, NumberField } from './design-fields';
import DesignPreview from './design-preview';
import PillTabs from './pill-tabs';
import {
  DEFAULT_SECTION_BACKGROUND,
  getSectionBackground,
  setSectionBackground,
  type SectionBackground,
} from './section-background';
import {
  extractSharedSectionHtml,
  highlightSharedSection,
} from './shared-section-preview';

type EditorHandle =
  import('../editor/email-template-editor').EmailTemplateEditorHandle;

const EmailTemplateEditor = lazy(
  () => import('../editor/email-template-editor'),
);

const GLOBAL_VARIABLES = [
  {
    key: 'store.name',
    label: 'Store name',
    description: 'The current store name',
    example: 'Medusa Store',
    group: 'Store',
  },
];

const text = (value: string) => ({ type: 'text', text: value });
const variable = () => ({
  type: 'variable',
  attrs: { key: 'store.name', format: 'text', currencySource: null },
});

const makeDocument = (section: SharedEmailSection, pattern: string) => {
  if (section === 'header') {
    if (pattern === 'welcome') {
      return {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 2 }, content: [variable()] },
          {
            type: 'paragraph',
            content: [text('Thank you for being part of our community.')],
          },
        ],
      };
    }

    return {
      type: 'doc',
      content: [{ type: 'paragraph', content: [variable()] }],
    };
  }

  if (pattern === 'contact') {
    return {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            text('Need help? Reply to this email and we’ll be happy to help.'),
          ],
        },
        { type: 'paragraph', content: [variable()] },
      ],
    };
  }

  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [text('Thanks for shopping with us, '), variable(), text('.')],
      },
    ],
  };
};

const getEditorDocument = (content: Record<string, unknown> | null) => {
  if (!content) {
    return null;
  }

  const document = content.editor_content;

  if (document && typeof document === 'object') {
    return document as Record<string, unknown>;
  }

  return content;
};

const defaultHtml = (section: SharedEmailSection) =>
  section === 'header'
    ? '<!doctype html><html><body><p>{{ store.name }}</p></body></html>'
    : '<!doctype html><html><body><p>Thanks for shopping with us, {{ store.name }}.</p></body></html>';

const buildEditorTemplate = (
  section: SharedEmailSection,
  editorContent: Record<string, unknown> | null,
): EmailTemplateDetail => ({
  id: null,
  template_key: `shared-${section}`,
  event: 'email.shared',
  label: section === 'header' ? 'Shared email header' : 'Shared email footer',
  description: 'This section is shared by managed email templates.',
  enabled: true,
  subject_template: '',
  is_customized: false,
  header_mode: 'shared',
  footer_mode: 'shared',
  updated_at: null,
  warnings: [],
  editor_content: editorContent,
  html_template: null,
  text_template: null,
  variables: GLOBAL_VARIABLES,
  snippets: [],
  default_template: { subject: '', html: defaultHtml(section) },
});

type SectionContent = { editor_content: unknown; html: string };

const PATTERNS: Record<
  SharedEmailSection,
  { id: string; name: string; description: string }[]
> = {
  header: [
    {
      id: 'store-name',
      name: 'Store name',
      description: 'Just the store name.',
    },
    {
      id: 'welcome',
      name: 'Welcome header',
      description: 'Store name as a heading with a short welcome line.',
    },
  ],
  footer: [
    {
      id: 'thanks',
      name: 'Thank you',
      description: 'One line thanking the customer.',
    },
    {
      id: 'contact',
      name: 'Support footer',
      description: 'How to get help, signed with the store name.',
    },
  ],
};

const VIEWS = [
  { value: 'edit', label: 'Edit' },
  { value: 'preview', label: 'Preview' },
] as const;

type View = (typeof VIEWS)[number]['value'];

const DESIGN_PATH = '/settings/email/design';

/** Faint text lines: a heading and a short paragraph. */
const placeholderLines = (color: string): string => {
  const bar = (top: number, width: string, height: number) =>
    `linear-gradient(${color},${color}) 0 ${top}px/${width} ${height}px no-repeat`;

  return [
    bar(0, '45%', 14),
    bar(30, '100%', 8),
    bar(46, '92%', 8),
    bar(62, '64%', 8),
  ].join(',');
};

/**
 * The canvas around the section, drawn with CSS so it can never be edited,
 * selected or saved.
 *
 * - Placeholder lines stand for the template's own content: after the
 *   header, before the footer, spaced as in the email (Section spacing from
 *   ordinary content, Content padding from a band).
 * - A band spans the card's padding to its edges, with the card's outer
 *   corners.
 * - The editor keeps an empty line after the last block. The email drops it
 *   after a band, so the canvas hides it too; typing on it shows it again.
 */
const sectionCanvasCss = (
  section: SharedEmailSection,
  theme: EmailDesignThemeOptions,
): string => {
  const card = `[data-section-canvas="${section}"] [data-type="container"]`;
  const band = `${card} > .${SECTION_BAND_CLASS}`;
  const padding = `${theme.cardPadding}px`;
  const radius = `${theme.cardRadius}px`;
  const emptyLine = 'p:last-child > br.ProseMirror-trailingBreak:only-child';
  const header = section === 'header';
  const placeholder = header ? `${card}::after` : `${card}::before`;
  const nextToBand = header
    ? `${card}:has(> .${SECTION_BAND_CLASS}:first-child)::after`
    : `${card}:has(> .${SECTION_BAND_CLASS})::before`;
  const gap = header ? 'margin-top' : 'margin-bottom';
  const color = `color-mix(in srgb, ${theme.textColor} 12%, transparent)`;

  return [
    `${placeholder}{content:"";display:block;height:70px;${gap}:${theme.sectionSpacing}px;background:${placeholderLines(color)};pointer-events:none}`,
    `${nextToBand}{${gap}:${padding}}`,
    `${band} + p:last-child:has(> br.ProseMirror-trailingBreak:only-child){display:none}`,
    header
      ? `${band}:first-child{margin:-${padding} -${padding} 0;border-radius:${radius} ${radius} 0 0}`
      : [
          `${band}{margin-left:-${padding};margin-right:-${padding}}`,
          `${band}:last-child,${band}:has(+ ${emptyLine}){margin-bottom:-${padding};border-radius:0 0 ${radius} ${radius}}`,
        ].join(''),
  ].join('');
};

const usageText = (section: SharedEmailSection, count: number | null) => {
  const where = section === 'header' ? 'top' : 'bottom';

  if (count === null) {
    return `Shown at the ${where} of templates set to Shared.`;
  }

  return count === 0
    ? `Shown at the ${where} of templates set to Shared. None use it yet.`
    : `Shown at the ${where} of the ${formatTemplateCount(count)} set to Shared.`;
};

const SharedSectionEditor = ({ section }: { section: SharedEmailSection }) => {
  const navigate = useNavigate();
  const prompt = usePrompt();
  const design = useEmailDesignConfiguration();
  const templates = useEmailTemplates();
  const save = useSaveEmailDesignConfiguration();
  const editorRef = useRef<EditorHandle>(null);
  const [setBody, bodyHeight] = useFillHeight<HTMLDivElement>();
  const [view, setView] = useState<View>('edit');
  const [highlight, setHighlight] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [pattern, setPattern] = useState('');
  const [patternContent, setPatternContent] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [liveSectionContent, setLiveSectionContent] =
    useState<SectionContent | null>(null);
  // Undefined until changed here: until then it is read from the document.
  const [backgroundEdit, setBackgroundEdit] = useState<
    SectionBackground | null | undefined
  >(undefined);

  const header = section === 'header';
  const label = header ? 'Header' : 'Footer';
  const title = header ? 'Shared header' : 'Shared footer';
  const contentKey = header ? 'header_content' : 'footer_content';
  const currentContent = design.data?.configuration[contentKey] ?? null;
  const initialDocument = getEditorDocument(currentContent);
  const editorTemplate = useMemo(
    () => buildEditorTemplate(section, patternContent ?? initialDocument),
    [section, patternContent, initialDocument],
  );
  const background =
    backgroundEdit !== undefined
      ? backgroundEdit
      : getSectionBackground(patternContent ?? initialDocument);
  const usage = useMemo(
    () =>
      templates.data
        ? countSharedSections(templates.data.templates)[section]
        : null,
    [templates.data, section],
  );

  /** The editor's content as the section is stored. */
  const readEditor = async (): Promise<SectionContent> => {
    const body = await editorRef.current?.getBody();

    if (!body) {
      throw new Error('The editor is still loading.');
    }

    return {
      editor_content: body.editor_content,
      html: extractSharedSectionHtml(body.html_template),
    };
  };

  const onDirty = () => {
    setIsDirty(true);
    readEditor()
      .then(setLiveSectionContent)
      .catch(() => undefined);
  };

  const changeBackground = (next: SectionBackground | null) => {
    setBackgroundEdit(next);
    // An edit like any other: the editor reports it, which marks the page dirty.
    editorRef.current?.updateDocument((document) =>
      setSectionBackground(document, next),
    );
  };

  const applyPattern = (value: string) => {
    // A pattern replaces the content, not the background.
    const document = setSectionBackground(
      makeDocument(section, value),
      background,
    );

    setPattern(value);
    setPatternContent(document);
    setLiveSectionContent({
      editor_content: document,
      html: resolveSharedEmailSectionHtml({ editor_content: document }),
    });
    setIsDirty(true);
  };

  const changeView = (next: View) => {
    if (next === 'preview' && isDirty) {
      // The latest keystrokes may not have reached the preview content yet.
      readEditor()
        .then(setLiveSectionContent)
        .catch(() => undefined);
    }

    setView(next);
  };

  const leave = async () => {
    if (isDirty) {
      const confirmed = await prompt({
        title: 'Discard unsaved changes?',
        description: `Your ${label.toLowerCase()} changes have not been saved and will be lost if you leave this page.`,
        confirmText: 'Discard',
        cancelText: 'Keep editing',
      });

      if (!confirmed) {
        return;
      }
    }

    navigate(DESIGN_PATH);
  };

  const saveSection = async () => {
    try {
      const sectionContent = await readEditor();

      save.mutate(
        { [contentKey]: sectionContent },
        {
          onSuccess: () => {
            setLiveSectionContent(null);
            setIsDirty(false);
            toast.success(`${label} saved`);
          },
          onError: (error: unknown) => toast.error(getApiErrorMessage(error)),
        },
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  if (design.isError) {
    return (
      <Container>
        <Alert variant="error">{getApiErrorMessage(design.error)}</Alert>
      </Container>
    );
  }

  const configuration = design.data?.configuration;
  const previewDraft = configuration
    ? {
        ...configuration,
        [contentKey]: liveSectionContent ?? currentContent,
      }
    : null;

  const viewTabs = (
    <PillTabs label="View" value={view} options={VIEWS} onChange={changeView} />
  );

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-x-3">
          <IconButton
            size="small"
            variant="transparent"
            aria-label="Back to Email design"
            onClick={leave}
          >
            <ArrowLeft />
          </IconButton>
          <div className="flex min-w-0 flex-col">
            <Heading level="h1">{title}</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              {usageText(section, usage)}
            </Text>
          </div>
        </div>
        <div className="flex items-center gap-x-2">
          <Text
            size="small"
            leading="compact"
            aria-live="polite"
            className="text-ui-fg-subtle mr-1 flex items-center gap-x-1.5"
          >
            {isDirty && (
              <span
                aria-hidden="true"
                className="bg-ui-tag-orange-icon rounded-full"
                style={{ width: 6, height: 6 }}
              />
            )}
            {isDirty ? 'Unsaved changes' : 'All changes saved'}
          </Text>
          <Button size="small" variant="secondary" onClick={leave}>
            Cancel
          </Button>
          <Button
            size="small"
            disabled={!isDirty || save.isPending}
            isLoading={save.isPending}
            onClick={saveSection}
          >
            Save {label.toLowerCase()}
          </Button>
        </div>
      </Container>

      {!configuration || !previewDraft ? (
        <Container>
          <Skeleton className="w-full" style={{ height: 480 }} />
        </Container>
      ) : (
        <Container
          ref={setBody}
          aria-label={`${title} editor`}
          className="flex min-h-0 flex-col overflow-hidden p-0"
          style={{ height: bodyHeight ?? 720 }}
        >
          {/* Kept mounted while previewing, so unsaved edits survive. */}
          <div
            className="flex min-h-0 flex-1 flex-col"
            style={view === 'edit' ? undefined : { display: 'none' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              {viewTabs}
              <DropdownMenu>
                <DropdownMenu.Trigger asChild>
                  <Button size="small" variant="secondary">
                    <SquaresPlus />
                    Start from pattern
                  </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content align="end" style={{ width: 300 }}>
                  {PATTERNS[section].map((option) => (
                    <DropdownMenu.Item
                      key={option.id}
                      onClick={() => applyPattern(option.id)}
                      className="flex flex-col items-start"
                    >
                      <span>{option.name}</span>
                      <span className="text-ui-fg-subtle">
                        {option.description}
                      </span>
                    </DropdownMenu.Item>
                  ))}
                  <DropdownMenu.Separator />
                  <Text
                    size="xsmall"
                    leading="compact"
                    className="text-ui-fg-subtle px-2 py-1.5"
                  >
                    Choosing a pattern replaces the current content.
                  </Text>
                </DropdownMenu.Content>
              </DropdownMenu>
            </div>
            <div
              className="min-h-0 flex-1 border-t"
              data-section-canvas={section}
            >
              <style>
                {sectionCanvasCss(section, configuration.theme_options)}
              </style>
              <Suspense fallback={<Skeleton className="h-full w-full" />}>
                <EmailTemplateEditor
                  key={`${section}-${pattern || 'saved'}`}
                  ref={editorRef}
                  template={editorTemplate}
                  themeOptions={configuration.theme_options}
                  onDirty={onDirty}
                  fill
                  documentNote={
                    <div className="flex flex-col gap-y-3">
                      <Text size="small" className="text-ui-fg-subtle">
                        Select a block to change its alignment and spacing.
                      </Text>
                      <div className="flex flex-col gap-y-3 border-t pt-3">
                        <div className="flex items-center justify-between gap-x-2">
                          <Text size="small" leading="compact" weight="plus">
                            Background
                          </Text>
                          {background && (
                            <Button
                              size="small"
                              variant="transparent"
                              onClick={() => changeBackground(null)}
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                        {background ? (
                          <>
                            <ColorField
                              id={`email-${section}-background`}
                              label="Color"
                              value={background.color}
                              onChange={(color) =>
                                changeBackground({ ...background, color })
                              }
                            />
                            <NumberField
                              id={`email-${section}-background-padding`}
                              label="Padding"
                              value={background.padding}
                              min={0}
                              max={64}
                              onChange={(padding) =>
                                changeBackground({ ...background, padding })
                              }
                            />
                            <div className="flex items-start justify-between gap-x-3">
                              <div className="flex flex-col">
                                <Label
                                  htmlFor={`email-${section}-background-full-width`}
                                  size="small"
                                  weight="plus"
                                >
                                  Full width
                                </Label>
                                <Text
                                  size="xsmall"
                                  className="text-ui-fg-subtle"
                                >
                                  {background.fullWidth
                                    ? 'Reaches the edges of the email card.'
                                    : 'Sits inside the content padding.'}
                                </Text>
                              </div>
                              <Switch
                                id={`email-${section}-background-full-width`}
                                checked={background.fullWidth}
                                onCheckedChange={(fullWidth) =>
                                  changeBackground({ ...background, fullWidth })
                                }
                              />
                            </div>
                            {!background.fullWidth && (
                              <NumberField
                                id={`email-${section}-background-radius`}
                                label="Corner radius"
                                value={background.radius}
                                min={0}
                                max={32}
                                onChange={(radius) =>
                                  changeBackground({ ...background, radius })
                                }
                              />
                            )}
                          </>
                        ) : (
                          <Button
                            size="small"
                            variant="secondary"
                            className="self-start"
                            onClick={() =>
                              changeBackground({
                                color:
                                  configuration.theme_options.pageBackground,
                                ...DEFAULT_SECTION_BACKGROUND,
                              })
                            }
                          >
                            Add background
                          </Button>
                        )}
                      </div>
                      <div className="bg-ui-bg-subtle shadow-borders-base flex flex-col items-start gap-y-1 rounded-lg p-3">
                        <Text size="small" leading="compact" weight="plus">
                          Styled by Email design
                        </Text>
                        <Text size="small" className="text-ui-fg-subtle">
                          The page, email card, colors and fonts come from the
                          shared design, so the {label.toLowerCase()} always
                          matches your templates.
                        </Text>
                        <Button
                          size="small"
                          variant="transparent"
                          className="mt-1"
                          style={{ marginLeft: -8 }}
                          onClick={leave}
                        >
                          Open Email design
                        </Button>
                      </div>
                    </div>
                  }
                />
              </Suspense>
            </div>
            <Text
              size="xsmall"
              leading="compact"
              className="text-ui-fg-subtle flex items-center gap-x-2 border-t px-4 py-2.5"
            >
              <InformationCircle aria-hidden="true" />
              <span>
                Type <kbd className="txt-compact-xsmall-plus">/</kbd> to add
                blocks or the store name. Select text to format it.
              </span>
            </Text>
          </div>

          {view === 'preview' && (
            <DesignPreview
              draft={previewDraft}
              label="Template"
              leading={viewTabs}
              className="min-h-0 flex-1"
              transformHtml={
                highlight
                  ? (html) => highlightSharedSection(html, section)
                  : undefined
              }
              controls={
                <div className="flex items-center gap-x-2">
                  <Checkbox
                    id={`email-${section}-highlight`}
                    checked={highlight}
                    onCheckedChange={(checked) =>
                      setHighlight(checked === true)
                    }
                  />
                  <Label
                    size="small"
                    htmlFor={`email-${section}-highlight`}
                    className="text-ui-fg-subtle"
                  >
                    Highlight {label.toLowerCase()}
                  </Label>
                </div>
              }
            />
          )}
        </Container>
      )}
    </div>
  );
};

export default SharedSectionEditor;
