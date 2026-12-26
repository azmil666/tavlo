import type { CollectionDto, SearchResponse, TagDto } from '@tavlo/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';
import type { SearchPagesParams } from './discoveryApi';

const mockSearchPages =
  vi.fn<(params?: SearchPagesParams, signal?: AbortSignal) => Promise<SearchResponse>>();
const mockFetchTags = vi.fn<() => Promise<{ tags: TagDto[] }>>();
const mockFetchCollections = vi.fn<() => Promise<{ collections: CollectionDto[] }>>();

vi.mock('./discoveryApi', () => ({
  searchPages: (params?: SearchPagesParams, signal?: AbortSignal) =>
    mockSearchPages(params, signal),
}));

vi.mock('../taxonomy/taxonomyApi', () => ({
  fetchTags: () => mockFetchTags(),
  fetchCollections: () => mockFetchCollections(),
}));

import { SearchPage } from './SearchPage';

function LocationDisplay() {
  const loc = useLocation();
  return <div data-testid="location-display">{`${loc.pathname}${loc.search}`}</div>;
}

const SAMPLE_TAGS: TagDto[] = [
  { id: 't1', name: 'Architecture', pageCount: 2, createdAt: '2026-12-01T00:00:00Z' },
  { id: 't2', name: 'Design', pageCount: 1, createdAt: '2026-12-01T00:00:00Z' },
];

const SAMPLE_COLLECTIONS: CollectionDto[] = [
  {
    id: 'c1',
    name: 'Engineering',
    description: null,
    pageCount: 2,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

function makeResponse(
  items: Array<{ id: string; title: string; snippet?: string }>,
  total = items.length,
  offset = 0,
): SearchResponse {
  return {
    results: items.map((item, idx) => ({
      id: item.id,
      title: item.title,
      snippet: item.snippet ?? '',
      rank: 1 - idx * 0.1,
      updatedAt: '2026-12-25T10:00:00.000Z',
      tags: [],
    })),
    total,
    limit: 20,
    offset,
  };
}

describe('SearchPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchTags.mockResolvedValue({ tags: SAMPLE_TAGS });
    mockFetchCollections.mockResolvedValue({ collections: SAMPLE_COLLECTIONS });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads recent pages on empty query and navigates to selected page', async () => {
    mockSearchPages.mockResolvedValueOnce(makeResponse([{ id: 'p1', title: 'Recent Note One' }]));

    render(
      <MemoryRouter initialEntries={['/app/search']}>
        <Routes>
          <Route path="/app/search" element={<SearchPage />} />
          <Route path="/app/pages/:pageId" element={<div>Page View</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(await screen.findByText('Recent Note One')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recent pages' })).toBeInTheDocument();

    const link = screen.getByRole('link', { name: /Recent Note One/i });
    expect(link).toHaveAttribute('href', '/app/pages/p1');
    fireEvent.click(link);
    expect(await screen.findByText('Page View')).toBeInTheDocument();
  });

  it('debounces search input and cancels stale in-flight requests', async () => {
    vi.useFakeTimers();

    let resolveFirst!: (val: SearchResponse) => void;
    const firstPromise = new Promise<SearchResponse>((resolve) => {
      resolveFirst = resolve;
    });

    mockSearchPages
      .mockResolvedValueOnce(makeResponse([{ id: 'p0', title: 'Initial Recent' }]))
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce(
        makeResponse([{ id: 'p2', title: 'Second Query Result', snippet: '\u0001second\u0002' }]),
      );

    render(
      <MemoryRouter initialEntries={['/app/search']}>
        <Routes>
          <Route path="/app/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    const input = screen.getByLabelText('Search pages');
    fireEvent.change(input, { target: { value: 'first' } });

    // Before debounce completes, no new search call has fired
    expect(mockSearchPages).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(320);
      await Promise.resolve();
    });

    expect(mockSearchPages).toHaveBeenCalledTimes(2);
    const firstSignal = mockSearchPages.mock.calls[1]?.[1];
    expect(firstSignal?.aborted).toBe(false);

    // Change query while first request is still pending
    fireEvent.change(input, { target: { value: 'second' } });
    await act(async () => {
      vi.advanceTimersByTime(320);
      await Promise.resolve();
    });

    expect(firstSignal?.aborted).toBe(true);
    expect(mockSearchPages).toHaveBeenCalledTimes(3);
    expect(screen.getByText('Second Query Result')).toBeInTheDocument();

    // Resolving the stale request must not overwrite newer results
    await act(async () => {
      resolveFirst(makeResponse([{ id: 'p1', title: 'Stale Result' }]));
      await Promise.resolve();
    });

    expect(screen.queryByText('Stale Result')).not.toBeInTheDocument();
    expect(screen.getByText('Second Query Result')).toBeInTheDocument();
  });

  it('restores state from URL, applies tag and collection filters, and paginates', async () => {
    mockSearchPages
      .mockResolvedValueOnce(
        makeResponse(
          Array.from({ length: 20 }, (_, i) => ({
            id: `p-${i + 21}`,
            title: `Graph Page ${i + 21}`,
          })),
          25,
          20,
        ),
      )
      .mockResolvedValue(makeResponse([{ id: 'p-1', title: 'Filtered Page' }], 1, 0));

    render(
      <MemoryRouter initialEntries={['/app/search?q=graph&tagId=t1&collectionId=c1&offset=20']}>
        <Routes>
          <Route
            path="/app/search"
            element={
              <>
                <SearchPage />
                <LocationDisplay />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('Search pages')).toHaveValue('graph');
    await waitFor(() => {
      expect(mockSearchPages).toHaveBeenCalledWith(
        { q: 'graph', tagId: 't1', collectionId: 'c1', limit: 20, offset: 20 },
        expect.any(AbortSignal),
      );
    });

    expect(await screen.findByText('Showing 21–25 of 25')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    // Changing tag filter resets offset to 0
    fireEvent.change(screen.getByLabelText('Filter by tag'), { target: { value: 't2' } });
    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent(
        '/app/search?q=graph&tagId=t2&collectionId=c1',
      );
    });

    // Clearing all filters removes tagId and collectionId
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/app/search?q=graph');
    });
  });

  it('renders no-results, filtered-empty, and error states with retry', async () => {
    mockSearchPages
      .mockRejectedValueOnce(new ApiClientError(500, 'INTERNAL_ERROR', 'Database unavailable'))
      .mockResolvedValueOnce(makeResponse([], 0, 0))
      .mockResolvedValueOnce(makeResponse([], 0, 0));

    render(
      <MemoryRouter initialEntries={['/app/search?q=nonexistent']}>
        <Routes>
          <Route path="/app/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('heading', { name: 'No pages matched your query.' }),
    ).toBeInTheDocument();

    // Applying a filter with 0 results shows filtered empty state
    fireEvent.change(await screen.findByLabelText('Filter by tag'), { target: { value: 't1' } });
    expect(
      await screen.findByRole('heading', { name: 'No pages match the selected filters.' }),
    ).toBeInTheDocument();
  });

  it('flushes a pending debounced query immediately when a filter changes', async () => {
    vi.useFakeTimers();
    mockSearchPages
      .mockResolvedValueOnce(makeResponse([{ id: 'p0', title: 'Initial' }]))
      .mockResolvedValueOnce(makeResponse([{ id: 'p1', title: 'Flushed Result' }]));

    render(
      <MemoryRouter initialEntries={['/app/search']}>
        <Routes>
          <Route path="/app/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    const input = screen.getByLabelText('Search pages');
    fireEvent.change(input, { target: { value: 'pending' } });

    // Change tag filter before the 300ms debounce fires
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Filter by tag'), { target: { value: 't1' } });
      await Promise.resolve();
    });

    expect(mockSearchPages).toHaveBeenCalledTimes(2);
    expect(mockSearchPages).toHaveBeenLastCalledWith(
      { q: 'pending', tagId: 't1', collectionId: undefined, limit: 20, offset: 0 },
      expect.any(AbortSignal),
    );

    // Advancing past 300ms must not trigger a duplicate search
    await act(async () => {
      vi.advanceTimersByTime(350);
      await Promise.resolve();
    });
    expect(mockSearchPages).toHaveBeenCalledTimes(2);
  });
});
