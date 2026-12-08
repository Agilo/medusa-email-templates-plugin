import type { SharedEmailSection } from '../../../lib/shared-email-sections';

export const extractSharedSectionHtml = (html: string): string => {
  const document = new DOMParser().parseFromString(html, 'text/html');
  const card =
    document.querySelector('table[data-card]') ??
    [...document.querySelectorAll('table')].find((table) =>
      /max-width\s*:/i.test(table.getAttribute('style') ?? ''),
    ) ??
    document.querySelector('table');
  const contentCell = card?.querySelector(':scope > tbody > tr > td');

  return contentCell?.innerHTML ?? document.body.innerHTML;
};

export const applySharedSectionToPreview = (
  html: string,
  section: SharedEmailSection,
  content: string,
): string => {
  const document = new DOMParser().parseFromString(html, 'text/html');
  document
    .querySelectorAll(`[data-global-email-${section}]`)
    .forEach((element) => element.remove());

  if (content) {
    const card = document.querySelector('table[data-card]');
    const contentCell = card?.querySelector(':scope > tbody > tr > td');
    const region = document.createElement('div');

    region.setAttribute(`data-global-email-${section}`, '');
    region.innerHTML = content;

    if (contentCell) {
      if (section === 'header') {
        contentCell.prepend(region);
      } else {
        contentCell.append(region);
      }
    }
  }

  return document.documentElement.outerHTML;
};
