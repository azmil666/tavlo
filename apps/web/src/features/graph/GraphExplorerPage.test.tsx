import type { PageGraphResponse, PageTreeNodeDto } from '@tavlo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';

const mockFetchPageTree = vi.fn<() => Promise<{ pages: PageTreeNodeDto[] }>>();
const mockFetchPageGraph = vi.fn<(id: string, depth: 1 | 2) => Promise<PageGraphResponse>>();

vi.mock('../pages/pagesApi', () => ({
  fetchPageTree: () => mockFetchPageTree(),
  fetchPageGraph: (id: string, depth: 1 | 2) => mockFetchPageGraph(id, depth),
}));

vi.mock('cytoscape', () => ({
  default: () => ({
    on: vi.fn(),
    batch: vi.fn((fn: () => void) => fn()),
    elements: vi.fn(() => ({ remove: vi.fn(), removeClass: vi.fn() })),
    add: vi.fn(),
    layout: vi.fn(() => ({ run: vi.fn() })),
    nodes: vi.fn(() => ({ forEach: vi.fn() })),
    edges: vi.fn(() => ({ forEach: vi.fn() })),
    fit: vi.fn(),
    center: vi.fn(),
    getElementById: vi.fn(() => ({ length: 1 })),
    destroy: vi.fn(),
  }),
}));

import { GraphExplorerPage } from './GraphExplorerPage';

const sampleTree: PageTreeNodeDto[] = [
  {
    id: 'page-1',
    parentPageId: null,
    sortOrder: 0,
    title: 'Alpha Hub',
    isArchived: false,
    updatedAt: '2026-01-01T00:00:00Z',
    children: [],
  },
  {
    id: 'page-2',
    parentPageId: null,
    sortOrder: 1,
    title: 'Beta Note',
    isArchived: false,
    updatedAt: '2026-01-01T00:00:00Z',
    children: [],
  },
];

const graphForPage1Depth1: PageGraphResponse = {
  centerPageId: 'page-1',
  depth: 1,
  truncated: false,
  nodes: [
    { id: 'page-1', title: 'Alpha Hub', isCenter: true, hop: 0 },
    { id: 'page-2', title: 'Beta Note', isCenter: false, hop: 1 },
  ],
  edges: [{ source: 'page-1', target: 'page-2' }],
};

const graphForPage1Depth2: PageGraphResponse = {
  centerPageId: 'page-1',
  depth: 2,
  truncated: true,
  nodes: [
    { id: 'page-1', title: 'Alpha Hub', isCenter: true, hop: 0 },
    { id: 'page-2', title: 'Beta Note', isCenter: false, hop: 1 },
    { id: 'page-3', title: 'Gamma Leaf', isCenter: false, hop: 2 },
  ],
  edges: [
    { source: 'page-1', target: 'page-2' },
    { source: 'page-2', target: 'page-3' },
  ],
};

describe('GraphExplorerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it('defaults to first workspace page when no ?center param is given and supports depth + re-center', async () => {
    mockFetchPageTree.mockResolvedValue({ pages: sampleTree });
    mockFetchPageGraph.mockImplementation(async (id, depth) => {
      if (id === 'page-1' && depth === 2) return graphForPage1Depth2;
      if (id === 'page-2') {
        return {
          centerPageId: 'page-2',
          depth,
          truncated: false,
          nodes: [
            { id: 'page-2', title: 'Beta Note', isCenter: true, hop: 0 },
            { id: 'page-1', title: 'Alpha Hub', isCenter: false, hop: 1 },
          ],
          edges: [{ source: 'page-1', target: 'page-2' }],
        };
      }
      return graphForPage1Depth1;
    });

    render(
      <MemoryRouter initialEntries={['/app/graph']}>
        <Routes>
          <Route path="/app/graph" element={<GraphExplorerPage />} />
          <Route path="/app/pages/:pageId" element={<div>Page View</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Alpha Hub' })).toBeInTheDocument();
    await waitFor(() => {
      expect(mockFetchPageGraph).toHaveBeenCalledWith('page-1', 1);
    });

    // Switch depth to 2 hops and verify truncated banner + 2-hop connection
    const twoHopsBtn = await screen.findByRole('button', { name: '2 hops' });
    fireEvent.click(twoHopsBtn);
    await waitFor(() => {
      expect(mockFetchPageGraph).toHaveBeenCalledWith('page-1', 2);
    });
    expect(
      await screen.findByText('Showing top 100 connected pages in this neighborhood.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Gamma Leaf')).toBeInTheDocument();

    // Select Beta Note in ConnectionsList and Set as center
    fireEvent.click(screen.getByRole('button', { name: /^Beta Note/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Set as center' }));
    await waitFor(() => {
      expect(mockFetchPageGraph).toHaveBeenCalledWith('page-2', 2);
    });
    expect(await screen.findByRole('heading', { name: 'Beta Note' })).toBeInTheDocument();
  });

  it('handles missing or 404 center page gracefully with recovery action', async () => {
    mockFetchPageTree.mockResolvedValue({ pages: sampleTree });
    mockFetchPageGraph.mockRejectedValueOnce(
      new ApiClientError(404, 'NOT_FOUND', 'Page not found'),
    );
    mockFetchPageGraph.mockResolvedValueOnce(graphForPage1Depth1);

    render(
      <MemoryRouter initialEntries={['/app/graph?center=missing-id']}>
        <Routes>
          <Route path="/app/graph" element={<GraphExplorerPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Center page unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open default page graph' }));

    await waitFor(() => {
      expect(mockFetchPageGraph).toHaveBeenCalledWith('page-1', 1);
    });
    expect(await screen.findByRole('heading', { name: 'Alpha Hub' })).toBeInTheDocument();
  });
});
