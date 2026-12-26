import type { TrashedPageDto } from '@tavlo/shared';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { TrashIcon } from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { fetchTrashPages, permanentDeletePage, restorePage } from './pagesApi';

export function TrashPage() {
  const [pages, setPages] = useState<TrashedPageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<TrashedPageDto | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'error';
    title: string;
    restoredPageId?: string;
  } | null>(null);

  const loadTrash = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchTrashPages();
      setPages(data.pages);
    } catch (error: unknown) {
      setFeedback({
        variant: 'error',
        title: error instanceof ApiClientError ? error.message : 'Unable to load Trash.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);

  const handleRestore = async (item: TrashedPageDto) => {
    setFeedback(null);
    setBusyId(item.id);
    try {
      const { page } = await restorePage(item.id);
      await loadTrash();
      setFeedback({
        variant: 'success',
        title: `Restored "${page.title}".`,
        restoredPageId: page.id,
      });
    } catch (error: unknown) {
      setFeedback({
        variant: 'error',
        title: error instanceof ApiClientError ? error.message : 'Unable to restore page.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!confirmTarget) return;
    setFeedback(null);
    setBusyId(confirmTarget.id);
    try {
      await permanentDeletePage(confirmTarget.id);
      const deletedTitle = confirmTarget.title;
      setConfirmTarget(null);
      await loadTrash();
      setFeedback({
        variant: 'success',
        title: `Permanently deleted "${deletedTitle}".`,
      });
    } catch (error: unknown) {
      setConfirmTarget(null);
      setFeedback({
        variant: 'error',
        title:
          error instanceof ApiClientError ? error.message : 'Unable to permanently delete page.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-8">
          <Link
            to="/app"
            className="text-sm text-ink-secondary hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            ← Back to workspace
          </Link>
          <span className="text-base font-semibold tracking-tight text-ink">Trash</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
        <div className="border-b border-hairline pb-4">
          <h1 className="text-3xl font-bold tracking-tight text-ink">Trash</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Restore soft-deleted pages back to your workspace or delete them permanently.
          </p>
        </div>

        {feedback ? (
          <Toast
            variant={feedback.variant}
            title={feedback.title}
            onDismiss={() => setFeedback(null)}
            action={
              feedback.restoredPageId ? (
                <Link
                  to={`/app/pages/${feedback.restoredPageId}`}
                  className="text-xs font-medium text-indigo hover:underline"
                >
                  Open restored page →
                </Link>
              ) : null
            }
          />
        ) : null}

        {loading ? (
          <div role="status" className="space-y-3" aria-label="Loading Trash">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : pages.length === 0 ? (
          <EmptyState
            icon={<TrashIcon className="h-5 w-5" />}
            title="Trash is empty"
            description="Pages you move to Trash appear here until you restore them or delete them permanently."
            action={
              <Link
                to="/app"
                className="inline-flex min-h-10 items-center rounded-md bg-indigo px-4 text-sm font-medium text-canvas hover:bg-indigo-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
              >
                Back to workspace
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-hairline rounded-lg border border-hairline bg-elevated">
            {pages.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Deleted {new Date(item.deletedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyId === item.id}
                    onClick={() => void handleRestore(item)}
                  >
                    Restore
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => setConfirmTarget(item)}
                  >
                    Delete permanently
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      <Dialog
        open={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        title={
          confirmTarget ? `Delete "${confirmTarget.title}" permanently?` : 'Delete permanently'
        }
        description="This action cannot be undone. The page and any trashed descendants will be permanently removed."
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={confirmTarget !== null && busyId === confirmTarget.id}
            onClick={() => void handlePermanentDelete()}
          >
            Delete permanently
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
