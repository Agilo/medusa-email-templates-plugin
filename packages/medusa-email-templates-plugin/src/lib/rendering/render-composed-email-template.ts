import type { EmailDesignConfiguration } from '../email-design-configuration';
import { composeEmailTemplate } from '../compose-email-template';
import type { EmailTemplateSource } from './render-template';
import {
  renderEmailTemplate,
  type RenderedEmailContent,
} from './render-template';

/** Shared render path for Admin preview, test send, and production delivery. */
export const renderComposedEmailTemplate = async (
  template: EmailTemplateSource,
  design: EmailDesignConfiguration,
  data: Record<string, unknown> | null | undefined,
): Promise<RenderedEmailContent> =>
  renderEmailTemplate(await composeEmailTemplate(template, design), data);
