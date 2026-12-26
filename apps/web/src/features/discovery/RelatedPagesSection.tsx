import type { RelatedPageSuggestionDto } from '@tavlo/shared';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { ApiClientError } from '../../lib/api';
import { fetchRelatedPages } from './discoveryApi';

export interface RelatedPagesSectionProps {
  pageId: string | undefined;
  isOpen: boolean;
  onOpenPage: (pageId: string) => void;
  refreshToken?: number;
}

export function RelatedPagesSection({
  pageId,
  isOpen,
  onOpenPage,
  refreshToken = 0,
}: RelatedPagesSectionProps) {
  const [suggestions, setSuggestions] = useState<RelatedPageSuggestionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [retryNonce, setRetryNonce] = useState(0);

  // Reset session-only dismissals when switching pages
  useEffect(() => {
    setDismissedIds([]);
    setSuggestions([]);
    setError(null);
  }, [pageId]);

  useEffect(() => {
    if (!pageId || !isOpen) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    void fetchRelatedPages(pageId, 6, controller.signal)
      .then((data) => {
        if (cancelled) return;
        setSuggestions(data.suggestions);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(err instanceof ApiClientError ? err.message : 'Unable to load related pages.');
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
  }, [isOpen, pageId, refreshToken, retryNonce]);

  const visibleSuggestions = suggestions.filter((item) => !dismissedIds.includes(item.pageId));

  return (
    <section aria-label="Related pages" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-ink">Related Pages</h3>
        {pageId && !loading && !error ? (
          <span
            aria-label={`${visibleSuggestions.length} related pages`}
            className="rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary"
          >
            {visibleSuggestions.length}
          </span>
        ) : null}
      </div>

      {!pageId ? (
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          Select a page to surface related notes.
        </div>
      ) : loading ? (
        <div role="status" className="space-y-2" aria-label="Loading related pages">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : error ? (
        <div className="space-y-2 rounded-md border border-vermilion/30 bg-canvas p-3 text-xs text-ink">
          <p className="text-vermilion-text">{error}</p>
          <Button variant="secondary" size="sm" onClick={() => setRetryNonce((n) => n + 1)}>
            Retry
          </Button>
        </div>
      ) : visibleSuggestions.length === 0 ? (
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          Add tags, collections, or links to surface related notes.
        </div>
      ) : (
        <ul className="space-y-2">
          {visibleSuggestions.map((item) => {
            const title = item.title || 'Untitled';
            return (
              <li
                key={item.pageId}
                className="space-y-2 rounded-xl border border-hairline bg-elevated p-3 shadow-2xs transition-colors hover:border-border-strong"
              >
                <p className="break-words text-xs font-medium text-ink">{title}</p>

                {item.reasons.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {item.reasons.map((reason) => (
                      <span
                        key={reason}
                        className="inline-flex max-w-full break-words rounded-full border border-hairline bg-surface px-2 py-0.5 text-[11px] text-ink-secondary"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenPage(item.pageId)}
                    aria-label={`Open ${title}`}
                  >
                    Open
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDismissedIds((prev) =>
                        prev.includes(item.pageId) ? prev : [...prev, item.pageId],
                      )
                    }
                    aria-label={`Dismiss ${title}`}
                  >
                    Dismiss
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
