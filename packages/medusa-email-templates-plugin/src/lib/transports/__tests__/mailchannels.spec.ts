import { afterEach, describe, expect, it, vi } from 'vitest';

import { EmailErrorCodes } from '../../errors';
import {
  buildMailChannelsPayload,
  mailChannelsTransport as transport,
} from '../mailchannels';
import type { RenderedEmail } from '../types';

const config = {
  from_address: 'Store <shop@example.com>',
  reply_to: 'help@example.com',
};
const context = { config, credential: { api_key: 'test-key' }, cloud: null };
const email: RenderedEmail = {
  to: 'Customer <customer@example.com>',
  content: { subject: 'Order', html: '<p>Hello</p>', text: 'Hello' },
};

afterEach(() => vi.unstubAllGlobals());

describe('MailChannels', () => {
  it('validates sender and reply-to addresses', async () => {
    await expect(transport.validateConfiguration(config)).resolves.toEqual(
      config,
    );
    for (const invalid of [
      {},
      { from_address: 'invalid' },
      { ...config, reply_to: 'invalid' },
    ]) {
      await expect(transport.validateConfiguration(invalid)).rejects.toThrow(
        'Invalid MailChannels configuration',
      );
    }
  });

  it('omits DKIM when the selector is absent or blank', async () => {
    const fetch = vi
      .fn()
      .mockImplementation(async () => Response.json({ request_id: 'req' }));
    vi.stubGlobal('fetch', fetch);
    await transport.send(email, context);
    await transport.send(email, {
      ...context,
      config: { ...config, dkim_selector: '  ' },
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [, init] of fetch.mock.calls) {
      expect(JSON.parse(init.body)).not.toHaveProperty('dkim_selector');
    }
  });

  it('requires a resolved key', async () => {
    const missing = { ...context, credential: null };
    expect(await transport.isAvailable(context)).toBe(true);
    expect(await transport.isAvailable(missing)).toBe(false);
    await expect(transport.send(email, missing)).rejects.toMatchObject({
      code: EmailErrorCodes.PROVIDER_NOT_READY,
    });
  });

  it('maps sender, recipient and both body formats', () => {
    expect(buildMailChannelsPayload(email, config)).toMatchObject({
      ...email.content,
      transactional: true,
      from: { name: 'Store', email: 'shop@example.com' },
      to: { name: 'Customer', email: 'customer@example.com' },
      replyTo: { email: 'help@example.com' },
    });
    for (const content of [
      { subject: 'Order', html: 'Hello' },
      { subject: 'Order', text: 'Hello' },
    ]) {
      expect(
        buildMailChannelsPayload({ ...email, content }, config),
      ).toMatchObject(content);
    }
    expect(() =>
      buildMailChannelsPayload(
        { ...email, content: { subject: 'Order' } },
        config,
      ),
    ).toThrow('HTML or text');
  });

  it('maps overrides, headers and base64 attachments', () => {
    const payload = buildMailChannelsPayload(
      {
        ...email,
        from: 'new@example.com',
        provider_data: {
          cc: ['A <a@example.com>', 'b@example.com'],
          bcc: 'c@example.com',
          reply_to: 'Support <support@example.com>',
          headers: { 'X-Order': '123', ignored: 1 },
        },
        attachments: [
          {
            filename: 'invoice.pdf',
            content: 'JVBERi0=',
            content_type: 'application/pdf',
          },
          {
            filename: 'logo.png',
            content: 'iVBORw==',
            disposition: 'inline',
            id: 'logo',
          },
        ],
      },
      config,
    );
    expect(payload).toMatchObject({
      from: { email: 'new@example.com' },
      cc: [{ name: 'A', email: 'a@example.com' }, { email: 'b@example.com' }],
      bcc: [{ email: 'c@example.com' }],
      replyTo: { name: 'Support', email: 'support@example.com' },
      attachments: [
        {
          filename: 'invoice.pdf',
          content: 'JVBERi0=',
          type: 'application/pdf',
        },
        { filename: 'logo.png', content: 'iVBORw==', contentId: 'logo' },
      ],
    });
    expect(payload.headers).toEqual({ 'X-Order': '123' });
  });

  it('returns the message ID or falls back to the request ID', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          request_id: 'req',
          results: [{ message_id: 'msg', status: 'sent', index: 0 }],
        }),
      )
      .mockResolvedValueOnce(Response.json({ request_id: 'req' }));
    vi.stubGlobal('fetch', fetch);
    await expect(transport.send(email, context)).resolves.toEqual({
      id: 'msg',
    });
    await expect(transport.send(email, context)).resolves.toEqual({
      id: 'req',
    });
  });

  it('reports message, API and network failures without retries', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          results: [{ index: 0, status: 'failed', reason: 'blocked' }],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ message: 'denied' }, { status: 403 }),
      )
      .mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    await expect(transport.send(email, context)).rejects.toThrow('blocked');
    for (let i = 0; i < 2; i++) {
      await expect(transport.send(email, context)).rejects.toMatchObject({
        code: EmailErrorCodes.TRANSPORT_FAILED,
      });
    }
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
