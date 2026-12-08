import { z } from '@medusajs/framework/zod';

import { EMAIL_DESIGN } from './events/built-in/default-templates/design';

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
  cardWidth: z.number().int().min(320).max(800),
  cardRadius: z.number().int().min(0).max(48),
  cardPadding: z.number().int().min(0).max(96),
  pageGutter: z.number().int().min(0).max(64),
  fontFamily: z.string().min(1).max(256),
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
  stored?: Partial<EmailDesignConfiguration> | null,
): EmailDesignConfiguration => ({
  active_preset:
    stored?.active_preset ?? DEFAULT_EMAIL_DESIGN_CONFIGURATION.active_preset,
  theme_options: {
    ...DEFAULT_EMAIL_DESIGN_CONFIGURATION.theme_options,
    ...stored?.theme_options,
  },
  header_content: stored?.header_content ?? null,
  footer_content: stored?.footer_content ?? null,
});
