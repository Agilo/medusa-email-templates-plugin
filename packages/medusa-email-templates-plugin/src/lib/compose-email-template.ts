import {
  EMAIL_DESIGN,
  SECTION_GAP,
} from './events/built-in/default-templates/design';
import type { EmailDesignConfiguration } from './email-design-configuration';
import {
  applySharedEmailSections,
  CARD_CELL_ATTRIBUTE,
  resolveSharedEmailSectionHtml,
} from './shared-email-sections';
import { composeEmailDocument } from './rendering/compose-email-document';
import type { EmailTemplateSource } from './rendering/render-template';

/**
 * Which layout cell a `<td>` is. Only these two cells take global styles:
 * restyling every cell would paint the page colour over the card and pad
 * every row and column with the card padding.
 */
type LayoutCell = 'page' | 'card' | null;

const parseStyle = (attributes: string): Map<string, string> => {
  const styleMatch = attributes.match(/\bstyle\s*=\s*(["'])(.*?)\1/i);
  const declarations = new Map<string, string>();

  for (const declaration of styleMatch?.[2].split(';') ?? []) {
    const separator = declaration.indexOf(':');
    if (separator > 0) {
      declarations.set(
        declaration.slice(0, separator).trim().toLowerCase(),
        declaration.slice(separator + 1).trim(),
      );
    }
  }

  return declarations;
};

const isCardTable = (
  tag: string,
  attributes: string,
  declarations: Map<string, string>,
): boolean =>
  /\bdata-card(?:\s|=|>)/i.test(attributes) ||
  (tag === 'table' &&
    /\balign=["']center["']/i.test(attributes) &&
    declarations.get('max-width') === `${EMAIL_DESIGN.cardWidth}px`);

/** The bottom value of a 1–4 value `margin`/`padding` shorthand. */
const shorthandBottom = (value: string): string | undefined => {
  const parts = value.trim().split(/\s+/);

  return parts.length >= 3 ? parts[2] : parts[0];
};

const isSameLength = (a: string, b: string): boolean => {
  const normalize = (value: string) =>
    value.trim().toLowerCase().replace(/^0px$/, '0');

  return normalize(a) === normalize(b);
};

/** The top value of a 1–4 value `margin`/`padding` shorthand. */
const shorthandTop = (value: string): string | undefined =>
  value.trim().split(/\s+/)[0];

const DEFAULT_DIVIDER = `${EMAIL_DESIGN.dividerThickness}px ${EMAIL_DESIGN.dividerStyle} ${EMAIL_DESIGN.dividerColor}`;

const isDefaultDivider = (value: string): boolean =>
  value.trim().replace(/\s+/g, ' ').toLowerCase() ===
  DEFAULT_DIVIDER.toLowerCase();

const dividerRule = (
  options: EmailDesignConfiguration['theme_options'],
): string =>
  options.dividerStyle === 'none'
    ? '0'
    : `${options.dividerThickness}px ${options.dividerStyle} ${options.dividerColor}`;

const styleForTag = (
  tag: string,
  attributes: string,
  options: EmailDesignConfiguration['theme_options'],
  replaceDefaults: boolean,
  cell: LayoutCell = null,
): string | null => {
  const declarations = parseStyle(attributes);

  const setDefault = (
    property: string,
    original: string,
    value: string,
    shorthand?: string,
  ) => {
    const current = declarations.get(property);
    const shorthandValue = shorthand ? declarations.get(shorthand) : undefined;

    if (current === undefined) {
      // An explicit shorthand is the author's spacing: replace it only when
      // it still carries the built-in default.
      const bottom =
        shorthandValue === undefined
          ? undefined
          : shorthandBottom(shorthandValue);

      if (
        shorthandValue === undefined ||
        (replaceDefaults &&
          bottom !== undefined &&
          isSameLength(bottom, original))
      ) {
        declarations.set(property, value);
      }

      return;
    }

    if (replaceDefaults && current.toLowerCase() === original.toLowerCase()) {
      declarations.set(property, value);
    }
  };

  /**
   * In default templates, swap a gap that still equals the default section
   * spacing for the chosen one. Returns whether it did.
   */
  const replaceSectionGap = (
    property: string,
    shorthand: string,
    side: (value: string) => string | undefined,
  ): boolean => {
    if (!replaceDefaults) {
      return false;
    }

    const current = declarations.get(property);
    const shorthandValue = declarations.get(shorthand);
    const gap =
      current ??
      (shorthandValue === undefined ? undefined : side(shorthandValue));

    if (gap === undefined || !isSameLength(gap, SECTION_GAP)) {
      return false;
    }

    declarations.set(property, `${options.sectionSpacing}px`);
    return true;
  };

  const serialize = () =>
    [...declarations]
      .map(([property, value]) => `${property}:${value}`)
      .join(';');

  const isCard = isCardTable(tag, attributes, declarations);
  const isButton = /data-id=["']react-email-button["']/i.test(attributes);

  if (tag === 'body') {
    setDefault(
      'background-color',
      EMAIL_DESIGN.pageBackground,
      options.pageBackground,
    );
    setDefault('font-family', EMAIL_DESIGN.fontFamily, options.fontFamily);
    setDefault('color', EMAIL_DESIGN.textColor, options.textColor);
    setDefault(
      'font-size',
      `${EMAIL_DESIGN.bodyFontSize}px`,
      `${options.bodyFontSize}px`,
    );
    setDefault(
      'font-weight',
      String(EMAIL_DESIGN.bodyFontWeight),
      String(options.bodyFontWeight),
    );
    setDefault(
      'line-height',
      String(EMAIL_DESIGN.lineHeight),
      String(options.lineHeight),
    );
  }

  if (tag === 'td' && cell === 'page') {
    setDefault(
      'background-color',
      EMAIL_DESIGN.pageBackground,
      options.pageBackground,
    );
  }

  if (tag === 'td' && cell === 'card') {
    setDefault(
      'padding',
      `${EMAIL_DESIGN.cardPadding}px`,
      `${options.cardPadding}px`,
    );
  }

  if (tag === 'table' && isCard) {
    setDefault(
      'max-width',
      `${EMAIL_DESIGN.cardWidth}px`,
      `${options.cardWidth}px`,
    );
    setDefault(
      'background-color',
      EMAIL_DESIGN.cardBackground,
      options.cardBackground,
    );
    setDefault(
      'border-radius',
      `${EMAIL_DESIGN.cardRadius}px`,
      `${options.cardRadius}px`,
    );
    setDefault(
      'margin',
      `${EMAIL_DESIGN.pageGutter}px auto`,
      `${options.pageGutter}px auto`,
    );
    if (!declarations.has('border')) {
      declarations.set('border', `1px solid ${options.borderColor}`);
    }
  }

  if (/^h[1-3]$/.test(tag)) {
    setDefault('font-family', EMAIL_DESIGN.fontFamily, options.fontFamily);
    setDefault(
      'font-size',
      `${EMAIL_DESIGN.headingFontSize}px`,
      `${options.headingFontSize}px`,
    );
    setDefault(
      'font-weight',
      String(EMAIL_DESIGN.headingFontWeight),
      String(options.headingFontWeight),
    );
    setDefault(
      'line-height',
      String(EMAIL_DESIGN.lineHeight),
      String(options.lineHeight),
    );
    setDefault('color', EMAIL_DESIGN.textColor, options.textColor);
    setDefault(
      'margin-bottom',
      `${EMAIL_DESIGN.sectionSpacing}px`,
      `${options.sectionSpacing}px`,
      'margin',
    );
  }

  if (tag === 'p') {
    setDefault('font-family', EMAIL_DESIGN.fontFamily, options.fontFamily);
    setDefault(
      'font-size',
      `${EMAIL_DESIGN.bodyFontSize}px`,
      `${options.bodyFontSize}px`,
    );
    setDefault(
      'font-weight',
      String(EMAIL_DESIGN.bodyFontWeight),
      String(options.bodyFontWeight),
    );
    setDefault(
      'line-height',
      String(EMAIL_DESIGN.lineHeight),
      String(options.lineHeight),
    );
    setDefault('color', EMAIL_DESIGN.textColor, options.textColor);
    setDefault('color', EMAIL_DESIGN.mutedColor, options.mutedColor);
    // A default paragraph that closes a block (before a table, button or the
    // footer) is spaced by the section gap, not the paragraph gap.
    if (!replaceSectionGap('margin-bottom', 'margin', shorthandBottom)) {
      setDefault(
        'margin-bottom',
        `${EMAIL_DESIGN.paragraphSpacing}px`,
        `${options.paragraphSpacing}px`,
        'margin',
      );
    }
    replaceSectionGap('margin-top', 'margin', shorthandTop);
  }

  // Blocks of default templates: a wrapper below a button, and the first
  // totals row, whose cells hold the gap above the totals.
  if (tag === 'div') {
    return replaceSectionGap('margin-bottom', 'margin', shorthandBottom)
      ? serialize()
      : null;
  }

  // Longhand only: the totals row spaces itself with `padding-top`, while a
  // shorthand `padding` is a box's own inset (such as a section background).
  if (tag === 'td' && cell === null) {
    replaceSectionGap('padding-top', '', shorthandTop);
  }

  if (tag === 'a') {
    if (isButton) {
      setDefault('font-family', EMAIL_DESIGN.fontFamily, options.fontFamily);
      setDefault(
        'font-size',
        `${EMAIL_DESIGN.bodyFontSize}px`,
        `${options.bodyFontSize}px`,
      );
      setDefault(
        'font-weight',
        String(EMAIL_DESIGN.bodyFontWeight),
        String(options.bodyFontWeight),
      );
      setDefault(
        'background-color',
        EMAIL_DESIGN.buttonBackground,
        options.buttonStyle === 'solid'
          ? options.buttonBackground
          : 'transparent',
      );
      setDefault(
        'color',
        EMAIL_DESIGN.buttonTextColor,
        options.buttonStyle === 'solid'
          ? options.buttonTextColor
          : options.accentColor,
      );
      setDefault(
        'border-radius',
        `${EMAIL_DESIGN.buttonRadius}px`,
        `${options.buttonRadius}px`,
      );
      if (options.buttonStyle === 'outline' && !declarations.has('border')) {
        declarations.set('border', `1px solid ${options.accentColor}`);
      }
    } else {
      setDefault('color', EMAIL_DESIGN.accentColor, options.accentColor);
      setDefault(
        'text-decoration',
        'underline',
        options.linkStyle === 'underline' ? 'underline' : 'none',
      );
    }
  }

  if (tag === 'hr') {
    setDefault('border-top', DEFAULT_DIVIDER, dividerRule(options));
  }

  // Built-in layouts draw row rules as cell borders, not <hr>: theme the
  // ones that still carry the default rule, and leave any other border alone.
  if (tag === 'td' && cell === null && replaceDefaults) {
    for (const side of ['border-top', 'border-bottom']) {
      const current = declarations.get(side);

      if (current !== undefined && isDefaultDivider(current)) {
        declarations.set(side, dividerRule(options));
      }
    }
  }

  if (declarations.size === 0) {
    return null;
  }

  return serialize();
};

/** Apply global theme values only where markup still has the built-in defaults. */
export const applyEmailTheme = (
  html: string,
  options: EmailDesignConfiguration['theme_options'],
  replaceDefaults = false,
): string => {
  // The first cell after the page or card table is that table's layout cell,
  // unless the card's cell is marked: then band rows come before it.
  const markedCardCell = html.includes(CARD_CELL_ATTRIBUTE);
  let pendingCell: LayoutCell = null;

  return html.replace(
    /<(body|table|td|div|h[1-3]|p|a|hr)\b([^>]*)>/gi,
    (tagHtml, tag: string, attrs: string) => {
      const tagName = tag.toLowerCase();
      let cell: LayoutCell = null;

      if (tagName === 'table') {
        if (/\bdata-page(?:\s|=|>|$)/i.test(attrs)) {
          pendingCell = 'page';
        } else if (
          !markedCardCell &&
          isCardTable(tagName, attrs, parseStyle(attrs))
        ) {
          pendingCell = 'card';
        }
      } else if (tagName === 'td') {
        cell = attrs.includes(CARD_CELL_ATTRIBUTE) ? 'card' : pendingCell;
        pendingCell = null;
      }

      const style = styleForTag(tagName, attrs, options, replaceDefaults, cell);
      if (!style) {
        return tagHtml;
      }

      if (/\bstyle\s*=/i.test(attrs)) {
        return tagHtml.replace(
          /\bstyle\s*=\s*(["']).*?\1/i,
          `style="${style}"`,
        );
      }

      return tagHtml.replace(/>$/, ` style="${style}">`);
    },
  );
};

export const composeEmailTemplate = async (
  template: EmailTemplateSource,
  design: EmailDesignConfiguration,
): Promise<EmailTemplateSource> => {
  if (template.apply_global_design) {
    const documentHtml = await composeEmailDocument(template, design);

    if (documentHtml) {
      return { ...template, html_template: documentHtml };
    }
  }

  const sectionOptions = template.section_options;
  const sharedHeader = resolveSharedEmailSectionHtml(design.header_content);
  const sharedFooter = resolveSharedEmailSectionHtml(design.footer_content);
  const header =
    sectionOptions?.header_mode === 'custom'
      ? resolveSharedEmailSectionHtml(sectionOptions.header_content)
      : sectionOptions?.header_mode === 'hidden'
        ? ''
        : sharedHeader;
  const footer =
    sectionOptions?.footer_mode === 'custom'
      ? resolveSharedEmailSectionHtml(sectionOptions.footer_content)
      : sectionOptions?.footer_mode === 'hidden'
        ? ''
        : sharedFooter;
  const withSections = applySharedEmailSections(
    template.html_template ?? '',
    { header, footer },
    // The design restyles the card afterwards; bands must match it.
    template.apply_global_design
      ? `${design.theme_options.cardRadius}px`
      : undefined,
  );

  return {
    ...template,
    html_template: template.apply_global_design
      ? applyEmailTheme(
          withSections,
          design.theme_options,
          template.is_default_html,
        )
      : withSections,
  };
};
