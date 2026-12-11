import { describe, expect, it } from 'vitest';

import { withoutStoredTheme } from '../without-stored-theme';

describe('withoutStoredTheme', () => {
  it('drops the theme saved with the document, keeping the content', () => {
    const container = {
      type: 'container',
      content: [{ type: 'paragraph' }],
    };

    expect(
      withoutStoredTheme({
        type: 'doc',
        content: [
          {
            type: 'globalContent',
            attrs: { data: { styles: [{ id: 'body' }], theme: 'basic' } },
          },
          container,
        ],
      }),
    ).toEqual({ type: 'doc', content: [container] });
  });

  it('leaves documents without a stored theme unchanged', () => {
    const document = { type: 'doc', content: [{ type: 'paragraph' }] };

    expect(withoutStoredTheme(document)).toEqual(document);
  });
});
