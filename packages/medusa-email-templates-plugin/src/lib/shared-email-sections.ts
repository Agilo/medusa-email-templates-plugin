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
    case 'section': {
      // As the editor exports it: the box on a table, its padding on the cell.
      const declarations = String(value.attrs?.style ?? '')
        .split(';')
        .map((rule) => rule.trim())
        .filter(Boolean);
      const padding = declarations.filter((rule) => /^padding\s*:/i.test(rule));
      const box = declarations.filter((rule) => !/^padding\s*:/i.test(rule));
      const className = value.attrs?.class
        ? ` class="${escapeHtml(String(value.attrs.class))}"`
        : '';

      return `<table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation"${className} style="${escapeHtml(box.join(';'))}"><tbody><tr><td style="${escapeHtml(padding.join(';'))}">${children}</td></tr></tbody></table>`;
    }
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

/** Marks a header or footer background that spans the card's full width. */
export const SECTION_BAND_CLASS = 'email-section-band';

/** Marks the card's padded content cell once band rows sit around it. */
export const CARD_CELL_ATTRIBUTE = 'data-card-cell';

/** Marks a band's own card row, which takes no card styles. */
export const SECTION_ROW_ATTRIBUTE = 'data-section-row';

/** The outer HTML of the first table in `html`, if it starts with one. */
const leadingTable = (html: string): string | null => {
  const start = html.search(/\S/);

  if (start < 0 || !/^<table\b/i.test(html.slice(start))) {
    return null;
  }

  const tags = /<table\b[^>]*>|<\/table\s*>/gi;
  tags.lastIndex = start;
  let depth = 0;

  for (let token = tags.exec(html); token; token = tags.exec(html)) {
    depth += /^<table\b/i.test(token[0]) ? 1 : -1;

    if (depth === 0) {
      return html.slice(start, token.index + token[0].length);
    }
  }

  return null;
};

/**
 * The section as a full-width band: its background table alone (dropping the
 * empty paragraph the editor keeps after it), or null for an ordinary section.
 */
export const sectionBand = (html: string): string | null => {
  const table = leadingTable(html);
  const tag = table?.match(/^<table\b[^>]*>/i)?.[0] ?? '';
  const classes = tag.match(/\bclass\s*=\s*(["'])(.*?)\1/i)?.[2] ?? '';

  return table && classes.split(/\s+/).includes(SECTION_BAND_CLASS)
    ? table
    : null;
};

/** Rounds a band's outer corners to match the card's. */
const withCorners = (
  band: string,
  section: SharedEmailSection,
  radius: string,
): string => {
  const corners =
    section === 'header'
      ? `${radius} ${radius} 0 0`
      : `0 0 ${radius} ${radius}`;

  return band.replace(/^<table\b[^>]*>/i, (tag) => {
    const style = tag.match(/\bstyle\s*=\s*(["'])(.*?)\1/i);

    if (!style) {
      return tag.replace(/>$/, ` style="border-radius:${corners}">`);
    }

    const declarations = style[2]
      .split(';')
      .filter((rule) => rule.trim() && !/^\s*border-radius\s*:/i.test(rule));

    return tag.replace(
      style[0],
      `style="${[...declarations, `border-radius:${corners}`].join(';')}"`,
    );
  });
};

const bandRow = (section: SharedEmailSection, band: string): string =>
  `<tr><td ${SECTION_ROW_ATTRIBUTE}="" style="padding:0">${wrapSection(section, band)}</td></tr>`;

const injectIntoCard = (
  html: string,
  header: string,
  footer: string,
  cardRadius?: string,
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

  const headerBand = sectionBand(header);
  const footerBand = sectionBand(footer);
  const start = cell.index + cell[0].length;
  const end = closingCell.index;
  const inner = `${headerBand ? '' : wrapSection('header', header)}${html.slice(start, end)}${footerBand ? '' : wrapSection('footer', footer)}`;

  if (!headerBand && !footerBand) {
    return `${html.slice(0, start)}${inner}${html.slice(end)}`;
  }

  // Bands get rows of their own, so their background reaches the card edges.
  const rowStart = html.toLowerCase().lastIndexOf('<tr', cell.index);
  const rowEndMatch = /<\/tr\s*>/i.exec(html.slice(end));

  if (rowStart < card.index || !rowEndMatch) {
    return null;
  }

  const rowEnd = end + rowEndMatch.index + rowEndMatch[0].length;
  const radius =
    cardRadius ??
    card[0].match(/border-radius\s*:\s*([^;"']+)/i)?.[1]?.trim() ??
    '0';
  const cellTag = cell[0].replace(/^<td\b/i, `<td ${CARD_CELL_ATTRIBUTE}=""`);

  return [
    html.slice(0, rowStart),
    headerBand
      ? bandRow('header', withCorners(headerBand, 'header', radius))
      : '',
    html.slice(rowStart, cell.index),
    cellTag,
    inner,
    html.slice(end, rowEnd),
    footerBand
      ? bandRow('footer', withCorners(footerBand, 'footer', radius))
      : '',
    html.slice(rowEnd),
  ].join('');
};

/** Injects shared fragments into each email's content card before Liquid rendering. */
export const applySharedEmailSections = (
  html: string,
  sections: { header?: string; footer?: string },
  /**
   * The card's corner radius (a CSS length) when a design will restyle the
   * card; otherwise a band copies the radius the card has in the HTML.
   */
  cardRadius?: string,
): string => {
  const header = sections.header ?? '';
  const footer = sections.footer ?? '';
  const cardHtml = injectIntoCard(html, header, footer, cardRadius);

  if (cardHtml) {
    return cardHtml;
  }

  return html
    .replace(/(<body\b[^>]*>)/i, `$1${wrapSection('header', header)}`)
    .replace(/<\/body\s*>/i, `${wrapSection('footer', footer)}</body>`);
};
