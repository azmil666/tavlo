import type { CollectionDto, TagDto } from '@tavlo/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderIcon, PlusIcon, TagIcon, XIcon } from '../../components/ui/Icons';
import { ApiClientError } from '../../lib/api';
import {
  addPageToCollection,
  createTag,
  removePageFromCollection,
  replacePageTags,
} from './taxonomyApi';

export interface PageMetadataStripProps {
  pageId: string;
  assignedTags: Array<{ id: string; name: string }>;
  assignedCollections: Array<{ id: string; name: string }>;
  availableTags: TagDto[];
  availableCollections: CollectionDto[];
  loading?: boolean;
  onPageTagsChange: (pageId: string, nextTags: Array<{ id: string; name: string }>) => void;
  onPageCollectionsChange: (
    pageId: string,
    nextCollections: Array<{ id: string; name: string }>,
  ) => void;
  onRefreshTaxonomy: () => Promise<void>;
}

export function PageMetadataStrip({
  pageId,
  assignedTags,
  assignedCollections,
  availableTags,
  availableCollections,
  loading = false,
  onPageTagsChange,
  onPageCollectionsChange,
  onRefreshTaxonomy,
}: PageMetadataStripProps) {
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);
  const [tagQuery, setTagQuery] = useState('');
  const [collectionQuery, setCollectionQuery] = useState('');
  const [tagBusy, setTagBusy] = useState(false);
  const [collectionBusy, setCollectionBusy] = useState(false);
  const [metadataError, setMetadataError] = useState<string | null>(null);

  const activePageIdRef = useRef(pageId);
  activePageIdRef.current = pageId;

  const tagContainerRef = useRef<HTMLDivElement | null>(null);
  const collectionContainerRef = useRef<HTMLDivElement | null>(null);
  const tagInputRef = useRef<HTMLInputElement | null>(null);
  const collectionInputRef = useRef<HTMLInputElement | null>(null);

  // Reset open menus and transient state when switching pages
  useEffect(() => {
    setTagMenuOpen(false);
    setCollectionMenuOpen(false);
    setTagQuery('');
    setCollectionQuery('');
    setMetadataError(null);
  }, [pageId]);

  useEffect(() => {
    if (tagMenuOpen) {
      tagInputRef.current?.focus();
    }
  }, [tagMenuOpen]);

  useEffect(() => {
    if (collectionMenuOpen) {
      collectionInputRef.current?.focus();
    }
  }, [collectionMenuOpen]);

  useEffect(() => {
    if (!tagMenuOpen && !collectionMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTagMenuOpen(false);
        setCollectionMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (tagMenuOpen && tagContainerRef.current && !tagContainerRef.current.contains(target)) {
        setTagMenuOpen(false);
      }
      if (
        collectionMenuOpen &&
        collectionContainerRef.current &&
        !collectionContainerRef.current.contains(target)
      ) {
        setCollectionMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [tagMenuOpen, collectionMenuOpen]);

  const assignedTagIds = useMemo(() => new Set(assignedTags.map((tag) => tag.id)), [assignedTags]);
  const assignedCollectionIds = useMemo(
    () => new Set(assignedCollections.map((col) => col.id)),
    [assignedCollections],
  );

  const trimmedTagQuery = tagQuery.trim();
  const normalizedTagQuery = trimmedTagQuery.toLowerCase();

  const filteredTags = useMemo(() => {
    if (!normalizedTagQuery) return availableTags;
    return availableTags.filter((tag) => tag.name.toLowerCase().includes(normalizedTagQuery));
  }, [availableTags, normalizedTagQuery]);

  const canCreateTag =
    trimmedTagQuery.length > 0 &&
    !availableTags.some((tag) => tag.name.trim().toLowerCase() === normalizedTagQuery);

  const trimmedCollectionQuery = collectionQuery.trim().toLowerCase();
  const filteredCollections = useMemo(() => {
    if (!trimmedCollectionQuery) return availableCollections;
    return availableCollections.filter((col) =>
      col.name.toLowerCase().includes(trimmedCollectionQuery),
    );
  }, [availableCollections, trimmedCollectionQuery]);

  const handleToggleTag = async (tagId: string) => {
    if (tagBusy) return;
    const targetPageId = pageId;
    setMetadataError(null);
    setTagBusy(true);

    const nextIds = assignedTagIds.has(tagId)
      ? assignedTags.filter((t) => t.id !== tagId).map((t) => t.id)
      : [...assignedTags.map((t) => t.id), tagId];

    try {
      const res = await replacePageTags(targetPageId, nextIds);
      if (activePageIdRef.current !== targetPageId) return;
      onPageTagsChange(targetPageId, res.tags);
      await onRefreshTaxonomy();
    } catch (error: unknown) {
      if (activePageIdRef.current !== targetPageId) return;
      setMetadataError(
        error instanceof ApiClientError ? error.message : 'Unable to update page tags.',
      );
    } finally {
      if (activePageIdRef.current === targetPageId) {
        setTagBusy(false);
      }
    }
  };

  const handleCreateAndAssignTag = async () => {
    if (tagBusy || !trimmedTagQuery) return;
    const targetPageId = pageId;
    setMetadataError(null);
    setTagBusy(true);

    try {
      const { tag } = await createTag(trimmedTagQuery);
      const nextIds = Array.from(new Set([...assignedTags.map((t) => t.id), tag.id]));
      const res = await replacePageTags(targetPageId, nextIds);
      if (activePageIdRef.current !== targetPageId) return;
      onPageTagsChange(targetPageId, res.tags);
      setTagQuery('');
      await onRefreshTaxonomy();
    } catch (error: unknown) {
      if (activePageIdRef.current !== targetPageId) return;
      if (error instanceof ApiClientError && error.status === 409) {
        setMetadataError(`Tag "${trimmedTagQuery}" already exists.`);
        await onRefreshTaxonomy();
      } else {
        setMetadataError(error instanceof ApiClientError ? error.message : 'Unable to create tag.');
      }
    } finally {
      if (activePageIdRef.current === targetPageId) {
        setTagBusy(false);
      }
    }
  };

  const handleToggleCollection = async (collection: { id: string; name: string }) => {
    if (collectionBusy) return;
    const targetPageId = pageId;
    setMetadataError(null);
    setCollectionBusy(true);

    const isAssigned = assignedCollectionIds.has(collection.id);
    try {
      if (isAssigned) {
        await removePageFromCollection(collection.id, targetPageId);
        if (activePageIdRef.current !== targetPageId) return;
        onPageCollectionsChange(
          targetPageId,
          assignedCollections.filter((c) => c.id !== collection.id),
        );
      } else {
        await addPageToCollection(collection.id, targetPageId);
        if (activePageIdRef.current !== targetPageId) return;
        onPageCollectionsChange(
          targetPageId,
          [...assignedCollections, { id: collection.id, name: collection.name }].sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        );
      }
      await onRefreshTaxonomy();
    } catch (error: unknown) {
      if (activePageIdRef.current !== targetPageId) return;
      if (error instanceof ApiClientError && error.status === 409) {
        setMetadataError(`Already in collection "${collection.name}".`);
        await onRefreshTaxonomy();
      } else {
        setMetadataError(
          error instanceof ApiClientError
            ? error.message
            : 'Unable to update collection membership.',
        );
      }
    } finally {
      if (activePageIdRef.current === targetPageId) {
        setCollectionBusy(false);
      }
    }
  };

  return (
    <div className="mt-3 space-y-2" aria-label="Page metadata">
      {/* Tags row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
          <TagIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Tags</span>
        </span>

        {assignedTags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex max-w-[180px] items-center gap-1 rounded-full border border-indigo/20 bg-tint-indigo px-2 py-0.5 text-xs font-medium text-indigo"
          >
            <span className="truncate">{tag.name}</span>
            <button
              type="button"
              disabled={loading || tagBusy}
              aria-label={`Remove tag ${tag.name}`}
              onClick={() => void handleToggleTag(tag.id)}
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-indigo/75 hover:bg-indigo/15 hover:text-indigo focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
            >
              <XIcon className="h-3 w-3" />
            </button>
          </span>
        ))}

        <div ref={tagContainerRef} className="relative">
          <button
            type="button"
            disabled={loading}
            aria-expanded={tagMenuOpen}
            aria-haspopup="listbox"
            onClick={() => {
              setCollectionMenuOpen(false);
              setTagMenuOpen((prev) => !prev);
            }}
            className="inline-flex min-h-7 items-center gap-1 rounded-md border border-hairline bg-canvas px-2 py-0.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
          >
            <PlusIcon className="h-3 w-3" />
            <span>Add tag</span>
          </button>

          {tagMenuOpen ? (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-[260px] max-w-[calc(100vw-32px)] rounded-md border border-hairline bg-elevated p-2 shadow-md">
              <input
                ref={tagInputRef}
                type="text"
                aria-label="Filter or create tag"
                placeholder="Search or create tag…"
                value={tagQuery}
                onChange={(e) => setTagQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canCreateTag) {
                    e.preventDefault();
                    void handleCreateAndAssignTag();
                  }
                }}
                className="w-full rounded border border-hairline bg-canvas px-2 py-1 text-xs text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-indigo"
              />

              <ul
                role="listbox"
                aria-label="Workspace tags"
                className="mt-1.5 max-h-48 space-y-0.5 overflow-y-auto"
              >
                {filteredTags.length === 0 && !canCreateTag ? (
                  <li className="px-2 py-1.5 text-xs text-ink-secondary">
                    No tags in workspace yet. Type a name to create one.
                  </li>
                ) : null}

                {filteredTags.map((tag) => {
                  const selected = assignedTagIds.has(tag.id);
                  return (
                    <li key={tag.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={tagBusy}
                        onClick={() => void handleToggleTag(tag.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
                          selected
                            ? 'bg-tint-indigo font-medium text-indigo'
                            : 'text-ink hover:bg-surface'
                        }`}
                      >
                        <span className="min-w-0 truncate">{tag.name}</span>
                        <span className="shrink-0 text-[10px] text-ink-secondary">
                          {selected ? 'Assigned' : `${tag.pageCount}`}
                        </span>
                      </button>
                    </li>
                  );
                })}

                {canCreateTag ? (
                  <li>
                    <button
                      type="button"
                      disabled={tagBusy}
                      onClick={() => void handleCreateAndAssignTag()}
                      className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs font-medium text-indigo transition-colors hover:bg-tint-indigo focus-visible:outline-2 focus-visible:outline-indigo"
                    >
                      <PlusIcon className="h-3 w-3 shrink-0" />
                      <span className="truncate">Create &quot;{trimmedTagQuery}&quot;</span>
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* Collections row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
          <FolderIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Collections</span>
        </span>

        {assignedCollections.map((col) => (
          <span
            key={col.id}
            className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-hairline bg-surface px-2 py-0.5 text-xs font-medium text-ink"
          >
            <span className="truncate">{col.name}</span>
            <button
              type="button"
              disabled={loading || collectionBusy}
              aria-label={`Remove from collection ${col.name}`}
              onClick={() => void handleToggleCollection(col)}
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-ink-secondary hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
            >
              <XIcon className="h-3 w-3" />
            </button>
          </span>
        ))}

        <div ref={collectionContainerRef} className="relative">
          <button
            type="button"
            disabled={loading}
            aria-expanded={collectionMenuOpen}
            aria-haspopup="listbox"
            onClick={() => {
              setTagMenuOpen(false);
              setCollectionMenuOpen((prev) => !prev);
            }}
            className="inline-flex min-h-7 items-center gap-1 rounded-md border border-hairline bg-canvas px-2 py-0.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
          >
            <PlusIcon className="h-3 w-3" />
            <span>Add to collection</span>
          </button>

          {collectionMenuOpen ? (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-[260px] max-w-[calc(100vw-32px)] rounded-md border border-hairline bg-elevated p-2 shadow-md">
              <input
                ref={collectionInputRef}
                type="text"
                aria-label="Filter collections"
                placeholder="Filter collections…"
                value={collectionQuery}
                onChange={(e) => setCollectionQuery(e.target.value)}
                className="w-full rounded border border-hairline bg-canvas px-2 py-1 text-xs text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-indigo"
              />

              <ul
                role="listbox"
                aria-label="Workspace collections"
                className="mt-1.5 max-h-48 space-y-0.5 overflow-y-auto"
              >
                {filteredCollections.length === 0 ? (
                  <li className="px-2 py-1.5 text-xs text-ink-secondary">
                    {availableCollections.length === 0
                      ? 'No collections created yet.'
                      : 'No matching collections.'}
                  </li>
                ) : (
                  filteredCollections.map((col) => {
                    const selected = assignedCollectionIds.has(col.id);
                    return (
                      <li key={col.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selected}
                          disabled={collectionBusy}
                          onClick={() => void handleToggleCollection(col)}
                          className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
                            selected
                              ? 'bg-tint-indigo font-medium text-indigo'
                              : 'text-ink hover:bg-surface'
                          }`}
                        >
                          <span className="min-w-0 truncate">{col.name}</span>
                          <span className="shrink-0 text-[10px] text-ink-secondary">
                            {selected ? 'Added' : `${col.pageCount}`}
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {metadataError ? (
        <p role="alert" className="text-xs text-vermilion-text">
          {metadataError}
        </p>
      ) : null}
    </div>
  );
}
