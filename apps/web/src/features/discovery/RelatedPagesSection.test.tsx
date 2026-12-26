import type { RelatedPagesResponse } from '@tavlo/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';

const mockFetchRelatedPages =
  vi.fn<(pageId: string, limit?: number, signal?: AbortSignal) => Promise<RelatedPagesResponse>>();

vi.mock('./discoveryApi', () => ({
  fetchRelatedPages: (pageId: string, limit?: number, signal?: AbortSignal) =>
    mockFetchRelatedPages(pageId, limit, signal),
}));

import { RelatedPagesSection } from './RelatedPagesSection';

describe('RelatedPagesSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders suggestions with multiple reasons, supports Open navigation, and handles Dismiss + page-change reset', async () => {
    const onOpenPage = vi.fn();

    mockFetchRelatedPages
      .mockResolvedValueOnce({
        suggestions: [
          {
            pageId: 'p2',
            title: 'Distributed Consensus',
            score: 7,
            reasons: ['Shares 2 tags: Architecture, Systems', 'In same collection: Engineering'],
          },
          {
            pageId: 'p3',
            title: 'Database Indexing',
            score: 3,
            reasons: ['Shares 1 tag: Systems'],
          },
        ],
      })
      .mockResolvedValueOnce({
        suggestions: [
          {
            pageId: 'p2',
            title: 'Distributed Consensus',
            score: 3,
            reasons: ['Shares 1 tag: Systems'],
          },
        ],
      });

    const { rerender } = render(<RelatedPagesSection pageId="p1" isOpen onOpenPage={onOpenPage} />);

    expect(await screen.findByText('Distributed Consensus')).toBeInTheDocument();
    expect(screen.getByText('Shares 2 tags: Architecture, Systems')).toBeInTheDocument();
    expect(screen.getByText('In same collection: Engineering')).toBeInTheDocument();
    expect(screen.getByText('Database Indexing')).toBeInTheDocument();

    // Open navigation
    fireEvent.click(screen.getByRole('button', { name: 'Open Distributed Consensus' }));
    expect(onOpenPage).toHaveBeenCalledWith('p2');

    // Dismiss hides suggestion in current session
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Distributed Consensus' }));
    expect(screen.queryByText('Distributed Consensus')).not.toBeInTheDocument();
    expect(screen.getByText('Database Indexing')).toBeInTheDocument();

    // Switching page resets dismissed state
    rerender(<RelatedPagesSection pageId="p9" isOpen onOpenPage={onOpenPage} />);
    expect(await screen.findByText('Distributed Consensus')).toBeInTheDocument();
  });

  it('renders loading, empty, and error/retry states', async () => {
    mockFetchRelatedPages
      .mockRejectedValueOnce(new ApiClientError(500, 'INTERNAL_ERROR', 'Related query failed'))
      .mockResolvedValueOnce({ suggestions: [] });

    render(<RelatedPagesSection pageId="p1" isOpen onOpenPage={vi.fn()} />);

    expect(screen.getByLabelText('Loading related pages')).toBeInTheDocument();
    expect(await screen.findByText('Related query failed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('Add tags, collections, or links to surface related notes.'),
    ).toBeInTheDocument();
  });

  it('lazy-loads only when open, aborts on close/page-change, and ignores stale responses', async () => {
    let resolveStale!: (val: RelatedPagesResponse) => void;
    const stalePromise = new Promise<RelatedPagesResponse>((resolve) => {
      resolveStale = resolve;
    });

    mockFetchRelatedPages.mockReturnValueOnce(stalePromise).mockResolvedValueOnce({
      suggestions: [
        {
          pageId: 'p-fresh',
          title: 'Fresh Suggestion',
          score: 3,
          reasons: ['Shares 1 tag: Fresh'],
        },
      ],
    });

    // Closed panel does not fetch
    const { rerender } = render(
      <RelatedPagesSection pageId="p1" isOpen={false} onOpenPage={vi.fn()} />,
    );
    expect(mockFetchRelatedPages).not.toHaveBeenCalled();

    // Opening panel triggers fetch
    rerender(<RelatedPagesSection pageId="p1" isOpen onOpenPage={vi.fn()} />);
    expect(mockFetchRelatedPages).toHaveBeenCalledTimes(1);
    const firstSignal = mockFetchRelatedPages.mock.calls[0]?.[2];
    expect(firstSignal?.aborted).toBe(false);

    // Closing panel aborts in-flight request
    rerender(<RelatedPagesSection pageId="p1" isOpen={false} onOpenPage={vi.fn()} />);
    expect(firstSignal?.aborted).toBe(true);

    // Reopening on another page loads fresh suggestion and ignores stale resolution
    rerender(<RelatedPagesSection pageId="p2" isOpen onOpenPage={vi.fn()} />);
    expect(await screen.findByText('Fresh Suggestion')).toBeInTheDocument();

    await act(async () => {
      resolveStale({
        suggestions: [
          {
            pageId: 'p-stale',
            title: 'Stale Suggestion',
            score: 5,
            reasons: ['Shares 1 tag: Stale'],
          },
        ],
      });
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.queryByText('Stale Suggestion')).not.toBeInTheDocument();
      expect(screen.getByText('Fresh Suggestion')).toBeInTheDocument();
    });
  });
});
