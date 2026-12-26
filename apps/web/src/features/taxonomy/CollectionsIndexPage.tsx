import type { CollectionDto } from '@tavlo/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { FolderIcon, PlusIcon } from '../../components/ui/Icons';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { createCollection, fetchCollections } from './taxonomyApi';

export function CollectionsIndexPage() {
  const [collections, setCollections] = useState<CollectionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCollections();
      setCollections(data.collections);
    } catch (err: unknown) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load collections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const handleOpenCreate = () => {
    setNameDraft('');
    setDescriptionDraft('');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = nameDraft.trim();
    if (!trimmedName) {
      setFormError('Collection name is required.');
      return;
    }
    setCreating(true);
    setFormError(null);
    try {
      const trimmedDesc = descriptionDraft.trim();
      await createCollection({
        name: trimmedName,
        description: trimmedDesc.length > 0 ? trimmedDesc : null,
      });
      setCreateOpen(false);
      await loadCollections();
    } catch (err: unknown) {
      setFormError(err instanceof ApiClientError ? err.message : 'Unable to create collection.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-hairline bg-elevated/90 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Workspace Organization
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Collections</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" onClick={handleOpenCreate}>
              <PlusIcon className="mr-1.5 inline h-3.5 w-3.5" />
              New collection
            </Button>
            <Link
              to="/app"
              className="inline-flex min-h-9 items-center rounded-xl border border-hairline bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-indigo"
            >
              Back to workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        {loading ? (
          <div role="status" className="space-y-3" aria-label="Loading collections">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : error ? (
          <Toast
            variant="error"
            title="Unable to load collections"
            description={error}
            action={
              <Button variant="secondary" size="sm" onClick={() => void loadCollections()}>
                Retry
              </Button>
            }
          />
        ) : collections.length === 0 ? (
          <EmptyState
            icon={<FolderIcon className="h-5 w-5" />}
            title="No collections yet"
            description="Group related notes into curated collections without moving them out of your page tree."
            action={
              <Button variant="primary" onClick={handleOpenCreate}>
                Create collection
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-elevated shadow-xs">
            {collections.map((col) => (
              <li key={col.id} className="p-4 transition-colors hover:bg-surface/60">
                <Link
                  to={`/app/collections/${col.id}`}
                  className="flex items-start justify-between gap-4 focus-visible:outline-2 focus-visible:outline-indigo"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="break-words text-lg font-semibold tracking-tight text-ink">
                      {col.name}
                    </p>
                    {col.description ? (
                      <p className="break-words text-xs leading-relaxed text-ink-secondary">
                        {col.description}
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                    {col.pageCount} {col.pageCount === 1 ? 'page' : 'pages'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New collection"
        description="Create a curated collection for your workspace."
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <Input
            label="Collection name"
            name="collectionName"
            placeholder="e.g. Reading Notes"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            error={formError ?? undefined}
          />
          <div className="space-y-1.5">
            <label
              htmlFor="collection-description"
              className="block text-xs font-medium text-ink-secondary"
            >
              Description (optional)
            </label>
            <textarea
              id="collection-description"
              rows={3}
              value={descriptionDraft}
              onChange={(e) => setDescriptionDraft(e.target.value)}
              placeholder="What belongs in this collection?"
              className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-indigo"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Create collection
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
