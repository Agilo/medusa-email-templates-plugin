import {
  createWorkflow,
  WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import type { PostEmailDesignConfiguration } from '../lib/email-design-configuration';
import { upsertEmailDesignConfigurationStep } from './steps/upsert-email-design-configuration';

export const upsertEmailDesignConfigurationWorkflow = createWorkflow(
  'upsert-email-design-configuration',
  function (input: PostEmailDesignConfiguration) {
    const configuration = upsertEmailDesignConfigurationStep(input);

    return new WorkflowResponse(configuration);
  },
);
