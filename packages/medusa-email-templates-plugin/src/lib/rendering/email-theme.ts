import { extendTheme } from '@react-email/editor/plugins';

import { EMAIL_DESIGN } from '../events/built-in/default-templates/design';
import type { EmailDesignConfiguration } from '../email-design-configuration';

/** Shared theme used by the Admin canvas and the server-side email compiler. */
export const createEmailTheme = (
  design: EmailDesignConfiguration['theme_options'] = EMAIL_DESIGN,
) =>
  extendTheme('basic', {
    body: {
      backgroundColor: design.pageBackground,
      color: design.textColor,
      fontFamily: design.fontFamily,
      fontSize: design.bodyFontSize,
      fontWeight: design.bodyFontWeight,
      lineHeight: design.lineHeight * 100,
    },
    container: {
      backgroundColor: design.cardBackground,
      color: design.textColor,
      width: design.cardWidth,
      borderRadius: design.cardRadius,
      margin: `${design.pageGutter}px auto`,
      borderColor: design.borderColor,
      /* React Email export reads longhands; the Inspector reads the shorthand. */
      padding: design.cardPadding,
      paddingTop: design.cardPadding,
      paddingRight: design.cardPadding,
      paddingBottom: design.cardPadding,
      paddingLeft: design.cardPadding,
    },
    h1: {
      color: design.textColor,
      fontFamily: design.fontFamily,
      fontSize: design.headingFontSize,
      fontWeight: design.headingFontWeight,
      lineHeight: design.lineHeight * 100,
      marginBottom: `${design.sectionSpacing}px`,
      paddingTop: 0,
      paddingBottom: 0,
    },
    h2: {
      color: design.textColor,
      fontFamily: design.fontFamily,
      fontSize: design.headingFontSize,
      fontWeight: design.headingFontWeight,
      lineHeight: design.lineHeight * 100,
      marginBottom: `${design.sectionSpacing}px`,
      paddingTop: 0,
      paddingBottom: 0,
    },
    h3: {
      color: design.textColor,
      fontFamily: design.fontFamily,
      fontSize: design.headingFontSize,
      fontWeight: design.headingFontWeight,
      lineHeight: design.lineHeight * 100,
      marginBottom: `${design.sectionSpacing}px`,
      paddingTop: 0,
      paddingBottom: 0,
    },
    paragraph: {
      color: design.textColor,
      fontFamily: design.fontFamily,
      fontSize: design.bodyFontSize,
      fontWeight: design.bodyFontWeight,
      lineHeight: design.lineHeight,
      marginBottom: `${design.paragraphSpacing}px`,
      paddingTop: 0,
      paddingBottom: 0,
    },
    link: {
      color: design.accentColor,
      textDecoration: design.linkStyle === 'underline' ? 'underline' : 'none',
    },
    button: {
      backgroundColor:
        design.buttonStyle === 'solid'
          ? design.buttonBackground
          : 'transparent',
      color:
        design.buttonStyle === 'solid'
          ? design.buttonTextColor
          : design.accentColor,
      border:
        design.buttonStyle === 'outline'
          ? `1px solid ${design.accentColor}`
          : '0',
      borderRadius: design.buttonRadius,
    },
  });
