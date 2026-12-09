import { EMAIL_DESIGN } from './events/built-in/default-templates/design';
import type { EmailDesignConfiguration } from './email-design-configuration';
import {
  applySharedEmailSections,
  resolveSharedEmailSectionHtml,
} from './shared-email-sections';
import { composeEmailDocument } from './rendering/compose-email-document';
import type { EmailTemplateSource } from './rendering/render-template';

const styleForTag = (
  tag: string,
  attributes: string,
  options: EmailDesignConfiguration['theme_options'],
  replaceDefaults: boolean,
): string | null => {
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

  const setDefault = (
    property: string,
    original: string,
    value: string,
    shorthand?: string,
  ) => {
    const current = declarations.get(property);
    const hasExplicitShorthand = shorthand && declarations.has(shorthand);

    if (
      current === undefined
        ? !hasExplicitShorthand || replaceDefaults
        : replaceDefaults && current.toLowerCase() === original.toLowerCase()
    ) {
      declarations.set(property, value);
    }
  };

  const isCard =
    /\bdata-card(?:\s|=|>)/i.test(attributes) ||
    (tag === 'table' &&
      /\balign=["']center["']/i.test(attributes) &&
      declarations.get('max-width') === `${EMAIL_DESIGN.cardWidth}px`);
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

  if (tag === 'td') {
    setDefault(
      'background-color',
      EMAIL_DESIGN.pageBackground,
      options.pageBackground,
    );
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
    setDefault(
      'margin-bottom',
      `${EMAIL_DESIGN.paragraphSpacing}px`,
      `${options.paragraphSpacing}px`,
      'margin',
    );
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
    setDefault(
      'border-top',
      `${EMAIL_DESIGN.dividerThickness}px ${EMAIL_DESIGN.dividerStyle} ${EMAIL_DESIGN.dividerColor}`,
      options.dividerStyle === 'none'
        ? '0'
        : `${options.dividerThickness}px ${options.dividerStyle} ${options.dividerColor}`,
    );
  }

  if (declarations.size === 0) {
    return null;
  }

  return [...declarations]
    .map(([property, value]) => `${property}:${value}`)
    .join(';');
};

/** Apply global theme values only where markup still has the built-in defaults. */
export const applyEmailTheme = (
  html: string,
  options: EmailDesignConfiguration['theme_options'],
  replaceDefaults = false,
): string =>
  html.replace(
    /<(body|table|td|h[1-3]|p|a|hr)\b([^>]*)>/gi,
    (tagHtml, tag, attrs) => {
      const style = styleForTag(
        String(tag).toLowerCase(),
        attrs,
        options,
        replaceDefaults,
      );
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
  const withSections = applySharedEmailSections(template.html_template ?? '', {
    header,
    footer,
  });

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
