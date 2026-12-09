import { z } from '@medusajs/framework/zod';

import {
  EMAIL_DESIGN,
  EMAIL_SAFE_FONT_OPTIONS,
} from './events/built-in/default-templates/design';

export const DEFAULT_EMAIL_DESIGN_CONFIGURATION = {
  // Keep the original id for stored configurations; it now points to Minimal.
  active_preset: 'default',
  theme_options: { ...EMAIL_DESIGN },
  header_content: null,
  footer_content: null,
} as const;

export const EmailDesignThemeOptionsSchema = z.strictObject({
  pageBackground: z.string().regex(/^#[\da-f]{6}$/i),
  cardBackground: z.string().regex(/^#[\da-f]{6}$/i),
  textColor: z.string().regex(/^#[\da-f]{6}$/i),
  mutedColor: z.string().regex(/^#[\da-f]{6}$/i),
  accentColor: z.string().regex(/^#[\da-f]{6}$/i),
  borderColor: z.string().regex(/^#[\da-f]{6}$/i),
  buttonBackground: z.string().regex(/^#[\da-f]{6}$/i),
  buttonTextColor: z.string().regex(/^#[\da-f]{6}$/i),
  dividerColor: z.string().regex(/^#[\da-f]{6}$/i),
  cardWidth: z.number().int().min(320).max(800),
  cardRadius: z.number().int().min(0).max(48),
  cardPadding: z.number().int().min(0).max(96),
  pageGutter: z.number().int().min(0).max(64),
  sectionSpacing: z.number().int().min(0).max(64),
  paragraphSpacing: z.number().int().min(0).max(40),
  headingFontSize: z.number().int().min(16).max(40),
  bodyFontSize: z.number().int().min(12).max(24),
  headingFontWeight: z.union([
    z.literal(400),
    z.literal(500),
    z.literal(600),
    z.literal(700),
  ]),
  bodyFontWeight: z.union([
    z.literal(400),
    z.literal(500),
    z.literal(600),
    z.literal(700),
  ]),
  lineHeight: z.number().min(1.1).max(2.2),
  buttonStyle: z.enum(['solid', 'outline', 'text']),
  buttonRadius: z.number().int().min(0).max(24),
  linkStyle: z.enum(['underline', 'clean']),
  dividerStyle: z.enum(['solid', 'dashed', 'dotted', 'none']),
  dividerThickness: z.number().int().min(1).max(4),
  fontFamily: z.enum(
    EMAIL_SAFE_FONT_OPTIONS.map(({ value }) => value) as [string, ...string[]],
  ),
});

export const EmailEditorDocumentSchema = z
  .record(z.string(), z.unknown())
  .nullable();

export const PostEmailDesignConfigurationSchema = z.strictObject({
  active_preset: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(64)
    .optional(),
  theme_options: EmailDesignThemeOptionsSchema.partial().optional(),
  header_content: EmailEditorDocumentSchema.optional(),
  footer_content: EmailEditorDocumentSchema.optional(),
});

export type EmailDesignConfiguration = {
  active_preset: string;
  theme_options: z.infer<typeof EmailDesignThemeOptionsSchema>;
  header_content: Record<string, unknown> | null;
  footer_content: Record<string, unknown> | null;
};

export type PostEmailDesignConfiguration = z.infer<
  typeof PostEmailDesignConfigurationSchema
>;

export const resolveEmailDesignConfiguration = (
  stored?: {
    active_preset?: string | null;
    theme_options?: Record<string, unknown> | null;
    header_content?: Record<string, unknown> | null;
    footer_content?: Record<string, unknown> | null;
  } | null,
): EmailDesignConfiguration => {
  const parsedTheme = EmailDesignThemeOptionsSchema.partial().safeParse(
    stored?.theme_options ?? {},
  );

  return {
    active_preset:
      stored?.active_preset ?? DEFAULT_EMAIL_DESIGN_CONFIGURATION.active_preset,
    theme_options: {
      ...DEFAULT_EMAIL_DESIGN_CONFIGURATION.theme_options,
      ...(parsedTheme.success ? parsedTheme.data : {}),
    },
    header_content: stored?.header_content ?? null,
    footer_content: stored?.footer_content ?? null,
  };
};
