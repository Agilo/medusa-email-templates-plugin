import { toast } from '@medusajs/ui';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BUILT_IN_EMAIL_DESIGN_PRESETS } from '../../../../../../lib/email-design-presets';
import { sdk } from '../../../../../lib/sdk';
import type {
  EmailDesignConfigurationResponse,
  EmailDesignPreset,
  EmailTemplateListItem,
} from '../../../../../lib/types';
import { createQueryWrapper } from '../../../../../test/render';
import EmailDesignPage from '../page';

vi.mock('../../../../../lib/sdk', () => ({
  sdk: { client: { fetch: vi.fn() } },
}));

const navigate = vi.fn();
const confirm = vi.fn(async () => true);

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
}));

vi.mock('@medusajs/ui', async () => {
  const actual =
    await vi.importActual<typeof import('@medusajs/ui')>('@medusajs/ui');

  return {
    ...actual,
    toast: { success: vi.fn(), error: vi.fn() },
    usePrompt: () => confirm,
  };
});

const fetchMock = vi.mocked(sdk.client.fetch);
const presets = BUILT_IN_EMAIL_DESIGN_PRESETS as unknown as EmailDesignPreset[];
const modern = presets.find((preset) => preset.id === 'modern')!;

const designResponse = (): EmailDesignConfigurationResponse => ({
  configuration: {
    active_preset: 'modern',
    theme_options: { ...modern.theme_options },
    header_content: null,
    footer_content: null,
  },
  presets,
});

const listItem = (
  key: string,
  modes: Pick<EmailTemplateListItem, 'header_mode' | 'footer_mode'>,
): EmailTemplateListItem => ({
  id: null,
  template_key: key,
  event: key,
  label: key,
  enabled: true,
  subject_template: '',
  is_customized: false,
  updated_at: null,
  warnings: [],
  ...modes,
});

let resizeCallback: ResizeObserverCallback | null = null;

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeCallback = callback;
  }
  observe() {}
  disconnect() {}
  unobserve() {}
}

const resizePreviewTo = (width: number) =>
  act(() =>
    resizeCallback?.(
      [{ contentRect: { width } } as ResizeObserverEntry],
      {} as ResizeObserver,
    ),
  );

const respond = (saved = designResponse()) =>
  fetchMock.mockImplementation(async (input, init) => {
    const path = String(input);

    if (path === '/admin/email/design') {
      return init?.method === 'POST' ? saved : designResponse();
    }

    if (path === '/admin/email/templates') {
      return {
        templates: [
          listItem('a', { header_mode: 'shared', footer_mode: 'shared' }),
          listItem('b', { header_mode: 'shared', footer_mode: 'hidden' }),
          listItem('c', { header_mode: 'custom', footer_mode: 'shared' }),
        ],
        count: 3,
      };
    }

    return { preview: { subject: '', html: '<p>Preview</p>', text: '' } };
  });

const shared = { header_mode: 'shared', footer_mode: 'shared' } as const;

/** Like `respond`, with these templates in the list. */
const respondWithTemplates = (templates: EmailTemplateListItem[]) =>
  fetchMock.mockImplementation(async (input) => {
    const path = String(input);

    if (path === '/admin/email/design') {
      return designResponse();
    }

    if (path === '/admin/email/templates') {
      return { templates, count: templates.length };
    }

    return { preview: { subject: '', html: '<p>Preview</p>', text: '' } };
  });

const renderPage = () => {
  const { wrapper } = createQueryWrapper();

  return render(<EmailDesignPage />, { wrapper });
};

const accordion = (name: string) => screen.getByRole('button', { name });

describe('EmailDesignPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resizeCallback = null;
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    respond();
  });

  it('opens Colors and keeps the other groups closed', async () => {
    renderPage();

    await screen.findByLabelText('Page background');
    expect(accordion('Colors')).toHaveAttribute('aria-expanded', 'true');
    expect(accordion('Typography')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Heading size')).toBeNull();

    await userEvent.click(accordion('Typography'));

    expect(accordion('Typography')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Heading size')).toBeInTheDocument();
  });

  it('offers a reset only once the values differ from the preset', async () => {
    renderPage();

    const padding = await screen.findByLabelText('Page background');
    expect(
      screen.queryByRole('button', { name: 'Reset to preset' }),
    ).toBeNull();

    await userEvent.click(accordion('Layout and spacing'));
    const contentPadding = screen.getByLabelText('Content padding');
    await userEvent.clear(contentPadding);
    await userEvent.type(contentPadding, '40');

    expect(
      screen.getByText(`Edited values differ from ${modern.name}.`),
    ).toBeInTheDocument();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Reset to preset' }),
    );

    expect(screen.getByLabelText('Content padding')).toHaveValue(
      modern.theme_options.cardPadding,
    );
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    expect(padding).toBeInTheDocument();
  });

  it('switches preset from the preset cards', async () => {
    renderPage();
    await screen.findByLabelText('Page background');

    await userEvent.click(screen.getByRole('radio', { name: 'Bold' }));

    expect(screen.getByRole('radio', { name: 'Bold' })).toBeChecked();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('saves the preset and theme values', async () => {
    renderPage();

    const background = await screen.findByLabelText('Page background');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await userEvent.click(accordion('Layout and spacing'));
    const contentPadding = screen.getByLabelText('Content padding');
    await userEvent.clear(contentPadding);
    await userEvent.type(contentPadding, '40');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/admin/email/design', {
        method: 'POST',
        body: {
          active_preset: 'modern',
          theme_options: { ...modern.theme_options, cardPadding: 40 },
        },
      }),
    );
    await waitFor(() =>
      expect(vi.mocked(toast.success)).toHaveBeenCalledWith(
        'Design settings saved',
      ),
    );
    expect(background).toBeInTheDocument();
  });

  it('asks before discarding unsaved changes', async () => {
    confirm.mockResolvedValueOnce(false);
    renderPage();
    await screen.findByLabelText('Page background');

    await userEvent.click(screen.getByRole('radio', { name: 'Bold' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Back to Email settings' }),
    );

    expect(navigate).toHaveBeenCalledWith('/settings/email');
  });

  it('leaves straight away when nothing has changed', async () => {
    renderPage();
    await screen.findByLabelText('Page background');

    await userEvent.click(screen.getByRole('button', { name: 'Edit header' }));

    expect(confirm).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/settings/email/design/header');
  });

  it('shows button colors only for solid buttons, which use them', async () => {
    renderPage();
    await screen.findByLabelText('Page background');

    // Editorial ships text-style buttons, coloured by the accent instead.
    await userEvent.click(screen.getByRole('radio', { name: 'Editorial' }));
    await userEvent.click(accordion('Buttons, links and dividers'));

    expect(screen.queryByLabelText('Button background')).toBeNull();
    expect(screen.queryByLabelText('Button text')).toBeNull();
    expect(screen.queryByLabelText('Button radius')).toBeNull();
    expect(
      screen.getByText('Text buttons use the Accent color.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Bold' }));

    expect(screen.getByLabelText('Button background')).toBeInTheDocument();
    expect(screen.getByLabelText('Button text')).toBeInTheDocument();
    expect(screen.getByLabelText('Button radius')).toBeInTheDocument();
  });

  it('counts the templates that use the shared header and footer', async () => {
    renderPage();

    expect(await screen.findAllByText('Used by 2 templates')).toHaveLength(2);
  });

  it('previews any template, starting with Order placed', async () => {
    const templates = [
      {
        ...listItem('email-verification', shared),
        label: 'Email verification',
      },
      { ...listItem('order-placed', shared), label: 'Order placed' },
    ];
    respondWithTemplates(templates);
    renderPage();

    // Not the first in the list: Order placed shows the most of a design.
    await waitFor(() =>
      expect(
        screen.getByLabelText('Preview', { selector: 'button' }),
      ).toHaveTextContent('Order placed'),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/admin/email/templates/order-placed/preview',
      expect.anything(),
    );
  });

  it('previews the first template when Order placed is not registered', async () => {
    respondWithTemplates([
      {
        ...listItem('email-verification', shared),
        label: 'Email verification',
      },
    ]);
    renderPage();

    await waitFor(() =>
      expect(
        screen.getByLabelText('Preview', { selector: 'button' }),
      ).toHaveTextContent('Email verification'),
    );
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/admin/email/templates/email-verification/preview',
        expect.anything(),
      ),
    );
  });

  it('zooms the preview out instead of reflowing it', async () => {
    renderPage();
    await screen.findByLabelText('Page background');

    resizePreviewTo(600);
    expect(screen.getByText('75%')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Mobile' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
  });
});
