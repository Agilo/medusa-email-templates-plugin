type EditorDocument = Record<string, unknown>;

/**
 * Drops the theme the editor stored in a document when it was saved (its
 * top-level `globalContent` node).
 *
 * The editor only applies the configured theme to a document without one, so
 * a section or template saved under an older design would reopen in that
 * design. Delivery already ignores the node and uses the current design
 * (`compose-email-document`); dropping it here makes the canvas match.
 */
export const withoutStoredTheme = (document: EditorDocument): EditorDocument =>
  Array.isArray(document.content)
    ? {
        ...document,
        content: document.content.filter(
          (node) =>
            !(
              node &&
              typeof node === 'object' &&
              (node as { type?: unknown }).type === 'globalContent'
            ),
        ),
      }
    : document;
