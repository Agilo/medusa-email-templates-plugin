import { composeReactEmail } from '@react-email/editor/core';
import { StarterKit } from '@react-email/editor/extensions';
import {
  EDITOR_THEMES,
  EmailTheming,
  extendTheme,
  setGlobalStyles,
  themeStylesToPanelOverrides,
} from '@react-email/editor/plugins';
import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';

import { createEmailLiquid } from '../liquid';

const theme = extendTheme('basic', {
  body: { backgroundColor: '#eef2ff' },
  container: { backgroundColor: '#ffffff', color: '#111827', width: 600 },
});

const extensions = [StarterKit.configure(), EmailTheming.configure({ theme })];
const editors: Editor[] = [];

afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
});

const documentPart = (text: string, style?: string): JSONContent => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      ...(style ? { attrs: { style } } : {}),
      content: [{ type: 'text', text }],
    },
  ],
});

describe('React Email composition spike', () => {
  it('composes shared sections, applies theme changes, and preserves editor content', async () => {
    const header = documentPart('SHARED HEADER');
    const body = documentPart('Order #{{ order.display_id }}', 'color:#dc2626');
    const footer = documentPart('SHARED FOOTER');
    const document: JSONContent = {
      type: 'doc',
      content: [
        ...(header.content ?? []),
        ...(body.content ?? []),
        ...(footer.content ?? []),
      ],
    };
    const editor = new Editor({ extensions, content: document });
    editors.push(editor);
    setGlobalStyles(
      editor,
      themeStylesToPanelOverrides(theme.styles, EDITOR_THEMES.basic),
    );

    const { unformattedHtml } = await composeReactEmail({ editor });
    const rendered = await createEmailLiquid({
      escapeOutput: true,
    }).parseAndRender(unformattedHtml, { order: { display_id: 42 } });

    expect(unformattedHtml.match(/<html\b/g)).toHaveLength(1);
    expect(rendered.indexOf('SHARED HEADER')).toBeLessThan(
      rendered.indexOf('Order #42'),
    );
    expect(rendered.indexOf('Order #42')).toBeLessThan(
      rendered.indexOf('SHARED FOOTER'),
    );
    expect(unformattedHtml).toContain('background-color:#eef2ff');
    expect(unformattedHtml).toContain('color:#dc2626');
    expect(rendered).not.toContain('{{');

    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.commands.insertContent({ type: 'text', text: ' UNSAVED EDIT' });
    const unsavedContent = editor.getText();
    const updatedTheme = extendTheme('basic', {
      body: { backgroundColor: '#dbeafe' },
      container: {
        backgroundColor: '#ffffff',
        color: '#111827',
        width: 600,
      },
    });

    setGlobalStyles(
      editor,
      themeStylesToPanelOverrides(updatedTheme.styles, EDITOR_THEMES.basic),
    );

    const updatedHtml = (await composeReactEmail({ editor })).unformattedHtml;

    expect(editor.getText()).toBe(unsavedContent);
    expect(updatedHtml).toContain('background-color:#dbeafe');
    expect(updatedHtml).toContain('UNSAVED EDIT');
  });
});
