import {
  ArrowPath,
  ExclamationCircle,
  Eye,
  PaperPlane,
  PencilSquare,
} from '@medusajs/icons';
import {
  Alert,
  Container,
  createDataTableColumnHelper,
  DataTable,
  Heading,
  StatusBadge,
  Switch,
  Text,
  toast,
  Tooltip,
  useDataTable,
  usePrompt,
} from '@medusajs/ui';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  useResetEmailTemplate,
  useToggleEmailTemplate,
} from '../../hooks/use-email-template';
import { useEmailTemplates } from '../../hooks/use-email-templates';
import { getApiErrorMessage } from '../../lib/api-error';
import type { EmailTemplateListItem } from '../../lib/types';
import { describeWarning, type TemplateWarning } from '../../lib/warnings';
import TemplatePreviewDrawer from './template-preview-drawer';
import TemplateTestEmailDrawer from './template-test-email-drawer';

const firstWarning = (
  template: EmailTemplateListItem,
): TemplateWarning | null => {
  const [code] = template.warnings;

  return code ? describeWarning(code) : null;
};

const matchesSearch = (template: EmailTemplateListItem, query: string) => {
  const needle = query.trim().toLowerCase();

  return (
    !needle ||
    template.label.toLowerCase().includes(needle) ||
    template.event.toLowerCase().includes(needle)
  );
};

const columnHelper = createDataTableColumnHelper<EmailTemplateListItem>();

const SectionHeading = () => (
  <div className="flex flex-col gap-y-1">
    <Heading level="h2">Templates</Heading>
    <Text size="small" className="text-ui-fg-subtle">
      One email per event. Turn one off to stop sending it without losing edits.
    </Text>
  </div>
);

const editorPath = (templateKey: string) =>
  `/settings/email/templates/${encodeURIComponent(templateKey)}`;

/**
 * Rows are clickable but hold a switch and a menu. Medusa stops propagation
 * only on menu items, so controls would otherwise also navigate.
 */
const isInteractive = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  Boolean(
    target.closest(
      'button, a, input, [role="switch"], [role="menu"], [role="menuitem"]',
    ),
  );

const TemplatesSection = () => {
  const { data, isPending, isError, error } = useEmailTemplates();
  const toggleTemplate = useToggleEmailTemplate();
  const resetTemplate = useResetEmailTemplate();
  const navigate = useNavigate();
  const prompt = usePrompt();
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [testKey, setTestKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const templates = useMemo(() => data?.templates ?? [], [data?.templates]);
  const visibleTemplates = useMemo(
    () => templates.filter((template) => matchesSearch(template, search)),
    [templates, search],
  );

  const previewing =
    templates.find((it) => it.template_key === previewKey) ?? null;
  const testing = templates.find((it) => it.template_key === testKey) ?? null;

  const openTemplate = useCallback(
    (event: React.MouseEvent, row: EmailTemplateListItem) => {
      if (isInteractive(event.target)) {
        return;
      }

      // Typed as row data, but the table passes the TanStack row; read
      // `original`, with a fallback in case the types get fixed.
      const template =
        (row as unknown as { original?: EmailTemplateListItem }).original ??
        row;

      navigate(editorPath(template.template_key));
    },
    [navigate],
  );

  const confirmReset = useCallback(
    async (template: EmailTemplateListItem) => {
      const confirmed = await prompt({
        title: `Reset ${template.label}?`,
        description:
          'The saved subject and body are discarded, and this event goes back to the built-in template. This cannot be undone.',
        variant: 'danger',
        confirmText: 'Reset',
      });

      if (!confirmed) {
        return;
      }

      resetTemplate.mutate(
        { template_key: template.template_key },
        {
          onSuccess: () =>
            toast.success(`${template.label} is back to the default.`),
          onError: (error: unknown) => toast.error(getApiErrorMessage(error)),
        },
      );
    },
    [prompt, resetTemplate],
  );

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'template',
        header: 'Template',
        cell: ({ row }) => (
          <Text size="small" leading="compact" weight="plus">
            {row.original.label}
          </Text>
        ),
      }),
      columnHelper.display({
        id: 'event',
        header: 'Event',
        cell: ({ row }) => (
          <Text
            size="xsmall"
            leading="compact"
            className="text-ui-fg-subtle font-mono"
          >
            {row.original.event}
          </Text>
        ),
      }),
      columnHelper.display({
        id: 'content',
        header: 'Content',
        cell: ({ row }) =>
          row.original.is_customized ? (
            <StatusBadge color="blue">Customized</StatusBadge>
          ) : (
            <StatusBadge color="grey">Default</StatusBadge>
          ),
      }),
      columnHelper.display({
        id: 'status',
        header: 'Enabled',
        cell: ({ row }) => {
          const template = row.original;
          const warning = firstWarning(template);

          return (
            <div className="flex items-center gap-x-2">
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
                      onError: (mutationError: unknown) =>
                        toast.error(getApiErrorMessage(mutationError)),
                    },
                  )
                }
              />
              {warning && (
                <Tooltip content={warning.text}>
                  <span
                    className="text-ui-tag-orange-text flex"
                    aria-label={
                      warning.blocksSending
                        ? `${template.label} cannot send`
                        : `${template.label} has a warning`
                    }
                  >
                    <ExclamationCircle />
                  </span>
                </Tooltip>
              )}
            </div>
          );
        },
      }),
      columnHelper.action({
        actions: (ctx) => {
          const template = ctx.row.original;

          const edit = [
            {
              label: 'Edit',
              icon: <PencilSquare />,
              onClick: () => navigate(editorPath(template.template_key)),
            },
            {
              label: 'Preview',
              icon: <Eye />,
              onClick: () => setPreviewKey(template.template_key),
            },
            {
              label: 'Send test',
              icon: <PaperPlane />,
              onClick: () => setTestKey(template.template_key),
            },
          ];

          return template.is_customized
            ? [
                edit,
                [
                  {
                    label: 'Reset to default',
                    icon: <ArrowPath />,
                    onClick: () => confirmReset(template),
                  },
                ],
              ]
            : [edit];
        },
      }),
    ],
    [confirmReset, navigate, toggleTemplate],
  );

  const table = useDataTable({
    data: visibleTemplates,
    columns,
    getRowId: (template) => template.template_key,
    isLoading: isPending,
    onRowClick: openTemplate,
    search: { state: search, onSearchChange: setSearch, debounce: 0 },
  });

  if (isError) {
    return (
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <SectionHeading />
        </div>
        <div className="px-6 py-4">
          <Alert variant="error">{getApiErrorMessage(error)}</Alert>
        </div>
      </Container>
    );
  }

  return (
    <Container className="divide-y overflow-hidden p-0">
      <DataTable instance={table}>
        <DataTable.Toolbar className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading />
          <DataTable.Search placeholder="Search templates" />
        </DataTable.Toolbar>
        <DataTable.Table
          emptyState={{
            filtered: {
              heading: 'No templates found',
              description: 'Try another name or event.',
            },
          }}
        />
      </DataTable>

      {previewing && (
        <TemplatePreviewDrawer
          key={`preview-${previewing.template_key}`}
          template={previewing}
          onClose={() => setPreviewKey(null)}
        />
      )}

      {testing && (
        <TemplateTestEmailDrawer
          key={`test-${testing.template_key}`}
          template={testing}
          onClose={() => setTestKey(null)}
        />
      )}
    </Container>
  );
};

export default TemplatesSection;
