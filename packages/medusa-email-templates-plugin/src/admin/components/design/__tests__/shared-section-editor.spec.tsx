import { toast } from '@medusajs/ui';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { forwardRef, useImperativeHandle, type ReactNode } from 'react';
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
const updatedDocuments: Record<string, unknown>[] = [];

vi.mock('../../editor/email-template-editor', () => ({
  default: forwardRef(
    (
      {
        template,
        onDirty,
        documentNote,
      }: {
        template: EmailTemplateDetail;
        onDirty: () => void;
        documentNote?: ReactNode;
      },
      ref,
    ) => {
      useImperativeHandle(ref, () => ({
        getBody: async () => ({
          editor_content: EDITED_DOCUMENT,
          html_template:
            '<table data-card=""><tbody><tr><td><p>Edited</p></td></tr></tbody></table>',
        }),
        updateDocument: (
          change: (
            document: Record<string, unknown>,
          ) => Record<string, unknown>,
        ) => {
          updatedDocuments.push(change(EDITED_DOCUMENT));
          onDirty();
        },
      }));

      return (
        <div data-testid="editor">
          <pre>{JSON.stringify(template.editor_content)}</pre>
          <button type="button" onClick={onDirty}>
            Type in editor
          </button>
          <aside>{documentNote}</aside>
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

const renderEditor = (section: 'header' | 'footer' = 'header') => {
  const { wrapper } = createQueryWrapper();

  return render(<SharedSectionEditor section={section} />, { wrapper });
};

describe('SharedSectionEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updatedDocuments.length = 0;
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

  it('gives the header a full-width background of its own', async () => {
    renderEditor();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Add background' }),
    );

    expect(screen.getByLabelText('Color')).toHaveValue(
      modern.theme_options.pageBackground.toLowerCase(),
    );
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(updatedDocuments[updatedDocuments.length - 1]).toEqual({
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: {
            style: `background-color:${modern.theme_options.pageBackground};padding:24px`,
            class: 'email-section-band',
          },
          content: EDITED_DOCUMENT.content,
        },
      ],
    });
    // A band takes the card's corners, so it has no radius of its own.
    expect(screen.queryByLabelText('Corner radius')).toBeNull();

    await userEvent.click(screen.getByRole('switch', { name: 'Full width' }));

    expect(screen.getByLabelText('Corner radius')).toHaveValue(8);
    expect(updatedDocuments[updatedDocuments.length - 1]).toEqual({
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: {
            style: `background-color:${modern.theme_options.pageBackground};padding:24px;border-radius:8px`,
          },
          content: EDITED_DOCUMENT.content,
        },
      ],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(screen.queryByLabelText('Color')).toBeNull();
    expect(updatedDocuments[updatedDocuments.length - 1]).toEqual(
      EDITED_DOCUMENT,
    );
  });

  it('shows placeholder lines for the template content around the section', async () => {
    const canvasCss = async (section: 'header' | 'footer') => {
      const { container, unmount } = renderEditor(section);

      await screen.findByTestId('editor');
      const css = [...container.querySelectorAll('style')]
        .map((style) => style.textContent)
        .join('');
      unmount();

      return css;
    };

    // Below the header and above the footer, never in the document itself.
    expect(await canvasCss('header')).toContain(
      '[data-section-canvas="header"] [data-type="container"]::after{content:"";display:block;',
    );
    expect(await canvasCss('footer')).toContain(
      '[data-section-canvas="footer"] [data-type="container"]::before{content:"";display:block;',
    );
    // Spaced from a band by the Content padding, as in the email.
    expect(await canvasCss('footer')).toContain(
      `[data-type="container"]:has(> .email-section-band)::before{margin-bottom:${modern.theme_options.cardPadding}px}`,
    );
  });

  it('lets a footer band reach the bottom of the card in the canvas', async () => {
    const { container } = renderEditor('footer');

    await screen.findByTestId('editor');
    const css = [...container.querySelectorAll('style')]
      .map((style) => style.textContent)
      .join('');

    // The editor's empty last line is hidden after the band, and the band
    // is pulled over the card's bottom padding even with that line there.
    expect(css).toContain(
      '.email-section-band + p:last-child:has(> br.ProseMirror-trailingBreak:only-child){display:none}',
    );
    expect(css).toMatch(
      /\.email-section-band:has\(\+ p:last-child > br\.ProseMirror-trailingBreak:only-child\)\{margin-bottom:-\d+px;/,
    );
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
  it('fades everything but the section', () => {
    const html =
      '<html><head></head><body><div data-global-email-header="">Store</div></body></html>';

    const highlighted = highlightSharedSection(html, 'header');

    expect(highlighted).toContain(
      ':not([data-global-email-header]) { opacity: .45; }',
    );
    // No outline or label covering the email.
    expect(highlighted).not.toContain('outline');
    expect(highlighted).not.toContain('content:');
    expect(highlighted.indexOf('<style>')).toBeLessThan(
      highlighted.indexOf('</head>'),
    );
  });

  it('leaves emails without the section unchanged', () => {
    const html = '<html><body><p>No shared footer</p></body></html>';

    expect(highlightSharedSection(html, 'footer')).toBe(html);
  });
});
