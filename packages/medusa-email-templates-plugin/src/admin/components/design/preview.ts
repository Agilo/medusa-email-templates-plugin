import type { EmailDesignThemeOptions } from '../../lib/types';

export const applyEmailDesignToPreview = (
  html: string,
  options: EmailDesignThemeOptions,
): string => {
  const buttonBackground =
    options.buttonStyle === 'solid' ? options.buttonBackground : 'transparent';
  const buttonText =
    options.buttonStyle === 'solid'
      ? options.buttonTextColor
      : options.accentColor;
  const buttonBorder =
    options.buttonStyle === 'outline'
      ? `1px solid ${options.accentColor}`
      : '0';
  const dividerStyle =
    options.dividerStyle === 'none'
      ? 'none'
      : `${options.dividerThickness}px ${options.dividerStyle} ${options.dividerColor}`;
  // React Email's Container is exported as a centered, max-width table. It
  // does not preserve the data-card marker used by the built-in templates.
  const cardSelector = '[data-card], table[align="center"][style*="max-width"]';
  const previewStyles = `<style id="email-design-live-preview">
    body { background-color: ${options.pageBackground} !important; color: ${options.textColor} !important; font-family: ${options.fontFamily} !important; font-size: ${options.bodyFontSize}px !important; font-weight: ${options.bodyFontWeight} !important; line-height: ${options.lineHeight} !important; }
    [data-page] > tbody > tr > td { background-color: ${options.pageBackground} !important; padding: ${options.pageGutter}px !important; }
    ${cardSelector} { width: 100% !important; max-width: ${options.cardWidth}px !important; background-color: ${options.cardBackground} !important; border: 1px solid ${options.borderColor} !important; border-radius: ${options.cardRadius}px !important; }
    ${cardSelector} > tbody > tr > td { padding: ${options.cardPadding}px !important; }
    h1, h2, h3 { color: ${options.textColor} !important; font-family: ${options.fontFamily} !important; font-size: ${options.headingFontSize}px !important; font-weight: ${options.headingFontWeight} !important; line-height: ${options.lineHeight} !important; }
    h1 + *, h2 + *, h3 + *, hr + * { margin-top: ${options.sectionSpacing}px !important; }
    ${cardSelector} > tbody > tr + tr > td { padding-top: ${options.sectionSpacing}px !important; }
    p { color: ${options.textColor} !important; font-family: ${options.fontFamily} !important; font-size: ${options.bodyFontSize}px !important; font-weight: ${options.bodyFontWeight} !important; line-height: ${options.lineHeight} !important; margin-bottom: ${options.paragraphSpacing}px !important; }
    small, [data-muted], p:last-of-type { color: ${options.mutedColor} !important; }
    [data-id="react-email-button"] { background-color: ${buttonBackground} !important; color: ${buttonText} !important; border: ${buttonBorder} !important; border-radius: ${options.buttonRadius}px !important; font-family: ${options.fontFamily} !important; font-size: ${options.bodyFontSize}px !important; font-weight: ${options.bodyFontWeight} !important; }
    a:not([data-id="react-email-button"]) { color: ${options.accentColor} !important; text-decoration: ${options.linkStyle === 'underline' ? 'underline' : 'none'} !important; }
    hr, [data-divider] { border: 0 !important; border-top: ${dividerStyle} !important; }
    ${cardSelector} td[style*="border-bottom"], ${cardSelector} td[style*="border-top"] { border-color: ${options.dividerColor} !important; border-style: ${options.dividerStyle === 'none' ? 'none' : options.dividerStyle} !important; border-width: ${options.dividerStyle === 'none' ? 0 : options.dividerThickness}px !important; }
  </style>`;

  if (html.includes('</head>')) {
    return html.replace('</head>', `${previewStyles}</head>`);
  }

  return `${previewStyles}${html}`;
};
