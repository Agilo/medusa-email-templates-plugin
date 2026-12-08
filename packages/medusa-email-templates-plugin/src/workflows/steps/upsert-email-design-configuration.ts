import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import {
  resolveEmailDesignConfiguration,
  type EmailDesignConfiguration,
  type PostEmailDesignConfiguration,
} from '../../lib/email-design-configuration';
import { EMAIL_TEMPLATES_MODULE } from '../../modules/email-templates';
import type EmailTemplatesModuleService from '../../modules/email-templates/service';

type Snapshot = EmailDesignConfiguration & { id: string };
type Compensation = { created_id: string | null; previous: Snapshot | null };

export const upsertEmailDesignConfigurationStep = createStep(
  'upsert-email-design-configuration',
  async (input: PostEmailDesignConfiguration, { container }) => {
    const service = container.resolve<EmailTemplatesModuleService>(
      EMAIL_TEMPLATES_MODULE,
    );
    const [existing] = await service.listEmailDesignConfigurations({
      configuration_key: 'default',
    });
    const current = resolveEmailDesignConfiguration(
      existing as unknown as Partial<EmailDesignConfiguration> | undefined,
    );
    const next = resolveEmailDesignConfiguration({
      ...current,
      ...input,
      theme_options: {
        ...current.theme_options,
        ...input.theme_options,
      },
    });
    const data = {
      configuration_key: 'default',
      active_preset: next.active_preset,
      theme_options: next.theme_options,
      header_content: next.header_content,
      footer_content: next.footer_content,
    };

    if (existing) {
      const updated = await service.updateEmailDesignConfigurations({
        id: existing.id,
        ...data,
      });

      return new StepResponse(updated, {
        created_id: null,
        previous: { ...current, id: existing.id },
      } satisfies Compensation);
    }

    const created = await service.createEmailDesignConfigurations(data);

    return new StepResponse(created, {
      created_id: created.id,
      previous: null,
    } satisfies Compensation);
  },
  async (compensation: Compensation | undefined, { container }) => {
    if (!compensation) {
      return;
    }

    const service = container.resolve<EmailTemplatesModuleService>(
      EMAIL_TEMPLATES_MODULE,
    );

    if (compensation.created_id) {
      await service.deleteEmailDesignConfigurations(compensation.created_id);
    } else if (compensation.previous) {
      const { id, ...previous } = compensation.previous;
      await service.updateEmailDesignConfigurations({ id, ...previous });
    }
  },
);
