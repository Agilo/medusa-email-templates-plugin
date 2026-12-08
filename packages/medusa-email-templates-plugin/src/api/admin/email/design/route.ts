import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from '@medusajs/framework/http';

import {
  DEFAULT_EMAIL_DESIGN_CONFIGURATION,
  resolveEmailDesignConfiguration,
} from '../../../../lib/email-design-configuration';
import { resolveEmailDesignPresets } from '../../../../lib/email-design-presets';
import { EMAIL_TEMPLATES_MODULE } from '../../../../modules/email-templates';
import type EmailTemplatesModuleService from '../../../../modules/email-templates/service';
import { resetEmailDesignConfigurationWorkflow } from '../../../../workflows/reset-email-design-configuration';
import { upsertEmailDesignConfigurationWorkflow } from '../../../../workflows/upsert-email-design-configuration';
import type { PostEmailDesignConfiguration } from './validators';

const respondWithConfiguration = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const service = req.scope.resolve<EmailTemplatesModuleService>(
    EMAIL_TEMPLATES_MODULE,
  );
  const [stored] = await service.listEmailDesignConfigurations({
    configuration_key: 'default',
  });
  const configuration = stored
    ? resolveEmailDesignConfiguration({
        active_preset: stored.active_preset,
        theme_options:
          stored.theme_options as typeof DEFAULT_EMAIL_DESIGN_CONFIGURATION.theme_options,
        header_content: stored.header_content as Record<string, unknown> | null,
        footer_content: stored.footer_content as Record<string, unknown> | null,
      })
    : DEFAULT_EMAIL_DESIGN_CONFIGURATION;

  res.json({
    configuration,
    presets: resolveEmailDesignPresets(
      service.getOptions().email_design_presets,
    ),
  });
};

export const GET = respondWithConfiguration;

export const POST = async (
  req: AuthenticatedMedusaRequest<PostEmailDesignConfiguration>,
  res: MedusaResponse,
) => {
  await upsertEmailDesignConfigurationWorkflow(req.scope).run({
    input: req.validatedBody,
  });

  await respondWithConfiguration(req, res);
};

export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  await resetEmailDesignConfigurationWorkflow(req.scope).run({});

  await respondWithConfiguration(req, res);
};
