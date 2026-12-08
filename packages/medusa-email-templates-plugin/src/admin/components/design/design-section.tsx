import {
  Alert,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Skeleton,
  Text,
  toast,
} from '@medusajs/ui';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { EMAIL_SAFE_FONT_OPTIONS } from '../../../lib/events/built-in/default-templates/design';
import {
  useEmailDesignConfiguration,
  useEmailDesignPreview,
  useSaveEmailDesignConfiguration,
} from '../../hooks/use-email-design-configuration';
import { getApiErrorMessage } from '../../lib/api-error';
import type {
  EmailDesignConfiguration,
  EmailDesignPreset,
  EmailDesignThemeOptions,
} from '../../lib/types';
import { applyEmailDesignToPreview } from './preview';

type ColorFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
};

const ColorField = ({ id, label, value, onChange }: ColorFieldProps) => (
  <div className="flex flex-col gap-y-2">
    <Label size="small" weight="plus" htmlFor={id}>
      {label}
    </Label>
    <div className="flex items-center gap-x-2">
      <Input
        id={id}
        type="color"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-9 w-12 p-1"
      />
      <Text size="small" className="font-mono text-ui-fg-subtle">
        {value.toUpperCase()}
      </Text>
    </div>
  </div>
);

type NumberFieldProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
};

const NumberField = ({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = 'px',
  onChange,
}: NumberFieldProps) => (
  <div className="flex flex-col gap-y-2">
    <Label size="small" weight="plus" htmlFor={id}>
      {label}
    </Label>
    <div className="flex items-center gap-x-2">
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          const next = Number(event.currentTarget.value);

          if (Number.isFinite(next) && next >= min && next <= max) {
            onChange(next);
          }
        }}
      />
      <Text size="small" className="w-8 shrink-0 text-ui-fg-subtle">
        {unit}
      </Text>
    </div>
  </div>
);

type SelectFieldProps = {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

const SelectField = ({
  id,
  label,
  value,
  options,
  onChange,
}: SelectFieldProps) => (
  <div className="flex flex-col gap-y-2">
    <Label size="small" weight="plus" htmlFor={id}>
      {label}
    </Label>
    <Select value={value} onValueChange={onChange}>
      <Select.Trigger id={id}>
        <Select.Value />
      </Select.Trigger>
      <Select.Content>
        {options.map((option) => (
          <Select.Item key={option.value} value={option.value}>
            {option.label}
          </Select.Item>
        ))}
      </Select.Content>
    </Select>
  </div>
);

const PREVIEW_TEMPLATES = [
  { key: 'order-placed', label: 'Order confirmation' },
  { key: 'password-reset-customer', label: 'Password reset' },
  { key: 'invite-created', label: 'Invitation' },
] as const;

const PresetPreview = ({ preset }: { preset: EmailDesignPreset }) => (
  <div className="bg-ui-bg-subtle border-ui-border-base rounded-lg border p-3">
    <div
      className="rounded-md border p-3"
      style={{
        backgroundColor: preset.theme_options.cardBackground,
        borderColor: preset.theme_options.borderColor,
        borderRadius: preset.theme_options.cardRadius,
        color: preset.theme_options.textColor,
        fontFamily: preset.theme_options.fontFamily,
        minHeight: 112,
      }}
    >
      <div className="mb-2 flex items-center gap-x-1">
        {[
          preset.theme_options.pageBackground,
          preset.theme_options.accentColor,
          preset.theme_options.borderColor,
        ].map((color) => (
          <span
            key={color}
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: color }}
          />
        ))}
      </div>
      <Text size="small" weight="plus">
        {preset.preview.heading}
      </Text>
      <Text size="xsmall" className="mt-1 text-ui-fg-subtle">
        {preset.preview.body}
      </Text>
      <Text
        size="xsmall"
        className="mt-2 inline-flex rounded px-2 py-1"
        style={{
          backgroundColor:
            preset.theme_options.buttonStyle === 'solid'
              ? preset.theme_options.buttonBackground
              : 'transparent',
          border:
            preset.theme_options.buttonStyle === 'outline'
              ? `1px solid ${preset.theme_options.accentColor}`
              : undefined,
          borderRadius: preset.theme_options.buttonRadius,
          color:
            preset.theme_options.buttonStyle === 'solid'
              ? preset.theme_options.buttonTextColor
              : preset.theme_options.accentColor,
        }}
      >
        {preset.preview.button}
      </Text>
    </div>
  </div>
);

const SectionTitle = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => (
  <div className="flex flex-col gap-y-1">
    <Text size="small" leading="compact" weight="plus">
      {title}
    </Text>
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {description}
    </Text>
  </div>
);

const DesignSection = () => {
  const navigate = useNavigate();
  const design = useEmailDesignConfiguration();
  const save = useSaveEmailDesignConfiguration();
  const [draft, setDraft] = useState<EmailDesignConfiguration | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<string>(
    PREVIEW_TEMPLATES[0].key,
  );
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  useEffect(() => {
    if (design.data && draft === null) {
      setDraft(design.data.configuration);
    }
  }, [design.data, draft]);

  const selectedPreset = useMemo(
    () =>
      design.data?.presets.find(
        (preset) => preset.id === draft?.active_preset,
      ) ?? null,
    [design.data?.presets, draft?.active_preset],
  );
  const preview = useEmailDesignPreview(previewTemplate);
  const previewHtml = useMemo(() => {
    if (!preview.data?.preview.html || !draft) {
      return '';
    }

    return applyEmailDesignToPreview(
      preview.data.preview.html,
      draft.theme_options,
    );
  }, [draft, preview.data?.preview.html]);

  if (design.isError) {
    return (
      <Container>
        <Alert variant="error">{getApiErrorMessage(design.error)}</Alert>
      </Container>
    );
  }

  if (design.isPending || !draft) {
    return (
      <Container className="flex flex-col gap-y-4">
        <Heading level="h2">Design</Heading>
        <Skeleton className="h-80 w-full" />
      </Container>
    );
  }

  const configuration = design.data.configuration;
  const isDirty =
    draft.active_preset !== configuration.active_preset ||
    JSON.stringify(draft.theme_options) !==
      JSON.stringify(configuration.theme_options);
  const setThemeValue = <K extends keyof EmailDesignThemeOptions>(
    key: K,
    value: EmailDesignThemeOptions[K],
  ) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            theme_options: { ...current.theme_options, [key]: value },
          }
        : current,
    );
  };

  const choosePreset = (presetId: string) => {
    const preset = design.data.presets.find(
      (candidate) => candidate.id === presetId,
    );

    if (!preset) {
      return;
    }

    setDraft((current) =>
      current
        ? {
            ...current,
            active_preset: preset.id,
            theme_options: { ...preset.theme_options },
            header_content:
              current.header_content ?? preset.header_content ?? null,
            footer_content:
              current.footer_content ?? preset.footer_content ?? null,
          }
        : current,
    );
  };

  const saveChanges = () => {
    save.mutate(
      {
        active_preset: draft.active_preset,
        theme_options: draft.theme_options,
      },
      {
        onSuccess: (result) => {
          setDraft(result.configuration);
          toast.success('Design settings saved');
        },
        onError: (error: unknown) => toast.error(getApiErrorMessage(error)),
      },
    );
  };

  const resetToPreset = () => {
    if (!selectedPreset) {
      return;
    }

    setDraft((current) =>
      current
        ? {
            ...current,
            theme_options: { ...selectedPreset.theme_options },
          }
        : current,
    );
  };

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Design</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Set the shared visual style used by transactional emails.
          </Text>
        </div>
        <div className="flex items-center gap-x-3">
          <Text size="xsmall" className="text-ui-fg-subtle">
            {isDirty ? 'Unsaved changes' : 'All changes saved'}
          </Text>
          <Button
            size="small"
            variant="secondary"
            disabled={!selectedPreset || save.isPending}
            onClick={resetToPreset}
          >
            Reset to preset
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

      <Container className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-y-1">
          <Text size="small" weight="plus">
            Shared email content
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            Edit a reusable header and footer with the active design theme.
          </Text>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="small"
            onClick={() => navigate('/settings/email/design/header')}
          >
            Edit header
          </Button>
          <Button
            variant="secondary"
            size="small"
            onClick={() => navigate('/settings/email/design/footer')}
          >
            Edit footer
          </Button>
        </div>
      </Container>

      <div className="grid items-start gap-3 lg:grid-cols-5">
        <div className="flex flex-col gap-y-3 lg:col-span-2">
          <Container className="flex flex-col gap-y-4">
            <SectionTitle
              title="Starting design"
              description="Choose a preset, then adjust the settings below."
            />
            <Select value={draft.active_preset} onValueChange={choosePreset}>
              <Select.Trigger id="email-design-preset">
                <Select.Value placeholder="Choose a preset" />
              </Select.Trigger>
              <Select.Content>
                {design.data.presets.map((preset) => (
                  <Select.Item key={preset.id} value={preset.id}>
                    {preset.name}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
            {selectedPreset && <PresetPreview preset={selectedPreset} />}
          </Container>

          <Container className="flex flex-col gap-y-5">
            <SectionTitle
              title="Colors"
              description="Use email-safe solid colors for the page and content."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorField
                id="design-page-background"
                label="Page background"
                value={draft.theme_options.pageBackground}
                onChange={(value) => setThemeValue('pageBackground', value)}
              />
              <ColorField
                id="design-content-background"
                label="Content background"
                value={draft.theme_options.cardBackground}
                onChange={(value) => setThemeValue('cardBackground', value)}
              />
              <ColorField
                id="design-text-color"
                label="Text"
                value={draft.theme_options.textColor}
                onChange={(value) => setThemeValue('textColor', value)}
              />
              <ColorField
                id="design-muted-color"
                label="Muted text"
                value={draft.theme_options.mutedColor}
                onChange={(value) => setThemeValue('mutedColor', value)}
              />
              <ColorField
                id="design-accent-color"
                label="Accent"
                value={draft.theme_options.accentColor}
                onChange={(value) => setThemeValue('accentColor', value)}
              />
              <ColorField
                id="design-border-color"
                label="Borders"
                value={draft.theme_options.borderColor}
                onChange={(value) => setThemeValue('borderColor', value)}
              />
            </div>
          </Container>

          <Container className="flex flex-col gap-y-5">
            <SectionTitle
              title="Typography"
              description="Choose a font available across common email clients."
            />
            <SelectField
              id="design-font-family"
              label="Font family"
              value={draft.theme_options.fontFamily}
              options={EMAIL_SAFE_FONT_OPTIONS.map(({ label, value }) => ({
                label,
                value,
              }))}
              onChange={(value) => setThemeValue('fontFamily', value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                id="design-heading-size"
                label="Heading size"
                value={draft.theme_options.headingFontSize}
                min={16}
                max={40}
                onChange={(value) => setThemeValue('headingFontSize', value)}
              />
              <NumberField
                id="design-body-size"
                label="Body size"
                value={draft.theme_options.bodyFontSize}
                min={12}
                max={24}
                onChange={(value) => setThemeValue('bodyFontSize', value)}
              />
              <SelectField
                id="design-heading-weight"
                label="Heading weight"
                value={String(draft.theme_options.headingFontWeight)}
                options={[
                  { value: '400', label: 'Regular' },
                  { value: '500', label: 'Medium' },
                  { value: '600', label: 'Semibold' },
                  { value: '700', label: 'Bold' },
                ]}
                onChange={(value) =>
                  setThemeValue(
                    'headingFontWeight',
                    Number(
                      value,
                    ) as EmailDesignThemeOptions['headingFontWeight'],
                  )
                }
              />
              <SelectField
                id="design-body-weight"
                label="Body weight"
                value={String(draft.theme_options.bodyFontWeight)}
                options={[
                  { value: '400', label: 'Regular' },
                  { value: '500', label: 'Medium' },
                  { value: '600', label: 'Semibold' },
                  { value: '700', label: 'Bold' },
                ]}
                onChange={(value) =>
                  setThemeValue(
                    'bodyFontWeight',
                    Number(value) as EmailDesignThemeOptions['bodyFontWeight'],
                  )
                }
              />
              <SelectField
                id="design-line-height"
                label="Line height"
                value={String(draft.theme_options.lineHeight)}
                options={[
                  { value: '1.2', label: 'Compact (1.2)' },
                  { value: '1.4', label: 'Tight (1.4)' },
                  { value: '1.5', label: 'Normal (1.5)' },
                  { value: '1.6', label: 'Relaxed (1.6)' },
                  { value: '1.8', label: 'Loose (1.8)' },
                  { value: '2', label: 'Open (2.0)' },
                ]}
                onChange={(value) => setThemeValue('lineHeight', Number(value))}
              />
            </div>
          </Container>

          <Container className="flex flex-col gap-y-5">
            <SectionTitle
              title="Layout and spacing"
              description="Control the email card width and the space between content."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                id="design-content-width"
                label="Content width"
                value={draft.theme_options.cardWidth}
                min={320}
                max={800}
                onChange={(value) => setThemeValue('cardWidth', value)}
              />
              <NumberField
                id="design-content-padding"
                label="Content padding"
                value={draft.theme_options.cardPadding}
                min={0}
                max={96}
                onChange={(value) => setThemeValue('cardPadding', value)}
              />
              <NumberField
                id="design-page-gutter"
                label="Page gutter"
                value={draft.theme_options.pageGutter}
                min={0}
                max={64}
                onChange={(value) => setThemeValue('pageGutter', value)}
              />
              <NumberField
                id="design-container-radius"
                label="Container radius"
                value={draft.theme_options.cardRadius}
                min={0}
                max={48}
                onChange={(value) => setThemeValue('cardRadius', value)}
              />
              <NumberField
                id="design-section-spacing"
                label="Section spacing"
                value={draft.theme_options.sectionSpacing}
                min={0}
                max={64}
                onChange={(value) => setThemeValue('sectionSpacing', value)}
              />
              <NumberField
                id="design-paragraph-spacing"
                label="Paragraph spacing"
                value={draft.theme_options.paragraphSpacing}
                min={0}
                max={40}
                onChange={(value) => setThemeValue('paragraphSpacing', value)}
              />
            </div>
          </Container>

          <Container className="flex flex-col gap-y-5">
            <SectionTitle
              title="Buttons, links and dividers"
              description="Choose from a small set of email-friendly styles."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorField
                id="design-button-background"
                label="Button background"
                value={draft.theme_options.buttonBackground}
                onChange={(value) => setThemeValue('buttonBackground', value)}
              />
              <ColorField
                id="design-button-text"
                label="Button text"
                value={draft.theme_options.buttonTextColor}
                onChange={(value) => setThemeValue('buttonTextColor', value)}
              />
              <ColorField
                id="design-divider-color"
                label="Divider color"
                value={draft.theme_options.dividerColor}
                onChange={(value) => setThemeValue('dividerColor', value)}
              />
              <SelectField
                id="design-button-style"
                label="Button style"
                value={draft.theme_options.buttonStyle}
                options={[
                  { value: 'solid', label: 'Solid' },
                  { value: 'outline', label: 'Outline' },
                  { value: 'text', label: 'Text' },
                ]}
                onChange={(value) =>
                  setThemeValue(
                    'buttonStyle',
                    value as EmailDesignThemeOptions['buttonStyle'],
                  )
                }
              />
              <NumberField
                id="design-button-radius"
                label="Button radius"
                value={draft.theme_options.buttonRadius}
                min={0}
                max={24}
                onChange={(value) => setThemeValue('buttonRadius', value)}
              />
              <SelectField
                id="design-link-style"
                label="Link style"
                value={draft.theme_options.linkStyle}
                options={[
                  { value: 'underline', label: 'Underlined' },
                  { value: 'clean', label: 'No underline' },
                ]}
                onChange={(value) =>
                  setThemeValue(
                    'linkStyle',
                    value as EmailDesignThemeOptions['linkStyle'],
                  )
                }
              />
              <SelectField
                id="design-divider-style"
                label="Divider style"
                value={draft.theme_options.dividerStyle}
                options={[
                  { value: 'solid', label: 'Solid' },
                  { value: 'dashed', label: 'Dashed' },
                  { value: 'dotted', label: 'Dotted' },
                  { value: 'none', label: 'Hidden' },
                ]}
                onChange={(value) =>
                  setThemeValue(
                    'dividerStyle',
                    value as EmailDesignThemeOptions['dividerStyle'],
                  )
                }
              />
              <NumberField
                id="design-divider-thickness"
                label="Divider thickness"
                value={draft.theme_options.dividerThickness}
                min={1}
                max={4}
                onChange={(value) => setThemeValue('dividerThickness', value)}
              />
            </div>
          </Container>
        </div>

        <Container className="flex min-w-0 flex-col gap-y-4 lg:col-span-3 lg:sticky lg:top-4 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-y-1">
              <Heading level="h2">Live preview</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                Previewing the selected built-in email with example values.
              </Text>
            </div>
            <div className="flex items-center gap-x-2">
              <Button
                size="small"
                variant={viewport === 'desktop' ? 'primary' : 'secondary'}
                onClick={() => setViewport('desktop')}
              >
                Desktop
              </Button>
              <Button
                size="small"
                variant={viewport === 'mobile' ? 'primary' : 'secondary'}
                onClick={() => setViewport('mobile')}
              >
                Mobile
              </Button>
            </div>
          </div>

          <Select value={previewTemplate} onValueChange={setPreviewTemplate}>
            <Select.Trigger id="design-preview-template">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {PREVIEW_TEMPLATES.map((template) => (
                <Select.Item key={template.key} value={template.key}>
                  {template.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>

          {preview.isPending && <Skeleton className="h-[620px] w-full" />}
          {preview.isError && (
            <Alert variant="error">{getApiErrorMessage(preview.error)}</Alert>
          )}
          {previewHtml && (
            <div
              className={`mx-auto w-full overflow-hidden rounded-lg ${
                viewport === 'mobile' ? 'max-w-[390px]' : 'max-w-[900px]'
              }`}
            >
              <iframe
                title={`${previewTemplate} email live preview`}
                srcDoc={previewHtml}
                sandbox=""
                className={`bg-ui-bg-base border-ui-border-base w-full rounded-lg border ${
                  viewport === 'mobile' ? 'h-[720px]' : 'h-[720px]'
                }`}
              />
            </div>
          )}
        </Container>
      </div>
    </div>
  );
};

export default DesignSection;
