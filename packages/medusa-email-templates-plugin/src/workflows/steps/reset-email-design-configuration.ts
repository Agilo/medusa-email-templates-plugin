import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { EMAIL_TEMPLATES_MODULE } from '../../modules/email-templates';
import type EmailTemplatesModuleService from '../../modules/email-templates/service';

type ExistingConfiguration = {
  id: string;
  configuration_key: string;
  active_preset: string;
  theme_options: Record<string, unknown>;
  header_content: Record<string, unknown> | null;
  footer_content: Record<string, unknown> | null;
};

export const resetEmailDesignConfigurationStep = createStep(
  'reset-email-design-configuration',
  async (_input: undefined, { container }) => {
    const service = container.resolve<EmailTemplatesModuleService>(
      EMAIL_TEMPLATES_MODULE,
    );
    const [existing] = await service.listEmailDesignConfigurations({
      configuration_key: 'default',
    });

    if (!existing) {
      return new StepResponse(null, null);
    }

    const previous: ExistingConfiguration = {
      id: existing.id,
      configuration_key: existing.configuration_key,
      active_preset: existing.active_preset,
      theme_options: existing.theme_options as Record<string, unknown>,
      header_content: existing.header_content as Record<string, unknown> | null,
      footer_content: existing.footer_content as Record<string, unknown> | null,
    };

    await service.softDeleteEmailDesignConfigurations(existing.id);

    return new StepResponse(null, previous);
  },
  async (previous: ExistingConfiguration | null | undefined, { container }) => {
    if (!previous) {
      return;
    }

    const service = container.resolve<EmailTemplatesModuleService>(
      EMAIL_TEMPLATES_MODULE,
    );
    await service.restoreEmailDesignConfigurations(previous.id);
  },
);
