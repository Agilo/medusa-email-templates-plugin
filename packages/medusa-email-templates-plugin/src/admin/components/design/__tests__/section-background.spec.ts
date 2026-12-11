import { describe, expect, it } from 'vitest';

import {
  getSectionBackground,
  setSectionBackground,
} from '../section-background';

const paragraph = {
  type: 'paragraph',
  content: [{ type: 'text', text: 'Hi' }],
};
const stored = { type: 'globalContent', attrs: { data: {} } };
const editorDocument = (...blocks: object[]) => ({
  type: 'doc',
  content: [stored, { type: 'container', content: blocks }],
});
const background = {
  color: '#eef2ff',
  padding: 16,
  radius: 8,
  fullWidth: false,
};

describe('section background', () => {
  it('wraps the blocks in one styled section', () => {
    const document = setSectionBackground(
      editorDocument(paragraph),
      background,
    );

    expect(document).toEqual(
      editorDocument({
        type: 'section',
        attrs: {
          style: 'background-color:#eef2ff;padding:16px;border-radius:8px',
        },
        content: [paragraph],
      }),
    );
    expect(getSectionBackground(document)).toEqual(background);
  });

  it('restyles the existing wrapper instead of nesting another', () => {
    const once = setSectionBackground(editorDocument(paragraph), background);
    const twice = setSectionBackground(once, {
      ...background,
      color: '#000000',
    });

    expect(getSectionBackground(twice)).toEqual({
      ...background,
      color: '#000000',
    });
    expect((twice.content[1] as { content: object[] }).content).toHaveLength(1);
  });

  it('finds the wrapper past the empty paragraph the editor adds after it', () => {
    // The editor appends an empty paragraph after a trailing Section.
    const trailing = { type: 'paragraph', attrs: { textAlign: null } };
    const wrapped = setSectionBackground(editorDocument(paragraph), background);
    const fromEditor = editorDocument(
      (wrapped.content[1] as { content: object[] }).content[0],
      trailing,
    );

    let document = fromEditor;
    for (const color of ['#111111', '#222222', '#333333']) {
      document = setSectionBackground(document, { ...background, color });
    }

    expect(getSectionBackground(document)).toEqual({
      ...background,
      color: '#333333',
    });
    // Restyled in place: one Section, around the original paragraph only.
    expect(document).toEqual(
      editorDocument({
        type: 'section',
        attrs: {
          style: 'background-color:#333333;padding:16px;border-radius:8px',
        },
        content: [paragraph],
      }),
    );
    expect(setSectionBackground(fromEditor, null)).toEqual(
      editorDocument(paragraph),
    );
  });

  it('unwraps the blocks when the background is removed', () => {
    const wrapped = setSectionBackground(editorDocument(paragraph), background);

    expect(setSectionBackground(wrapped, null)).toEqual(
      editorDocument(paragraph),
    );
  });

  it('keeps other wrapper styles set in the Inspector', () => {
    const document = editorDocument({
      type: 'section',
      attrs: { style: 'background-color:#eef2ff;text-align:center' },
      content: [paragraph],
    });

    expect(setSectionBackground(document, null)).toEqual(
      editorDocument({
        type: 'section',
        attrs: { style: 'text-align:center' },
        content: [paragraph],
      }),
    );
  });

  it('has no background without a colored wrapper', () => {
    expect(getSectionBackground(editorDocument(paragraph))).toBeNull();
    expect(
      getSectionBackground(
        editorDocument({ type: 'section', content: [paragraph] }),
      ),
    ).toBeNull();
    expect(getSectionBackground(null)).toBeNull();
  });

  it('marks a full-width background as a band, without its own corners', () => {
    const band = setSectionBackground(editorDocument(paragraph), {
      ...background,
      fullWidth: true,
    });

    expect(band).toEqual(
      editorDocument({
        type: 'section',
        attrs: {
          style: 'background-color:#eef2ff;padding:16px',
          class: 'email-section-band',
        },
        content: [paragraph],
      }),
    );
    expect(getSectionBackground(band)).toEqual({
      ...background,
      fullWidth: true,
    });

    // Switching back to an inset panel restores the corners and drops the mark.
    expect(setSectionBackground(band, background)).toEqual(
      setSectionBackground(editorDocument(paragraph), background),
    );
    // Removing a band unwraps it completely.
    expect(setSectionBackground(band, null)).toEqual(editorDocument(paragraph));
  });

  it('keeps other classes on the wrapper', () => {
    const document = editorDocument({
      type: 'section',
      attrs: { class: 'brand', style: 'background-color:#eef2ff' },
      content: [paragraph],
    });
    const band = setSectionBackground(document, {
      ...background,
      fullWidth: true,
    });

    expect(
      (band.content[1] as { content: { attrs: object }[] }).content[0].attrs,
    ).toEqual({
      class: 'brand email-section-band',
      style: 'background-color:#eef2ff;padding:16px',
    });
    expect(setSectionBackground(band, null)).toEqual(
      editorDocument({
        type: 'section',
        attrs: { class: 'brand', style: '' },
        content: [paragraph],
      }),
    );
  });

  it('works on a document without an editor container', () => {
    const document = setSectionBackground(
      { type: 'doc', content: [paragraph] },
      background,
    );

    expect(getSectionBackground(document)).toEqual(background);
  });
});
