import { z } from '@medusajs/framework/zod';

import { EMAIL_DESIGN } from './events/built-in/default-templates/design';
import {
  EmailDesignThemeOptionsSchema,
  EmailEditorDocumentSchema,
} from './email-design-configuration';

const starterDocument = (text: string): Record<string, unknown> => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text }],
    },
  ],
});

export const EmailDesignPresetSchema = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(64),
  name: z.string().min(1).max(64),
  description: z.string().min(1).max(240),
  theme_options: EmailDesignThemeOptionsSchema,
  preview: z.strictObject({
    heading: z.string().min(1).max(80),
    body: z.string().min(1).max(160),
    button: z.string().min(1).max(40),
  }),
  header_content: EmailEditorDocumentSchema.optional(),
  footer_content: EmailEditorDocumentSchema.optional(),
});

export type EmailDesignPreset = z.infer<typeof EmailDesignPresetSchema>;

export const BUILT_IN_EMAIL_DESIGN_PRESETS = [
  {
    id: 'default',
    name: 'Minimal',
    description:
      'Quiet colors, compact spacing and a clean sans-serif typeface.',
    theme_options: { ...EMAIL_DESIGN },
    preview: {
      heading: 'Order confirmed',
      body: 'A clear, simple summary of the order.',
      button: 'View order',
    },
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'A soft canvas, rounded card and generous breathing room.',
    theme_options: {
      ...EMAIL_DESIGN,
      pageBackground: '#eef2ff',
      textColor: '#1e293b',
      mutedColor: '#64748b',
      accentColor: '#4f46e5',
      borderColor: '#c7d2fe',
      buttonBackground: '#4f46e5',
      buttonTextColor: '#ffffff',
      dividerColor: '#c7d2fe',
      cardRadius: 16,
      cardPadding: 32,
      pageGutter: 16,
      sectionSpacing: 28,
      lineHeight: 1.6,
      buttonRadius: 20,
      linkStyle: 'clean',
      dividerStyle: 'dashed',
    },
    preview: {
      heading: 'Your order is on its way',
      body: 'A fresh, spacious layout for store updates.',
      button: 'Track order',
    },
    header_content: starterDocument('Your Store'),
    footer_content: starterDocument('Thanks for shopping with us.'),
  },
  {
    id: 'editorial',
    name: 'Editorial',
    description:
      'Warm paper tones, a wider canvas and classic serif typography.',
    theme_options: {
      ...EMAIL_DESIGN,
      pageBackground: '#f5f1e9',
      cardBackground: '#fffdf8',
      textColor: '#29251f',
      mutedColor: '#746c60',
      accentColor: '#8f4e3b',
      borderColor: '#d5c9b8',
      buttonBackground: '#8f4e3b',
      buttonTextColor: '#ffffff',
      dividerColor: '#d5c9b8',
      cardWidth: 640,
      cardRadius: 0,
      cardPadding: 36,
      pageGutter: 16,
      sectionSpacing: 32,
      paragraphSpacing: 16,
      headingFontSize: 30,
      headingFontWeight: 600,
      lineHeight: 1.65,
      buttonStyle: 'text',
      buttonRadius: 0,
      fontFamily: "Georgia,'Times New Roman',serif",
    },
    preview: {
      heading: 'A note about your order',
      body: 'A considered, magazine-inspired composition.',
      button: 'Read details',
    },
    header_content: starterDocument('The Store Journal'),
    footer_content: starterDocument('We appreciate your business.'),
  },
  {
    id: 'bold',
    name: 'Bold',
    description: 'Strong contrast, vivid color and decisive typography.',
    theme_options: {
      ...EMAIL_DESIGN,
      pageBackground: '#17152b',
      cardBackground: '#ffffff',
      textColor: '#2b2147',
      mutedColor: '#74668d',
      accentColor: '#e11d48',
      borderColor: '#312e4b',
      buttonBackground: '#e11d48',
      buttonTextColor: '#ffffff',
      dividerColor: '#312e4b',
      cardRadius: 4,
      cardPadding: 32,
      pageGutter: 16,
      headingFontSize: 30,
      headingFontWeight: 700,
      bodyFontWeight: 500,
      lineHeight: 1.35,
      buttonRadius: 2,
      dividerThickness: 2,
      fontFamily: "'Segoe UI',Helvetica,Arial,sans-serif",
    },
    preview: {
      heading: 'ORDER CONFIRMED',
      body: 'High contrast for announcements that stand out.',
      button: 'VIEW ORDER',
    },
    header_content: starterDocument('YOUR STORE'),
    footer_content: starterDocument('Questions? Reply to this email.'),
  },
] satisfies EmailDesignPreset[];

export const resolveEmailDesignPresets = (
  customPresets: EmailDesignPreset[] = [],
): EmailDesignPreset[] => {
  const presets: EmailDesignPreset[] = [...BUILT_IN_EMAIL_DESIGN_PRESETS];
  const ids = new Set(presets.map(({ id }) => id));

  for (const candidate of customPresets) {
    const parsed = EmailDesignPresetSchema.safeParse(candidate);

    if (!parsed.success) {
      throw new Error(
        `Invalid custom email design preset: ${parsed.error.message}`,
      );
    }

    if (ids.has(parsed.data.id)) {
      throw new Error(
        `An email design preset with id "${parsed.data.id}" is already registered.`,
      );
    }

    ids.add(parsed.data.id);
    presets.push(parsed.data);
  }

  return presets;
};

export const findEmailDesignPreset = (
  presets: EmailDesignPreset[],
  id: string,
): EmailDesignPreset | undefined => presets.find((preset) => preset.id === id);
