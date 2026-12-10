import {
  Alert,
  Button,
  Container,
  Heading,
  Skeleton,
  Text,
} from '@medusajs/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { useEmailDesignConfiguration } from '../../hooks/use-email-design-configuration';
import { useEmailTemplates } from '../../hooks/use-email-templates';
import { getApiErrorMessage } from '../../lib/api-error';
import {
  countSharedSections,
  formatTemplateCount,
} from '../../lib/shared-section-usage';
import { fontLabel } from './design-utils';

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-x-3 px-6 py-4">
    <Text size="small" leading="compact" weight="plus">
      {label}
    </Text>
    <Text size="small" leading="compact" className="text-ui-fg-subtle" asChild>
      <div>{children}</div>
    </Text>
  </div>
);

/** A read-only summary of the shared email design, linking to its editor. */
const DesignSummarySection = () => {
  const design = useEmailDesignConfiguration();
  const templates = useEmailTemplates();

  const header = (
    <div className="flex items-center justify-between gap-x-3 px-6 py-4">
      <div className="flex flex-col gap-y-1">
        <Heading level="h2">Design</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Shared look for every template.
        </Text>
      </div>
      <Button size="small" variant="secondary" asChild>
        <Link to="/settings/email/design">Edit</Link>
      </Button>
    </div>
  );

  if (design.isError) {
    return (
      <Container className="divide-y p-0">
        {header}
        <div className="px-6 py-4">
          <Alert variant="error">{getApiErrorMessage(design.error)}</Alert>
        </div>
      </Container>
    );
  }

  if (design.isPending) {
    return (
      <Container className="divide-y p-0">
        {header}
        <div className="px-6 py-4">
          <Skeleton className="h-8 w-full" />
        </div>
      </Container>
    );
  }

  const { configuration, presets } = design.data;
  const theme = configuration.theme_options;
  const preset = presets.find((it) => it.id === configuration.active_preset);
  const usage = templates.data
    ? countSharedSections(templates.data.templates)
    : null;
  const swatches = [
    { label: 'Page background', color: theme.pageBackground },
    { label: 'Content background', color: theme.cardBackground },
    { label: 'Text', color: theme.textColor },
    { label: 'Accent', color: theme.accentColor },
  ];

  return (
    <Container className="divide-y p-0">
      {header}
      <Row label="Preset">{preset?.name ?? configuration.active_preset}</Row>
      <Row label="Colors">
        <span className="flex items-center gap-x-1">
          {swatches.map((swatch) => (
            <span
              key={swatch.label}
              role="img"
              aria-label={`${swatch.label} ${swatch.color.toUpperCase()}`}
              title={`${swatch.label} ${swatch.color.toUpperCase()}`}
              className="shadow-borders-base rounded"
              style={{ width: 16, height: 16, background: swatch.color }}
            />
          ))}
        </span>
      </Row>
      <Row label="Font">
        {fontLabel(theme.fontFamily)}, {theme.bodyFontSize}px
      </Row>
      <Row label="Shared header">
        {usage ? formatTemplateCount(usage.header) : '-'}
      </Row>
      <Row label="Shared footer">
        {usage ? formatTemplateCount(usage.footer) : '-'}
      </Row>
    </Container>
  );
};

export default DesignSummarySection;
