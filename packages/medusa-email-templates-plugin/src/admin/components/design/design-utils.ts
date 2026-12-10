import { EMAIL_SAFE_FONT_OPTIONS } from '../../../lib/events/built-in/default-templates/design';
import type { EmailDesignThemeOptions } from '../../lib/types';

export const FONT_OPTIONS = EMAIL_SAFE_FONT_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));

export const fontLabel = (fontFamily: string): string =>
  FONT_OPTIONS.find((option) => option.value === fontFamily)?.label ??
  fontFamily.split(',')[0].replace(/['"]/g, '');

/** Same comparison the save button uses, so the two always agree. */
export const sameTheme = (
  a: EmailDesignThemeOptions,
  b: EmailDesignThemeOptions,
): boolean => JSON.stringify(a) === JSON.stringify(b);

export const PREVIEW_TEMPLATES = [
  { key: 'order-placed', label: 'Order placed' },
  { key: 'password-reset-customer', label: 'Password reset' },
  { key: 'invite-created', label: 'Admin invite' },
] as const;
