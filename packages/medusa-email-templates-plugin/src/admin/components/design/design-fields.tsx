import { Input, Label, Select, Text } from '@medusajs/ui';

type ColorFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export const ColorField = ({ id, label, value, onChange }: ColorFieldProps) => (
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
        className="p-1"
        style={{ width: 48, height: 32 }}
      />
      <Text size="small" className="text-ui-fg-subtle font-mono">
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

export const NumberField = ({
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
      <Text size="small" className="text-ui-fg-subtle w-8 shrink-0">
        {unit}
      </Text>
    </div>
  </div>
);

type SelectFieldProps = {
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
};

export const SelectField = ({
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
