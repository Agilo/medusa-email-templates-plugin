import { StarterKit } from '@react-email/editor/extensions';
import {
  EDITOR_THEMES,
  EmailTheming,
  extendTheme,
  setGlobalStyles,
  themeStylesToPanelOverrides,
} from '@react-email/editor/plugins';
import { Editor, type JSONContent } from '@tiptap/core';
import { EditorContent } from '@tiptap/react';
import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

const themeFor = (backgroundColor: string) =>
  extendTheme('basic', {
    body: { backgroundColor },
    container: { backgroundColor: '#ffffff', color: '#111827', width: 600 },
  });

const editors: Editor[] = [];

afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
});

describe('React Email canvas composition spike', () => {
  it('updates the visible theme and keeps unsaved editor content', async () => {
    const initialTheme = themeFor('#eef2ff');
    const editor = new Editor({
      extensions: [
        StarterKit.configure(),
        EmailTheming.configure({ theme: initialTheme }),
      ],
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'HEADER / BODY / FOOTER' }],
          },
        ],
      } satisfies JSONContent,
    });
    editors.push(editor);

    render(<EditorContent editor={editor} />);

    await waitFor(() => {
      expect(
        document.querySelector('[data-editor-theme-scope]'),
      ).not.toBeNull();
    });

    const themeStyles = () =>
      document.querySelector('style[id$="-theme"]')?.textContent ?? '';
    const oldStyles = themeStyles();

    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.commands.insertContent(' UNSAVED EDIT');
    const unsavedContent = editor.getText();
    const updatedTheme = themeFor('#dbeafe');

    setGlobalStyles(
      editor,
      themeStylesToPanelOverrides(updatedTheme.styles, EDITOR_THEMES.basic),
    );

    await waitFor(() => {
      expect(themeStyles()).not.toBe(oldStyles);
      expect(themeStyles()).toContain('#dbeafe');
    });

    expect(editor.getText()).toBe(unsavedContent);
    expect(
      document.querySelector('[data-editor-theme-scope]'),
    ).toHaveTextContent('UNSAVED EDIT');
  });
});
