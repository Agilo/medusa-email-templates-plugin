import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { invalidDataError } from '../../lib/errors';
import {
  resolveEmailDesignConfiguration,
  type EmailDesignConfiguration,
  type PostEmailDesignConfiguration,
} from '../../lib/email-design-configuration';
import {
  findEmailDesignPreset,
  resolveEmailDesignPresets,
} from '../../lib/email-design-presets';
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
    const presets = resolveEmailDesignPresets(
      service.getOptions().email_design_presets,
    );
    const current = resolveEmailDesignConfiguration(
      existing as unknown as Partial<EmailDesignConfiguration> | undefined,
    );
    const activePreset = input.active_preset ?? current.active_preset;
    const selectedPreset = findEmailDesignPreset(presets, activePreset);

    if (!selectedPreset) {
      throw invalidDataError(`Unknown email design preset "${activePreset}".`);
    }

    const presetChanged = activePreset !== current.active_preset;
    const themeBase = presetChanged
      ? selectedPreset.theme_options
      : current.theme_options;
    const next = resolveEmailDesignConfiguration({
      ...current,
      ...input,
      active_preset: activePreset,
      theme_options: {
        ...themeBase,
        ...input.theme_options,
      },
      header_content:
        input.header_content !== undefined
          ? input.header_content
          : (existing?.header_content ??
            (presetChanged
              ? selectedPreset.header_content
              : current.header_content)),
      footer_content:
        input.footer_content !== undefined
          ? input.footer_content
          : (existing?.footer_content ??
            (presetChanged
              ? selectedPreset.footer_content
              : current.footer_content)),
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
