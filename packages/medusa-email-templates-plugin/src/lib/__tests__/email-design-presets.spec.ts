import { describe, expect, it } from 'vitest';

import {
  BUILT_IN_EMAIL_DESIGN_PRESETS,
  EmailDesignPresetSchema,
  resolveEmailDesignPresets,
} from '../email-design-presets';

const luminance = (hex: string): number => {
  const [red, green, blue] = hex
    .slice(1)
    .match(/.{2}/g)!
    .map((channel) => parseInt(channel, 16) / 255)
    .map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrastRatio = (foreground: string, background: string): number => {
  const first = luminance(foreground);
  const second = luminance(background);

  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
};

describe('email design presets', () => {
  it('keeps every built-in preset valid and uniquely named', () => {
    expect(
      BUILT_IN_EMAIL_DESIGN_PRESETS.every(
        (preset) => EmailDesignPresetSchema.safeParse(preset).success,
      ),
    ).toBe(true);
    expect(
      new Set(BUILT_IN_EMAIL_DESIGN_PRESETS.map(({ id }) => id)).size,
    ).toBe(BUILT_IN_EMAIL_DESIGN_PRESETS.length);
  });

  it('adds an application preset to the built-ins', () => {
    const [base] = BUILT_IN_EMAIL_DESIGN_PRESETS;
    const customPreset = {
      ...base,
      id: 'seasonal-shop',
      name: 'Seasonal shop',
    };

    expect(
      resolveEmailDesignPresets([customPreset]).map(({ id }) => id),
    ).toContain('seasonal-shop');
  });

  it('rejects custom presets that reuse a built-in ID', () => {
    expect(() =>
      resolveEmailDesignPresets([
        { ...BUILT_IN_EMAIL_DESIGN_PRESETS[0], name: 'Duplicate' },
      ]),
    ).toThrow('already registered');
  });

  it('keeps built-in text, links and buttons above normal-text contrast', () => {
    for (const { id, theme_options: theme } of BUILT_IN_EMAIL_DESIGN_PRESETS) {
      expect(
        contrastRatio(theme.textColor, theme.cardBackground),
        id,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.mutedColor, theme.cardBackground),
        id,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.accentColor, theme.cardBackground),
        id,
      ).toBeGreaterThanOrEqual(4.5);
      if (theme.buttonStyle === 'solid') {
        expect(
          contrastRatio(theme.buttonTextColor, theme.buttonBackground),
          id,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
