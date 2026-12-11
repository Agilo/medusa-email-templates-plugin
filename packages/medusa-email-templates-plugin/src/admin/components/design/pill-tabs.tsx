import { clx } from '@medusajs/ui';

type PillTabsProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

/** Small rounded tabs, as for Desktop/Mobile or Edit/Preview. */
const PillTabs = <T extends string>({
  label,
  value,
  options,
  onChange,
}: PillTabsProps<T>) => (
  <div role="tablist" aria-label={label} className="flex items-center gap-x-1">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="tab"
        aria-selected={value === option.value}
        onClick={() => onChange(option.value)}
        className={clx(
          'txt-compact-small-plus rounded-full px-3 py-1 outline-none focus-visible:shadow-borders-focus',
          value === option.value
            ? 'bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest'
            : 'text-ui-fg-subtle hover:bg-ui-bg-base-hover',
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default PillTabs;
