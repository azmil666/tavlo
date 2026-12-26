import type { RelatedPagesResponse, SearchResponse } from '@tavlo/shared';
import { apiRequest } from '../../lib/api';

export interface SearchPagesParams {
  q?: string;
  tagId?: string;
  collectionId?: string;
  limit?: number;
  offset?: number;
}

export function searchPages(
  params: SearchPagesParams = {},
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const query = new URLSearchParams();

  const trimmedQ = params.q?.trim();
  if (trimmedQ) {
    query.set('q', trimmedQ);
  }

  const trimmedTagId = params.tagId?.trim();
  if (trimmedTagId) {
    query.set('tagId', trimmedTagId);
  }

  const trimmedCollectionId = params.collectionId?.trim();
  if (trimmedCollectionId) {
    query.set('collectionId', trimmedCollectionId);
  }

  if (params.limit !== undefined) {
    query.set('limit', String(params.limit));
  }

  if (params.offset !== undefined) {
    query.set('offset', String(params.offset));
  }

  const qs = query.toString();
  const path = qs ? `/api/v1/search?${qs}` : '/api/v1/search';

  return apiRequest<SearchResponse>(path, signal ? { signal } : {});
}

export function fetchRelatedPages(
  pageId: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<RelatedPagesResponse> {
  const query = new URLSearchParams();
  query.set('limit', String(limit));
  return apiRequest<RelatedPagesResponse>(
    `/api/v1/pages/${pageId}/related?${query.toString()}`,
    signal ? { signal } : {},
  );
}
