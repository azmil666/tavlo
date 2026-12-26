import type {
  PageRevisionDetailDto,
  PageRevisionReason,
  PageRevisionSummaryDto,
  PageSummaryDto,
} from '@tavlo/shared';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import type { LinkablePageItem } from '../editor/internalLinkUtils';
import { RichTextEditor } from '../editor/RichTextEditor';
import type { SaveStatus } from '../editor/usePageAutosave';
import {
  createPageRevision,
  fetchPageRevisionById,
  fetchPageRevisions,
  restorePageRevision,
} from './pagesApi';

export interface RevisionHistorySectionProps {
  pageId: string | undefined;
  isOpen: boolean;
  currentVersion: number | null;
  saveStatus: SaveStatus;
  onFlushPendingSave: () => void;
  onRestoreSuccess: (restoredPage: PageSummaryDto) => void;
  activePages: LinkablePageItem[];
  trashedPages: LinkablePageItem[];
  refreshToken?: number;
}

const REASON_LABELS: Record<PageRevisionReason, string> = {
  auto: 'Automatic',
  manual: 'Manual',
  pre_restore: 'Pre-restore',
};

function formatRevisionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function RevisionHistorySection({
  pageId,
  isOpen,
  currentVersion,
  saveStatus,
  onFlushPendingSave,
  onRestoreSuccess,
  activePages,
  trashedPages,
  refreshToken = 0,
}: RevisionHistorySectionProps) {
  const [revisions, setRevisions] = useState<PageRevisionSummaryDto[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listRefreshNonce, setListRefreshNonce] = useState(0);

  const [creatingCheckpoint, setCreatingCheckpoint] = useState(false);
  const [selectedRevisionId, setSelectedRevisionId] = useState<string | null>(null);

  const [detail, setDetail] = useState<PageRevisionDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRetryNonce, setDetailRetryNonce] = useState(0);
  const [previewRevisionKey, setPreviewRevisionKey] = useState(1);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [toastState, setToastState] = useState<{
    variant: 'success' | 'error' | 'warning';
    title: string;
    description?: string;
  } | null>(null);

  const activePageIdRef = useRef<string | undefined>(pageId);
  activePageIdRef.current = pageId;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Reset state on page switch
  useEffect(() => {
    setRevisions([]);
    setListError(null);
    setSelectedRevisionId(null);
    setDetail(null);
    setDetailError(null);
    setConfirmOpen(false);
    setCreatingCheckpoint(false);
    setRestoring(false);
    setToastState(null);
  }, [pageId]);

  // Fetch revision list when Context Panel is open
  useEffect(() => {
    if (!pageId || !isOpen) {
      setListLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setListLoading(true);
    setListError(null);

    void fetchPageRevisions(pageId, controller.signal)
      .then((data) => {
        if (cancelled) return;
        setRevisions(data.revisions);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setListError(err instanceof ApiClientError ? err.message : 'Unable to load history.');
      })
      .finally(() => {
        if (!cancelled) {
          setListLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isOpen, listRefreshNonce, pageId, refreshToken]);

  // Fetch full snapshot when a revision is selected
  useEffect(() => {
    if (!pageId || !isOpen || !selectedRevisionId) {
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setDetailLoading(true);
    setDetailError(null);

    void fetchPageRevisionById(pageId, selectedRevisionId, controller.signal)
      .then((data) => {
        if (cancelled) return;
        setDetail(data.revision);
        setPreviewRevisionKey((k) => k + 1);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setDetail(null);
        setDetailError(
          err instanceof ApiClientError ? err.message : 'Unable to load revision snapshot.',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [detailRetryNonce, isOpen, pageId, selectedRevisionId]);

  const handleCreateCheckpoint = async () => {
    const requestPageId = pageId;
    if (!requestPageId || creatingCheckpoint) return;
    setCreatingCheckpoint(true);
    setToastState(null);
    try {
      const { revision } = await createPageRevision(requestPageId);
      if (!mountedRef.current || activePageIdRef.current !== requestPageId) {
        return;
      }
      setListRefreshNonce((n) => n + 1);
      setSelectedRevisionId(revision.id);
      setToastState({
        variant: 'success',
        title: 'Checkpoint saved',
        description: 'Created a manual snapshot of the current persisted page.',
      });
    } catch (err: unknown) {
      if (!mountedRef.current || activePageIdRef.current !== requestPageId) {
        return;
      }
      setToastState({
        variant: 'error',
        title: 'Checkpoint failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to create checkpoint.',
      });
    } finally {
      if (mountedRef.current && activePageIdRef.current === requestPageId) {
        setCreatingCheckpoint(false);
      }
    }
  };

  const canRestoreNow = saveStatus === 'saved' && currentVersion !== null && !restoring;

  const handleConfirmRestore = async () => {
    const requestPageId = pageId;
    if (!requestPageId || !detail || !canRestoreNow) return;
    const restoredTitle = detail.title;
    setRestoring(true);
    setToastState(null);

    try {
      const { page: restoredPage } = await restorePageRevision(
        requestPageId,
        detail.id,
        currentVersion,
      );
      if (!mountedRef.current || activePageIdRef.current !== requestPageId) {
        return;
      }
      setConfirmOpen(false);
      setSelectedRevisionId(null);
      setDetail(null);
      setListRefreshNonce((n) => n + 1);
      onRestoreSuccess(restoredPage);
      setToastState({
        variant: 'success',
        title: 'Version restored',
        description: `Restored "${restoredTitle || 'Untitled'}" (now version ${restoredPage.version}).`,
      });
    } catch (err: unknown) {
      if (!mountedRef.current || activePageIdRef.current !== requestPageId) {
        return;
      }
      setConfirmOpen(false);
      if (err instanceof ApiClientError && err.status === 409) {
        setToastState({
          variant: 'warning',
          title: 'Version conflict',
          description:
            'This page was updated elsewhere. Reload the latest version before restoring.',
        });
      } else {
        setToastState({
          variant: 'error',
          title: 'Restore failed',
          description: err instanceof ApiClientError ? err.message : 'Unable to restore revision.',
        });
      }
    } finally {
      if (mountedRef.current && activePageIdRef.current === requestPageId) {
        setRestoring(false);
      }
    }
  };

  return (
    <section aria-label="History" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-ink">History</h3>
          {pageId && !listLoading && !listError ? (
            <span
              aria-label={`${revisions.length} revisions`}
              className="rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary"
            >
              {revisions.length}
            </span>
          ) : null}
        </div>

        {pageId ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleCreateCheckpoint()}
            loading={creatingCheckpoint}
          >
            Create checkpoint
          </Button>
        ) : null}
      </div>

      {toastState ? (
        <Toast
          variant={toastState.variant}
          title={toastState.title}
          description={toastState.description}
          onDismiss={() => setToastState(null)}
        />
      ) : null}

      {!pageId ? (
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          Select a page to view revision history.
        </div>
      ) : listLoading ? (
        <div role="status" className="space-y-2" aria-label="Loading revision history">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : listError ? (
        <div className="space-y-2 rounded-md border border-vermilion/30 bg-canvas p-3 text-xs text-ink">
          <p className="text-vermilion-text">{listError}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setListRefreshNonce((n) => n + 1)}
          >
            Retry
          </Button>
        </div>
      ) : revisions.length === 0 ? (
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          No revisions yet. Edits are snapshotted every 5 minutes, or create a manual checkpoint.
        </div>
      ) : (
        <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
          {revisions.map((rev) => {
            const isSelected = rev.id === selectedRevisionId;
            return (
              <li key={rev.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedRevisionId(isSelected ? null : rev.id)}
                  className={`w-full rounded-md border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
                    isSelected
                      ? 'border-indigo bg-tint-indigo/60'
                      : 'border-hairline bg-canvas hover:border-border-strong hover:bg-cream'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-hairline bg-surface px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                      {REASON_LABELS[rev.reason] ?? rev.reason}
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {formatRevisionTime(rev.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-ink">
                    {rev.title || 'Untitled'}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {pageId && selectedRevisionId ? (
        <div
          aria-label="Revision preview"
          className="space-y-3 rounded-md border border-border-strong bg-canvas p-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-indigo">
              Historical snapshot (read-only)
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedRevisionId(null);
                setDetail(null);
              }}
              className="text-xs text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
            >
              Close
            </button>
          </div>

          {detailLoading ? (
            <div role="status" className="space-y-2" aria-label="Loading revision preview">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailError ? (
            <div className="space-y-2 text-xs">
              <p className="text-vermilion-text">{detailError}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDetailRetryNonce((n) => n + 1)}
              >
                Retry
              </Button>
            </div>
          ) : detail ? (
            <>
              <div className="space-y-1">
                <p className="break-words text-base font-semibold tracking-tight text-ink">
                  {detail.title || 'Untitled'}
                </p>
                <p className="text-[11px] text-ink-muted">
                  {REASON_LABELS[detail.reason] ?? detail.reason} ·{' '}
                  {formatRevisionTime(detail.createdAt)}
                </p>
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-label="Revision snapshot content"
                className="max-h-52 overflow-y-auto rounded border border-hairline bg-elevated p-2.5 focus-visible:outline-2 focus-visible:outline-indigo"
              >
                <RichTextEditor
                  pageId={pageId}
                  contentJson={detail.contentJson}
                  contentRevisionKey={previewRevisionKey}
                  onChange={() => {}}
                  editable={false}
                  activePages={activePages}
                  trashedPages={trashedPages}
                />
              </div>

              {saveStatus !== 'saved' ? (
                <div className="space-y-1.5 rounded border border-hairline bg-surface p-2 text-[11px] text-ink-secondary">
                  <p>
                    {saveStatus === 'saving'
                      ? 'Saving in progress. Wait for autosave to finish before restoring.'
                      : saveStatus === 'conflict'
                        ? 'This page has a version conflict. Resolve or reload the page before restoring.'
                        : 'You have unsaved edits. Save your current changes before restoring.'}
                  </p>
                  {saveStatus === 'unsaved' || saveStatus === 'error' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={onFlushPendingSave}
                    >
                      Save pending changes
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!canRestoreNow}
                onClick={() => setConfirmOpen(true)}
                className="w-full"
              >
                Restore this version
              </Button>
            </>
          ) : null}
        </div>
      ) : null}

      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!restoring) setConfirmOpen(false);
        }}
        title="Restore this version?"
        description="The selected historical version will replace the current page content. Your current persisted state will first be saved as a pre-restore revision, and the page version will increment."
      >
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={restoring}
            onClick={() => setConfirmOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={restoring}
            onClick={() => void handleConfirmRestore()}
          >
            Confirm restore
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
