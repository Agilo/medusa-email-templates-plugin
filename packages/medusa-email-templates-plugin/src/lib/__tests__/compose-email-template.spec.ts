import { describe, expect, it } from 'vitest';

import { composeEmailTemplate } from '../compose-email-template';
import { resolveEmailDesignConfiguration } from '../email-design-configuration';
import { getEmailEventDefinitionByTemplateKey } from '../events';
import type { EmailTemplateSource } from '../rendering/render-template';
import { renderEmailTemplate } from '../rendering/render-template';
import type { EmailTemplateSectionOptions } from '../templates';
import { applyEmailDesignToPreview } from '../../admin/components/design/preview';

const sharedSection = (text: string) => ({
  editor_content: { type: 'doc' },
  html: `<p>${text}</p>`,
});

const source = (
  sectionOptions: EmailTemplateSectionOptions,
  overrides: Partial<EmailTemplateSource> = {},
): EmailTemplateSource => ({
  template_key: 'custom-order-event',
  subject_template: 'Order #{{ order.number }}',
  html_template: `<!doctype html><html><body style="margin:0;padding:0;background-color:#f6f6f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#111827"><table data-card="" style="max-width:600px;margin:8px auto;background-color:#ffffff;border-radius:8px"><tbody><tr><td style="padding:24px"><h1 style="font-size:24px;font-weight:700;line-height:1.5">Order</h1><p style="color:#ff0000;font-size:20px">Local override</p><table><tbody>{% for item in order.items %}<tr><td>{{ item.title }}</td></tr>{% endfor %}</tbody></table></td></tr></tbody></table></body></html>`,
  text_template: null,
  is_default_html: true,
  section_options: sectionOptions,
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
  it('composes editor documents once, applies inherited theme styles, and preserves local styles', async () => {
    const section = (value: string) => ({
      editor_content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: value }],
          },
        ],
      },
      html: `<p>${value}</p>`,
    });
    const configuration = resolveEmailDesignConfiguration({
      theme_options: {
        pageBackground: '#eef2ff',
        cardBackground: '#fff7ed',
        textColor: '#b91c1c',
        borderColor: '#cbd5e1',
        paragraphSpacing: 28,
        sectionSpacing: 36,
      },
      header_content: section('Shared header'),
      footer_content: section('Shared footer'),
    });
    const template = source(defaultSections, {
      editor_content: {
        type: 'doc',
        content: [
          {
            type: 'container',
            content: [
              {
                type: 'heading',
                attrs: { level: 2 },
                content: [{ type: 'text', text: 'Order heading' }],
              },
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Inherited text' }],
              },
              {
                type: 'paragraph',
                attrs: { style: 'color:#111827' },
                content: [{ type: 'text', text: 'Local text' }],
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
      is_default_html: false,
    });

    const composed = await composeEmailTemplate(template, configuration);
    const previewHtml = applyEmailDesignToPreview(
      composed.html_template ?? '',
      configuration.theme_options,
    );
    const rendered = await renderEmailTemplate(composed, {
      order: { number: 42, items: [{ title: 'Shirt' }, { title: 'Cap' }] },
    });

    expect(composed.html_template?.match(/<html\b/g) ?? []).toHaveLength(1);
    expect(rendered.html.indexOf('Shared header')).toBeLessThan(
      rendered.html.indexOf('Order heading'),
    );
    expect(rendered.html.indexOf('Order heading')).toBeLessThan(
      rendered.html.indexOf('Shared footer'),
    );
    expect(rendered.html).toContain('background-color:#eef2ff');
    expect(rendered.html).toContain('background-color:#fff7ed');
    expect(rendered.html).toContain('border-color:#cbd5e1');
    expect(rendered.html).toContain('color:#b91c1c');
    expect(rendered.html).toContain('color:#111827');
    expect(rendered.html).toMatch(/<p[^>]*>Inherited text<\/p>/);
    expect(rendered.html.match(/<p[^>]*>Inherited text<\/p>/)?.[0]).toContain(
      'color:#b91c1c',
    );
    expect(rendered.html.match(/<p[^>]*>Local text<\/p>/)?.[0]).toContain(
      'color:#111827',
    );
    expect(rendered.html).toContain('margin-bottom:28px');
    expect(rendered.html).toContain('margin-bottom:36px');
    expect(previewHtml).toContain('margin-bottom: 28px !important');
    expect(previewHtml).toContain('margin-top: 36px !important');
    expect(rendered.html).toContain('Shirt');
    expect(rendered.html).toContain('Cap');
  });

  it('composes shared, hidden and custom sections around a Liquid body', async () => {
    const configuration = resolveEmailDesignConfiguration({
      header_content: sharedSection('Shared header'),
      footer_content: sharedSection('Shared footer'),
    });
    const template = await composeEmailTemplate(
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

  it('applies the selected global theme while preserving local inline overrides', async () => {
    const configuration = resolveEmailDesignConfiguration({
      theme_options: {
        pageBackground: '#eef2ff',
        cardWidth: 640,
        cardPadding: 32,
      },
    });
    const compiled = (
      await composeEmailTemplate(source(defaultSections), configuration)
    ).html_template;

    expect(compiled).toContain('background-color:#eef2ff');
    expect(compiled).toContain('max-width:640px');
    expect(compiled).toContain('padding:32px');
    expect(compiled).toContain('color:#ff0000;font-size:20px');
  });

  it('styles only the page and card cells of the default layout', async () => {
    const definition = getEmailEventDefinitionByTemplateKey('order-placed');
    const compiled =
      (
        await composeEmailTemplate(
          source(
            {
              ...defaultSections,
              header_mode: 'hidden',
              footer_mode: 'hidden',
            },
            {
              template_key: 'order-placed',
              html_template: definition?.defaultTemplate.html,
            },
          ),
          resolveEmailDesignConfiguration({
            theme_options: {
              pageBackground: '#ffffff',
              cardBackground: '#ff0000',
              cardPadding: 32,
            },
          }),
        )
      ).html_template ?? '';
    const cells = [...compiled.matchAll(/<td\b[^>]*>/gi)].map(([cell]) => cell);
    const [pageCell, cardCell, ...contentCells] = cells;

    expect(compiled).toMatch(
      /<table data-card=""[^>]*background-color:#ff0000/,
    );
    expect(pageCell).toContain('background-color:#ffffff');
    expect(pageCell).not.toContain('padding');
    expect(cardCell).toContain('padding:32px');
    expect(cardCell).not.toContain('background-color');
    expect(contentCells.length).toBeGreaterThan(0);
    for (const cell of contentCells) {
      expect(cell).not.toContain('background-color');
      expect(cell).not.toContain('padding:32px');
    }
    expect(compiled).toContain('padding-top:8px;padding-bottom:8px');
    expect(compiled).not.toMatch(/<p style="margin:0;[^"]*margin-bottom/);
  });

  it('preserves explicit legacy styles and adds missing inherited styles', async () => {
    const customHtml =
      '<html><body style="background-color:#f6f6f6"><p style="color:#111827">Explicit</p><p>Inherited</p></body></html>';
    const composed = await composeEmailTemplate(
      source(defaultSections, {
        html_template: customHtml,
        is_default_html: false,
      }),
      resolveEmailDesignConfiguration({
        theme_options: {
          pageBackground: '#eef2ff',
          textColor: '#b91c1c',
          paragraphSpacing: 28,
        },
      }),
    );

    expect(composed.html_template).toContain('background-color:#f6f6f6');
    expect(composed.html_template).toContain('color:#111827');
    expect(composed.html_template).toContain('font-size:16px');
    expect(composed.html_template).toContain('margin-bottom:28px');
  });

  it('does not restyle a legacy customized template before opt-in', async () => {
    const customHtml =
      '<html><body><p style="color:#f00">Legacy</p></body></html>';
    const compiled = await composeEmailTemplate(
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
      await composeEmailTemplate(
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
