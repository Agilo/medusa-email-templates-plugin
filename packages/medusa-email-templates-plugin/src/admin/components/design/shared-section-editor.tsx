import { ArrowLeft } from '@medusajs/icons';
import {
  Alert,
  Button,
  Container,
  Heading,
  Label,
  Select,
  Skeleton,
  Text,
  toast,
} from '@medusajs/ui';
import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  useEmailDesignConfiguration,
  useEmailDesignPreview,
  useSaveEmailDesignConfiguration,
} from '../../hooks/use-email-design-configuration';
import { getApiErrorMessage } from '../../lib/api-error';
import type { EmailTemplateDetail } from '../../lib/types';
import { resolveSharedEmailSectionHtml } from '../../../lib/shared-email-sections';
import { applyEmailDesignToPreview } from './preview';
import {
  applySharedSectionToPreview,
  extractSharedSectionHtml,
} from './shared-section-preview';
import type { SharedEmailSection } from '../../../lib/shared-email-sections';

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

const getStoredHtml = (content: Record<string, unknown> | null) =>
  resolveSharedEmailSectionHtml(content);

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
  updated_at: null,
  warnings: [],
  editor_content: editorContent,
  html_template: null,
  text_template: null,
  variables: GLOBAL_VARIABLES,
  snippets: [],
  default_template: { subject: '', html: defaultHtml(section) },
});

const SharedSectionEditor = ({ section }: { section: SharedEmailSection }) => {
  const navigate = useNavigate();
  const design = useEmailDesignConfiguration();
  const save = useSaveEmailDesignConfiguration();
  const preview = useEmailDesignPreview('order-placed');
  const editorRef = useRef<EditorHandle>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [patternContent, setPatternContent] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [pattern, setPattern] = useState('');
  const [liveSectionHtml, setLiveSectionHtml] = useState('');

  const currentContent =
    section === 'header'
      ? (design.data?.configuration.header_content ?? null)
      : (design.data?.configuration.footer_content ?? null);
  const initialDocument = getEditorDocument(currentContent);
  const editorTemplate = useMemo(
    () => buildEditorTemplate(section, patternContent ?? initialDocument),
    [section, patternContent, initialDocument],
  );

  const onDirty = () => {
    setIsDirty(true);
    void editorRef.current?.getBody().then((body) => {
      setLiveSectionHtml(extractSharedSectionHtml(body.html_template));
    });
  };

  const usePattern = (value: string) => {
    setPattern(value);
    const document = makeDocument(section, value);
    setPatternContent(document);
    setLiveSectionHtml(
      resolveSharedEmailSectionHtml({ editor_content: document }),
    );
    setIsDirty(true);
  };

  const saveSection = async () => {
    try {
      const body = await editorRef.current?.getBody();

      if (!body) {
        throw new Error('The editor is still loading.');
      }

      const sectionContent = {
        editor_content: body.editor_content,
        html: extractSharedSectionHtml(body.html_template),
      };
      const payload =
        section === 'header'
          ? { header_content: sectionContent }
          : { footer_content: sectionContent };

      save.mutate(payload, {
        onSuccess: (result) => {
          setLiveSectionHtml(
            section === 'header'
              ? getStoredHtml(result.configuration.header_content)
              : getStoredHtml(result.configuration.footer_content),
          );
          setIsDirty(false);
          toast.success(`${section === 'header' ? 'Header' : 'Footer'} saved`);
        },
        onError: (error: unknown) => toast.error(getApiErrorMessage(error)),
      });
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

  if (design.isPending || !design.data) {
    return (
      <Container>
        <Skeleton className="h-96 w-full" />
      </Container>
    );
  }

  const header = section === 'header';
  const title = header ? 'Shared header' : 'Shared footer';
  const savedSectionHtml = getStoredHtml(currentContent);
  const visibleSectionHtml = liveSectionHtml || savedSectionHtml;
  const previewHtml = preview.data?.preview.html
    ? applyEmailDesignToPreview(
        applySharedSectionToPreview(
          preview.data.preview.html,
          section,
          visibleSectionHtml,
        ),
        design.data.configuration.theme_options,
      )
    : '';

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-x-3">
          <Button
            size="small"
            variant="secondary"
            onClick={() => navigate('/settings/email')}
          >
            <ArrowLeft />
            Back
          </Button>
          <div className="flex flex-col gap-y-1">
            <Heading level="h2">{title}</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Edit this shared section once and use it across managed emails.
            </Text>
          </div>
        </div>
        <div className="flex items-center gap-x-3">
          <Text size="small" className="text-ui-fg-subtle">
            {isDirty ? 'Unsaved changes' : 'All changes saved'}
          </Text>
          <Button
            disabled={!isDirty || save.isPending}
            isLoading={save.isPending}
            onClick={saveSection}
          >
            Save {header ? 'header' : 'footer'}
          </Button>
        </div>
      </Container>

      <div className="grid items-start gap-3 lg:grid-cols-5">
        <Container className="flex flex-col gap-y-4 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Heading level="h2">Content editor</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                Only the store name is available as a shared variable.
              </Text>
            </div>
            <div className="w-56">
              <Label size="small" weight="plus" htmlFor={`${section}-pattern`}>
                Starting pattern
              </Label>
              <Select value={pattern} onValueChange={usePattern}>
                <Select.Trigger id={`${section}-pattern`}>
                  <Select.Value placeholder="Choose a pattern" />
                </Select.Trigger>
                <Select.Content>
                  {header ? (
                    <>
                      <Select.Item value="store-name">Store name</Select.Item>
                      <Select.Item value="welcome">Welcome header</Select.Item>
                    </>
                  ) : (
                    <>
                      <Select.Item value="thanks">Thank you</Select.Item>
                      <Select.Item value="contact">Support footer</Select.Item>
                    </>
                  )}
                </Select.Content>
              </Select>
            </div>
          </div>
          <div className="border-ui-border-base overflow-hidden rounded-lg border">
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <EmailTemplateEditor
                key={`${section}-${pattern || 'saved'}`}
                ref={editorRef}
                template={editorTemplate}
                themeOptions={design.data.configuration.theme_options}
                onDirty={onDirty}
              />
            </Suspense>
          </div>
        </Container>

        <Container className="flex min-w-0 flex-col gap-y-4 lg:col-span-2 lg:sticky lg:top-4 lg:self-start">
          <div className="flex flex-col gap-y-1">
            <Heading level="h2">Full email preview</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              The {header ? 'header' : 'footer'} is shown in the order email
              context.
            </Text>
          </div>
          {preview.isPending && <Skeleton className="h-[620px] w-full" />}
          {preview.isError && (
            <Alert variant="error">{getApiErrorMessage(preview.error)}</Alert>
          )}
          {previewHtml && (
            <iframe
              title={`${title} in order email preview`}
              srcDoc={previewHtml}
              sandbox=""
              className="bg-ui-bg-base border-ui-border-base h-[620px] w-full rounded-lg border"
            />
          )}
          {!preview.isPending && !preview.isError && !previewHtml && (
            <Alert variant="warning">The email preview is not available.</Alert>
          )}
        </Container>
      </div>
    </div>
  );
};

export default SharedSectionEditor;
