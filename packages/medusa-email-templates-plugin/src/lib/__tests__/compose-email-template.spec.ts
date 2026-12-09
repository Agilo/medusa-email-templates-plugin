import { describe, expect, it } from 'vitest';

import { composeEmailTemplate } from '../compose-email-template';
import { resolveEmailDesignConfiguration } from '../email-design-configuration';
import type { EmailTemplateSource } from '../rendering/render-template';
import { renderEmailTemplate } from '../rendering/render-template';
import type { EmailTemplateSectionOptions } from '../templates';

const sharedSection = (text: string) => ({
  editor_content: { type: 'doc' },
  html: `<p>${text}</p>`,
});

const source = (
  section_options: EmailTemplateSectionOptions,
  overrides: Partial<EmailTemplateSource> = {},
): EmailTemplateSource => ({
  template_key: 'custom-order-event',
  subject_template: 'Order #{{ order.number }}',
  html_template: `<!doctype html><html><body style="margin:0;padding:0;background-color:#f6f6f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#111827"><table data-card="" style="max-width:600px;margin:8px auto;background-color:#ffffff;border-radius:8px"><tbody><tr><td style="padding:24px"><h1 style="font-size:24px;font-weight:700;line-height:1.5">Order</h1><p style="color:#ff0000;font-size:20px">Local override</p><table><tbody>{% for item in order.items %}<tr><td>{{ item.title }}</td></tr>{% endfor %}</tbody></table></td></tr></tbody></table></body></html>`,
  text_template: null,
  section_options,
  apply_global_design: true,
  ...overrides,
});

const defaultSections: EmailTemplateSectionOptions = {
  header_mode: 'shared',
  footer_mode: 'shared',
  header_content: null,
  footer_content: null,
};

describe('composeEmailTemplate', () => {
  it('composes shared, hidden and custom sections around a Liquid body', async () => {
    const configuration = resolveEmailDesignConfiguration({
      header_content: sharedSection('Shared header'),
      footer_content: sharedSection('Shared footer'),
    });
    const template = composeEmailTemplate(
      source({
        ...defaultSections,
        footer_mode: 'custom',
        footer_content: sharedSection('Template footer'),
      }),
      configuration,
    );
    const rendered = await renderEmailTemplate(template, {
      order: {
        number: 42,
        items: [{ title: 'Shirt' }, { title: 'Cap' }],
      },
    });

    expect(rendered.subject).toBe('Order #42');
    expect(rendered.html.indexOf('Shared header')).toBeLessThan(
      rendered.html.indexOf('Shirt'),
    );
    expect(rendered.html.indexOf('Shirt')).toBeLessThan(
      rendered.html.indexOf('Template footer'),
    );
    expect(rendered.html).not.toContain('Shared footer');
    expect(rendered.html).toContain('Cap');
    expect(rendered.text).toContain('Shared header');
    expect(rendered.text).toContain('Template footer');
  });

  it('applies the selected global theme while preserving local inline overrides', () => {
    const configuration = resolveEmailDesignConfiguration({
      theme_options: {
        pageBackground: '#eef2ff',
        cardWidth: 640,
        cardPadding: 32,
      },
    });
    const compiled = composeEmailTemplate(
      source(defaultSections),
      configuration,
    ).html_template;

    expect(compiled).toContain('background-color:#eef2ff');
    expect(compiled).toContain('max-width:640px');
    expect(compiled).toContain('padding:32px');
    expect(compiled).toContain('color:#ff0000;font-size:20px');
  });

  it('does not restyle a legacy customized template before opt-in', () => {
    const customHtml =
      '<html><body><p style="color:#f00">Legacy</p></body></html>';
    const compiled = composeEmailTemplate(
      source(
        { ...defaultSections, header_mode: 'hidden', footer_mode: 'hidden' },
        { html_template: customHtml, apply_global_design: false },
      ),
      resolveEmailDesignConfiguration({
        theme_options: { pageBackground: '#eef2ff' },
        header_content: sharedSection('Shared header'),
      }),
    );

    expect(compiled.html_template).toBe(customHtml);
  });

  it('preserves an explicit text alternative', async () => {
    const rendered = await renderEmailTemplate(
      composeEmailTemplate(
        source(defaultSections, {
          text_template: 'Plain order {{ order.number }}',
        }),
        resolveEmailDesignConfiguration({
          header_content: sharedSection('Shared header'),
        }),
      ),
      { order: { number: 42, items: [] } },
    );

    expect(rendered.text).toBe('Plain order 42');
  });
});
