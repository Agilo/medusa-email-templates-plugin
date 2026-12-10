import type { EmailProviderTransportState } from '../../lib/types';

export type TransportStatusColor = 'green' | 'red' | 'blue' | 'orange' | 'grey';

export type TransportStatus = {
  color: TransportStatusColor;
  label: string;
};

export const LOCAL_PREVIEW_TRANSPORT_ID = 'local-preview';

export const isConfigured = (transport: EmailProviderTransportState): boolean =>
  transport.credential !== null ||
  transport.credential_sources.includes('managed');

/** A test send only makes sense through a transport that could deliver it. */
export const canSendTest = (transport: EmailProviderTransportState): boolean =>
  isConfigured(transport) && transport.available;

export const statusFor = (
  transport: EmailProviderTransportState,
): TransportStatus => {
  if (!isConfigured(transport)) {
    return { color: 'orange', label: 'Not configured' };
  }

  if (!transport.available) {
    return transport.selected
      ? { color: 'red', label: 'Cannot send' }
      : { color: 'grey', label: 'Unavailable' };
  }

  return transport.selected
    ? { color: 'green', label: 'Active' }
    : { color: 'blue', label: 'Available' };
};

export const fromAddress = (
  transport: EmailProviderTransportState,
): string | null =>
  typeof transport.config.from_address === 'string' &&
  transport.config.from_address
    ? transport.config.from_address
    : null;

export const credentialSummary = (
  transport: EmailProviderTransportState,
): string | null => {
  const credential = transport.credential;

  if (!credential) {
    return null;
  }

  switch (credential.source) {
    case 'environment':
      return credential.env_var_name ?? 'Environment variable';
    case 'encrypted_database':
      return 'Stored API key';
    case 'managed':
      return 'Managed by Medusa';
    default:
      return null;
  }
};
