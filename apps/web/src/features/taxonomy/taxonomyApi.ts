import type {
  CollectionDetailResponse,
  CollectionDto,
  TagDto,
  TagPagesResponse,
} from '@tavlo/shared';
import { apiRequest } from '../../lib/api';

export function fetchTags(): Promise<{ tags: TagDto[] }> {
  return apiRequest<{ tags: TagDto[] }>('/api/v1/tags');
}

export function createTag(name: string): Promise<{ tag: TagDto }> {
  return apiRequest<{ tag: TagDto }>('/api/v1/tags', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function deleteTag(tagId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/tags/${tagId}`, {
    method: 'DELETE',
  });
}

export function fetchTagPages(tagId: string): Promise<TagPagesResponse> {
  return apiRequest<TagPagesResponse>(`/api/v1/tags/${tagId}/pages`);
}

export function replacePageTags(
  pageId: string,
  tagIds: string[],
): Promise<{ tags: Array<{ id: string; name: string }> }> {
  return apiRequest<{ tags: Array<{ id: string; name: string }> }>(`/api/v1/pages/${pageId}/tags`, {
    method: 'PUT',
    body: JSON.stringify({ tagIds }),
  });
}

export function fetchCollections(): Promise<{ collections: CollectionDto[] }> {
  return apiRequest<{ collections: CollectionDto[] }>('/api/v1/collections');
}

export function createCollection(input: {
  name: string;
  description?: string | null;
}): Promise<{ collection: CollectionDto }> {
  return apiRequest<{ collection: CollectionDto }>('/api/v1/collections', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchCollectionById(collectionId: string): Promise<CollectionDetailResponse> {
  return apiRequest<CollectionDetailResponse>(`/api/v1/collections/${collectionId}`);
}

export function updateCollection(
  collectionId: string,
  input: { name?: string; description?: string | null },
): Promise<{ collection: CollectionDto }> {
  return apiRequest<{ collection: CollectionDto }>(`/api/v1/collections/${collectionId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteCollection(collectionId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/collections/${collectionId}`, {
    method: 'DELETE',
  });
}

export function addPageToCollection(
  collectionId: string,
  pageId: string,
): Promise<{ collectionId: string; pageId: string; sortOrder: number }> {
  return apiRequest<{ collectionId: string; pageId: string; sortOrder: number }>(
    `/api/v1/collections/${collectionId}/pages`,
    {
      method: 'POST',
      body: JSON.stringify({ pageId }),
    },
  );
}

export function removePageFromCollection(collectionId: string, pageId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/collections/${collectionId}/pages/${pageId}`, {
    method: 'DELETE',
  });
}
