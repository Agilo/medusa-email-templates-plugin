import type { JSONContent } from '@tiptap/core';

import { SECTION_BAND_CLASS } from '../shared-email-sections';

/**
 * The blocks of a stored document. Each saved document brings the editor's
 * container (the card); combining them as they are would export one card per
 * part, so only their blocks are kept.
 */
const blocksOf = (nodes: JSONContent[]): JSONContent[] =>
  nodes.flatMap((node) =>
    node.type === 'container' ? (node.content ?? []) : [node],
  );

const isEmptyParagraph = (node: JSONContent): boolean =>
  node.type === 'paragraph' &&
  (node.content ?? []).every(
    (child) => child.type === 'text' && !(child.text ?? '').trim(),
  );

/** A section that is one full-width background (a band), else null. */
const bandOf = (blocks: JSONContent[]): JSONContent | null => {
  const content = blocks.filter((node) => !isEmptyParagraph(node));
  const [only] = content;
  const classes = String(only?.attrs?.class ?? '').split(/\s+/);

  return content.length === 1 &&
    only.type === 'section' &&
    classes.includes(SECTION_BAND_CLASS)
    ? only
    : null;
};

/** Rounds a band's outer corners to match the card's. */
const withCorners = (
  band: JSONContent,
  section: 'header' | 'footer',
  radius: number,
): JSONContent => {
  const corners =
    section === 'header'
      ? `${radius}px ${radius}px 0 0`
      : `0 0 ${radius}px ${radius}px`;
  const declarations = String(band.attrs?.style ?? '')
    .split(';')
    .filter((rule) => rule.trim() && !/^\s*border-radius\s*:/i.test(rule));

  return {
    ...band,
    attrs: {
      ...band.attrs,
      style: [...declarations, `border-radius:${corners}`].join(';'),
    },
  };
};

export type ArrangedEmailDocument = {
  content: JSONContent[];
  /**
   * True when a band spans the card: the card itself then has no padding,
   * and the rest of the email sits in a block padded like the card was.
   */
  fullWidth: boolean;
};

/**
 * Lays out header, body and footer as one card. A header or footer band gets
 * the card's full width; everything else keeps the card's padding.
 */
export const arrangeEmailDocument = ({
  header,
  body,
  footer,
  cardPadding,
  cardRadius,
}: {
  header: JSONContent[];
  body: JSONContent[];
  footer: JSONContent[];
  cardPadding: number;
  cardRadius: number;
}): ArrangedEmailDocument => {
  const headerBlocks = blocksOf(header);
  const bodyBlocks = blocksOf(body);
  const footerBlocks = blocksOf(footer);
  const headerBand = bandOf(headerBlocks);
  const footerBand = bandOf(footerBlocks);

  if (!headerBand && !footerBand) {
    return {
      content: [
        {
          type: 'container',
          content: [...headerBlocks, ...bodyBlocks, ...footerBlocks],
        },
      ],
      fullWidth: false,
    };
  }

  const padded = [
    ...(headerBand ? [] : headerBlocks),
    ...bodyBlocks,
    ...(footerBand ? [] : footerBlocks),
  ];

  return {
    content: [
      {
        type: 'container',
        content: [
          ...(headerBand
            ? [withCorners(headerBand, 'header', cardRadius)]
            : []),
          {
            type: 'section',
            attrs: { style: `padding:${cardPadding}px` },
            content: padded.length ? padded : [{ type: 'paragraph' }],
          },
          ...(footerBand
            ? [withCorners(footerBand, 'footer', cardRadius)]
            : []),
        ],
      },
    ],
    fullWidth: true,
  };
};
