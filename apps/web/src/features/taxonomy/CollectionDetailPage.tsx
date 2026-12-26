import type { CollectionDetailResponse } from '@tavlo/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { FileTextIcon, FolderIcon } from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { deleteCollection, fetchCollectionById, updateCollection } from './taxonomyApi';

export function CollectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<CollectionDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadCollection = useCallback(async (collectionId: string) => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    try {
      const data = await fetchCollectionById(collectionId);
      setDetail(data);
    } catch (err: unknown) {
      setDetail(null);
      if (err instanceof ApiClientError && (err.status === 404 || err.status === 400)) {
        setNotFound(true);
      } else {
        setError(err instanceof ApiClientError ? err.message : 'Unable to load collection.');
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

    void fetchCollectionById(id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDetail(null);
          if (err instanceof ApiClientError && (err.status === 404 || err.status === 400)) {
            setNotFound(true);
          } else {
            setError(err instanceof ApiClientError ? err.message : 'Unable to load collection.');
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

  const handleOpenEdit = () => {
    if (!detail) return;
    setNameDraft(detail.collection.name);
    setDescriptionDraft(detail.collection.description ?? '');
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!id) return;
    const trimmedName = nameDraft.trim();
    if (!trimmedName) {
      setEditError('Collection name is required.');
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      const trimmedDesc = descriptionDraft.trim();
      await updateCollection(id, {
        name: trimmedName,
        description: trimmedDesc.length > 0 ? trimmedDesc : null,
      });
      setEditOpen(false);
      await loadCollection(id);
    } catch (err: unknown) {
      setEditError(err instanceof ApiClientError ? err.message : 'Unable to update collection.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await deleteCollection(id);
      navigate('/app/collections', { replace: true });
    } catch (err: unknown) {
      setDeleteOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete collection.');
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
              Collection
            </p>
            <h1 className="break-words font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {detail ? detail.collection.name : notFound ? 'Collection not found' : 'Collection'}
            </h1>
            {detail?.collection.description ? (
              <p className="mt-1 break-words text-xs leading-relaxed text-ink-secondary">
                {detail.collection.description}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {detail ? (
              <>
                <Button variant="secondary" size="sm" onClick={handleOpenEdit}>
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                  Delete
                </Button>
              </>
            ) : null}
            <Link
              to="/app/collections"
              className="inline-flex min-h-9 items-center rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-indigo"
            >
              All collections
            </Link>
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
          <div role="status" className="space-y-3" aria-label="Loading collection">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : notFound ? (
          <EmptyState
            icon={<FolderIcon className="h-5 w-5" />}
            title="Collection not found"
            description="This collection does not exist or was deleted."
            action={
              <Button variant="primary" onClick={() => navigate('/app/collections')}>
                Back to collections
              </Button>
            }
          />
        ) : error ? (
          <Toast
            variant="error"
            title="Unable to load collection"
            description={error}
            action={
              id ? (
                <Button variant="secondary" size="sm" onClick={() => void loadCollection(id)}>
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
                title="No pages in this collection"
                description="Open any page and use Add to collection in its metadata strip to include it here."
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
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit collection"
        description="Update the collection name or description."
      >
        <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
          <Input
            label="Collection name"
            name="editCollectionName"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            error={editError ?? undefined}
          />
          <div className="space-y-1.5">
            <label
              htmlFor="edit-collection-description"
              className="block text-xs font-medium text-ink-secondary"
            >
              Description (optional)
            </label>
            <textarea
              id="edit-collection-description"
              rows={3}
              value={descriptionDraft}
              onChange={(e) => setDescriptionDraft(e.target.value)}
              className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-indigo"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete collection?"
        description="This removes the collection and its memberships. Pages in this collection will not be deleted."
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={() => void handleConfirmDelete()}>
            Delete collection
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
