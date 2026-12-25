import type {
  BacklinksResponse,
  PageDetailResponse,
  PageGraphResponse,
  PageSummaryDto,
  PageTreeNodeDto,
  TrashedPageDto,
} from '@tavlo/shared';
import { apiRequest } from '../../lib/api';

export function fetchPageTree(includeArchived = false): Promise<{ pages: PageTreeNodeDto[] }> {
  const qs = includeArchived ? '?includeArchived=true' : '';
  return apiRequest<{ pages: PageTreeNodeDto[] }>(`/api/v1/pages/tree${qs}`);
}

export function fetchTrashPages(): Promise<{ pages: TrashedPageDto[] }> {
  return apiRequest<{ pages: TrashedPageDto[] }>('/api/v1/pages/trash');
}

export function fetchPageById(pageId: string): Promise<PageDetailResponse> {
  return apiRequest<PageDetailResponse>(`/api/v1/pages/${pageId}`);
}

export function fetchPageBacklinks(pageId: string): Promise<BacklinksResponse> {
  return apiRequest<BacklinksResponse>(`/api/v1/pages/${pageId}/backlinks`);
}

export function fetchPageGraph(pageId: string, depth: 1 | 2 = 1): Promise<PageGraphResponse> {
  return apiRequest<PageGraphResponse>(`/api/v1/pages/${pageId}/graph?depth=${depth}`);
}

export function createPage(input: {
  title?: string;
  parentPageId?: string | null;
}): Promise<{ page: PageSummaryDto }> {
  return apiRequest<{ page: PageSummaryDto }>('/api/v1/pages', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updatePage(
  pageId: string,
  input: {
    title?: string;
    contentJson?: Record<string, unknown>;
    isArchived?: boolean;
    expectedVersion: number;
  },
): Promise<{ page: PageSummaryDto }> {
  return apiRequest<{ page: PageSummaryDto }>(`/api/v1/pages/${pageId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function movePage(
  pageId: string,
  input: { parentPageId: string | null; sortOrder: number },
): Promise<{ page: PageSummaryDto }> {
  return apiRequest<{ page: PageSummaryDto }>(`/api/v1/pages/${pageId}/move`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function softDeletePage(pageId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/pages/${pageId}`, {
    method: 'DELETE',
  });
}

export function restorePage(pageId: string): Promise<{ page: PageSummaryDto }> {
  return apiRequest<{ page: PageSummaryDto }>(`/api/v1/pages/${pageId}/restore`, {
    method: 'POST',
  });
}

export function permanentDeletePage(pageId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/pages/${pageId}/permanent`, {
    method: 'DELETE',
  });
}
