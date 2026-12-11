import { toast } from '@medusajs/ui';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { forwardRef, useImperativeHandle } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BUILT_IN_EMAIL_DESIGN_PRESETS } from '../../../../lib/email-design-presets';
import { sdk } from '../../../lib/sdk';
import type {
  EmailDesignPreset,
  EmailTemplateDetail,
  EmailTemplateListItem,
} from '../../../lib/types';
import { createQueryWrapper } from '../../../test/render';
import SharedSectionEditor from '../shared-section-editor';
import { highlightSharedSection } from '../shared-section-preview';

vi.mock('../../../lib/sdk', () => ({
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

// The real editor is React Email; a stand-in shows its document and edits.
const EDITED_DOCUMENT = { type: 'doc', content: [{ type: 'paragraph' }] };

vi.mock('../../editor/email-template-editor', () => ({
  default: forwardRef(
    (
      {
        template,
        onDirty,
      }: { template: EmailTemplateDetail; onDirty: () => void },
      ref,
    ) => {
      useImperativeHandle(ref, () => ({
        getBody: async () => ({
          editor_content: EDITED_DOCUMENT,
          html_template:
            '<table data-card=""><tbody><tr><td><p>Edited</p></td></tr></tbody></table>',
        }),
      }));

      return (
        <div data-testid="editor">
          <pre>{JSON.stringify(template.editor_content)}</pre>
          <button type="button" onClick={onDirty}>
            Type in editor
          </button>
        </div>
      );
    },
  ),
}));

const fetchMock = vi.mocked(sdk.client.fetch);
const presets = BUILT_IN_EMAIL_DESIGN_PRESETS as unknown as EmailDesignPreset[];
const modern = presets.find((preset) => preset.id === 'modern')!;

const listItem = (
  key: string,
  headerMode: EmailTemplateListItem['header_mode'],
): EmailTemplateListItem => ({
  id: null,
  template_key: key,
  event: key,
  label: key,
  enabled: true,
  subject_template: '',
  is_customized: false,
  header_mode: headerMode,
  footer_mode: 'shared',
  updated_at: null,
  warnings: [],
});

const renderEditor = () => {
  const { wrapper } = createQueryWrapper();

  return render(<SharedSectionEditor section="header" />, { wrapper });
};

describe('SharedSectionEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockImplementation(async (input, init) => {
      const path = String(input);

      if (path === '/admin/email/design') {
        return {
          configuration: {
            active_preset: 'modern',
            theme_options: modern.theme_options,
            header_content: null,
            footer_content: null,
          },
          presets,
        };
      }

      if (path === '/admin/email/templates') {
        return {
          templates: [
            listItem('a', 'shared'),
            listItem('b', 'shared'),
            listItem('c', 'hidden'),
          ],
          count: 3,
        };
      }

      return init?.method === 'POST'
        ? { preview: { subject: '', html: '<p>Preview</p>', text: '' } }
        : {};
    });
  });

  it('says how many templates show the header', async () => {
    renderEditor();

    expect(
      await screen.findByText(
        'Shown at the top of the 2 templates set to Shared.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('All changes saved')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save header' })).toBeDisabled();
  });

  it('saves the edited header', async () => {
    renderEditor();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Type in editor' }),
    );
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save header' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/admin/email/design', {
        method: 'POST',
        body: {
          header_content: {
            editor_content: EDITED_DOCUMENT,
            html: '<p>Edited</p>',
          },
        },
      }),
    );
    await waitFor(() =>
      expect(vi.mocked(toast.success)).toHaveBeenCalledWith('Header saved'),
    );
  });

  it('replaces the content with a pattern', async () => {
    renderEditor();
    await screen.findByTestId('editor');

    await userEvent.click(
      screen.getByRole('button', { name: 'Start from pattern' }),
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: /Welcome header/ }),
    );

    expect(
      await screen.findByText(/Thank you for being part of our community/),
    ).toBeInTheDocument();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('asks before leaving with unsaved changes', async () => {
    confirm.mockResolvedValueOnce(false);
    renderEditor();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Type in editor' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Back to Email design' }),
    );

    expect(navigate).toHaveBeenCalledWith('/settings/email/design');
  });

  it('previews in an email without losing the edits', async () => {
    renderEditor();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Type in editor' }),
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Preview' }));

    expect(screen.getByLabelText('Template')).toBeInTheDocument();
    expect(screen.getByLabelText('Highlight header')).toBeChecked();
    expect(screen.getByRole('tab', { name: 'Desktop' })).toBeInTheDocument();
    // Still mounted, only hidden, so its unsaved content survives.
    expect(screen.getByTestId('editor')).toBeInTheDocument();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });
});

describe('highlightSharedSection', () => {
  it('outlines the section and fades the rest', () => {
    const html =
      '<html><head></head><body><div data-global-email-header="">Store</div></body></html>';

    const highlighted = highlightSharedSection(html, 'header');

    expect(highlighted).toContain('[data-global-email-header] {');
    expect(highlighted).toContain("content: 'Shared header'");
    expect(highlighted.indexOf('<style>')).toBeLessThan(
      highlighted.indexOf('</head>'),
    );
  });

  it('leaves emails without the section unchanged', () => {
    const html = '<html><body><p>No shared footer</p></body></html>';

    expect(highlightSharedSection(html, 'footer')).toBe(html);
  });
});
