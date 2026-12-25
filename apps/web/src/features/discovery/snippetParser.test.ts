import { describe, expect, it } from 'vitest';
import {
  parseSearchSnippet,
  SNIPPET_HIGHLIGHT_END,
  SNIPPET_HIGHLIGHT_START,
} from './snippetParser';

const S = SNIPPET_HIGHLIGHT_START;
const E = SNIPPET_HIGHLIGHT_END;

describe('parseSearchSnippet', () => {
  it('returns empty array for empty input', () => {
    expect(parseSearchSnippet('')).toEqual([]);
  });

  it('preserves plain text without markers', () => {
    expect(parseSearchSnippet('Plain notes on architecture.')).toEqual([
      { text: 'Plain notes on architecture.', highlighted: false },
    ]);
  });

  it('parses a single highlighted segment and multiple highlighted segments', () => {
    expect(parseSearchSnippet(`Fast ${S}search${E} index`)).toEqual([
      { text: 'Fast ', highlighted: false },
      { text: 'search', highlighted: true },
      { text: ' index', highlighted: false },
    ]);

    expect(parseSearchSnippet(`${S}First${E} and ${S}second${E}.`)).toEqual([
      { text: 'First', highlighted: true },
      { text: ' and ', highlighted: false },
      { text: 'second', highlighted: true },
      { text: '.', highlighted: false },
    ]);
  });

  it('handles adjacent highlighted segments and empty marker pairs', () => {
    expect(parseSearchSnippet(`${S}alpha${E}${S}beta${E}`)).toEqual([
      { text: 'alphabeta', highlighted: true },
    ]);

    expect(parseSearchSnippet(`before ${S}${E} after`)).toEqual([
      { text: 'before  after', highlighted: false },
    ]);
  });

  it('handles unmatched start, unmatched end, and nested start markers safely', () => {
    expect(parseSearchSnippet(`Trailing ${S}unclosed`)).toEqual([
      { text: 'Trailing unclosed', highlighted: false },
    ]);

    expect(parseSearchSnippet(`Stray ${E} end`)).toEqual([
      { text: 'Stray  end', highlighted: false },
    ]);

    expect(parseSearchSnippet(`${S}nested ${S}match${E} tail`)).toEqual([
      { text: 'nested match', highlighted: true },
      { text: ' tail', highlighted: false },
    ]);
  });

  it('preserves HTML-like content, script/img tags, and Unicode as plain text', () => {
    const raw = `<script>alert(1)</script> <img src=x onerror=alert(1)> <mark>fake</mark> ${S}real${E} — 日本語 & café 🔍`;
    expect(parseSearchSnippet(raw)).toEqual([
      {
        text: '<script>alert(1)</script> <img src=x onerror=alert(1)> <mark>fake</mark> ',
        highlighted: false,
      },
      { text: 'real', highlighted: true },
      { text: ' — 日本語 & café 🔍', highlighted: false },
    ]);
  });
});
