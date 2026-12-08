import {
  createWorkflow,
  WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { resetEmailDesignConfigurationStep } from './steps/reset-email-design-configuration';

export const resetEmailDesignConfigurationWorkflow = createWorkflow(
  'reset-email-design-configuration',
  function () {
    const result = resetEmailDesignConfigurationStep();

    return new WorkflowResponse(result);
  },
);
