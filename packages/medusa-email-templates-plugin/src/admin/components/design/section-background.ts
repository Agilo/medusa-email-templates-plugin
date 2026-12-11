import { SECTION_BAND_CLASS } from '../../../lib/shared-email-sections';

/**
 * A shared header or footer's background: its blocks wrapped in one Section
 * block whose own style carries the color. Block styles survive every render
 * path, so no separate setting has to be stored or composed.
 *
 * A full-width background (a band) is marked with a class: the email then
 * gives it the card's whole width and outer corners, so it has no radius.
 */
export type SectionBackground = {
  color: string;
  padding: number;
  radius: number;
  fullWidth: boolean;
};

export const DEFAULT_SECTION_BACKGROUND = {
  padding: 24,
  radius: 8,
  fullWidth: true,
} as const;

type DocNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  [key: string]: unknown;
};

const parseStyle = (style: unknown): Map<string, string> => {
  const declarations = new Map<string, string>();

  if (typeof style !== 'string') {
    return declarations;
  }

  for (const declaration of style.split(';')) {
    const separator = declaration.indexOf(':');

    if (separator > 0) {
      declarations.set(
        declaration.slice(0, separator).trim().toLowerCase(),
        declaration.slice(separator + 1).trim(),
      );
    }
  }

  return declarations;
};

const serializeStyle = (declarations: Map<string, string>): string =>
  [...declarations]
    .map(([property, value]) => `${property}:${value}`)
    .join(';');

const classesOf = (wrapper: DocNode | null): string[] =>
  String(wrapper?.attrs?.class ?? '')
    .split(/\s+/)
    .filter(Boolean);

/** The wrapper's class list with the band class set or cleared. */
const withBandClass = (
  wrapper: DocNode | null,
  fullWidth: boolean,
): string | null => {
  const classes = classesOf(wrapper).filter(
    (name) => name !== SECTION_BAND_CLASS,
  );

  if (fullWidth) {
    classes.push(SECTION_BAND_CLASS);
  }

  return classes.length ? classes.join(' ') : null;
};

const pixels = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseFloat(value ?? '');

  return Number.isFinite(parsed) ? parsed : fallback;
};

/** The blocks of the section, inside the editor's container when it has one. */
const readBlocks = (document: DocNode): DocNode[] => {
  const top = document.content ?? [];
  const container = top.find((node) => node?.type === 'container');

  return container
    ? (container.content ?? [])
    : top.filter((node) => node?.type !== 'globalContent');
};

const writeBlocks = (document: DocNode, blocks: DocNode[]): DocNode => {
  const top = document.content ?? [];
  const containerIndex = top.findIndex((node) => node?.type === 'container');

  if (containerIndex >= 0) {
    const content = [...top];
    content[containerIndex] = { ...top[containerIndex], content: blocks };

    return { ...document, content };
  }

  return {
    ...document,
    content: [
      ...top.filter((node) => node?.type === 'globalContent'),
      ...blocks,
    ],
  };
};

const isEmptyParagraph = (node: DocNode | undefined): boolean =>
  node?.type === 'paragraph' &&
  (node.content ?? []).every(
    (child) => child?.type === 'text' && !String(child.text ?? '').trim(),
  );

/**
 * The single Section wrapping every block, when there is one. Empty
 * paragraphs don't count: the editor keeps one after a trailing Section so
 * there is somewhere to type below it.
 */
const findWrapper = (document: DocNode): DocNode | null => {
  const blocks = readBlocks(document).filter((node) => !isEmptyParagraph(node));

  return blocks.length === 1 && blocks[0]?.type === 'section'
    ? blocks[0]
    : null;
};

export const getSectionBackground = (
  document: object | null | undefined,
): SectionBackground | null => {
  const wrapper = document ? findWrapper(document as DocNode) : null;
  const style = parseStyle(wrapper?.attrs?.style);
  const color = style.get('background-color');

  if (!color) {
    return null;
  }

  return {
    color,
    padding: pixels(style.get('padding'), DEFAULT_SECTION_BACKGROUND.padding),
    radius: pixels(
      style.get('border-radius'),
      DEFAULT_SECTION_BACKGROUND.radius,
    ),
    fullWidth: classesOf(wrapper).includes(SECTION_BAND_CLASS),
  };
};

/**
 * Sets or removes the background. Removing it unwraps the blocks again; any
 * other style on the wrapper (set in the Inspector) is kept.
 */
export const setSectionBackground = <T extends object>(
  input: T,
  background: SectionBackground | null,
): T => {
  const document = input as DocNode;
  const wrapper = findWrapper(document);

  if (!background) {
    if (!wrapper || !getSectionBackground(document)) {
      return input;
    }

    const style = parseStyle(wrapper.attrs?.style);
    style.delete('background-color');
    style.delete('padding');
    style.delete('border-radius');
    const className = withBandClass(wrapper, false);

    // A wrapper with nothing else to carry goes away with its background.
    if (style.size === 0 && !className) {
      return writeBlocks(document, wrapper.content ?? []) as T;
    }

    const attrs: Record<string, unknown> = {
      ...wrapper.attrs,
      style: serializeStyle(style),
    };

    if (className) {
      attrs.class = className;
    } else {
      delete attrs.class;
    }

    return writeBlocks(document, [{ ...wrapper, attrs }]) as T;
  }

  const style = parseStyle(wrapper?.attrs?.style);
  style.set('background-color', background.color);
  style.set('padding', `${background.padding}px`);

  // A band takes the card's corners when the email is composed.
  if (background.fullWidth) {
    style.delete('border-radius');
  } else {
    style.set('border-radius', `${background.radius}px`);
  }

  const attrs: Record<string, unknown> = {
    ...wrapper?.attrs,
    style: serializeStyle(style),
  };
  const className = withBandClass(wrapper, background.fullWidth);

  if (className) {
    attrs.class = className;
  } else {
    delete attrs.class;
  }

  const section: DocNode = wrapper
    ? { ...wrapper, attrs }
    : { type: 'section', attrs, content: readBlocks(document) };

  return writeBlocks(document, [section]) as T;
};
