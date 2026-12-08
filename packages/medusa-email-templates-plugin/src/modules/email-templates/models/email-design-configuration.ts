import { model } from '@medusajs/framework/utils';

const EmailDesignConfiguration = model
  .define('email_design_configuration', {
    id: model.id({ prefix: 'edcfg' }).primaryKey(),
    configuration_key: model.text().default('default'),
    active_preset: model.text().default('default'),
    theme_options: model.json(),
    header_content: model.json().nullable(),
    footer_content: model.json().nullable(),
  })
  .indexes([
    {
      on: ['configuration_key'],
      unique: true,
    },
  ]);

export default EmailDesignConfiguration;
