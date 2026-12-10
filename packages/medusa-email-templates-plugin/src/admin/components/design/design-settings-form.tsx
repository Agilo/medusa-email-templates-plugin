import {
  Button as ButtonIcon,
  GridLayout,
  Swatch,
  Typography,
} from '@medusajs/icons';
import { Button, Text } from '@medusajs/ui';
import { useState } from 'react';

import type {
  EmailDesignConfiguration,
  EmailDesignPreset,
  EmailDesignThemeOptions,
} from '../../lib/types';
import {
  formatTemplateCount,
  type SharedSectionUsage,
} from '../../lib/shared-section-usage';
import DesignAccordion from './design-accordion';
import { ColorField, NumberField, SelectField } from './design-fields';
import DesignPresetPicker from './design-preset-picker';
import { FONT_OPTIONS } from './design-utils';

const WEIGHT_OPTIONS = [
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semibold' },
  { value: '700', label: 'Bold' },
] as const;

const LINE_HEIGHT_OPTIONS = [
  { value: '1.2', label: 'Compact (1.2)' },
  { value: '1.4', label: 'Tight (1.4)' },
  { value: '1.5', label: 'Normal (1.5)' },
  { value: '1.6', label: 'Relaxed (1.6)' },
  { value: '1.8', label: 'Loose (1.8)' },
  { value: '2', label: 'Open (2.0)' },
] as const;

type SectionId = 'colors' | 'type' | 'layout' | 'buttons';

type DesignSettingsFormProps = {
  draft: EmailDesignConfiguration;
  presets: EmailDesignPreset[];
  edited: boolean;
  usage: SharedSectionUsage | null;
  onThemeChange: <K extends keyof EmailDesignThemeOptions>(
    key: K,
    value: EmailDesignThemeOptions[K],
  ) => void;
  onPresetChange: (presetId: string) => void;
  onResetToPreset: () => void;
  onEditSection: (section: 'header' | 'footer') => void;
};

const DesignSettingsForm = ({
  draft,
  presets,
  edited,
  usage,
  onThemeChange: set,
  onPresetChange,
  onResetToPreset,
  onEditSection,
}: DesignSettingsFormProps) => {
  const [open, setOpen] = useState<Record<SectionId, boolean>>({
    colors: true,
    type: false,
    layout: false,
    buttons: false,
  });
  const toggle = (id: SectionId) => () =>
    setOpen((current) => ({ ...current, [id]: !current[id] }));
  const theme = draft.theme_options;

  return (
    <div className="divide-y">
      <DesignPresetPicker
        presets={presets}
        value={draft.active_preset}
        edited={edited}
        onChange={onPresetChange}
        onReset={onResetToPreset}
      />

      <DesignAccordion
        id="colors"
        title="Colors"
        icon={<Swatch />}
        open={open.colors}
        onToggle={toggle('colors')}
      >
        <ColorField
          id="design-page-background"
          label="Page background"
          value={theme.pageBackground}
          onChange={(value) => set('pageBackground', value)}
        />
        <ColorField
          id="design-content-background"
          label="Content background"
          value={theme.cardBackground}
          onChange={(value) => set('cardBackground', value)}
        />
        <ColorField
          id="design-text-color"
          label="Text"
          value={theme.textColor}
          onChange={(value) => set('textColor', value)}
        />
        <ColorField
          id="design-muted-color"
          label="Muted text"
          value={theme.mutedColor}
          onChange={(value) => set('mutedColor', value)}
        />
        <ColorField
          id="design-accent-color"
          label="Accent"
          value={theme.accentColor}
          onChange={(value) => set('accentColor', value)}
        />
        <ColorField
          id="design-border-color"
          label="Borders"
          value={theme.borderColor}
          onChange={(value) => set('borderColor', value)}
        />
      </DesignAccordion>

      <DesignAccordion
        id="type"
        title="Typography"
        icon={<Typography />}
        open={open.type}
        onToggle={toggle('type')}
      >
        <div style={{ gridColumn: '1 / -1' }}>
          <SelectField
            id="design-font-family"
            label="Font family"
            value={theme.fontFamily}
            options={FONT_OPTIONS}
            onChange={(value) => set('fontFamily', value)}
          />
        </div>
        <NumberField
          id="design-heading-size"
          label="Heading size"
          value={theme.headingFontSize}
          min={16}
          max={40}
          onChange={(value) => set('headingFontSize', value)}
        />
        <SelectField
          id="design-heading-weight"
          label="Heading weight"
          value={String(theme.headingFontWeight)}
          options={WEIGHT_OPTIONS}
          onChange={(value) =>
            set(
              'headingFontWeight',
              Number(value) as EmailDesignThemeOptions['headingFontWeight'],
            )
          }
        />
        <NumberField
          id="design-body-size"
          label="Body size"
          value={theme.bodyFontSize}
          min={12}
          max={24}
          onChange={(value) => set('bodyFontSize', value)}
        />
        <SelectField
          id="design-body-weight"
          label="Body weight"
          value={String(theme.bodyFontWeight)}
          options={WEIGHT_OPTIONS}
          onChange={(value) =>
            set(
              'bodyFontWeight',
              Number(value) as EmailDesignThemeOptions['bodyFontWeight'],
            )
          }
        />
        <SelectField
          id="design-line-height"
          label="Line height"
          value={String(theme.lineHeight)}
          options={LINE_HEIGHT_OPTIONS}
          onChange={(value) => set('lineHeight', Number(value))}
        />
      </DesignAccordion>

      <DesignAccordion
        id="layout"
        title="Layout and spacing"
        icon={<GridLayout />}
        open={open.layout}
        onToggle={toggle('layout')}
      >
        <NumberField
          id="design-content-width"
          label="Content width"
          value={theme.cardWidth}
          min={320}
          max={800}
          onChange={(value) => set('cardWidth', value)}
        />
        <NumberField
          id="design-content-radius"
          label="Content radius"
          value={theme.cardRadius}
          min={0}
          max={48}
          onChange={(value) => set('cardRadius', value)}
        />
        <NumberField
          id="design-page-gutter"
          label="Page gutter"
          value={theme.pageGutter}
          min={0}
          max={64}
          onChange={(value) => set('pageGutter', value)}
        />
        <NumberField
          id="design-content-padding"
          label="Content padding"
          value={theme.cardPadding}
          min={0}
          max={96}
          onChange={(value) => set('cardPadding', value)}
        />
        <NumberField
          id="design-section-spacing"
          label="Section spacing"
          value={theme.sectionSpacing}
          min={0}
          max={64}
          onChange={(value) => set('sectionSpacing', value)}
        />
        <NumberField
          id="design-paragraph-spacing"
          label="Paragraph spacing"
          value={theme.paragraphSpacing}
          min={0}
          max={40}
          onChange={(value) => set('paragraphSpacing', value)}
        />
      </DesignAccordion>

      <DesignAccordion
        id="buttons"
        title="Buttons, links and dividers"
        icon={<ButtonIcon />}
        open={open.buttons}
        onToggle={toggle('buttons')}
      >
        <SelectField
          id="design-button-style"
          label="Button style"
          value={theme.buttonStyle}
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'outline', label: 'Outline' },
            { value: 'text', label: 'Text' },
          ]}
          onChange={(value) =>
            set('buttonStyle', value as EmailDesignThemeOptions['buttonStyle'])
          }
        />
        {theme.buttonStyle !== 'text' ? (
          <NumberField
            id="design-button-radius"
            label="Button radius"
            value={theme.buttonRadius}
            min={0}
            max={24}
            onChange={(value) => set('buttonRadius', value)}
          />
        ) : (
          <div aria-hidden="true" />
        )}
        {theme.buttonStyle === 'solid' ? (
          <>
            <ColorField
              id="design-button-background"
              label="Button background"
              value={theme.buttonBackground}
              onChange={(value) => set('buttonBackground', value)}
            />
            <ColorField
              id="design-button-text"
              label="Button text"
              value={theme.buttonTextColor}
              onChange={(value) => set('buttonTextColor', value)}
            />
          </>
        ) : (
          <Text
            size="small"
            leading="compact"
            className="text-ui-fg-subtle"
            style={{ gridColumn: '1 / -1' }}
          >
            {theme.buttonStyle === 'outline' ? 'Outline' : 'Text'} buttons use
            the Accent color.
          </Text>
        )}
        <SelectField
          id="design-link-style"
          label="Link style"
          value={theme.linkStyle}
          options={[
            { value: 'underline', label: 'Underlined' },
            { value: 'clean', label: 'No underline' },
          ]}
          onChange={(value) =>
            set('linkStyle', value as EmailDesignThemeOptions['linkStyle'])
          }
        />
        <div aria-hidden="true" />
        <SelectField
          id="design-divider-style"
          label="Divider style"
          value={theme.dividerStyle}
          options={[
            { value: 'solid', label: 'Solid' },
            { value: 'dashed', label: 'Dashed' },
            { value: 'dotted', label: 'Dotted' },
            { value: 'none', label: 'Hidden' },
          ]}
          onChange={(value) =>
            set(
              'dividerStyle',
              value as EmailDesignThemeOptions['dividerStyle'],
            )
          }
        />
        {theme.dividerStyle !== 'none' && (
          <>
            <NumberField
              id="design-divider-thickness"
              label="Divider thickness"
              value={theme.dividerThickness}
              min={1}
              max={4}
              onChange={(value) => set('dividerThickness', value)}
            />
            <ColorField
              id="design-divider-color"
              label="Divider color"
              value={theme.dividerColor}
              onChange={(value) => set('dividerColor', value)}
            />
          </>
        )}
      </DesignAccordion>

      <section className="flex flex-col gap-y-4 px-6 pb-6 pt-4">
        <div className="flex flex-col gap-y-1">
          <Text size="small" leading="compact" weight="plus">
            Shared content
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Reusable header and footer, inherited by templates set to Shared.
          </Text>
        </div>
        {(['header', 'footer'] as const).map((section) => (
          <div
            key={section}
            className="flex items-center justify-between gap-x-2"
          >
            <div className="flex flex-col">
              <Text size="small" leading="compact" weight="plus">
                {section === 'header' ? 'Header' : 'Footer'}
              </Text>
              {usage && (
                <Text
                  size="small"
                  leading="compact"
                  className="text-ui-fg-subtle"
                >
                  Used by {formatTemplateCount(usage[section])}
                </Text>
              )}
            </div>
            <Button
              size="small"
              variant="secondary"
              onClick={() => onEditSection(section)}
            >
              Edit {section}
            </Button>
          </div>
        ))}
      </section>
    </div>
  );
};

export default DesignSettingsForm;
