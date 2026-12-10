import { ChevronDownMini } from '@medusajs/icons';
import { Text } from '@medusajs/ui';
import type { ReactNode } from 'react';

type DesignAccordionProps = {
  id: string;
  title: string;
  icon: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

/** One collapsible group of design settings. */
const DesignAccordion = ({
  id,
  title,
  icon,
  open,
  onToggle,
  children,
}: DesignAccordionProps) => {
  const panelId = `email-design-panel-${id}`;

  return (
    <section>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="hover:bg-ui-bg-base-hover flex w-full items-center justify-between gap-x-3 px-6 py-4 text-left outline-none focus-visible:shadow-borders-focus"
        >
          <span className="flex min-w-0 items-center gap-x-2">
            <span className="text-ui-fg-subtle flex shrink-0">{icon}</span>
            <Text size="base" leading="compact" weight="plus" asChild>
              <span>{title}</span>
            </Text>
          </span>
          <ChevronDownMini
            aria-hidden="true"
            className="text-ui-fg-subtle shrink-0 transition-transform"
            style={{ transform: open ? 'rotate(180deg)' : undefined }}
          />
        </button>
      </h2>
      {open && (
        <div id={panelId} className="grid grid-cols-2 gap-4 px-6 pb-6 pt-1">
          {children}
        </div>
      )}
    </section>
  );
};

export default DesignAccordion;
