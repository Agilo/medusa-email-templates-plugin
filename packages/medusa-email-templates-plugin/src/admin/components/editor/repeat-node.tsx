import { EmailNode } from '@react-email/editor/core';
import type { JSONContent, RawCommands } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from '@tiptap/react';
import type { MouseEvent as ReactMouseEvent } from 'react';

import { createRepeatEmailNode } from '../../../lib/rendering/email-editor-nodes';
import type { EmailTemplateVariable } from '../../lib/types';
import { listVariables } from '../../lib/variables';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    repeat: {
      setRepeat: (attrs: {
        source: string;
        content: JSONContent[];
      }) => ReturnType;
    };
  }
}

type RepeatNodeOptions = {
  variables: EmailTemplateVariable[];
};

export const UNSET_REPEAT_LABEL = 'Choose what to repeat';

const FRAME_BASE = 'my-2 rounded-md border border-dashed p-2';
const FRAME_TONES = {
  chosen: 'border-ui-border-strong',
  attention: 'border-ui-tag-orange-border',
} as const;
const LABEL_BASE = 'txt-compact-xsmall mb-1 cursor-default select-none';
const LABEL_TONES = {
  chosen: 'text-ui-fg-subtle',
  attention: 'text-ui-tag-orange-text',
} as const;

const RepeatFrame = ({
  node,
  extension,
  selected,
  editor,
  getPos,
}: ReactNodeViewProps) => {
  const { variables } = extension.options as RepeatNodeOptions;
  const source = typeof node.attrs.source === 'string' ? node.attrs.source : '';
  const list = listVariables(variables ?? []).find(
    (entry) => entry.key === source,
  );
  const tone = list ? 'chosen' : 'attention';

  const label = !source
    ? UNSET_REPEAT_LABEL
    : list
      ? `Repeats for each: ${list.label}`
      : `Repeats for each: ${source} — not available for this event`;

  return (
    <NodeViewWrapper
      className={[
        FRAME_BASE,
        FRAME_TONES[tone],
        selected ? 'shadow-borders-focus' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-repeat-frame=""
      data-repeat-state={tone}
    >
      <div
        contentEditable={false}
        className={`${LABEL_BASE} ${LABEL_TONES[tone]}`}
        onMouseDown={(event: ReactMouseEvent) => {
          const pos = getPos();

          if (typeof pos !== 'number') {
            return;
          }

          event.preventDefault();
          editor.chain().setNodeSelection(pos).focus().run();
        }}
      >
        {label}
      </div>
      <NodeViewContent />
    </NodeViewWrapper>
  );
};

export const RepeatNode = createRepeatEmailNode(
  EmailNode,
).extend<RepeatNodeOptions>({
  addOptions() {
    return { variables: [] };
  },

  addCommands() {
    return {
      setRepeat:
        ({ source, content }) =>
        ({ state, commands }) => {
          const { $from } = state.selection;

          for (let depth = $from.depth; depth > 0; depth--) {
            if ($from.node(depth).type.name === this.name) {
              return false;
            }
          }

          return commands.insertContent({
            type: this.name,
            attrs: { source },
            content: content.length ? content : [{ type: 'paragraph' }],
          });
        },
    } satisfies Partial<RawCommands>;
  },

  addNodeView() {
    return ReactNodeViewRenderer(RepeatFrame);
  },
});
