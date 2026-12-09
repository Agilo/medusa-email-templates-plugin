import { ArrowLeft, Eye, PaperPlane, Plus } from '@medusajs/icons';
import {
  Alert,
  Button,
  Container,
  DropdownMenu,
  Heading,
  IconButton,
  Label,
  Skeleton,
  Select,
  Switch,
  Text,
  toast,
  usePrompt,
} from '@medusajs/ui';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate, useParams, type UIMatch } from 'react-router-dom';

import TemplatePreviewDrawer from '../../../../../components/templates/template-preview-drawer';
import TemplateTestEmailDrawer from '../../../../../components/templates/template-test-email-drawer';
import {
  useEmailTemplate,
  useSaveEmailTemplate,
  useToggleEmailTemplate,
} from '../../../../../hooks/use-email-template';
import { useEmailDesignConfiguration } from '../../../../../hooks/use-email-design-configuration';
import type { VariableFormat } from '../../../../../../lib/rendering/variable-format';
import { getApiErrorMessage } from '../../../../../lib/api-error';
import type {
  EmailTemplateDetail,
  EmailTemplateDraft,
  EmailTemplateSectionContent,
  EmailTemplateSectionMode,
  EmailTemplateSectionOptions,
} from '../../../../../lib/types';
import { resolveSharedEmailSectionHtml } from '../../../../../../lib/shared-email-sections';
import { extractSharedSectionHtml } from '../../../../../components/design/shared-section-preview';
import {
  attributesFor,
  FORMAT_LABELS,
  formatsFor,
  groupVariables,
  scalarVariables,
} from '../../../../../lib/variables';
import { describeWarning } from '../../../../../lib/warnings';
// Type-only, so the editor module stays out of this route's bundle.
import type { EmailTemplateEditorHandle } from '../../../../../components/editor/email-template-editor';
import type { SubjectEditorHandle } from '../../../../../components/editor/subject-editor';

const EmailTemplateEditor = lazy(
  () => import('../../../../../components/editor/email-template-editor'),
);

const DEFAULT_SECTION_OPTIONS: EmailTemplateSectionOptions = {
  header_mode: 'shared',
  footer_mode: 'shared',
  header_content: null,
  footer_content: null,
};

const toSectionContent = (
  value: Record<string, unknown> | null | undefined,
): EmailTemplateSectionContent | null => {
  if (!value) {
    return null;
  }

  const nested = value.editor_content;
  const document =
    nested && typeof nested === 'object'
      ? (nested as Record<string, unknown>)
      : value;

  return {
    editor_content: document,
    html: resolveSharedEmailSectionHtml(value),
  };
};

type SectionEditorHandle = EmailTemplateEditorHandle;

const sectionEditorTemplate = (
  template: EmailTemplateDetail,
  section: 'header' | 'footer',
  content: EmailTemplateSectionContent | null,
): EmailTemplateDetail => ({
  ...template,
  template_key: `${template.template_key}-${section}`,
  label: `${template.label} ${section}`,
  subject_template: '',
  editor_content: content?.editor_content ?? null,
  html_template: content?.html
    ? `<!doctype html><html><body>${content.html}</body></html>`
    : null,
  default_template: {
    subject: '',
    html: '<!doctype html><html><body><p></p></body></html>',
  },
});

const ReadOnlySection = ({ html, label }: { html: string; label: string }) => (
  <div className="border-ui-border-base bg-ui-bg-subtle rounded-lg border px-4 py-3">
    <Text size="small" leading="compact" weight="plus">
      {label}
    </Text>
    {html ? (
      <iframe
        title={label}
        sandbox=""
        srcDoc={`<!doctype html><html><body style="margin:0;padding:8px">${html}</body></html>`}
        className="mt-2 h-32 w-full rounded-md border-0 bg-white"
      />
    ) : (
      <Text size="small" leading="compact" className="text-ui-fg-subtle mt-2">
        This shared section is empty.
      </Text>
    )}
  </div>
);

// Lazy like the body editor, keeping `@tiptap/react` out of other routes.
const SubjectEditor = lazy(
  () => import('../../../../../components/editor/subject-editor'),
);

const SETTINGS_PATH = '/settings/email';

const CodeChip = ({ children }: { children: string }) => (
  <code className="bg-ui-bg-component text-ui-fg-subtle rounded-md px-1 py-px font-mono text-xs">
    {children}
  </code>
);

const EmailTemplatePage = () => {
  const { id: templateKey = '' } = useParams();
  const navigate = useNavigate();
  const prompt = usePrompt();

  const {
    data: template,
    isPending,
    isError,
    error,
  } = useEmailTemplate(templateKey);
  const saveTemplate = useSaveEmailTemplate(templateKey);
  const toggleTemplate = useToggleEmailTemplate();
  const design = useEmailDesignConfiguration();

  const subjectRef = useRef<SubjectEditorHandle>(null);
  const editorRef = useRef<EmailTemplateEditorHandle>(null);
  const headerEditorRef = useRef<SectionEditorHandle>(null);
  const footerEditorRef = useRef<SectionEditorHandle>(null);
  // Both editors are uncontrolled and read back on save; mirroring into state
  // would reseed them on every keystroke.
  const [subjectDirty, setSubjectDirty] = useState(false);
  const [bodyDirty, setBodyDirtyState] = useState(false);
  const [sectionOptions, setSectionOptions] =
    useState<EmailTemplateSectionOptions>(
      template?.section_options ?? DEFAULT_SECTION_OPTIONS,
    );
  const sectionOptionsRef = useRef(sectionOptions);
  const [sectionDirty, setSectionDirty] = useState(false);
  const sectionEdits = useRef(0);
  // Mirror for `getDraft`, which keeps a stable identity and can't read state.
  const bodyDirtyRef = useRef(false);
  const setBodyDirty = useCallback((dirty: boolean) => {
    bodyDirtyRef.current = dirty;
    setBodyDirtyState(dirty);
  }, []);

  /*
   * Edit counters, so a finished save only clears a field's dirty flag if the
   * field wasn't edited while the request was in flight. Otherwise those
   * edits would be silently marked as saved.
   */
  const subjectEdits = useRef(0);
  const bodyEdits = useRef(0);

  const markSubjectEdited = useCallback(() => {
    subjectEdits.current += 1;
    setSubjectDirty(true);
  }, []);

  const markBodyEdited = useCallback(() => {
    bodyEdits.current += 1;
    setBodyDirty(true);
  }, [setBodyDirty]);

  const isDirty = subjectDirty || bodyDirty || sectionDirty;

  useEffect(() => {
    sectionOptionsRef.current = sectionOptions;
  }, [sectionOptions]);

  useEffect(() => {
    if (template && !sectionDirty) {
      setSectionOptions(template.section_options ?? DEFAULT_SECTION_OPTIONS);
    }
  }, [template, sectionDirty]);

  const updateSectionOptions = useCallback(
    (
      update: (
        current: EmailTemplateSectionOptions,
      ) => EmailTemplateSectionOptions,
    ) => {
      setSectionOptions((current) => {
        const next = update(current);
        sectionOptionsRef.current = next;
        return next;
      });
      sectionEdits.current += 1;
      setSectionDirty(true);
    },
    [],
  );

  const setSectionMode = (
    section: 'header' | 'footer',
    mode: EmailTemplateSectionMode,
  ) => {
    const key = `${section}_mode` as const;
    const contentKey = `${section}_content` as const;
    updateSectionOptions((current) => ({
      ...current,
      [key]: mode,
      [contentKey]:
        mode === 'custom' && current[contentKey] === null
          ? toSectionContent(design.data?.configuration[contentKey] ?? null)
          : current[contentKey],
    }));
  };

  const markSectionEdited = () => {
    sectionEdits.current += 1;
    setSectionDirty(true);
  };

  const groups = useMemo(
    () => groupVariables(scalarVariables(template?.variables ?? [])),
    [template?.variables],
  );

  const [previewing, setPreviewing] = useState(false);
  const [testing, setTesting] = useState(false);

  const insertVariable = (key: string, format?: VariableFormat) => {
    const variable = template?.variables.find((entry) => entry.key === key);

    subjectRef.current?.insertVariable(attributesFor(variable, format));
    markSubjectEdited();
  };

  /**
   * The unsaved work, so preview and test send use it instead of the last
   * save. Read on demand (the drawers are modal). Stable identity: the
   * preview drawer keys an effect on it.
   *
   * - An empty subject is omitted (the schema requires `min(1)`).
   * - The current section modes and custom fragments are sent with the draft.
   * - The body is sent only once edited. Untouched, the server renders the
   *   stored HTML, exactly as a real send would; the editor's re-export can
   *   differ for HTML written outside the editor.
   */
  const getDraft = useCallback(async (): Promise<EmailTemplateDraft> => {
    const subject = subjectRef.current?.getText() ?? '';
    const body = bodyDirtyRef.current
      ? await editorRef.current?.getBody()
      : undefined;
    let currentSections = sectionOptionsRef.current;

    for (const section of ['header', 'footer'] as const) {
      if (currentSections[`${section}_mode`] !== 'custom') {
        continue;
      }

      const sectionEditorRef =
        section === 'header' ? headerEditorRef : footerEditorRef;
      const sectionBody = await sectionEditorRef.current?.getBody();

      if (sectionBody) {
        currentSections = {
          ...currentSections,
          [`${section}_content`]: {
            editor_content: sectionBody.editor_content,
            html: extractSharedSectionHtml(sectionBody.html_template),
          },
        };
      }
    }

    return {
      ...(subject ? { subject_template: subject } : {}),
      ...(body
        ? {
            editor_content: body.editor_content,
            html_template: body.html_template,
          }
        : {}),
      section_options: currentSections,
    };
  }, []);

  const save = async () => {
    // Before the export awaits, so edits made during it count as unsaved.
    const sentSubjectEdits = subjectEdits.current;
    const sentBodyEdits = bodyEdits.current;
    const sentSectionEdits = sectionEdits.current;

    // Partial update: an untouched body is omitted, so an export can't
    // clobber the stored HTML.
    let body;

    if (bodyDirty) {
      try {
        body = await editorRef.current?.getBody();
      } catch (exportError) {
        toast.error(getApiErrorMessage(exportError));
        return;
      }
    }

    let updatedSectionOptions = sectionOptions;

    try {
      for (const section of ['header', 'footer'] as const) {
        if (sectionOptions[`${section}_mode`] !== 'custom') {
          continue;
        }

        const editorRefForSection =
          section === 'header' ? headerEditorRef : footerEditorRef;
        const body = await editorRefForSection.current?.getBody();

        if (body) {
          updatedSectionOptions = {
            ...updatedSectionOptions,
            [`${section}_content`]: {
              editor_content: body.editor_content,
              html: extractSharedSectionHtml(body.html_template),
            },
          };
        }
      }
    } catch (exportError) {
      toast.error(getApiErrorMessage(exportError));
      return;
    }

    saveTemplate.mutate(
      {
        ...(subjectDirty
          ? { subject_template: subjectRef.current?.getText() ?? '' }
          : {}),
        ...(body ?? {}),
        ...(sectionDirty ? { section_options: updatedSectionOptions } : {}),
      },
      {
        onSuccess: () => {
          if (subjectEdits.current === sentSubjectEdits) {
            setSubjectDirty(false);
          }
          if (bodyEdits.current === sentBodyEdits) {
            setBodyDirty(false);
          }
          if (sectionEdits.current === sentSectionEdits) {
            sectionOptionsRef.current = updatedSectionOptions;
            setSectionOptions(updatedSectionOptions);
            setSectionDirty(false);
          }
          toast.success('Template saved.');
        },
        onError: (saveError) => toast.error(getApiErrorMessage(saveError)),
      },
    );
  };

  const leave = async () => {
    if (isDirty) {
      const confirmed = await prompt({
        title: 'Discard changes?',
        description:
          'This template has unsaved changes. Leaving now discards them.',
        variant: 'danger',
        confirmText: 'Discard',
      });

      if (!confirmed) {
        return;
      }
    }

    navigate(SETTINGS_PATH);
  };

  if (isPending) {
    return (
      <Container className="divide-y p-0">
        <div className="flex flex-col gap-y-2 px-6 py-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="px-6 py-4">
          <Skeleton className="h-64 w-full" />
        </div>
      </Container>
    );
  }

  if (isError || !template) {
    return (
      <Container className="p-0">
        <div className="px-6 py-4">
          <Alert variant="error">{getApiErrorMessage(error)}</Alert>
        </div>
      </Container>
    );
  }

  const warning = template.warnings[0];

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-col gap-y-3 px-6 py-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-x-3">
            <IconButton
              size="small"
              variant="transparent"
              aria-label="Back to email settings"
              onClick={leave}
            >
              <ArrowLeft />
            </IconButton>
            <div className="flex min-w-0 flex-col gap-y-0.5">
              <Heading level="h2">{template.label}</Heading>
              <Text
                size="small"
                className="text-ui-fg-subtle flex flex-wrap items-center gap-x-1.5"
              >
                {template.description ? (
                  <>
                    {template.description}
                    <CodeChip>{template.event}</CodeChip>
                  </>
                ) : (
                  <>
                    Sent when <CodeChip>{template.event}</CodeChip> fires
                  </>
                )}
              </Text>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            <Switch
              checked={template.enabled}
              disabled={toggleTemplate.isPending}
              aria-label={`Enable ${template.label}`}
              onCheckedChange={(enabled) =>
                toggleTemplate.mutate(
                  { template_key: template.template_key, enabled },
                  {
                    onSuccess: () =>
                      toast.success(
                        enabled
                          ? `${template.label} is now sending.`
                          : `${template.label} is disabled.`,
                      ),
                    onError: (toggleError: unknown) =>
                      toast.error(getApiErrorMessage(toggleError)),
                  },
                )
              }
            />
            <Button
              size="small"
              variant="secondary"
              onClick={() => setPreviewing(true)}
            >
              <Eye />
              Preview
            </Button>
            <Button
              size="small"
              variant="secondary"
              onClick={() => setTesting(true)}
            >
              <PaperPlane />
              Send test
            </Button>
            <Button
              size="small"
              disabled={!isDirty || saveTemplate.isPending}
              onClick={save}
            >
              Save
            </Button>
          </div>
        </div>

        {warning && (
          <div>
            <Alert variant="warning">{describeWarning(warning).text}</Alert>
          </div>
        )}
      </Container>

      <Container className="p-0">
        <div className="flex flex-col gap-y-2 px-6 py-4">
          <Label size="small" weight="plus" htmlFor="subject">
            Subject
          </Label>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Suspense fallback={<Skeleton className="h-8 w-full" />}>
                <SubjectEditor
                  ref={subjectRef}
                  subject={template.subject_template}
                  variables={template.variables}
                  onDirty={markSubjectEdited}
                />
              </Suspense>
            </div>
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <Button
                  size="small"
                  variant="secondary"
                  className="flex items-center gap-x-2 shrink-0"
                  aria-label="Insert variable"
                >
                  <Plus />
                  <span>Insert variable</span>
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content>
                {groups.map(([group, variables], index) => (
                  <DropdownMenu.Group key={group}>
                    {index > 0 && <DropdownMenu.Separator />}
                    <DropdownMenu.Label>{group}</DropdownMenu.Label>
                    {variables.map((variable) => {
                      const formats = formatsFor(variable);

                      if (formats.length === 1) {
                        return (
                          <DropdownMenu.Item
                            key={variable.key}
                            onClick={() => insertVariable(variable.key)}
                          >
                            {variable.label}
                          </DropdownMenu.Item>
                        );
                      }

                      return (
                        <DropdownMenu.SubMenu key={variable.key}>
                          <DropdownMenu.SubMenuTrigger>
                            {variable.label}
                          </DropdownMenu.SubMenuTrigger>
                          <DropdownMenu.SubMenuContent>
                            {formats.map((format) => (
                              <DropdownMenu.Item
                                key={format}
                                onClick={() =>
                                  insertVariable(variable.key, format)
                                }
                              >
                                {FORMAT_LABELS[format]}
                              </DropdownMenu.Item>
                            ))}
                          </DropdownMenu.SubMenuContent>
                        </DropdownMenu.SubMenu>
                      );
                    })}
                  </DropdownMenu.Group>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu>
          </div>
        </div>
      </Container>

      <Container className="flex flex-col gap-y-3 px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Header
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Choose whether this template inherits the shared header.
            </Text>
          </div>
          <Select
            value={sectionOptions.header_mode}
            onValueChange={(value) =>
              setSectionMode('header', value as EmailTemplateSectionMode)
            }
          >
            <Select.Trigger className="w-44">
              <Select.Value aria-label="Header mode" />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="shared">Shared</Select.Item>
              <Select.Item value="hidden">Hidden</Select.Item>
              <Select.Item value="custom">Custom</Select.Item>
            </Select.Content>
          </Select>
        </div>
        {sectionOptions.header_mode === 'shared' && (
          <ReadOnlySection
            label="Shared header · read only"
            html={resolveSharedEmailSectionHtml(
              design.data?.configuration.header_content,
            )}
          />
        )}
        {sectionOptions.header_mode === 'hidden' && (
          <Text size="small" className="text-ui-fg-subtle">
            The shared header will be hidden for this template.
          </Text>
        )}
        {sectionOptions.header_mode === 'custom' && (
          <div className="border-ui-border-base overflow-hidden rounded-lg border">
            <div className="border-ui-border-base border-b px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Text size="small" className="text-ui-fg-subtle">
                  Custom header · uses this email event’s variables
                </Text>
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => {
                    headerEditorRef.current?.resetSelectedStyles();
                    markSectionEdited();
                  }}
                >
                  Reset selected block style
                </Button>
              </div>
            </div>
            <Suspense fallback={<Skeleton className="h-72 w-full" />}>
              <EmailTemplateEditor
                key={`${template.template_key}-header`}
                ref={headerEditorRef}
                template={sectionEditorTemplate(
                  template,
                  'header',
                  sectionOptions.header_content,
                )}
                onDirty={markSectionEdited}
                themeOptions={design.data?.configuration.theme_options}
              />
            </Suspense>
          </div>
        )}
      </Container>

      <Container className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-4">
          <Text size="small" weight="plus">
            Body
          </Text>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              variant="secondary"
              onClick={() => {
                editorRef.current?.resetSelectedStyles();
                markBodyEdited();
              }}
            >
              Reset selected block style
            </Button>
            <Text
              size="small"
              className="text-ui-fg-subtle flex items-center gap-x-1.5"
            >
              Type <CodeChip>/</CodeChip> to add a block
            </Text>
          </div>
        </div>

        <div className="border-ui-border-base border-t">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <EmailTemplateEditor
              ref={editorRef}
              template={template}
              onDirty={markBodyEdited}
              themeOptions={design.data?.configuration.theme_options}
            />
          </Suspense>
        </div>
      </Container>

      <Container className="flex flex-col gap-y-3 px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-y-1">
            <Text size="small" leading="compact" weight="plus">
              Footer
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Choose whether this template inherits the shared footer.
            </Text>
          </div>
          <Select
            value={sectionOptions.footer_mode}
            onValueChange={(value) =>
              setSectionMode('footer', value as EmailTemplateSectionMode)
            }
          >
            <Select.Trigger className="w-44">
              <Select.Value aria-label="Footer mode" />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="shared">Shared</Select.Item>
              <Select.Item value="hidden">Hidden</Select.Item>
              <Select.Item value="custom">Custom</Select.Item>
            </Select.Content>
          </Select>
        </div>
        {sectionOptions.footer_mode === 'shared' && (
          <ReadOnlySection
            label="Shared footer · read only"
            html={resolveSharedEmailSectionHtml(
              design.data?.configuration.footer_content,
            )}
          />
        )}
        {sectionOptions.footer_mode === 'hidden' && (
          <Text size="small" className="text-ui-fg-subtle">
            The shared footer will be hidden for this template.
          </Text>
        )}
        {sectionOptions.footer_mode === 'custom' && (
          <div className="border-ui-border-base overflow-hidden rounded-lg border">
            <div className="border-ui-border-base border-b px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Text size="small" className="text-ui-fg-subtle">
                  Custom footer · uses this email event’s variables
                </Text>
                <Button
                  size="small"
                  variant="secondary"
                  onClick={() => {
                    footerEditorRef.current?.resetSelectedStyles();
                    markSectionEdited();
                  }}
                >
                  Reset selected block style
                </Button>
              </div>
            </div>
            <Suspense fallback={<Skeleton className="h-72 w-full" />}>
              <EmailTemplateEditor
                key={`${template.template_key}-footer`}
                ref={footerEditorRef}
                template={sectionEditorTemplate(
                  template,
                  'footer',
                  sectionOptions.footer_content,
                )}
                onDirty={markSectionEdited}
                themeOptions={design.data?.configuration.theme_options}
              />
            </Suspense>
          </div>
        )}
      </Container>

      {previewing && (
        <TemplatePreviewDrawer
          template={template}
          getDraft={getDraft}
          onClose={() => setPreviewing(false)}
        />
      )}

      {testing && (
        <TemplateTestEmailDrawer
          template={template}
          getDraft={getDraft}
          onClose={() => setTesting(false)}
        />
      )}
    </div>
  );
};

/**
 * Must return a non-empty string synchronously, so it shows the template key
 * from the URL rather than the label (which needs a request).
 */
export const handle = {
  breadcrumb: (match: UIMatch<unknown, unknown>) =>
    (match.params as { id?: string }).id ?? 'Template',
};

export default EmailTemplatePage;
