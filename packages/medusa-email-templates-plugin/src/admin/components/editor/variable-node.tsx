import { Tooltip, TooltipProvider } from '@medusajs/ui';
import { EmailNode } from '@react-email/editor/core';
import type { RawCommands } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from '@tiptap/react';
import type { MouseEvent as ReactMouseEvent } from 'react';

import type { EmailTemplateVariable } from '../../lib/types';
import { FORMAT_LABELS, variablesAt } from '../../lib/variables';
import { formatDate, formatMoney } from '../../../lib/rendering/format-value';
import {
  UNSET_VARIABLE_LABEL,
  styleFromCss,
} from '../../../lib/rendering/email-editor-nodes';
import { createVariableEmailNode } from '../../../lib/rendering/email-editor-nodes';
import {
  isVariableFormat,
  type VariableFormat,
} from '../../../lib/rendering/variable-format';

export {
  UNSET_VARIABLE_LABEL,
  styleFromCss,
} from '../../../lib/rendering/email-editor-nodes';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    variable: {
      setVariable: (attrs?: Record<string, unknown>) => ReturnType;
    };
  }
}

type VariableNodeOptions = {
  variables: EmailTemplateVariable[];
};

/*
 * `inline`, not `inline-flex`, so the pill's padding and ring don't push the
 * paragraph's lines apart.
 *
 * No font family, size or weight: the pill inherits the surrounding text and
 * its marks (e.g. bold from the bubble menu).
 *
 * These classes reach the host's stylesheet only via
 * `scripts/write-admin-safelist.mjs`: the host's Tailwind never scans the
 * extensionless admin chunks.
 */
const PILL_BASE = [
  'inline whitespace-nowrap align-baseline mx-px px-[5px] py-px',
  'rounded-md border leading-none',
  'cursor-default select-none transition-fg',
].join(' ');

const PILL_TONES = {
  chosen: {
    idle: 'border-ui-tag-blue-border bg-ui-tag-blue-bg text-ui-tag-blue-text hover:bg-ui-tag-blue-bg-hover',
    active: 'bg-ui-tag-blue-bg-hover',
  },
  empty: {
    idle: 'border-dashed border-ui-tag-orange-border bg-ui-tag-orange-bg text-ui-tag-orange-text hover:bg-ui-tag-orange-bg-hover',
    active: 'bg-ui-tag-orange-bg-hover',
  },
  stale: {
    idle: 'border-ui-tag-orange-border bg-ui-tag-orange-bg text-ui-tag-orange-text hover:bg-ui-tag-orange-bg-hover',
    active: 'bg-ui-tag-orange-bg-hover',
  },
} as const;

const exampleText = (
  variable: EmailTemplateVariable,
  format: VariableFormat,
  variables: EmailTemplateVariable[],
  currencySource: string | undefined,
): string => {
  if (format === 'money') {
    return formatMoney(
      variable.example,
      variables.find((entry) => entry.key === currencySource)?.example,
    );
  }

  if (format !== 'text') {
    return formatDate(variable.example, format);
  }

  return typeof variable.example === 'string' ||
    typeof variable.example === 'number'
    ? String(variable.example)
    : '';
};

const VariablePill = ({
  node,
  extension,
  selected,
  editor,
  getPos,
}: ReactNodeViewProps) => {
  /*
   * Resolved at the pill's position: `item.title` is valid only inside a
   * Repeat block. A moved pill is a new node view, so this stays current.
   * Changing a block's list does not redraw pills inside it, which is fine
   * while each event has one list.
   */
  const variables = variablesAt(
    editor.state.doc,
    getPos(),
    (extension.options as VariableNodeOptions).variables ?? [],
  );
  const key = typeof node.attrs.key === 'string' ? node.attrs.key : '';
  const textStyle = styleFromCss(node.attrs.style);
  const format: VariableFormat = isVariableFormat(node.attrs.format)
    ? node.attrs.format
    : 'text';
  const variable = variables?.find((entry) => entry.key === key);

  const state = !key ? 'empty' : variable ? 'chosen' : 'stale';
  const tone = PILL_TONES[state];
  const showFormat = format !== 'text';

  const currencySource =
    typeof node.attrs.currencySource === 'string'
      ? node.attrs.currencySource
      : undefined;

  // `||`, not `??`: an unusable example is `''`, which `??` would keep and
  // render as a blank pill.
  const text =
    state === 'empty'
      ? UNSET_VARIABLE_LABEL
      : variable
        ? exampleText(variable, format, variables ?? [], currencySource) ||
          variable.label
        : key;

  const name =
    state === 'empty' ? UNSET_VARIABLE_LABEL : (variable?.label ?? key);

  const description = [
    name,
    showFormat ? FORMAT_LABELS[format] : null,
    state === 'stale' ? 'not available for this event' : null,
  ]
    .filter(Boolean)
    .join(', ');

  const tooltip =
    state === 'empty'
      ? null
      : state === 'stale'
        ? `${name} — not available for this event`
        : name;

  return (
    <NodeViewWrapper
      as="span"
      /*
       * Required for the pill to be clickable: an inline node view inherits
       * editability, and `NodeView.stopEvent` swallows events on editable
       * targets, so ProseMirror would never select the node.
       */
      contentEditable={false}
      /*
       * Select the node ourselves: ProseMirror won't, since `stopEvent`
       * swallows the click and `updateSelection` skips an unchanged selection.
       * `focus()` is required too — the Inspector only targets a node while
       * the editor is focused.
       */
      onMouseDown={(event: ReactMouseEvent) => {
        const pos = getPos();

        if (typeof pos !== 'number') {
          return;
        }

        event.preventDefault();

        editor.chain().setNodeSelection(pos).focus().run();
      }}
      className={[
        PILL_BASE,
        tone.idle,
        selected ? `shadow-borders-focus ${tone.active}` : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`Variable: ${description}`}
      data-variable-node=""
      data-variable-key={key || undefined}
      data-variable-state={state}
    >
      {/*
        A real tooltip, since `title` never appears inside contenteditable.
        On an inner span so `Tooltip`'s `asChild` handlers don't collide with
        the wrapper's `onMouseDown`. Its own provider because Radix throws
        without one and an ancestor isn't guaranteed. It never takes focus, so
        the editor's focus scope is unaffected.

        The pill's typography styles the value, not its border and fill.
      */}
      {tooltip ? (
        <TooltipProvider>
          <Tooltip content={tooltip}>
            <span style={textStyle}>{text}</span>
          </Tooltip>
        </TooltipProvider>
      ) : (
        <span style={textStyle}>{text}</span>
      )}
    </NodeViewWrapper>
  );
};

export const VariableNode = createVariableEmailNode(
  EmailNode,
).extend<VariableNodeOptions>({
  addOptions() {
    return { variables: [] };
  },

  /**
   * Inserts a pill and selects it. The selection is computed after the insert
   * is queued: a position captured beforehand is stale within the chain, and
   * `NodeSelection` doesn't validate it, so it would throw and abort the
   * chain. Mirrors `setHorizontalRule`.
   */
  addCommands() {
    return {
      setVariable:
        (attrs: Record<string, unknown> = {}) =>
        ({ chain }) =>
          chain()
            .insertContent({ type: this.name, attrs: { key: '', ...attrs } })
            .command(({ tr, dispatch }) => {
              if (!dispatch) {
                return true;
              }

              const { $from } = tr.selection;
              const inserted = $from.nodeBefore;

              // The caret is just after the insert. Select only once confirmed,
              // so anything unexpected means no selection, not a throw.
              if (inserted?.type.name === this.name) {
                tr.setSelection(
                  NodeSelection.create(tr.doc, $from.pos - inserted.nodeSize),
                );
              }

              return true;
            })
            .run(),
    } satisfies Partial<RawCommands>;
  },

  addNodeView() {
    return ReactNodeViewRenderer(VariablePill);
  },
});
