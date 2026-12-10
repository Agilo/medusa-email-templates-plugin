import { describe, expect, it } from 'vitest';

import type { EmailEventDefinition } from '../events/types';
import {
  DEFAULT_EMAIL_TEMPLATE_SECTION_OPTIONS,
  buildEmailTemplateDetail,
  buildSampleData,
  findEnabledEmailTemplate,
  resolveEmailTemplateSource,
  type EmailTemplateRecord,
} from '../templates';

const definition = {
  event: 'order.placed',
  templateKey: 'order-placed',
  label: 'Order placed',
  defaultTemplate: {
    subject: 'Default subject',
    html: '<p>Default html</p>',
    text: 'Default text',
  },
  getRecipient: async () => null,
  getContext: async () => ({}),
  variables: [
    { key: 'order.display_id', label: 'Order number', example: 1001 },
    { key: 'order.total', label: 'Total', example: 55 },
    { key: 'store.name', label: 'Store', example: 'Medusa Store' },
    { key: 'code', label: 'Code', example: '482913' },
  ],
} as unknown as EmailEventDefinition<never>;

const row: EmailTemplateRecord = {
  id: 'etpl_1',
  event: 'order.placed',
  template_key: 'order-placed',
  enabled: true,
  subject_template: 'Saved subject',
  editor_content: null,
  html_template: '<p>Saved html</p>',
  text_template: null,
};

describe('buildSampleData', () => {
  it('nests dotted keys so templates can walk them', () => {
    expect(buildSampleData(definition)).toEqual({
      order: { display_id: 1001, total: 55 },
      store: { name: 'Medusa Store' },
      code: '482913',
    });
  });

  it('keeps a list example as an array', () => {
    const items = [{ title: 'Shirt' }, { title: 'Hat' }];
    const withList = {
      ...definition,
      variables: [
        ...definition.variables,
        { key: 'order.items', label: 'Items', type: 'list', example: items },
      ],
    } as unknown as EmailEventDefinition<never>;

    expect(buildSampleData(withList)).toMatchObject({
      order: { display_id: 1001, items },
    });
  });

  it('lets callers override the examples', () => {
    expect(
      buildSampleData(definition, { order: { display_id: 7 }, extra: true }),
    ).toMatchObject({
      order: { display_id: 7 },
      extra: true,
      store: { name: 'Medusa Store' },
    });
  });
});

describe('buildEmailTemplateDetail', () => {
  const detail = (overrides: Partial<EmailTemplateRecord> | null) =>
    buildEmailTemplateDetail(
      definition,
      overrides === null ? null : { ...row, ...overrides },
      {} as never,
    );

  it('treats a row that still matches the default as uncustomised', () => {
    expect(
      detail({
        subject_template: definition.defaultTemplate.subject,
        html_template: null,
        text_template: null,
        editor_content: null,
        enabled: true,
      }),
    ).toMatchObject({ enabled: true, is_customized: false });
  });

  it('counts an edited subject or body as customised', () => {
    expect(detail({ subject_template: 'Changed' })).toMatchObject({
      is_customized: true,
    });

    expect(
      detail({
        subject_template: definition.defaultTemplate.subject,
        html_template: '<p>Changed</p>',
      }),
    ).toMatchObject({ is_customized: true });

    expect(
      detail({
        subject_template: definition.defaultTemplate.subject,
        html_template: null,
        editor_content: { type: 'doc' },
      }),
    ).toMatchObject({ is_customized: true });
  });

  it('is never customised without a saved row', () => {
    expect(detail(null)).toMatchObject({ id: null, is_customized: false });
  });

  it('keeps legacy customized HTML on its existing design until opt-in', () => {
    expect(detail({}).section_options).toMatchObject({
      header_mode: 'hidden',
      footer_mode: 'hidden',
    });
  });

  it('keeps new managed templates inheriting shared sections', () => {
    expect(detail(null).section_options).toMatchObject({
      header_mode: 'shared',
      footer_mode: 'shared',
    });
  });

  it('lists the resolved header and footer modes, for usage counts', () => {
    expect(detail(null)).toMatchObject({
      header_mode: 'shared',
      footer_mode: 'shared',
    });
    expect(detail({})).toMatchObject({
      header_mode: 'hidden',
      footer_mode: 'hidden',
    });
    expect(
      detail({
        section_options: {
          header_mode: 'custom',
          footer_mode: 'shared',
          header_content: null,
          footer_content: null,
        },
      }),
    ).toMatchObject({ header_mode: 'custom', footer_mode: 'shared' });
  });
});

describe('subject variable warnings', () => {
  const warningsFor = (subject: string) =>
    buildEmailTemplateDetail(
      definition,
      { ...row, subject_template: subject },
      {} as never,
    ).warnings;

  it('stays quiet when every variable is declared', () => {
    expect(
      warningsFor('Your {{ store.name }} order #{{ order.display_id }}'),
    ).toEqual([]);
  });

  it('stays quiet for a subject with no variables at all', () => {
    expect(warningsFor('Thanks for your order')).toEqual([]);
  });

  it('names a mistyped key', () => {
    const [warning] = warningsFor('Your {{ store.nme }} order');

    expect(warning).toContain('store.nme');
    expect(warning).toContain('empty text');
  });

  it('names every unknown key, not just the first', () => {
    const [warning] = warningsFor('{{ store.nme }} {{ order.totl }}');

    expect(warning).toContain('store.nme');
    expect(warning).toContain('order.totl');
  });

  it('checks filter arguments', () => {
    const [warning] = warningsFor('{{ order.total | money: order.currncy }}');

    expect(warning).toContain('order.currncy');
  });

  it('ignores a loop alias', () => {
    expect(
      warningsFor(
        '{% for item in order.display_id %}{{ item.title }}{% endfor %}',
      ),
    ).toEqual([]);
  });

  it('keeps the definition warnings alongside its own', () => {
    const withWarning = {
      ...definition,
      getWarnings: () => ['storefront_url_not_configured'],
    } as unknown as EmailEventDefinition<never>;

    expect(
      buildEmailTemplateDetail(
        withWarning,
        { ...row, subject_template: '{{ store.nme }}' },
        {} as never,
      ).warnings,
    ).toHaveLength(2);
  });

  it('checks the built-in default when nothing is saved', () => {
    expect(
      buildEmailTemplateDetail(definition, null, {} as never).warnings,
    ).toEqual([]);
  });
});

describe('resolveEmailTemplateSource', () => {
  it('prefers a draft, so unsaved edits can be previewed', () => {
    expect(
      resolveEmailTemplateSource(definition, row, {
        subject_template: 'Draft subject',
        html_template: '<p>Draft html</p>',
      }),
    ).toMatchObject({
      subject_template: 'Draft subject',
      html_template: '<p>Draft html</p>',
    });
  });

  it('falls back to the saved row', () => {
    expect(resolveEmailTemplateSource(definition, row)).toMatchObject({
      subject_template: 'Saved subject',
      html_template: '<p>Saved html</p>',
    });
  });

  it('falls back to the built-in default when nothing is saved', () => {
    expect(resolveEmailTemplateSource(definition, null)).toEqual({
      template_key: 'order-placed',
      subject_template: 'Default subject',
      editor_content: null,
      html_template: '<p>Default html</p>',
      text_template: 'Default text',
      is_default_html: true,
      section_options: DEFAULT_EMAIL_TEMPLATE_SECTION_OPTIONS,
      apply_global_design: true,
    });
  });

  it('carries unsaved section choices through the render source', () => {
    const sectionOptions = {
      header_mode: 'hidden' as const,
      footer_mode: 'custom' as const,
      header_content: null,
      footer_content: {
        editor_content: { type: 'doc' },
        html: '<p>Draft footer</p>',
      },
    };

    expect(
      resolveEmailTemplateSource(definition, row, {
        section_options: sectionOptions,
      }),
    ).toMatchObject({
      section_options: sectionOptions,
      apply_global_design: true,
    });
  });

  it('does not apply the global theme to legacy custom HTML until opt-in', () => {
    expect(resolveEmailTemplateSource(definition, row)).toMatchObject({
      section_options: { header_mode: 'hidden', footer_mode: 'hidden' },
      apply_global_design: false,
    });

    expect(
      resolveEmailTemplateSource(definition, row, {
        section_options: {
          ...DEFAULT_EMAIL_TEMPLATE_SECTION_OPTIONS,
          header_mode: 'shared',
        },
      }),
    ).toMatchObject({ apply_global_design: true });
  });
});

describe('choosing the plain-text body', () => {
  const customised: EmailTemplateRecord = { ...row, text_template: null };
  const untouched: EmailTemplateRecord = {
    ...row,
    html_template: null,
    text_template: null,
  };
  const serviceWith = (stored: EmailTemplateRecord) =>
    ({ listEmailTemplates: async () => [stored] }) as never;

  it('previews customised HTML without the default text', () => {
    expect(
      resolveEmailTemplateSource(definition, customised).text_template,
    ).toBeNull();
    expect(
      resolveEmailTemplateSource(definition, null, {
        html_template: '<p>Draft html</p>',
      }).text_template,
    ).toBeNull();
  });

  it('sends customised HTML without the default text', async () => {
    const source = await findEnabledEmailTemplate(
      serviceWith(customised),
      definition,
    );

    expect(source?.text_template).toBeNull();
  });

  it('uses the default text alongside the default HTML, in both', async () => {
    const sent = await findEnabledEmailTemplate(
      serviceWith(untouched),
      definition,
    );

    expect(sent?.text_template).toBe('Default text');
    expect(
      resolveEmailTemplateSource(definition, untouched).text_template,
    ).toBe('Default text');
  });

  it('keeps a stored text body, in both', async () => {
    const withText = { ...row, text_template: 'Saved text' };
    const sent = await findEnabledEmailTemplate(
      serviceWith(withText),
      definition,
    );

    expect(sent?.text_template).toBe('Saved text');
    expect(resolveEmailTemplateSource(definition, withText).text_template).toBe(
      'Saved text',
    );
  });

  it('honours a draft that clears the text explicitly', () => {
    expect(
      resolveEmailTemplateSource(
        definition,
        { ...row, text_template: 'Saved text' },
        { text_template: null },
      ).text_template,
    ).toBeNull();
  });
});
