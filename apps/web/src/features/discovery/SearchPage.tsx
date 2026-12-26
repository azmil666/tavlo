import type { CollectionDto, SearchResponse, TagDto } from '@tavlo/shared';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { SearchIcon, XIcon } from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { fetchCollections, fetchTags } from '../taxonomy/taxonomyApi';
import { searchPages } from './discoveryApi';
import { SearchResultItem } from './SearchResultItem';

export const SEARCH_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

function parseOffsetParam(raw: string | null): number {
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get('q') ?? '';
  const urlTagId = searchParams.get('tagId') ?? '';
  const urlCollectionId = searchParams.get('collectionId') ?? '';
  const urlOffset = parseOffsetParam(searchParams.get('offset'));

  const [inputValue, setInputValue] = useState(urlQ);
  const inputValueRef = useRef(inputValue);
  inputValueRef.current = inputValue;
  const lastUrlQRef = useRef(urlQ);

  const [tags, setTags] = useState<TagDto[]>([]);
  const [collections, setCollections] = useState<CollectionDto[]>([]);
  const [taxonomyLoading, setTaxonomyLoading] = useState(true);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);

  const [searchData, setSearchData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  // Sync input when URL changes externally (e.g., browser Back/Forward)
  useEffect(() => {
    if (urlQ !== lastUrlQRef.current) {
      lastUrlQRef.current = urlQ;
      setInputValue(urlQ);
    }
  }, [urlQ]);

  const updateUrlParams = useCallback(
    (
      next: { q?: string; tagId?: string; collectionId?: string; offset?: number },
      options: { replace?: boolean } = {},
    ) => {
      const params = new URLSearchParams();
      const qVal = (next.q ?? inputValueRef.current).trim();
      const tagVal = (next.tagId ?? urlTagId).trim();
      const colVal = (next.collectionId ?? urlCollectionId).trim();
      const offsetVal = next.offset ?? urlOffset;

      if (qVal) params.set('q', qVal);
      if (tagVal) params.set('tagId', tagVal);
      if (colVal) params.set('collectionId', colVal);
      if (offsetVal > 0) params.set('offset', String(offsetVal));

      lastUrlQRef.current = qVal;
      setSearchParams(params, { replace: options.replace ?? false });
    },
    [setSearchParams, urlCollectionId, urlOffset, urlTagId],
  );

  // Debounce query input -> URL param sync
  useEffect(() => {
    const trimmedInput = inputValue.trim();
    const trimmedUrlQ = urlQ.trim();
    if (trimmedInput === trimmedUrlQ) {
      return;
    }

    const timer = window.setTimeout(() => {
      updateUrlParams({ q: trimmedInput, offset: 0 }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [inputValue, updateUrlParams, urlQ]);

  const loadTaxonomy = useCallback(async () => {
    setTaxonomyLoading(true);
    setTaxonomyError(null);
    try {
      const [tagsRes, collectionsRes] = await Promise.all([fetchTags(), fetchCollections()]);
      setTags(tagsRes.tags);
      setCollections(collectionsRes.collections);
    } catch (err: unknown) {
      setTaxonomyError(err instanceof ApiClientError ? err.message : 'Unable to load filters.');
    } finally {
      setTaxonomyLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTaxonomy();
  }, [loadTaxonomy]);

  // Fetch search results whenever URL search state changes
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    void searchPages(
      {
        q: urlQ || undefined,
        tagId: urlTagId || undefined,
        collectionId: urlCollectionId || undefined,
        limit: SEARCH_PAGE_SIZE,
        offset: urlOffset,
      },
      controller.signal,
    )
      .then((data) => {
        if (cancelled) return;
        if (urlOffset > 0 && urlOffset >= data.total) {
          const lastValidOffset =
            data.total > 0 ? Math.floor((data.total - 1) / SEARCH_PAGE_SIZE) * SEARCH_PAGE_SIZE : 0;
          if (lastValidOffset !== urlOffset) {
            updateUrlParams({ offset: lastValidOffset }, { replace: true });
            return;
          }
        }
        setSearchData(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setSearchData(null);
        setError(err instanceof ApiClientError ? err.message : 'Unable to search pages.');
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [retryNonce, updateUrlParams, urlCollectionId, urlOffset, urlQ, urlTagId]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed !== urlQ.trim()) {
      updateUrlParams({ q: trimmed, offset: 0 }, { replace: true });
    }
  };

  const handleClearQuery = () => {
    setInputValue('');
    updateUrlParams({ q: '', offset: 0 }, { replace: false });
  };

  const handleClearFilters = () => {
    updateUrlParams({ tagId: '', collectionId: '', offset: 0 }, { replace: false });
  };

  const results = searchData?.results ?? [];
  const total = searchData?.total ?? 0;
  const hasQuery = urlQ.trim().length > 0;
  const hasFilters = Boolean(urlTagId || urlCollectionId);
  const selectedTag = tags.find((t) => t.id === urlTagId) ?? null;
  const selectedCollection = collections.find((c) => c.id === urlCollectionId) ?? null;

  const rangeStart = total === 0 ? 0 : urlOffset + 1;
  const rangeEnd = Math.min(urlOffset + results.length, total);
  const canPrev = !loading && urlOffset > 0;
  const canNext = !loading && urlOffset + SEARCH_PAGE_SIZE < total;

  const statusAnnouncement = loading
    ? 'Searching workspace pages.'
    : error
      ? `Search error: ${error}`
      : total === 0
        ? hasFilters
          ? 'No pages match the selected filters.'
          : hasQuery
            ? 'No pages matched your query.'
            : 'No pages yet.'
        : `Showing ${rangeStart} to ${rangeEnd} of ${total} ${total === 1 ? 'result' : 'results'}.`;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-hairline bg-elevated/90 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Workspace Discovery
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Search</h1>
          </div>

          <Link
            to="/app"
            className="inline-flex min-h-9 items-center rounded-xl border border-hairline bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Back to workspace
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <section aria-label="Search and filters" className="space-y-4">
          <form onSubmit={handleSubmit} role="search" className="relative">
            <label htmlFor="workspace-search-input" className="sr-only">
              Search pages
            </label>
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="workspace-search-input"
              type="search"
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder="Search titles and content…"
              className="min-h-11 w-full rounded-xl border border-border-strong bg-elevated py-2.5 pr-10 pl-10 text-sm text-ink placeholder:text-ink-muted shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
            />
            {inputValue ? (
              <button
                type="button"
                onClick={handleClearQuery}
                aria-label="Clear search query"
                className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
              >
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="search-tag-filter"
                className="block text-xs font-medium text-ink-secondary"
              >
                Filter by tag
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="search-tag-filter"
                  value={urlTagId}
                  disabled={taxonomyLoading}
                  onChange={(event) =>
                    updateUrlParams({ tagId: event.target.value, offset: 0 }, { replace: false })
                  }
                  className="min-h-10 w-full rounded-md border border-hairline bg-elevated px-3 py-2 text-xs text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-60"
                >
                  <option value="">All tags</option>
                  {tags.map((tag) => (
                    <option key={tag.id} value={tag.id}>
                      {tag.name} ({tag.pageCount})
                    </option>
                  ))}
                </select>
                {urlTagId ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => updateUrlParams({ tagId: '', offset: 0 }, { replace: false })}
                    aria-label="Clear tag filter"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="search-collection-filter"
                className="block text-xs font-medium text-ink-secondary"
              >
                Filter by collection
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="search-collection-filter"
                  value={urlCollectionId}
                  disabled={taxonomyLoading}
                  onChange={(event) =>
                    updateUrlParams(
                      { collectionId: event.target.value, offset: 0 },
                      { replace: false },
                    )
                  }
                  className="min-h-10 w-full rounded-md border border-hairline bg-elevated px-3 py-2 text-xs text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-60"
                >
                  <option value="">All collections</option>
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.name} ({collection.pageCount})
                    </option>
                  ))}
                </select>
                {urlCollectionId ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      updateUrlParams({ collectionId: '', offset: 0 }, { replace: false })
                    }
                    aria-label="Clear collection filter"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          {taxonomyError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3 py-2 text-xs text-ink-secondary">
              <span>{taxonomyError}</span>
              <Button variant="ghost" size="sm" onClick={() => void loadTaxonomy()}>
                Retry filters
              </Button>
            </div>
          ) : null}

          {hasFilters ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-muted">Active filters:</span>
              {urlTagId ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-ink">
                  <span>Tag: {selectedTag?.name ?? 'Selected'}</span>
                  <button
                    type="button"
                    onClick={() => updateUrlParams({ tagId: '', offset: 0 }, { replace: false })}
                    aria-label="Remove tag filter"
                    className="rounded-full p-0.5 text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
                  >
                    <XIcon className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ) : null}
              {urlCollectionId ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-ink">
                  <span>Collection: {selectedCollection?.name ?? 'Selected'}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateUrlParams({ collectionId: '', offset: 0 }, { replace: false })
                    }
                    aria-label="Remove collection filter"
                    className="rounded-full p-0.5 text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
                  >
                    <XIcon className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ) : null}
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs font-medium text-indigo hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </section>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {statusAnnouncement}
        </div>

        <section aria-label="Search results" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              {hasQuery || hasFilters ? 'Results' : 'Recent pages'}
            </h2>
            {!loading && !error && total > 0 ? (
              <p className="text-xs text-ink-muted">
                Showing {rangeStart}–{rangeEnd} of {total}
              </p>
            ) : null}
          </div>

          {loading ? (
            <div role="status" className="space-y-3" aria-label="Loading search results">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : error ? (
            <Toast
              variant="error"
              title="Search failed"
              description={error}
              action={
                <Button variant="secondary" size="sm" onClick={() => setRetryNonce((n) => n + 1)}>
                  Retry
                </Button>
              }
            />
          ) : results.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={<SearchIcon className="h-5 w-5" />}
                title="No pages match the selected filters."
                description="Try removing a tag or collection filter, or broadening your search terms."
                action={
                  <Button variant="secondary" onClick={handleClearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : hasQuery ? (
              <EmptyState
                icon={<SearchIcon className="h-5 w-5" />}
                title="No pages matched your query."
                description="Check your spelling or try fewer keywords."
                action={
                  <Button variant="secondary" onClick={handleClearQuery}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<SearchIcon className="h-5 w-5" />}
                title="No pages yet."
                description="Create a page in your workspace to search and rediscover your notes."
              />
            )
          ) : (
            <>
              <div role="list" className="space-y-2.5">
                {results.map((item) => (
                  <div key={item.id} role="listitem">
                    <SearchResultItem result={item} href={`/app/pages/${item.id}`} />
                  </div>
                ))}
              </div>

              {total > SEARCH_PAGE_SIZE || urlOffset > 0 ? (
                <nav
                  aria-label="Search pagination"
                  className="flex items-center justify-between border-t border-hairline pt-4"
                >
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!canPrev}
                    onClick={() =>
                      updateUrlParams(
                        { offset: Math.max(0, urlOffset - SEARCH_PAGE_SIZE) },
                        { replace: false },
                      )
                    }
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-ink-muted">
                    Page {Math.floor(urlOffset / SEARCH_PAGE_SIZE) + 1} of{' '}
                    {Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE))}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!canNext}
                    onClick={() =>
                      updateUrlParams({ offset: urlOffset + SEARCH_PAGE_SIZE }, { replace: false })
                    }
                  >
                    Next
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
