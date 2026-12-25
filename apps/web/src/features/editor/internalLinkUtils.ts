export interface LinkablePageItem {
  id: string;
  title: string;
}

export interface InternalLinkTriggerMatch {
  query: string;
  /** Number of characters from `[[` to the cursor (inclusive of `[[`). */
  matchLength: number;
}

export type ResolvedLinkStatus = 'active' | 'trashed' | 'missing';

export interface ResolvedInternalLinkDisplay {
  title: string;
  status: ResolvedLinkStatus;
}

export type LinkSuggestionOption =
  | {
      kind: 'page';
      page: LinkablePageItem;
    }
  | {
      kind: 'create';
      title: string;
    };

/**
 * Detects an open `[[query` trigger immediately before the cursor in the current text block.
 * Returns null if there is no `[[` or if a closing `]` or newline appears after `[[`.
 */
export function findInternalLinkTrigger(textBeforeCursor: string): InternalLinkTriggerMatch | null {
  const triggerIndex = textBeforeCursor.lastIndexOf('[[');
  if (triggerIndex === -1) return null;

  const afterTrigger = textBeforeCursor.slice(triggerIndex + 2);
  if (afterTrigger.includes(']') || afterTrigger.includes('\n')) {
    return null;
  }

  // Avoid absurdly long queries from unrelated brackets
  if (afterTrigger.length > 120) {
    return null;
  }

  return {
    query: afterTrigger,
    matchLength: textBeforeCursor.length - triggerIndex,
  };
}

/**
 * Filters workspace pages by title and appends a `Create "<query>"` option when appropriate.
 */
export function buildLinkSuggestionOptions(
  pages: LinkablePageItem[],
  rawQuery: string,
  currentPageId?: string,
): LinkSuggestionOption[] {
  const trimmed = rawQuery.trim();
  const normalized = trimmed.toLowerCase();

  const matchingPages = pages
    .filter((p) => p.id !== currentPageId)
    .filter((p) => (normalized === '' ? true : p.title.toLowerCase().includes(normalized)))
    .sort((a, b) => {
      if (normalized !== '') {
        const aStarts = a.title.toLowerCase().startsWith(normalized) ? 0 : 1;
        const bStarts = b.title.toLowerCase().startsWith(normalized) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
      }
      return a.title.localeCompare(b.title);
    })
    .slice(0, 8);

  const options: LinkSuggestionOption[] = matchingPages.map((page) => ({
    kind: 'page',
    page,
  }));

  const hasExactMatch =
    trimmed.length > 0 && pages.some((p) => p.title.trim().toLowerCase() === normalized);

  if (trimmed.length > 0 && !hasExactMatch) {
    options.push({
      kind: 'create',
      title: trimmed,
    });
  }

  return options;
}

/**
 * Resolves the live display title and status of an internalLink node using workspace data.
 */
export function resolveInternalLinkDisplay(
  targetPageId: string | null | undefined,
  labelFallback: string | null | undefined,
  activePagesById: ReadonlyMap<string, LinkablePageItem>,
  trashedPagesById: ReadonlyMap<string, LinkablePageItem>,
): ResolvedInternalLinkDisplay {
  const fallback = labelFallback && labelFallback.trim().length > 0 ? labelFallback : 'Untitled';

  if (!targetPageId) {
    return { title: fallback, status: 'missing' };
  }

  const active = activePagesById.get(targetPageId);
  if (active) {
    return { title: active.title || fallback, status: 'active' };
  }

  const trashed = trashedPagesById.get(targetPageId);
  if (trashed) {
    return { title: trashed.title || fallback, status: 'trashed' };
  }

  return { title: fallback, status: 'missing' };
}
