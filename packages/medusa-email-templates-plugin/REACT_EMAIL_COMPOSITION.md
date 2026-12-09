# React Email composition

## Production approach

When a template has structured editor content, the renderer selects the header and footer documents, combines their nodes with the body document, and exports one React Email document. It writes the current shared theme to that composed document's `GlobalContent` once, then renders Liquid. Preview and test-send use the same `renderComposedEmailTemplate` function as production delivery.

This keeps local formatting on its editor nodes. A local style remains explicit even when its value happens to equal a built-in default. Nodes without a local style inherit the shared theme. Paragraph and heading spacing are part of the shared React Email theme, so the exported email uses the same values as the editor preview.

## HTML-only compatibility path

Some existing templates and developer-defined events only have HTML and no structured editor document. Those continue through the HTML compatibility path so an upgrade does not discard markup that the editor cannot represent. Shared sections are inserted into that HTML, Liquid is rendered afterwards, and the theme fills missing inline styles. Customized HTML keeps existing inline values, including values equal to the old defaults. Only known built-in default HTML is allowed to replace its known default styles.

When an HTML-only template is opened and saved in the editor, its structured document becomes the source for subsequent preview, test-send, and production rendering. HTML-only shared sections likewise use the compatibility path until edited and saved as documents.

## Coverage

Unit tests exercise both paths. Structured-document tests cover one-shell composition, shared/custom/hidden sections, inherited styles, local overrides, Liquid variables and repeat blocks, and equality between production resolution and the shared preview/test-send renderer. HTML compatibility tests cover legacy templates, missing inherited styles, and explicit local styles that match a default. Template resolution tests cover legacy draft opt-in before and after saving section options.

The renderer still produces table-based markup with inline styles for email client compatibility. Browser preview cannot guarantee identical layout in every mail client; review important templates in Gmail, Outlook, and Apple Mail.
