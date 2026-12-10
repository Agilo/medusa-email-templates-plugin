import type { EmailTemplateListItem } from './types';

export type SharedSectionUsage = { header: number; footer: number };

export const countSharedSections = (
  templates: Pick<EmailTemplateListItem, 'header_mode' | 'footer_mode'>[],
): SharedSectionUsage => ({
  header: templates.filter((template) => template.header_mode === 'shared')
    .length,
  footer: templates.filter((template) => template.footer_mode === 'shared')
    .length,
});

export const formatTemplateCount = (count: number): string =>
  `${count} ${count === 1 ? 'template' : 'templates'}`;
