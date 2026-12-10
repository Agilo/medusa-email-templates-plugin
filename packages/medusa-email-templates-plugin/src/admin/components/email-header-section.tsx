import { PaperPlane } from '@medusajs/icons';
import { Button, Container, Heading, Text, Tooltip } from '@medusajs/ui';
import { useState } from 'react';

import { useEmailProvider } from '../hooks/use-email-provider';
import { canSendTest } from './providers/transport-status';
import TestEmailDrawer from './providers/test-email-drawer';

/** Page header for Email settings, with a test send through the active provider. */
const EmailHeaderSection = () => {
  const { data: provider } = useEmailProvider();
  const [testing, setTesting] = useState(false);

  const active =
    provider?.transports.find((transport) => transport.selected) ?? null;
  const ready = active !== null && canSendTest(active);

  const button = (
    <Button
      size="small"
      variant="secondary"
      disabled={!ready}
      onClick={() => setTesting(true)}
    >
      <PaperPlane />
      Send test email
    </Button>
  );

  return (
    <Container className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-y-1">
        <Heading>Email</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Manage transactional email templates for registered Medusa events and
          choose the provider used to send them.
        </Text>
      </div>

      {ready ? (
        button
      ) : (
        <Tooltip content="Choose a provider that can send first.">
          {/* A disabled button gets no pointer events, so the tooltip needs a wrapper. */}
          <span tabIndex={0}>{button}</span>
        </Tooltip>
      )}

      {testing && active && (
        <TestEmailDrawer transport={active} onClose={() => setTesting(false)} />
      )}
    </Container>
  );
};

export default EmailHeaderSection;
