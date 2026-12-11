import { Editor, type JSONContent } from '@tiptap/core';

import type { EmailDesignConfiguration } from '../email-design-configuration';
import type {
  EmailTemplateSectionContent,
  EmailTemplateSectionOptions,
} from '../templates';
import type { EmailTemplateSource } from './render-template';
import { arrangeEmailDocument } from './arrange-email-document';
import { createEmailThemeStyles } from './email-theme';
import {
  createRepeatEmailNode,
  createVariableEmailNode,
} from './email-editor-nodes';

type ReactEmailCore = typeof import('@react-email/editor/core');
type ReactEmailExtensions = typeof import('@react-email/editor/extensions');
type ReactEmailPlugins = typeof import('@react-email/editor/plugins');

/*
 * Medusa loads backend TypeScript as CommonJS. A normal import (and SWC's
 * dynamic-import transform) selects @react-email/editor's broken CJS entry,
 * where EmailNode is undefined during a circular import. Keep this as native
 * import() so Node selects the package's ESM entry instead.
 */
// eslint-disable-next-line no-new-func
const importEsm = new Function('specifier', 'return import(specifier)') as <
  Module,
>(
  specifier: string,
) => Promise<Module>;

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

  const [core, extensions, plugins] = await Promise.all([
    importEsm<ReactEmailCore>('@react-email/editor/core'),
    importEsm<ReactEmailExtensions>('@react-email/editor/extensions'),
    importEsm<ReactEmailPlugins>('@react-email/editor/plugins'),
  ]);
  const arranged = arrangeEmailDocument({
    header: headerNodes,
    body,
    footer: footerNodes,
    cardPadding: design.theme_options.cardPadding,
    cardRadius: design.theme_options.cardRadius,
  });
  const styles = createEmailThemeStyles(design.theme_options);
  const theme = plugins.extendTheme(
    'basic',
    arranged.fullWidth
      ? {
          ...styles,
          // A band spans the card; the padding moves to the content block.
          container: {
            ...styles.container,
            padding: 0,
            paddingTop: 0,
            paddingRight: 0,
            paddingBottom: 0,
            paddingLeft: 0,
          },
        }
      : styles,
  );
  const editor = new Editor({
    extensions: [
      extensions.StarterKit.configure(),
      plugins.EmailTheming.configure({ theme }),
      createVariableEmailNode(core.EmailNode),
      createRepeatEmailNode(core.EmailNode),
    ],
    content: { type: 'doc', content: arranged.content },
  });

  try {
    plugins.setGlobalStyles(
      editor,
      plugins.themeStylesToPanelOverrides(
        theme.styles,
        plugins.EDITOR_THEMES.basic,
      ),
    );

    return (await core.composeReactEmail({ editor })).unformattedHtml;
  } finally {
    editor.destroy();
  }
};
