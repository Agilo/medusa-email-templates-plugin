import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Envelope } from '@medusajs/icons';

import DesignSummarySection from '../../../components/design/design-summary-section';
import EmailHeaderSection from '../../../components/email-header-section';
import ProvidersSection from '../../../components/providers/providers-section';
import TemplatesSection from '../../../components/templates/templates-section';

/** Medusa's two-column page: main content, then a 440px side column on xl. */
const EmailSettingsPage = () => {
  return (
    <div className="flex flex-col gap-x-4 gap-y-3 xl:flex-row xl:items-start">
      <div className="flex w-full min-w-0 flex-col gap-y-3">
        <EmailHeaderSection />
        <TemplatesSection />
      </div>
      <div className="flex w-full flex-col gap-y-3 xl:max-w-[440px]">
        <DesignSummarySection />
        <ProvidersSection />
      </div>
    </div>
  );
};

export const config = defineRouteConfig({
  label: 'Email',
  icon: Envelope,
});

/**
 * The dashboard builds the trail from every matched route, so this only
 * contributes its own crumb: Settings comes from the parent route. It must
 * return a non-empty string, or the crumb is dropped.
 */
export const handle = {
  breadcrumb: () => 'Email',
};

export default EmailSettingsPage;
