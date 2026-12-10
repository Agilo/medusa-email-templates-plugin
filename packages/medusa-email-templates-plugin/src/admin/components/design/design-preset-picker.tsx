import { ArrowUturnLeft } from '@medusajs/icons';
import { Button, clx, Label, RadioGroup, Text } from '@medusajs/ui';

import type { EmailDesignPreset } from '../../lib/types';

type PresetSwatchProps = { preset: EmailDesignPreset };

/** A miniature email: page, content card, heading, body line and button. */
const PresetSwatch = ({ preset }: PresetSwatchProps) => {
  const theme = preset.theme_options;

  return (
    <span
      aria-hidden="true"
      className="block"
      style={{
        height: 64,
        padding: 10,
        background: theme.pageBackground,
        borderRadius: '7px 7px 0 0',
      }}
    >
      <span
        className="block h-full"
        style={{
          padding: '7px 8px',
          background: theme.cardBackground,
          borderRadius: Math.min(theme.cardRadius, 10),
          boxShadow: '0 0 0 1px rgba(0,0,0,0.06)',
        }}
      >
        <span
          className="block"
          style={{
            height: 5,
            width: '55%',
            borderRadius: 3,
            background: theme.textColor,
          }}
        />
        <span
          className="block"
          style={{
            height: 4,
            width: '80%',
            marginTop: 5,
            borderRadius: 2,
            background: theme.mutedColor,
            opacity: 0.35,
          }}
        />
        <span
          className="block"
          style={{
            height: 8,
            width: '34%',
            marginTop: 6,
            borderRadius: 4,
            background:
              theme.buttonStyle === 'solid'
                ? theme.buttonBackground
                : theme.accentColor,
          }}
        />
      </span>
    </span>
  );
};

type DesignPresetPickerProps = {
  presets: EmailDesignPreset[];
  value: string;
  edited: boolean;
  onChange: (presetId: string) => void;
  onReset: () => void;
};

const DesignPresetPicker = ({
  presets,
  value,
  edited,
  onChange,
  onReset,
}: DesignPresetPickerProps) => {
  const selected = presets.find((preset) => preset.id === value);

  return (
    <fieldset className="flex flex-col gap-y-4 px-6 py-4">
      <legend className="sr-only">Preset</legend>
      <div className="flex flex-col gap-y-1" aria-hidden="true">
        <Text size="small" leading="compact" weight="plus">
          Preset
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Start from a preset, then adjust the values below.
        </Text>
      </div>

      <RadioGroup
        value={value}
        onValueChange={onChange}
        className="grid grid-cols-2 gap-2"
      >
        {presets.map((preset) => {
          const id = `email-design-preset-${preset.id}`;
          const isSelected = preset.id === value;

          return (
            <Label
              key={preset.id}
              htmlFor={id}
              className={clx(
                'bg-ui-bg-base block cursor-pointer overflow-hidden rounded-lg',
                isSelected
                  ? 'shadow-borders-interactive-with-active'
                  : 'shadow-borders-base',
              )}
            >
              <PresetSwatch preset={preset} />
              <span className="flex items-center gap-x-2 px-3 py-2">
                <RadioGroup.Item id={id} value={preset.id} />
                <Text size="small" leading="compact" weight="plus" asChild>
                  <span>{preset.name}</span>
                </Text>
              </span>
            </Label>
          );
        })}
      </RadioGroup>

      {edited && selected && (
        <div className="flex items-center justify-between gap-x-3">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Edited values differ from {selected.name}.
          </Text>
          <Button size="small" variant="secondary" onClick={onReset}>
            <ArrowUturnLeft />
            Reset to preset
          </Button>
        </div>
      )}
    </fieldset>
  );
};

export default DesignPresetPicker;
