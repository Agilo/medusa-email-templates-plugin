export type SharedEmailSection = 'header' | 'footer';

type SharedEmailSectionContent = Record<string, unknown> | null | undefined;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderEditorNode = (node: unknown): string => {
  if (!node || typeof node !== 'object') {
    return '';
  }

  const value = node as {
    type?: string;
    text?: string;
    attrs?: Record<string, unknown>;
    marks?: { type?: string; attrs?: Record<string, unknown> }[];
    content?: unknown[];
  };

  if (value.type === 'text') {
    let text = escapeHtml(value.text ?? '');

    for (const mark of value.marks ?? []) {
      switch (mark.type) {
        case 'bold':
          text = `<strong>${text}</strong>`;
          break;
        case 'italic':
          text = `<em>${text}</em>`;
          break;
        case 'underline':
          text = `<u>${text}</u>`;
          break;
        case 'strike':
          text = `<s>${text}</s>`;
          break;
        case 'code':
          text = `<code>${text}</code>`;
          break;
        case 'link': {
          const href = escapeHtml(String(mark.attrs?.href ?? '#'));
          text = `<a href="${href}">${text}</a>`;
          break;
        }
      }
    }

    return text;
  }

  if (value.type === 'variable') {
    const key = String(value.attrs?.key ?? '');
    return key === 'store.name' ? '{{ store.name }}' : '';
  }

  const children = (value.content ?? []).map(renderEditorNode).join('');

  switch (value.type) {
    case 'doc':
      return children;
    case 'paragraph':
      return `<p style="margin:0 0 12px">${children}</p>`;
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(value.attrs?.level ?? 2)));
      return `<h${level} style="margin:0 0 12px">${children}</h${level}>`;
    }
    case 'bulletList':
      return `<ul>${children}</ul>`;
    case 'orderedList':
      return `<ol>${children}</ol>`;
    case 'listItem':
      return `<li>${children}</li>`;
    case 'blockquote':
      return `<blockquote>${children}</blockquote>`;
    case 'hardBreak':
      return '<br />';
    case 'horizontalRule':
      return '<hr />';
    default:
      return children;
  }
};

/** Reads the saved HTML fragment, or the simple preset document fallback. */
export const resolveSharedEmailSectionHtml = (
  content: SharedEmailSectionContent,
): string => {
  if (!content) {
    return '';
  }

  const html = content.html;

  if (typeof html === 'string') {
    return html;
  }

  const editorContent = content.editor_content;

  return renderEditorNode(editorContent ?? content);
};

const wrapSection = (section: SharedEmailSection, html: string): string =>
  html ? `<div data-global-email-${section}>${html}</div>` : '';

const injectIntoCard = (
  html: string,
  header: string,
  footer: string,
): string | null => {
  const tables = [...html.matchAll(/<table\b[^>]*>/gi)];
  const card =
    tables.find((match) => /\bdata-card(?:\s|=|>)/i.test(match[0])) ??
    tables.find((match) => /max-width\s*:/i.test(match[0])) ??
    null;

  if (!card || card.index === undefined) {
    return null;
  }

  const cellPattern = /<td\b[^>]*>/gi;
  cellPattern.lastIndex = card.index + card[0].length;
  const cell = cellPattern.exec(html);

  if (!cell) {
    return null;
  }

  const cells = /<td\b[^>]*>|<\/td\s*>/gi;
  cells.lastIndex = cell.index + cell[0].length;
  let depth = 1;
  let closingCell: RegExpExecArray | null = null;

  while (depth > 0) {
    const token = cells.exec(html);

    if (!token) {
      return null;
    }

    depth += /^<td\b/i.test(token[0]) ? 1 : -1;
    if (depth === 0) {
      closingCell = token;
    }
  }

  if (!closingCell) {
    return null;
  }

  const start = cell.index + cell[0].length;
  const end = closingCell.index;
  return `${html.slice(0, start)}${wrapSection('header', header)}${html.slice(start, end)}${wrapSection('footer', footer)}${html.slice(end)}`;
};

/** Injects shared fragments into each email's content card before Liquid rendering. */
export const applySharedEmailSections = (
  html: string,
  sections: { header?: string; footer?: string },
): string => {
  const header = sections.header ?? '';
  const footer = sections.footer ?? '';
  const cardHtml = injectIntoCard(html, header, footer);

  if (cardHtml) {
    return cardHtml;
  }

  return html
    .replace(/(<body\b[^>]*>)/i, `$1${wrapSection('header', header)}`)
    .replace(/<\/body\s*>/i, `${wrapSection('footer', footer)}</body>`);
};
