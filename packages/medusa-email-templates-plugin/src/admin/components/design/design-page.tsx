import { ArrowLeft } from '@medusajs/icons';
import {
  Alert,
  Button,
  Container,
  Heading,
  IconButton,
  Skeleton,
  Text,
  toast,
  usePrompt,
} from '@medusajs/ui';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  useEmailDesignConfiguration,
  useSaveEmailDesignConfiguration,
} from '../../hooks/use-email-design-configuration';
import { useFillHeight } from '../../hooks/use-element-size';
import { useEmailTemplates } from '../../hooks/use-email-templates';
import { getApiErrorMessage } from '../../lib/api-error';
import { countSharedSections } from '../../lib/shared-section-usage';
import type {
  EmailDesignConfiguration,
  EmailDesignThemeOptions,
} from '../../lib/types';
import DesignPreview from './design-preview';
import DesignSettingsForm from './design-settings-form';
import { sameTheme } from './design-utils';

const EMAIL_SETTINGS_PATH = '/settings/email';
const SETTINGS_CARD_WIDTH = 440;

const DesignPage = () => {
  const navigate = useNavigate();
  const prompt = usePrompt();
  const design = useEmailDesignConfiguration();
  const templates = useEmailTemplates();
  const save = useSaveEmailDesignConfiguration();
  // Null until the first edit: until then the saved configuration is the draft.
  const [edits, setEdits] = useState<EmailDesignConfiguration | null>(null);
  const [setBody, bodyHeight] = useFillHeight<HTMLDivElement>();

  const usage = useMemo(
    () =>
      templates.data ? countSharedSections(templates.data.templates) : null,
    [templates.data],
  );

  if (design.isError) {
    return (
      <Container>
        <Alert variant="error">{getApiErrorMessage(design.error)}</Alert>
      </Container>
    );
  }

  const configuration = design.data?.configuration;
  const draft = edits ?? configuration ?? null;
  const setDraft = (
    update: (current: EmailDesignConfiguration) => EmailDesignConfiguration,
  ) =>
    setEdits((current) => {
      const base = current ?? configuration;

      return base ? update(base) : current;
    });
  const presets = design.data?.presets ?? [];
  const selectedPreset =
    presets.find((preset) => preset.id === draft?.active_preset) ?? null;
  const isDirty = Boolean(
    draft &&
    configuration &&
    (draft.active_preset !== configuration.active_preset ||
      !sameTheme(draft.theme_options, configuration.theme_options)),
  );
  const edited = Boolean(
    draft &&
    selectedPreset &&
    !sameTheme(draft.theme_options, selectedPreset.theme_options),
  );

  /** Leaves the page, after confirming when there are unsaved changes. */
  const leave = async (to: string) => {
    if (isDirty) {
      const confirmed = await prompt({
        title: 'Discard unsaved changes?',
        description:
          'Your design changes have not been saved and will be lost if you leave this page.',
        confirmText: 'Discard',
        cancelText: 'Keep editing',
      });

      if (!confirmed) {
        return;
      }
    }

    navigate(to);
  };

  const setThemeValue = <K extends keyof EmailDesignThemeOptions>(
    key: K,
    value: EmailDesignThemeOptions[K],
  ) =>
    setDraft((current) => ({
      ...current,
      theme_options: { ...current.theme_options, [key]: value },
    }));

  const choosePreset = (presetId: string) => {
    const preset = presets.find((candidate) => candidate.id === presetId);

    if (!preset) {
      return;
    }

    setDraft((current) => ({
      ...current,
      active_preset: preset.id,
      theme_options: { ...preset.theme_options },
      header_content: current.header_content ?? preset.header_content ?? null,
      footer_content: current.footer_content ?? preset.footer_content ?? null,
    }));
  };

  const resetToPreset = () => {
    if (!selectedPreset) {
      return;
    }

    setDraft((current) => ({
      ...current,
      theme_options: { ...selectedPreset.theme_options },
    }));
  };

  const saveChanges = () => {
    if (!draft) {
      return;
    }

    save.mutate(
      {
        active_preset: draft.active_preset,
        theme_options: draft.theme_options,
      },
      {
        onSuccess: () => {
          // The saved configuration is now the draft again.
          setEdits(null);
          toast.success('Design settings saved');
        },
        onError: (error: unknown) => toast.error(getApiErrorMessage(error)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-x-3">
          <IconButton
            size="small"
            variant="transparent"
            aria-label="Back to Email settings"
            onClick={() => leave(EMAIL_SETTINGS_PATH)}
          >
            <ArrowLeft />
          </IconButton>
          <div className="flex min-w-0 flex-col">
            <Heading level="h1">Email design</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Set the shared visual style used by transactional emails.
            </Text>
          </div>
        </div>
        <div className="flex items-center gap-x-2">
          {isDirty && (
            <Text
              size="small"
              leading="compact"
              aria-live="polite"
              className="text-ui-fg-subtle mr-1 flex items-center gap-x-1.5"
            >
              <span
                aria-hidden="true"
                className="bg-ui-tag-orange-icon rounded-full"
                style={{ width: 6, height: 6 }}
              />
              Unsaved changes
            </Text>
          )}
          <Button
            size="small"
            variant="secondary"
            onClick={() => leave(EMAIL_SETTINGS_PATH)}
          >
            Cancel
          </Button>
          <Button
            size="small"
            disabled={!isDirty || save.isPending}
            isLoading={save.isPending}
            onClick={saveChanges}
          >
            Save
          </Button>
        </div>
      </Container>

      {!draft || design.isPending ? (
        <Container>
          <Skeleton className="w-full" style={{ height: 480 }} />
        </Container>
      ) : (
        <div
          ref={setBody}
          className="flex flex-col gap-3 xl:flex-row"
          style={bodyHeight ? { height: bodyHeight } : undefined}
        >
          <Container
            className="shrink-0 overflow-y-auto p-0"
            style={
              bodyHeight
                ? { width: SETTINGS_CARD_WIDTH, maxWidth: '45%' }
                : undefined
            }
          >
            <DesignSettingsForm
              draft={draft}
              presets={presets}
              edited={edited}
              usage={usage}
              onThemeChange={setThemeValue}
              onPresetChange={choosePreset}
              onResetToPreset={resetToPreset}
              onEditSection={(section) =>
                leave(`${EMAIL_SETTINGS_PATH}/design/${section}`)
              }
            />
          </Container>
          <Container
            className="flex min-w-0 flex-1 flex-col p-0"
            style={bodyHeight ? undefined : { height: 720 }}
          >
            <DesignPreview draft={draft} className="min-h-0 flex-1" />
          </Container>
        </div>
      )}
    </div>
  );
};

export default DesignPage;
