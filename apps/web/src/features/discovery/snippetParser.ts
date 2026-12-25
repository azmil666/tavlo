export const SNIPPET_HIGHLIGHT_START = '\u0001';
export const SNIPPET_HIGHLIGHT_END = '\u0002';

export interface SnippetSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Parses a PostgreSQL `ts_headline` snippet delimited by `\u0001` (start) and
 * `\u0002` (end) into plain-text segments for safe React rendering.
 *
 * Malformed marker handling:
 * - Unmatched `\u0001` (no closing `\u0002`): marker is stripped and trailing text
 *   is emitted as non-highlighted plain text.
 * - Unmatched `\u0002` (outside a highlight): marker is stripped and surrounding
 *   text remains non-highlighted plain text.
 * - Nested `\u0001` inside an active highlight: extra start marker is stripped.
 */
export function parseSearchSnippet(snippet: string): SnippetSegment[] {
  if (!snippet) {
    return [];
  }

  const segments: SnippetSegment[] = [];
  let buffer = '';
  let inHighlight = false;

  const flush = (highlighted: boolean) => {
    if (!buffer) return;
    const prev = segments[segments.length - 1];
    if (prev && prev.highlighted === highlighted) {
      prev.text += buffer;
    } else {
      segments.push({ text: buffer, highlighted });
    }
    buffer = '';
  };

  for (let i = 0; i < snippet.length; i += 1) {
    const ch = snippet[i];

    if (ch === SNIPPET_HIGHLIGHT_START) {
      if (!inHighlight) {
        flush(false);
        inHighlight = true;
      }
      continue;
    }

    if (ch === SNIPPET_HIGHLIGHT_END) {
      if (inHighlight) {
        flush(true);
        inHighlight = false;
      }
      continue;
    }

    buffer += ch;
  }

  // Unmatched start marker falls back to plain (non-highlighted) text.
  flush(false);

  return segments;
}
