export const AUTO_REVISION_INTERVAL_MS = 5 * 60 * 1000;
export const MAX_REVISIONS_PER_PAGE = 50;

export interface RevisionRetentionEntry {
  id: string;
  reason: string;
  createdAt: Date;
}

function canonicalSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerialize(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalSerialize(v)}`).join(',')}}`;
}

export function areTipTapContentsEqual(a: unknown, b: unknown): boolean {
  return canonicalSerialize(a) === canonicalSerialize(b);
}

export function hasPageContentChanged(
  existing: { title: string; contentJson: unknown },
  next: { title?: string; contentJson?: unknown },
): boolean {
  const titleChanged = next.title !== undefined && next.title !== existing.title;
  const contentChanged =
    next.contentJson !== undefined &&
    !areTipTapContentsEqual(existing.contentJson, next.contentJson);
  return titleChanged || contentChanged;
}

export function shouldCreateAutoRevision(
  lastAutoCreatedAt: Date | null,
  now: Date,
  intervalMs = AUTO_REVISION_INTERVAL_MS,
): boolean {
  if (!lastAutoCreatedAt) {
    return true;
  }
  return now.getTime() - lastAutoCreatedAt.getTime() >= intervalMs;
}

/**
 * Selects revision IDs to prune to enforce the hard per-page cap.
 * Priority: oldest `auto` revisions first; if total still exceeds `maxCount`,
 * oldest remaining revisions (`manual`, `pre_restore`, etc.) are pruned.
 */
export function selectRevisionIdsToPrune(
  revisions: RevisionRetentionEntry[],
  maxCount = MAX_REVISIONS_PER_PAGE,
): string[] {
  if (revisions.length <= maxCount) {
    return [];
  }

  const excess = revisions.length - maxCount;
  const sortedForDeletion = [...revisions].sort((a, b) => {
    const aPriority = a.reason === 'auto' ? 0 : 1;
    const bPriority = b.reason === 'auto' ? 0 : 1;
    if (aPriority !== bPriority) {
      return aPriority - bPriority;
    }
    const timeDiff = a.createdAt.getTime() - b.createdAt.getTime();
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });

  return sortedForDeletion.slice(0, excess).map((r) => r.id);
}
