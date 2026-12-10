import {
  Check,
  EllipsisHorizontal,
  PaperPlane,
  PencilSquare,
} from '@medusajs/icons';
import {
  Alert,
  Container,
  DropdownMenu,
  Heading,
  IconButton,
  Skeleton,
  StatusBadge,
  Text,
  toast,
} from '@medusajs/ui';
import { useState } from 'react';

import {
  useEmailProvider,
  useSaveEmailProvider,
} from '../../hooks/use-email-provider';
import { getApiErrorMessage } from '../../lib/api-error';
import type { EmailProviderTransportState } from '../../lib/types';
import TestEmailDrawer from './test-email-drawer';
import TransportDrawer from './provider-drawer';
import {
  canSendTest,
  credentialSummary,
  fromAddress,
  isConfigured,
  LOCAL_PREVIEW_TRANSPORT_ID,
  statusFor,
} from './transport-status';

type ProviderActionsProps = {
  transport: EmailProviderTransportState;
  onUse: () => void;
  onEdit: () => void;
  onTest: () => void;
};

const ProviderActions = ({
  transport,
  onUse,
  onEdit,
  onTest,
}: ProviderActionsProps) => {
  const canUse = !transport.selected && transport.available;
  const canEdit = transport.id !== LOCAL_PREVIEW_TRANSPORT_ID;
  const canTest = canSendTest(transport);

  if (!canUse && !canEdit && !canTest) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <IconButton
          size="small"
          variant="transparent"
          aria-label={`${transport.label} actions`}
        >
          <EllipsisHorizontal />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        {canUse && (
          <>
            <DropdownMenu.Item className="gap-x-2" onClick={onUse}>
              <Check className="text-ui-fg-subtle" />
              Use
            </DropdownMenu.Item>
            {(canEdit || canTest) && <DropdownMenu.Separator />}
          </>
        )}
        {canEdit && (
          <DropdownMenu.Item className="gap-x-2" onClick={onEdit}>
            <PencilSquare className="text-ui-fg-subtle" />
            {isConfigured(transport) ? 'Edit' : 'Configure'}
          </DropdownMenu.Item>
        )}
        {canTest && (
          <DropdownMenu.Item className="gap-x-2" onClick={onTest}>
            <PaperPlane className="text-ui-fg-subtle" />
            Send test
          </DropdownMenu.Item>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
};

const SectionHeading = () => (
  <div className="flex flex-col gap-y-1 px-6 py-4">
    <Heading level="h2">Provider</Heading>
    <Text size="small" className="text-ui-fg-subtle">
      Only one provider sends at a time.
    </Text>
  </div>
);

const ProvidersSection = () => {
  const { data: provider, isPending, isError, error } = useEmailProvider();
  const saveProvider = useSaveEmailProvider();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  if (isError) {
    return (
      <Container className="divide-y p-0">
        <SectionHeading />
        <div className="px-6 py-4">
          <Alert variant="error">{getApiErrorMessage(error)}</Alert>
        </div>
      </Container>
    );
  }

  if (isPending || !provider) {
    return (
      <Container className="divide-y p-0">
        <SectionHeading />
        <div className="px-6 py-4">
          <Skeleton className="h-8 w-full" />
        </div>
      </Container>
    );
  }

  const transports = provider.transports;
  const active = transports.find((transport) => transport.selected) ?? null;
  const others = transports.filter((transport) => !transport.selected);
  const activeDetail = active
    ? [fromAddress(active), credentialSummary(active)].filter(
        (part): part is string => Boolean(part),
      )
    : [];
  const editing = transports.find((it) => it.id === editingId) ?? null;
  const testing = transports.find((it) => it.id === testingId) ?? null;

  const use = (transport: EmailProviderTransportState) =>
    saveProvider.mutate(
      { transport_id: transport.id, config: transport.config },
      {
        onSuccess: () => toast.success(`${transport.label} now sends email.`),
        onError: (mutationError: unknown) =>
          toast.error(getApiErrorMessage(mutationError)),
      },
    );

  const actionsFor = (transport: EmailProviderTransportState) => (
    <ProviderActions
      transport={transport}
      onUse={() => use(transport)}
      onEdit={() => setEditingId(transport.id)}
      onTest={() => setTestingId(transport.id)}
    />
  );

  return (
    <Container className="divide-y p-0">
      <SectionHeading />

      {active ? (
        <div
          role="group"
          aria-label={active.label}
          className="flex items-center gap-x-3 px-6 py-4"
        >
          <div
            aria-hidden="true"
            className="shadow-borders-base bg-ui-bg-base text-ui-fg-subtle flex size-8 shrink-0 items-center justify-center rounded-md"
          >
            <Text size="small" leading="compact" weight="plus">
              {active.label.charAt(0)}
            </Text>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <Text size="small" leading="compact" weight="plus">
              {active.label}
            </Text>
            <Text
              size="small"
              leading="compact"
              className="text-ui-fg-subtle truncate"
            >
              {active.available
                ? activeDetail.map((part, index) => (
                    <span key={part}>
                      {index > 0 && ' · '}
                      <span>{part}</span>
                    </span>
                  ))
                : active.unavailable_reason}
            </Text>
          </div>
          <StatusBadge color={statusFor(active).color}>
            {statusFor(active).label}
          </StatusBadge>
          {actionsFor(active)}
        </div>
      ) : (
        <div className="px-6 py-4">
          <Alert variant="warning">
            No provider sends email yet. Choose one below.
          </Alert>
        </div>
      )}

      {others.length > 0 && (
        <div className="pb-2">
          <Text
            size="xsmall"
            leading="compact"
            weight="plus"
            className="text-ui-fg-subtle px-6 pb-1 pt-3"
          >
            Other providers
          </Text>
          {others.map((transport) => {
            const status = statusFor(transport);

            return (
              <div
                key={transport.id}
                role="group"
                aria-label={transport.label}
                className="flex items-center justify-between gap-x-2 px-6 py-1"
              >
                <div className="flex min-w-0 flex-col">
                  <Text size="small" leading="compact" weight="plus">
                    {transport.label}
                  </Text>
                  {!transport.available && transport.unavailable_reason && (
                    <Text
                      size="xsmall"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      {transport.unavailable_reason}
                    </Text>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-x-1">
                  <StatusBadge color={status.color}>{status.label}</StatusBadge>
                  {actionsFor(transport)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <TransportDrawer
          key={editing.id}
          transport={editing}
          encryptionAvailable={provider.encryption_available}
          onClose={() => setEditingId(null)}
        />
      )}

      {testing && (
        <TestEmailDrawer
          key={`test-${testing.id}`}
          transport={testing}
          onClose={() => setTestingId(null)}
        />
      )}
    </Container>
  );
};

export default ProvidersSection;
