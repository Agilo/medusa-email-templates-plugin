import { describe, expect, it } from 'vitest';

import { applyEmailTheme } from '../compose-email-template';
import { resolveEmailDesignConfiguration } from '../email-design-configuration';
import { layout } from '../events/built-in/default-templates/design';
import {
  applySharedEmailSections,
  resolveSharedEmailSectionHtml,
  sectionBand,
} from '../shared-email-sections';

const band = (text: string) =>
  `<table width="100%" role="presentation" class="email-section-band" style="background-color:#8b6823;border-radius:8px"><tbody><tr><td style="padding:24px"><p>${text}</p></td></tr></tbody></table><p></p>`;

const email = layout('Thanks for your order', '<p>Body</p>');

/** The card's own row cells, in order: content cell and band rows. */
const cardRows = (html: string) =>
  [...html.matchAll(/<td (?:data-card-cell|data-section-row)[^>]*>/g)].map(
    ([cell]) => cell,
  );

describe('sectionBand', () => {
  it('reads a full-width background, without the empty paragraph after it', () => {
    expect(sectionBand(band('Store'))).toBe(
      band('Store').replace('<p></p>', ''),
    );
  });

  it('is null for an ordinary section', () => {
    expect(sectionBand('<p>Store</p>')).toBeNull();
    expect(
      sectionBand(
        '<table style="background-color:#eee"><tr><td>Store</td></tr></table>',
      ),
    ).toBeNull();
  });
});

describe('applySharedEmailSections', () => {
  it('keeps ordinary sections inside the padded content cell', () => {
    const html = applySharedEmailSections(email, {
      header: '<p>Header</p>',
      footer: '<p>Footer</p>',
    });

    expect(html).toContain('<div data-global-email-header><p>Header</p></div>');
    expect(html).not.toContain('data-section-row');
    expect(html).not.toContain('data-card-cell');
  });

  it('gives a header band its own full-width row above the content', () => {
    const html = applySharedEmailSections(email, {
      header: band('Header'),
      footer: '<p>Footer</p>',
    });

    const header = html.indexOf('data-global-email-header');
    const content = html.indexOf('data-card-cell');

    expect(header).toBeGreaterThan(html.indexOf('<table data-card'));
    expect(header).toBeLessThan(content);
    expect(html).toContain('<tr><td data-section-row="" style="padding:0">');
    // Its outer corners follow the card's, and the trailing paragraph is gone.
    expect(html).toContain('border-radius:8px 8px 0 0');
    expect(html).not.toContain('<p></p>');
    // An ordinary footer stays inside the content cell.
    expect(html.indexOf('data-global-email-footer')).toBeGreaterThan(content);
  });

  it('gives a footer band its own row below the content', () => {
    const html = applySharedEmailSections(email, {
      header: '',
      footer: band('Footer'),
    });

    const [content, footerRow] = cardRows(html);

    expect(content).toContain('data-card-cell');
    expect(footerRow).toContain('data-section-row');
    expect(html).toContain('border-radius:0 0 8px 8px');
    expect(html.indexOf('data-global-email-footer')).toBeGreaterThan(
      html.indexOf('<p>Body</p>'),
    );
  });

  it('still pads the content cell, not the band row, with the design', () => {
    const html = applyEmailTheme(
      applySharedEmailSections(email, {
        header: band('Header'),
        footer: '',
      }),
      resolveEmailDesignConfiguration({ theme_options: { cardPadding: 40 } })
        .theme_options,
      true,
    );
    const [bandRow, contentCell] = cardRows(html);

    expect(bandRow).toContain('padding:0');
    expect(contentCell).toContain('padding:40px');
    // The band keeps its own inset.
    expect(html).toContain('<td style="padding:24px"><p');
  });
});

describe('resolveSharedEmailSectionHtml', () => {
  it('renders a band from a document without saved HTML', () => {
    const html = resolveSharedEmailSectionHtml({
      editor_content: {
        type: 'doc',
        content: [
          {
            type: 'section',
            attrs: {
              class: 'email-section-band',
              style: 'background-color:#8b6823;padding:24px',
            },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] },
            ],
          },
        ],
      },
    });

    expect(sectionBand(html)).toBe(html);
    expect(html).toContain('style="background-color:#8b6823"');
    expect(html).toContain('<td style="padding:24px">');
  });
});
