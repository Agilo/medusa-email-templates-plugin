import { composeReactEmail } from '@react-email/editor/core';
import { StarterKit } from '@react-email/editor/extensions';
import {
  EDITOR_THEMES,
  EmailTheming,
  setGlobalStyles,
  themeStylesToPanelOverrides,
} from '@react-email/editor/plugins';
import { Editor, type JSONContent } from '@tiptap/core';

import type { EmailDesignConfiguration } from '../email-design-configuration';
import type {
  EmailTemplateSectionContent,
  EmailTemplateSectionOptions,
} from '../templates';
import type { EmailTemplateSource } from './render-template';
import { createEmailTheme } from './email-theme';
import { RepeatEmailNode, VariableEmailNode } from './email-editor-nodes';

type SectionContent =
  EmailTemplateSectionContent | Record<string, unknown> | null | undefined;

const getDocContent = (value: unknown): JSONContent[] | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const document = value as { type?: unknown; content?: unknown };

  if (document.type !== 'doc' || !Array.isArray(document.content)) {
    return null;
  }

  return document.content.filter(
    (node): node is JSONContent =>
      Boolean(node) &&
      typeof node === 'object' &&
      (node as JSONContent).type !== 'globalContent',
  );
};

const selectSection = (
  mode: EmailTemplateSectionOptions['header_mode'],
  custom: SectionContent,
  shared: SectionContent,
): SectionContent => {
  if (mode === 'hidden') {
    return null;
  }

  return mode === 'custom' ? custom : shared;
};

const nodesForSection = (section: SectionContent): JSONContent[] | null => {
  if (!section) {
    return [];
  }

  return getDocContent(section.editor_content);
};

/**
 * Creates one React Email document from the selected section and body
 * documents. Local node styles stay on their nodes; global styles are written
 * once to the composed document before the single HTML export.
 */
export const composeEmailDocument = async (
  template: EmailTemplateSource,
  design: EmailDesignConfiguration,
): Promise<string | null> => {
  const body = getDocContent(template.editor_content);

  if (!body) {
    return null;
  }

  const sectionOptions = template.section_options;
  const header = selectSection(
    sectionOptions?.header_mode ?? 'shared',
    sectionOptions?.header_content,
    design.header_content,
  );
  const footer = selectSection(
    sectionOptions?.footer_mode ?? 'shared',
    sectionOptions?.footer_content,
    design.footer_content,
  );
  const headerNodes = nodesForSection(header);
  const footerNodes = nodesForSection(footer);

  // Keep old HTML-only shared sections intact until they are opened and saved
  // by the document editor. Do not silently drop them during composition.
  if (!headerNodes || !footerNodes) {
    return null;
  }

  const theme = createEmailTheme(design.theme_options);
  const editor = new Editor({
    extensions: [
      StarterKit.configure(),
      EmailTheming.configure({ theme }),
      VariableEmailNode,
      RepeatEmailNode,
    ],
    content: {
      type: 'doc',
      content: [...headerNodes, ...body, ...footerNodes],
    },
  });

  try {
    setGlobalStyles(
      editor,
      themeStylesToPanelOverrides(theme.styles, EDITOR_THEMES.basic),
    );

    return (await composeReactEmail({ editor })).unformattedHtml;
  } finally {
    editor.destroy();
  }
};
