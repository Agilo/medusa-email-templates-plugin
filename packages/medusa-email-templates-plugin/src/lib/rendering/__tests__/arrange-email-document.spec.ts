import { describe, expect, it } from 'vitest';

import { arrangeEmailDocument } from '../arrange-email-document';

const p = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});
const saved = (...content: object[]) => [{ type: 'container', content }];
const band = {
  type: 'section',
  attrs: {
    class: 'email-section-band',
    style: 'background-color:#8b6823;padding:24px',
  },
  content: [p('Header')],
};

const arrange = (header: object[], footer: object[] = []) =>
  arrangeEmailDocument({
    header,
    body: saved(p('Body')),
    footer,
    cardPadding: 32,
    cardRadius: 12,
  });

describe('arrangeEmailDocument', () => {
  it('combines the parts into one card, not one card each', () => {
    expect(arrange(saved(p('Header')), saved(p('Footer')))).toEqual({
      content: [
        {
          type: 'container',
          content: [p('Header'), p('Body'), p('Footer')],
        },
      ],
      fullWidth: false,
    });
  });

  it('lets a header band span the card and pads the rest', () => {
    // The editor keeps an empty paragraph after a trailing section.
    const arranged = arrange(
      saved(band, { type: 'paragraph' }),
      saved(p('Footer')),
    );

    expect(arranged.fullWidth).toBe(true);
    expect(arranged.content).toEqual([
      {
        type: 'container',
        content: [
          {
            ...band,
            attrs: {
              ...band.attrs,
              style:
                'background-color:#8b6823;padding:24px;border-radius:12px 12px 0 0',
            },
          },
          {
            type: 'section',
            attrs: { style: 'padding:32px' },
            content: [p('Body'), p('Footer')],
          },
        ],
      },
    ]);
  });

  it('puts a footer band last, with rounded bottom corners', () => {
    const arranged = arrange([], saved(band));
    const [content, footer] = (
      arranged.content[0] as { content: { attrs?: { style?: string } }[] }
    ).content;

    expect(content.attrs?.style).toBe('padding:32px');
    expect(footer.attrs?.style).toContain('border-radius:0 0 12px 12px');
  });

  it('treats a background without the band class as ordinary content', () => {
    const inset = { ...band, attrs: { style: 'background-color:#eee' } };

    expect(arrange(saved(inset)).fullWidth).toBe(false);
  });
});
