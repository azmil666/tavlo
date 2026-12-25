import type { CollectionDto, TagDto } from '@tavlo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';

const mockCreateTag = vi.fn<(name: string) => Promise<{ tag: TagDto }>>();
const mockReplacePageTags =
  vi.fn<
    (pageId: string, tagIds: string[]) => Promise<{ tags: Array<{ id: string; name: string }> }>
  >();
const mockAddPageToCollection =
  vi.fn<
    (
      collectionId: string,
      pageId: string,
    ) => Promise<{ collectionId: string; pageId: string; sortOrder: number }>
  >();
const mockRemovePageFromCollection =
  vi.fn<(collectionId: string, pageId: string) => Promise<void>>();

vi.mock('./taxonomyApi', () => ({
  createTag: (name: string) => mockCreateTag(name),
  replacePageTags: (pageId: string, tagIds: string[]) => mockReplacePageTags(pageId, tagIds),
  addPageToCollection: (collectionId: string, pageId: string) =>
    mockAddPageToCollection(collectionId, pageId),
  removePageFromCollection: (collectionId: string, pageId: string) =>
    mockRemovePageFromCollection(collectionId, pageId),
}));

import { PageMetadataStrip } from './PageMetadataStrip';

const availableTags: TagDto[] = [
  { id: 't1', name: 'Design', pageCount: 2, createdAt: '2026-01-01T00:00:00Z' },
  { id: 't2', name: 'Systems', pageCount: 1, createdAt: '2026-01-01T00:00:00Z' },
];

const availableCollections: CollectionDto[] = [
  {
    id: 'c1',
    name: 'Architecture',
    description: null,
    pageCount: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'c2',
    name: 'Reading List',
    description: null,
    pageCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

describe('PageMetadataStrip', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders existing tags/collections, toggles assignments, creates tags inline, and handles Escape', async () => {
    const onPageTagsChange = vi.fn();
    const onPageCollectionsChange = vi.fn();
    const onRefreshTaxonomy = vi.fn().mockResolvedValue(undefined);

    mockReplacePageTags.mockResolvedValue({
      tags: [
        { id: 't1', name: 'Design' },
        { id: 't2', name: 'Systems' },
      ],
    });
    mockCreateTag.mockResolvedValue({
      tag: { id: 't3', name: 'Research', pageCount: 0, createdAt: '2026-01-01T00:00:00Z' },
    });
    mockAddPageToCollection.mockResolvedValue({
      collectionId: 'c2',
      pageId: 'page-1',
      sortOrder: 0,
    });
    mockRemovePageFromCollection.mockResolvedValue(undefined);

    render(
      <PageMetadataStrip
        pageId="page-1"
        assignedTags={[{ id: 't1', name: 'Design' }]}
        assignedCollections={[{ id: 'c1', name: 'Architecture' }]}
        availableTags={availableTags}
        availableCollections={availableCollections}
        onPageTagsChange={onPageTagsChange}
        onPageCollectionsChange={onPageCollectionsChange}
        onRefreshTaxonomy={onRefreshTaxonomy}
      />,
    );

    expect(screen.getByText('Design')).toBeInTheDocument();
    expect(screen.getByText('Architecture')).toBeInTheDocument();

    // Open Add tag combobox and select Systems
    fireEvent.click(screen.getByRole('button', { name: /Add tag/ }));
    expect(screen.getByLabelText('Filter or create tag')).toHaveFocus();
    fireEvent.click(screen.getByRole('option', { name: /Systems/ }));

    await waitFor(() => {
      expect(mockReplacePageTags).toHaveBeenCalledWith('page-1', ['t1', 't2']);
    });
    expect(onPageTagsChange).toHaveBeenCalledWith('page-1', [
      { id: 't1', name: 'Design' },
      { id: 't2', name: 'Systems' },
    ]);

    // Create new tag inline
    mockReplacePageTags.mockResolvedValueOnce({
      tags: [
        { id: 't1', name: 'Design' },
        { id: 't3', name: 'Research' },
      ],
    });
    fireEvent.change(screen.getByLabelText('Filter or create tag'), {
      target: { value: 'Research' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create "Research"/ }));
    await waitFor(() => {
      expect(mockCreateTag).toHaveBeenCalledWith('Research');
      expect(mockReplacePageTags).toHaveBeenCalledWith('page-1', ['t1', 't3']);
    });

    // Escape closes tag popover
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'Workspace tags' })).not.toBeInTheDocument();

    // Open Add to collection and add Reading List
    fireEvent.click(screen.getByRole('button', { name: /Add to collection/ }));
    fireEvent.click(screen.getByRole('option', { name: /Reading List/ }));
    await waitFor(() => {
      expect(mockAddPageToCollection).toHaveBeenCalledWith('c2', 'page-1');
    });
    expect(onPageCollectionsChange).toHaveBeenCalledWith('page-1', [
      { id: 'c1', name: 'Architecture' },
      { id: 'c2', name: 'Reading List' },
    ]);

    // Remove Architecture via chip button
    fireEvent.click(screen.getByRole('button', { name: 'Remove from collection Architecture' }));
    await waitFor(() => {
      expect(mockRemovePageFromCollection).toHaveBeenCalledWith('c1', 'page-1');
    });
    expect(onPageCollectionsChange).toHaveBeenCalledWith('page-1', []);
  });

  it('handles empty tag/collection states, 409 duplicate tag conflict, and prevents stale page updates', async () => {
    const onPageTagsChange = vi.fn();
    const onRefreshTaxonomy = vi.fn().mockResolvedValue(undefined);

    mockCreateTag.mockRejectedValueOnce(
      new ApiClientError(409, 'CONFLICT', 'A tag with this name already exists'),
    );

    const { rerender } = render(
      <PageMetadataStrip
        pageId="page-1"
        assignedTags={[]}
        assignedCollections={[]}
        availableTags={[]}
        availableCollections={[]}
        onPageTagsChange={onPageTagsChange}
        onPageCollectionsChange={vi.fn()}
        onRefreshTaxonomy={onRefreshTaxonomy}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add tag/ }));
    expect(
      screen.getByText('No tags in workspace yet. Type a name to create one.'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter or create tag'), {
      target: { value: 'Design' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create "Design"/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tag "Design" already exists.');
    expect(onRefreshTaxonomy).toHaveBeenCalled();

    // Switching pages closes open dropdown and ignores stale in-flight resolution
    let resolveSlowSave!: (val: { tags: Array<{ id: string; name: string }> }) => void;
    mockReplacePageTags.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSlowSave = resolve;
      }),
    );

    rerender(
      <PageMetadataStrip
        pageId="page-1"
        assignedTags={[]}
        assignedCollections={[]}
        availableTags={availableTags}
        availableCollections={availableCollections}
        onPageTagsChange={onPageTagsChange}
        onPageCollectionsChange={vi.fn()}
        onRefreshTaxonomy={onRefreshTaxonomy}
      />,
    );
    fireEvent.click(screen.getByRole('option', { name: /Design/ }));

    // User switches to page-2 before slow save finishes
    rerender(
      <PageMetadataStrip
        pageId="page-2"
        assignedTags={[]}
        assignedCollections={[]}
        availableTags={availableTags}
        availableCollections={availableCollections}
        onPageTagsChange={onPageTagsChange}
        onPageCollectionsChange={vi.fn()}
        onRefreshTaxonomy={onRefreshTaxonomy}
      />,
    );
    expect(screen.queryByRole('listbox', { name: 'Workspace tags' })).not.toBeInTheDocument();

    resolveSlowSave({ tags: [{ id: 't1', name: 'Design' }] });
    await Promise.resolve();
    expect(onPageTagsChange).not.toHaveBeenCalled();
  });
});
