import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BUILT_IN_EMAIL_DESIGN_PRESETS } from '../../../../lib/email-design-presets';
import { sdk } from '../../../lib/sdk';
import type {
  EmailDesignPreset,
  EmailTemplateListItem,
} from '../../../lib/types';
import { createQueryWrapper } from '../../../test/render';
import DesignSummarySection from '../design-summary-section';

vi.mock('../../../lib/sdk', () => ({
  sdk: { client: { fetch: vi.fn() } },
}));

const fetchMock = vi.mocked(sdk.client.fetch);
const presets = BUILT_IN_EMAIL_DESIGN_PRESETS as unknown as EmailDesignPreset[];
const modern = presets.find((preset) => preset.id === 'modern')!;

const template = (
  key: string,
  headerMode: EmailTemplateListItem['header_mode'],
  footerMode: EmailTemplateListItem['footer_mode'],
): EmailTemplateListItem => ({
  id: null,
  template_key: key,
  event: key,
  label: key,
  enabled: true,
  subject_template: '',
  is_customized: false,
  header_mode: headerMode,
  footer_mode: footerMode,
  updated_at: null,
  warnings: [],
});

const renderSection = () => {
  const { wrapper: QueryWrapper } = createQueryWrapper();

  return render(
    <MemoryRouter>
      <DesignSummarySection />
    </MemoryRouter>,
    { wrapper: QueryWrapper },
  );
};

describe('DesignSummarySection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockImplementation(async (input) =>
      String(input) === '/admin/email/design'
        ? {
            configuration: {
              active_preset: 'modern',
              theme_options: modern.theme_options,
              header_content: null,
              footer_content: null,
            },
            presets,
          }
        : {
            templates: [
              template('a', 'shared', 'shared'),
              template('b', 'shared', 'hidden'),
              template('c', 'hidden', 'hidden'),
            ],
            count: 3,
          },
    );
  });

  it('summarises the saved design', async () => {
    renderSection();

    expect(await screen.findByText(modern.name)).toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: `Accent ${modern.theme_options.accentColor.toUpperCase()}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`${modern.theme_options.bodyFontSize}px`)),
    ).toBeInTheDocument();
  });

  it('counts the templates using the shared header and footer', async () => {
    renderSection();

    expect(await screen.findByText('2 templates')).toBeInTheDocument();
    expect(screen.getByText('1 template')).toBeInTheDocument();
  });

  it('links to the design page', async () => {
    renderSection();

    expect(await screen.findByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/settings/email/design',
    );
  });
});
