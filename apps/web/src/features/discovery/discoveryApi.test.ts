import type { SearchResponse } from '@tavlo/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';
import { searchPages } from './discoveryApi';

const SAMPLE_RESPONSE: SearchResponse = {
  results: [
    {
      id: 'page-1',
      title: 'Architecture Notes',
      snippet: 'PostgreSQL \u0001search\u0002 pipeline',
      rank: 0.42,
      updatedAt: '2026-12-25T10:00:00.000Z',
      tags: [{ id: 'tag-1', name: 'Engineering' }],
    },
  ],
  total: 1,
  limit: 20,
  offset: 0,
};

describe('searchPages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls /api/v1/search without empty optional parameters', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_RESPONSE), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const data = await searchPages({ q: '   ', tagId: '', collectionId: '  ' });

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/search', {
      method: 'GET',
      headers: expect.any(Headers),
      credentials: 'include',
    });
    expect(data).toEqual(SAMPLE_RESPONSE);
  });

  it('serializes query, tagId, collectionId, limit, and offset cleanly', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(SAMPLE_RESPONSE), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const controller = new AbortController();

    await searchPages(
      {
        q: '  knowledge graph  ',
        tagId: 'tag-1',
        collectionId: 'col-2',
        limit: 10,
        offset: 0,
      },
      controller.signal,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/search?q=knowledge+graph&tagId=tag-1&collectionId=col-2&limit=10&offset=0',
      {
        method: 'GET',
        headers: expect.any(Headers),
        credentials: 'include',
        signal: controller.signal,
      },
    );
  });

  it('throws ApiClientError on HTTP error responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'NOT_FOUND',
            message: 'Tag not found',
            details: [],
          },
        }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    await expect(searchPages({ q: 'test', tagId: 'missing' })).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 404,
      code: 'NOT_FOUND',
      message: 'Tag not found',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
          },
        }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    await expect(searchPages()).rejects.toBeInstanceOf(ApiClientError);
  });
});
