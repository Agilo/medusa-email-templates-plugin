import { z } from '@medusajs/framework/zod';
import type { EmailsSendOptions } from '@mailchannels/sdk' with {
  'resolution-mode': 'import',
};

import {
  formatIssues,
  invalidDataError,
  providerNotReadyError,
  transportFailedError,
} from '../errors';
import { emailAddressSchema } from './address';
import type { EmailTransport, RenderedEmail } from './types';

export const MAILCHANNELS_TRANSPORT_ID = 'mailchannels';

export const mailChannelsConfigSchema = z.object({
  from_address: emailAddressSchema,
  reply_to: emailAddressSchema.optional(),
  dkim_selector: z.string().trim().optional(),
});

export type MailChannelsConfig = z.infer<typeof mailChannelsConfigSchema>;

const parseConfig = (config: unknown): MailChannelsConfig => {
  const result = mailChannelsConfigSchema.safeParse(config ?? {});
  if (!result.success) {
    throw invalidDataError(
      `Invalid MailChannels configuration: ${formatIssues(result.error.issues)}`,
    );
  }
  return result.data;
};

const recipient = (address: string) => {
  const match = address.trim().match(/^([^<>]*)<([^<>]+)>$/);
  if (!match) return { email: address.trim() };
  const name = match[1].trim();
  return { email: match[2].trim(), ...(name && { name }) };
};

const recipients = (value: unknown) => {
  const values = Array.isArray(value) ? value : [value];
  const addresses = values
    .filter((item): item is string => typeof item === 'string' && !!item.trim())
    .map(recipient);
  return addresses.length ? addresses : undefined;
};

export const buildMailChannelsPayload = (
  email: RenderedEmail,
  config: MailChannelsConfig,
): EmailsSendOptions => {
  const { subject, html, text } = email.content;
  const {
    cc,
    bcc,
    reply_to: replyOverride,
    headers,
  } = email.provider_data ?? {};
  const replyTo =
    recipients(replyOverride)?.[0] ??
    (config.reply_to ? recipient(config.reply_to) : undefined);
  const fields = {
    from: recipient(email.from ?? config.from_address),
    to: recipient(email.to),
    subject,
    transactional: true,
    ...(config.dkim_selector
      ? { dkim: { selector: config.dkim_selector } }
      : {}),
    cc: recipients(cc),
    bcc: recipients(bcc),
    replyTo,
    headers:
      headers && typeof headers === 'object' && !Array.isArray(headers)
        ? Object.fromEntries(
            Object.entries(headers).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === 'string',
            ),
          )
        : undefined,
    attachments: email.attachments?.map((attachment) => ({
      filename: attachment.filename,
      content: attachment.content,
      type: attachment.content_type,
      ...(attachment.disposition === 'inline' && attachment.id
        ? { contentId: attachment.id }
        : {}),
    })),
  };

  if (html) return { ...fields, html, text };
  if (text) return { ...fields, text };
  throw invalidDataError('MailChannels requires an HTML or text body.');
};

export const mailChannelsTransport: EmailTransport = {
  id: MAILCHANNELS_TRANSPORT_ID,
  label: 'MailChannels',
  credentialSources: ['environment', 'encrypted_database'],
  configSchema: mailChannelsConfigSchema,

  async isAvailable(context) {
    return Boolean(context.credential?.api_key);
  },

  async validateConfiguration(config) {
    return parseConfig(config);
  },

  async send(email, context) {
    const apiKey = context.credential?.api_key;
    if (!apiKey) {
      throw providerNotReadyError(
        'The MailChannels API key is not configured.',
      );
    }

    const payload = buildMailChannelsPayload(
      email,
      parseConfig(context.config),
    );
    const { MailChannels } = await import('@mailchannels/sdk');
    const client = new MailChannels(apiKey, { retry: false });
    const { data, error } = await client.emails.send(payload);
    if (error) {
      throw transportFailedError(
        `MailChannels rejected the email: ${error.message}`,
      );
    }

    const failed = data.results?.find((result) => result.status === 'failed');
    if (failed) {
      throw transportFailedError(
        `MailChannels rejected the email: ${failed.reason ?? 'send failed'}`,
      );
    }
    return { id: data.results?.[0]?.messageId ?? data.requestId };
  },
};
