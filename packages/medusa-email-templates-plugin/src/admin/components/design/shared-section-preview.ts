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

/**
 * Outlines the shared section in a rendered email and fades the rest, so the
 * preview shows where it sits. Emails without the section's marker (composed
 * from an edited document) are returned unchanged.
 */
export const highlightSharedSection = (
  html: string,
  section: SharedEmailSection,
): string => {
  const marker = `[data-global-email-${section}]`;

  if (!html.includes(`data-global-email-${section}`)) {
    return html;
  }

  const label = section === 'header' ? 'Shared header' : 'Shared footer';
  const style = `<style>
table[data-card] > tbody > tr > td > :not(${marker}) { opacity: .45; }
${marker} { position: relative; border-radius: 4px; outline: 1.5px dashed #2563eb; outline-offset: 8px; }
${marker}::before { content: '${label}'; position: absolute; top: -30px; left: -10px; padding: 0 6px; border-radius: 4px; background: #2563eb; color: #fff; font: 500 11px/18px -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; }
</style>`;

  return /<\/head>/i.test(html)
    ? html.replace(/<\/head>/i, `${style}</head>`)
    : `${style}${html}`;
};
