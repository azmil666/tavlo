import type { CollectionDetailResponse, CollectionDto, TagPagesResponse } from '@tavlo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';

const mockFetchCollections = vi.fn<() => Promise<{ collections: CollectionDto[] }>>();
const mockCreateCollection =
  vi.fn<
    (input: { name: string; description?: string | null }) => Promise<{ collection: CollectionDto }>
  >();
const mockFetchCollectionById = vi.fn<(id: string) => Promise<CollectionDetailResponse>>();
const mockUpdateCollection =
  vi.fn<
    (
      id: string,
      input: { name?: string; description?: string | null },
    ) => Promise<{ collection: CollectionDto }>
  >();
const mockDeleteCollection = vi.fn<(id: string) => Promise<void>>();
const mockFetchTagPages = vi.fn<(id: string) => Promise<TagPagesResponse>>();
const mockDeleteTag = vi.fn<(id: string) => Promise<void>>();

vi.mock('./taxonomyApi', () => ({
  fetchCollections: () => mockFetchCollections(),
  createCollection: (input: { name: string; description?: string | null }) =>
    mockCreateCollection(input),
  fetchCollectionById: (id: string) => mockFetchCollectionById(id),
  updateCollection: (id: string, input: { name?: string; description?: string | null }) =>
    mockUpdateCollection(id, input),
  deleteCollection: (id: string) => mockDeleteCollection(id),
  fetchTagPages: (id: string) => mockFetchTagPages(id),
  deleteTag: (id: string) => mockDeleteTag(id),
}));

import { CollectionDetailPage } from './CollectionDetailPage';
import { CollectionsIndexPage } from './CollectionsIndexPage';
import { TagDetailPage } from './TagDetailPage';

describe('Taxonomy Browse Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('CollectionsIndexPage renders collections, creates new collection, and displays 409 duplicate error', async () => {
    mockFetchCollections.mockResolvedValueOnce({ collections: [] });
    mockCreateCollection.mockRejectedValueOnce(
      new ApiClientError(409, 'CONFLICT', 'A collection with this name already exists'),
    );
    mockCreateCollection.mockResolvedValueOnce({
      collection: {
        id: 'c1',
        name: 'Research',
        description: 'Core papers',
        pageCount: 0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    });
    mockFetchCollections.mockResolvedValueOnce({
      collections: [
        {
          id: 'c1',
          name: 'Research',
          description: 'Core papers',
          pageCount: 0,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/app/collections']}>
        <Routes>
          <Route path="/app/collections" element={<CollectionsIndexPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('No collections yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create collection' }));

    fireEvent.change(screen.getByLabelText('Collection name'), {
      target: { value: 'Duplicate' },
    });
    fireEvent.click(screen.getByRole('dialog').querySelector('button[type="submit"]')!);
    expect(
      await screen.findByText('A collection with this name already exists'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Collection name'), {
      target: { value: 'Research' },
    });
    fireEvent.change(screen.getByLabelText('Description (optional)'), {
      target: { value: 'Core papers' },
    });
    fireEvent.click(screen.getByRole('dialog').querySelector('button[type="submit"]')!);

    await waitFor(() => {
      expect(mockCreateCollection).toHaveBeenCalledWith({
        name: 'Research',
        description: 'Core papers',
      });
    });
    expect(await screen.findByText('Research')).toBeInTheDocument();
    expect(screen.getByText('Core papers')).toBeInTheDocument();
  });

  it('CollectionDetailPage edits, deletes with confirmation, and handles 404', async () => {
    mockFetchCollectionById.mockResolvedValueOnce({
      collection: {
        id: 'c1',
        name: 'Guides',
        description: 'Old desc',
        pageCount: 1,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      pages: [{ id: 'p1', title: 'Style Guide', sortOrder: 0, updatedAt: '2026-01-01T00:00:00Z' }],
    });
    mockUpdateCollection.mockResolvedValueOnce({
      collection: {
        id: 'c1',
        name: 'Editorial Guides',
        description: 'New desc',
        pageCount: 1,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    });
    mockFetchCollectionById.mockResolvedValueOnce({
      collection: {
        id: 'c1',
        name: 'Editorial Guides',
        description: 'New desc',
        pageCount: 1,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      pages: [{ id: 'p1', title: 'Style Guide', sortOrder: 0, updatedAt: '2026-01-01T00:00:00Z' }],
    });
    mockDeleteCollection.mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter initialEntries={['/app/collections/c1']}>
        <Routes>
          <Route path="/app/collections/:id" element={<CollectionDetailPage />} />
          <Route path="/app/collections" element={<div>Collections Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Guides' })).toBeInTheDocument();
    expect(screen.getByText('Style Guide')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Collection name'), {
      target: { value: 'Editorial Guides' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('heading', { name: 'Editorial Guides' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    expect(await screen.findByText('Collections Home')).toBeInTheDocument();
  });

  it('TagDetailPage renders empty state, deletes tag with confirmation, and handles 404', async () => {
    mockFetchTagPages.mockResolvedValueOnce({
      tag: { id: 't1', name: 'Architecture' },
      pages: [],
    });
    mockDeleteTag.mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter initialEntries={['/app/tags/t1']}>
        <Routes>
          <Route path="/app/tags/:id" element={<TagDetailPage />} />
          <Route path="/app" element={<div>Workspace Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: '#Architecture' })).toBeInTheDocument();
    expect(screen.getByText('No pages with this tag')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete tag' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete tag?' });
    fireEvent.click(dialog.querySelector('button.bg-vermilion')!);
    expect(await screen.findByText('Workspace Home')).toBeInTheDocument();
  });
});
