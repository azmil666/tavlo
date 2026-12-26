import type { SearchResultDto } from '@tavlo/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { SearchIcon, XIcon } from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { searchPages } from './discoveryApi';
import { SearchResultItem } from './SearchResultItem';

const PALETTE_LIMIT = 8;
const PALETTE_DEBOUNCE_MS = 250;

interface CommandPaletteContextValue {
  open: boolean;
  openPalette: () => void;
  closePalette: () => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null);

export function useOptionalCommandPalette(): CommandPaletteContextValue | null {
  return useContext(CommandPaletteContext);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  );
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  const openPalette = useCallback(() => {
    setOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const isShortcut =
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'k';

      if (!isShortcut) {
        return;
      }

      if (!openRef.current && isEditableTarget(event.target)) {
        return;
      }

      event.preventDefault();
      setOpen((prev) => !prev);
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  return (
    <CommandPaletteContext.Provider value={{ open, openPalette, closePalette }}>
      {children}
      <CommandPalette open={open} onClose={closePalette} />
    </CommandPaletteContext.Provider>
  );
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const titleId = useId();
  const listboxId = useId();
  const optionPrefix = useId();

  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const openLocationRef = useRef<string>('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [results, setResults] = useState<SearchResultDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);

  // Reset state, capture previous focus, and focus input on open; restore focus on close
  useEffect(() => {
    if (!open) {
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    openLocationRef.current = `${location.pathname}${location.search}`;

    setQuery('');
    setDebouncedQuery('');
    setResults([]);
    setError(null);
    setActiveIndex(0);

    inputRef.current?.focus();

    return () => {
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
    // Only run on open/close transitions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Close palette if route changes externally while open
  useEffect(() => {
    if (!open) return;
    const currentLocation = `${location.pathname}${location.search}`;
    if (openLocationRef.current && currentLocation !== openLocationRef.current) {
      onClose();
    }
  }, [location.pathname, location.search, onClose, open]);

  // Focus trap + Escape listener while palette is open
  useEffect(() => {
    if (!open) return;

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown);
    };
  }, [onClose, open]);

  // Debounce query input
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed === debouncedQuery) {
      return;
    }

    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, PALETTE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [debouncedQuery, open, query]);

  // Fetch recent pages or search results with AbortController
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setError(null);

    void searchPages(
      {
        q: debouncedQuery || undefined,
        limit: PALETTE_LIMIT,
      },
      controller.signal,
    )
      .then((data) => {
        if (cancelled) return;
        setResults(data.results);
        setActiveIndex(0);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setResults([]);
        setError(err instanceof ApiClientError ? err.message : 'Unable to search workspace.');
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
  }, [debouncedQuery, open, retryNonce]);

  // Keep active option visible when navigating via keyboard
  useEffect(() => {
    if (!open || results.length === 0) return;
    const activeId = `${optionPrefix}-${activeIndex}`;
    document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, open, optionPrefix, results.length]);

  const handleSelectResult = useCallback(
    (result: SearchResultDto) => {
      onClose();
      navigate(`/app/pages/${result.id}`);
    },
    [navigate, onClose],
  );

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => Math.min(prev + 1, results.length - 1));
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => Math.max(prev - 1, 0));
      }
      return;
    }

    if (event.key === 'Enter') {
      const trimmed = query.trim();
      if (trimmed !== debouncedQuery) {
        event.preventDefault();
        setDebouncedQuery(trimmed);
        return;
      }
      const selected = results[activeIndex];
      if (selected) {
        event.preventDefault();
        handleSelectResult(selected);
      }
    }
  };

  if (!open) {
    return null;
  }

  const hasListbox = !loading && !error && results.length > 0;
  const activeOptionId =
    hasListbox && results[activeIndex] ? `${optionPrefix}-${activeIndex}` : undefined;
  const fullSearchPath = debouncedQuery
    ? `/app/search?q=${encodeURIComponent(debouncedQuery)}`
    : '/app/search';

  const statusAnnouncement = loading
    ? 'Searching workspace pages.'
    : error
      ? `Search error: ${error}`
      : results.length === 0
        ? debouncedQuery
          ? 'No pages matched your query.'
          : 'No pages yet.'
        : `${results.length} ${results.length === 1 ? 'result' : 'results'} available.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/35 px-4 pt-12 pb-4 backdrop-blur-[2px] sm:pt-20"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-hairline bg-elevated text-ink shadow-2xl"
      >
        <h2 id={titleId} className="sr-only">
          Command Palette
        </h2>

        <div className="flex items-center gap-2 border-b border-hairline bg-cream/60 px-3 py-2.5">
          <SearchIcon className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-label="Search workspace pages"
            aria-expanded={hasListbox}
            aria-controls={hasListbox ? listboxId : undefined}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search pages or jump to recent…"
            className="min-h-9 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDebouncedQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
            >
              <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Esc to close command palette"
            className="shrink-0 rounded border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Esc
          </button>
        </div>

        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {statusAnnouncement}
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {loading ? (
            <div role="status" className="space-y-2 p-1" aria-label="Loading search results">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : error ? (
            <div className="p-1">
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
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm font-medium text-ink">
                {debouncedQuery ? 'No pages matched your query.' : 'No pages yet.'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {debouncedQuery
                  ? 'Try another keyword or open full search for tag and collection filters.'
                  : 'Create a page in your workspace to jump to it from here.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                {debouncedQuery ? 'Results' : 'Recent pages'}
              </p>
              <div id={listboxId} role="listbox" aria-label="Search results" className="space-y-1">
                {results.map((item, index) => (
                  <SearchResultItem
                    key={item.id}
                    id={`${optionPrefix}-${index}`}
                    result={item}
                    isActive={index === activeIndex}
                    compact
                    role="option"
                    onSelect={handleSelectResult}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-surface/60 px-3 py-2 text-xs text-ink-muted">
          <span className="hidden items-center gap-3 sm:inline-flex">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </span>
          <Link
            to={fullSearchPath}
            onClick={onClose}
            className="ml-auto font-medium text-indigo hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Open full search →
          </Link>
        </div>
      </div>
    </div>
  );
}
