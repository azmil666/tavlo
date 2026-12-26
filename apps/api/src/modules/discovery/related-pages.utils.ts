import type { RelatedPageSuggestionDto } from '@tavlo/shared';

export const RELATED_DEFAULT_LIMIT = 6;
export const RELATED_MIN_SCORE = 2;

export interface CandidateBridge {
  id: string;
  title: string;
}

export interface RelatedCandidateInput {
  pageId: string;
  title: string;
  updatedAt: Date;
  sharedTagNames: string[];
  sharedCollectionNames: string[];
  bridges: CandidateBridge[];
  lexicalRank: number;
}

interface ScoredCandidate {
  pageId: string;
  title: string;
  score: number;
  signalCount: number;
  updatedAtMs: number;
  reasons: string[];
}

function dedupeSortedNames(names: string[]): string[] {
  return Array.from(new Set(names.map((n) => n.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b),
  );
}

function formatSharedTagsReason(sortedTags: string[]): string {
  if (sortedTags.length === 1) {
    return `Shares 1 tag: ${sortedTags[0]}`;
  }
  const preview = sortedTags.slice(0, 3).join(', ');
  if (sortedTags.length <= 3) {
    return `Shares ${sortedTags.length} tags: ${preview}`;
  }
  return `Shares ${sortedTags.length} tags: ${preview}, +${sortedTags.length - 3} more`;
}

function formatSharedCollectionsReason(sortedCollections: string[]): string {
  if (sortedCollections.length === 1) {
    return `In same collection: ${sortedCollections[0]}`;
  }
  const preview = sortedCollections.slice(0, 3).join(', ');
  if (sortedCollections.length <= 3) {
    return `In ${sortedCollections.length} shared collections: ${preview}`;
  }
  return `In ${sortedCollections.length} shared collections: ${preview}, +${sortedCollections.length - 3} more`;
}

function formatBridgeReason(bridges: CandidateBridge[]): string {
  const titles = bridges.map((b) => b.title.trim() || 'Untitled');
  if (titles.length === 1) {
    return `Connected via ${titles[0]}`;
  }
  if (titles.length === 2) {
    return `Connected via ${titles[0]} and ${titles[1]}`;
  }
  return `Connected via ${titles[0]} and ${titles.length - 1} more`;
}

export function scoreRelatedCandidate(candidate: RelatedCandidateInput): ScoredCandidate | null {
  const uniqueTags = dedupeSortedNames(candidate.sharedTagNames);
  const uniqueCollections = dedupeSortedNames(candidate.sharedCollectionNames);

  const bridgeMap = new Map<string, CandidateBridge>();
  for (const bridge of candidate.bridges) {
    if (!bridgeMap.has(bridge.id)) {
      bridgeMap.set(bridge.id, bridge);
    }
  }
  const uniqueBridges = Array.from(bridgeMap.values()).sort(
    (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
  );

  let score = 0;
  let signalCount = 0;
  const reasons: string[] = [];

  if (uniqueTags.length > 0) {
    const tagScore = Math.min(6, 3 + (uniqueTags.length - 1));
    score += tagScore;
    signalCount += 1;
    reasons.push(formatSharedTagsReason(uniqueTags));
  }

  if (uniqueCollections.length > 0) {
    const collectionScore = Math.min(6, 3 + (uniqueCollections.length - 1));
    score += collectionScore;
    signalCount += 1;
    reasons.push(formatSharedCollectionsReason(uniqueCollections));
  }

  if (uniqueBridges.length > 0) {
    const bridgeScore = Math.min(6, uniqueBridges.length * 2);
    score += bridgeScore;
    signalCount += 1;
    reasons.push(formatBridgeReason(uniqueBridges));
  }

  if (candidate.lexicalRank > 0) {
    const lexicalScore = candidate.lexicalRank >= 0.1 ? 2 : 1;
    score += lexicalScore;
    signalCount += 1;
    reasons.push('Similar topic keywords');
  }

  if (score < RELATED_MIN_SCORE || reasons.length === 0) {
    return null;
  }

  return {
    pageId: candidate.pageId,
    title: candidate.title || 'Untitled',
    score,
    signalCount,
    updatedAtMs: candidate.updatedAt.getTime(),
    reasons: Array.from(new Set(reasons)),
  };
}

export function rankRelatedCandidates(
  candidates: RelatedCandidateInput[],
  limit = RELATED_DEFAULT_LIMIT,
): RelatedPageSuggestionDto[] {
  const scored: ScoredCandidate[] = [];
  for (const candidate of candidates) {
    const result = scoreRelatedCandidate(candidate);
    if (result) {
      scored.push(result);
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.signalCount - a.signalCount ||
      b.updatedAtMs - a.updatedAtMs ||
      a.pageId.localeCompare(b.pageId),
  );

  return scored.slice(0, limit).map((item) => ({
    pageId: item.pageId,
    title: item.title,
    score: item.score,
    reasons: item.reasons,
  }));
}
