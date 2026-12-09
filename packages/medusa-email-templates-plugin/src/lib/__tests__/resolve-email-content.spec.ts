import { describe, expect, it } from 'vitest';

import { resolveEmailDesignConfiguration } from '../email-design-configuration';
import { getEmailEventDefinitionByTemplateKey } from '../events';
import { renderComposedEmailTemplate } from '../rendering/render-composed-email-template';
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
    const preview = await renderComposedEmailTemplate(
      resolveEmailTemplateSource(definition, templateRow),
      resolveEmailDesignConfiguration(configuration),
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

  it('uses the same composed editor document for preview and production delivery', async () => {
    const section = (text: string) => ({
      editor_content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text }],
          },
        ],
      },
      html: `<p>${text}</p>`,
    });
    const editorRow: EmailTemplateRecord = {
      ...templateRow,
      editor_content: {
        type: 'doc',
        content: [
          {
            type: 'container',
            content: [
              {
                type: 'paragraph',
                content: [
                  { type: 'text', text: 'Order ' },
                  {
                    type: 'variable',
                    attrs: { key: 'order.display_id', format: 'text' },
                  },
                ],
              },
              {
                type: 'repeat',
                attrs: { source: 'order.items' },
                content: [
                  {
                    type: 'paragraph',
                    content: [
                      {
                        type: 'variable',
                        attrs: { key: 'item.title', format: 'text' },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      section_options: {
        header_mode: 'shared',
        footer_mode: 'custom',
        header_content: null,
        footer_content: section('Custom footer'),
      },
    };
    const design = {
      ...configuration,
      header_content: section('Shared header'),
      theme_options: { pageBackground: '#eef2ff', paragraphSpacing: 28 },
    };
    const service = {
      listEmailTemplates: async () => [editorRow],
      listEmailDesignConfigurations: async () => [design],
    } as never;
    const sent = await resolveEmailContent(
      { content: {}, template: 'order-placed', data } as never,
      service,
    );

    const definition = getEmailEventDefinitionByTemplateKey('order-placed');
    if (!definition) {
      throw new Error('Built-in order event was not registered.');
    }
    const preview = await renderComposedEmailTemplate(
      resolveEmailTemplateSource(definition, editorRow),
      resolveEmailDesignConfiguration(design),
      data,
    );

    expect(sent).toEqual(preview);
    const sentHtml = sent.html ?? '';
    expect(sentHtml).toContain('<html');
    expect(sentHtml.match(/<html\b/g)).toHaveLength(1);
    expect(sentHtml.indexOf('Shared header')).toBeLessThan(
      sentHtml.indexOf('1042'),
    );
    expect(sentHtml.indexOf('1042')).toBeLessThan(
      sentHtml.indexOf('Custom footer'),
    );
    expect(sentHtml).toContain('T-shirt');
    expect(sentHtml).toContain('Cap');
    expect(sentHtml).toContain('margin-bottom:28px');
  });

  it('renders legacy hidden/custom section drafts the same before and after save', async () => {
    const sectionOptions = {
      header_mode: 'hidden' as const,
      footer_mode: 'custom' as const,
      header_content: null,
      footer_content: {
        editor_content: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Draft footer' }],
            },
          ],
        },
        html: '<p>Draft footer</p>',
      },
    };
    const legacyRow: EmailTemplateRecord = {
      ...templateRow,
      html_template:
        '<!doctype html><html><body style="background-color:#f6f6f6"><table data-card="" style="background-color:#ffffff"><tbody><tr><td><p style="color:#111827">Legacy body</p></td></tr></tbody></table></body></html>',
      editor_content: null,
      section_options: null,
    };
    const definition = getEmailEventDefinitionByTemplateKey('order-placed');
    if (!definition) {
      throw new Error('Built-in order event was not registered.');
    }
    const design = resolveEmailDesignConfiguration(configuration);
    const draft = resolveEmailTemplateSource(definition, legacyRow, {
      section_options: sectionOptions,
    });
    const saved = resolveEmailTemplateSource(definition, {
      ...legacyRow,
      section_options: sectionOptions,
    });

    expect(draft.apply_global_design).toBe(true);
    expect(saved.apply_global_design).toBe(true);
    expect(await renderComposedEmailTemplate(draft, design, data)).toEqual(
      await renderComposedEmailTemplate(saved, design, data),
    );
  });
});
