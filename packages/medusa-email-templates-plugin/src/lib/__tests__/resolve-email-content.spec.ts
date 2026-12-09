import { describe, expect, it } from 'vitest';

import { composeEmailTemplate } from '../compose-email-template';
import { resolveEmailDesignConfiguration } from '../email-design-configuration';
import { getEmailEventDefinitionByTemplateKey } from '../events';
import { renderEmailTemplate } from '../rendering/render-template';
import { resolveEmailContent } from '../resolve-email-content';
import {
  resolveEmailTemplateSource,
  type EmailTemplateRecord,
} from '../templates';

const templateRow: EmailTemplateRecord = {
  id: 'template_1',
  event: 'order.placed',
  template_key: 'order-placed',
  enabled: true,
  subject_template: 'Order #{{ order.display_id }}',
  editor_content: null,
  html_template: null,
  text_template: null,
  section_options: {
    header_mode: 'shared',
    footer_mode: 'custom',
    header_content: null,
    footer_content: {
      editor_content: { type: 'doc' },
      html: '<p>Custom footer</p>',
    },
  },
};

const configuration = {
  active_preset: 'modern',
  theme_options: { pageBackground: '#eef2ff' },
  header_content: {
    editor_content: { type: 'doc' },
    html: '<p>Shared header</p>',
  },
  footer_content: {
    editor_content: { type: 'doc' },
    html: '<p>Shared footer</p>',
  },
};

const data = {
  order: {
    display_id: 1042,
    customer_name: 'Jane Doe',
    currency_code: 'eur',
    items: [
      {
        id: 'item_1',
        title: 'T-shirt',
        quantity: 2,
        unit_price: 1500,
        total: 3000,
      },
      {
        id: 'item_2',
        title: 'Cap',
        quantity: 1,
        unit_price: 1000,
        total: 1000,
      },
    ],
    subtotal: 4000,
    discount_total: 0,
    shipping_total: 500,
    tax_total: 900,
    total: 5400,
  },
  store: { name: 'Example store' },
};

describe('resolveEmailContent', () => {
  it('matches preview composition for the production delivery path', async () => {
    const service = {
      listEmailTemplates: async () => [templateRow],
      listEmailDesignConfigurations: async () => [configuration],
    } as never;
    const sent = await resolveEmailContent(
      {
        content: {},
        template: 'order-placed',
        data,
      } as never,
      service,
    );

    const definition = getEmailEventDefinitionByTemplateKey('order-placed');
    if (!definition) {
      throw new Error('Built-in order event was not registered.');
    }
    const preview = await renderEmailTemplate(
      composeEmailTemplate(
        resolveEmailTemplateSource(definition, templateRow),
        resolveEmailDesignConfiguration(configuration),
      ),
      data,
    );

    expect(sent).toEqual(preview);
    expect(sent.html).toContain('Shared header');
    expect(sent.html).toContain('Custom footer');
    expect(sent.html).not.toContain('Shared footer');
    expect(sent.html).toContain('T-shirt');
    expect(sent.html).toContain('Cap');
    expect(sent.html).toContain('background-color:#eef2ff');
  });
});
