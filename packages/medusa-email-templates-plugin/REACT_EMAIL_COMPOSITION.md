# React Email composition spike

## Result

`src/lib/rendering/__tests__/composition-spike.spec.ts` is a focused proof of concept that runs in Vitest's Node environment. It creates a headless TipTap editor, combines separate header, body, and footer document nodes, calls `composeReactEmail` once, and sends the generated HTML through the existing Liquid renderer. `src/admin/components/editor/__tests__/composition-canvas-spike.spec.tsx` mounts the editor in jsdom and verifies that changing theme styles updates the canvas while preserving unsaved text.

The tests confirm that composition does not need a browser, produces one email document in section order, applies persisted theme styles, preserves a local inline style, and leaves Liquid interpolation for the existing render step. They also verify that changing theme styles updates the mounted canvas and that both the editor document and compiled output retain unsaved text. For headless composition, theme overrides must already be in the editor document's `GlobalContent`; the editor UI normally seeds them when it mounts.

## Recommended approach for shared design

- Keep structured editor documents as the source of truth.
- Compose the shared header, template body, and shared footer into one editor document, then call `composeReactEmail` once immediately before preview, test send, and delivery. This lets shared edits propagate without resaving each event template.
- Run Liquid after composition so both the subject and composed HTML use the existing variable and escaping behavior.
- Keep existing `html_template` values as the compatibility path for templates that have not adopted shared design.
- Do not concatenate separately compiled HTML fragments. Each export may include its own outer email shell, creating invalid nested documents.

## Scope and follow-up

This spike validates headless composition, the HTML/Liquid boundary, theme updates on the mounted canvas, and preservation of unsaved editor content. It does not change persistence or production delivery; implement the recommended render-time composition in the later rendering and migration task.
