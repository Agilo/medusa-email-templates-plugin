import { MedusaService } from '@medusajs/framework/utils';

import { resolveEmailDesignPresets } from '../../lib/email-design-presets';
import type { EmailDesignPreset } from '../../lib/email-design-presets';
import EmailDesignConfiguration from './models/email-design-configuration';
import EmailProviderConfiguration from './models/email-provider-configuration';
import EmailProviderCredential from './models/email-provider-credential';
import EmailTemplate from './models/email-template';

/**
 * Options passed to the plugin in `medusa-config.ts`. Medusa forwards a
 * plugin's options to every module it contains.
 */
export type EmailTemplatesModuleOptions = {
  /** Base URL of the Medusa application, for admin links. */
  admin_url?: string;
  /** Base URL of the storefront, for customer links. */
  storefront_url?: string;
  /** Storefront path that handles password resets. */
  storefront_reset_password_path?: string;
  /** Storefront path that shows an order, with the order id appended. */
  storefront_order_path?: string;
  /** Additional named design presets available in Admin. */
  email_design_presets?: EmailDesignPreset[];
};

export default class EmailTemplatesModuleService extends MedusaService({
  EmailProviderConfiguration,
  EmailProviderCredential,
  EmailDesignConfiguration,
  EmailTemplate,
}) {
  protected options_: EmailTemplatesModuleOptions;

  constructor(
    container: Record<string, unknown>,
    options?: EmailTemplatesModuleOptions,
  ) {
    super(...arguments);
    this.options_ = options ?? {};
    resolveEmailDesignPresets(this.options_.email_design_presets);
  }

  getOptions(): EmailTemplatesModuleOptions {
    return this.options_;
  }
}
