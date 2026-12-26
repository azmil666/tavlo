import type { TagPagesResponse } from '@tavlo/shared';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { FileTextIcon, TagIcon } from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { deleteTag, fetchTagPages } from './taxonomyApi';

export function TagDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<TagPagesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadTag = useCallback(async (tagId: string) => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    try {
      const data = await fetchTagPages(tagId);
      setDetail(data);
    } catch (err: unknown) {
      setDetail(null);
      if (err instanceof ApiClientError && (err.status === 404 || err.status === 400)) {
        setNotFound(true);
      } else {
        setError(err instanceof ApiClientError ? err.message : 'Unable to load tag.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setError(null);
    setDetail(null);

    void fetchTagPages(id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDetail(null);
          if (err instanceof ApiClientError && (err.status === 404 || err.status === 400)) {
            setNotFound(true);
          } else {
            setError(err instanceof ApiClientError ? err.message : 'Unable to load tag.');
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleConfirmDelete = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await deleteTag(id);
      navigate('/app', { replace: true });
    } catch (err: unknown) {
      setDeleteOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete tag.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
      <header className="border-b border-hairline bg-surface px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Tag
            </p>
            <h1 className="break-words font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {detail ? `#${detail.tag.name}` : notFound ? 'Tag not found' : 'Tag'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {detail ? (
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                Delete tag
              </Button>
            ) : null}
            <Link
              to="/app"
              className="inline-flex min-h-9 items-center rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-indigo"
            >
              Back to workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        {loading ? (
          <div role="status" className="space-y-3" aria-label="Loading tag pages">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : notFound ? (
          <EmptyState
            icon={<TagIcon className="h-5 w-5" />}
            title="Tag not found"
            description="This tag does not exist or was deleted."
            action={
              <Button variant="primary" onClick={() => navigate('/app')}>
                Back to workspace
              </Button>
            }
          />
        ) : error ? (
          <Toast
            variant="error"
            title="Unable to load tag"
            description={error}
            action={
              id ? (
                <Button variant="secondary" size="sm" onClick={() => void loadTag(id)}>
                  Retry
                </Button>
              ) : undefined
            }
          />
        ) : detail ? (
          <div className="space-y-4">
            <p className="text-xs font-medium text-ink-secondary">
              {detail.pages.length} {detail.pages.length === 1 ? 'active page' : 'active pages'}
            </p>

            {detail.pages.length === 0 ? (
              <EmptyState
                icon={<FileTextIcon className="h-5 w-5" />}
                title="No pages with this tag"
                description="Assign this tag to any page using Add tag in the page metadata strip."
                action={
                  <Button variant="secondary" onClick={() => navigate('/app')}>
                    Open workspace
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-hairline rounded-lg border border-hairline bg-elevated">
                {detail.pages.map((pg) => (
                  <li key={pg.id}>
                    <Link
                      to={`/app/pages/${pg.id}`}
                      className="flex items-center justify-between gap-4 px-4 py-3 text-sm transition-colors hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-indigo"
                    >
                      <span className="min-w-0 truncate font-medium text-ink">
                        {pg.title || 'Untitled'}
                      </span>
                      <span className="shrink-0 text-xs text-ink-secondary">Open</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </main>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete tag?"
        description="This deletes the tag and removes it from all pages. Tagged pages will not be deleted."
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={() => void handleConfirmDelete()}>
            Delete tag
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
