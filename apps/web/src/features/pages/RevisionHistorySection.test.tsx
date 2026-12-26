import type {
  PageRevisionDetailResponse,
  PageRevisionsListResponse,
  PageRevisionSummaryDto,
  PageSummaryDto,
} from '@tavlo/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';

const mockFetchPageRevisions =
  vi.fn<(pageId: string, signal?: AbortSignal) => Promise<PageRevisionsListResponse>>();
const mockFetchPageRevisionById =
  vi.fn<
    (
      pageId: string,
      revisionId: string,
      signal?: AbortSignal,
    ) => Promise<PageRevisionDetailResponse>
  >();
const mockCreatePageRevision =
  vi.fn<(pageId: string) => Promise<{ revision: PageRevisionSummaryDto }>>();
const mockRestorePageRevision =
  vi.fn<
    (
      pageId: string,
      revisionId: string,
      expectedVersion: number,
    ) => Promise<{ page: PageSummaryDto }>
  >();

vi.mock('./pagesApi', () => ({
  fetchPageRevisions: (pageId: string, signal?: AbortSignal) =>
    mockFetchPageRevisions(pageId, signal),
  fetchPageRevisionById: (pageId: string, revisionId: string, signal?: AbortSignal) =>
    mockFetchPageRevisionById(pageId, revisionId, signal),
  createPageRevision: (pageId: string) => mockCreatePageRevision(pageId),
  restorePageRevision: (pageId: string, revisionId: string, expectedVersion: number) =>
    mockRestorePageRevision(pageId, revisionId, expectedVersion),
}));

import { RevisionHistorySection } from './RevisionHistorySection';

function makeDoc(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
}

const SAMPLE_PAGE: PageSummaryDto = {
  id: 'p1',
  workspaceId: 'w1',
  parentPageId: null,
  sortOrder: 0,
  title: 'Restored Note',
  contentJson: makeDoc('Historical body text'),
  contentText: 'Historical body text',
  version: 5,
  isArchived: false,
  deletedAt: null,
  createdAt: '2026-12-26T08:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
};

describe('RevisionHistorySection', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders revision list with all three type labels, creates checkpoints, and previews read-only snapshots', async () => {
    mockFetchPageRevisions
      .mockResolvedValueOnce({
        revisions: [
          {
            id: 'r-pre',
            title: 'Before Restore',
            reason: 'pre_restore',
            createdAt: '2026-12-26T10:03:00.000Z',
          },
          {
            id: 'r-man',
            title: 'Checkpoint Alpha',
            reason: 'manual',
            createdAt: '2026-12-26T10:02:00.000Z',
          },
          {
            id: 'r-auto',
            title: 'Auto Draft',
            reason: 'auto',
            createdAt: '2026-12-26T10:01:00.000Z',
          },
        ],
      })
      .mockResolvedValueOnce({
        revisions: [
          {
            id: 'r-new-cp',
            title: 'Latest Checkpoint',
            reason: 'manual',
            createdAt: '2026-12-26T10:04:00.000Z',
          },
        ],
      });

    mockCreatePageRevision.mockResolvedValueOnce({
      revision: {
        id: 'r-new-cp',
        title: 'Latest Checkpoint',
        reason: 'manual',
        createdAt: '2026-12-26T10:04:00.000Z',
      },
    });

    mockFetchPageRevisionById
      .mockResolvedValueOnce({
        revision: {
          id: 'r-man',
          title: 'Checkpoint Alpha',
          reason: 'manual',
          createdAt: '2026-12-26T10:02:00.000Z',
          contentJson: makeDoc('Historical snapshot paragraph'),
        },
      })
      .mockResolvedValueOnce({
        revision: {
          id: 'r-new-cp',
          title: 'Latest Checkpoint',
          reason: 'manual',
          createdAt: '2026-12-26T10:04:00.000Z',
          contentJson: makeDoc('Latest checkpoint paragraph'),
        },
      });

    render(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={4}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    expect(await screen.findByText('Pre-restore')).toBeInTheDocument();
    expect(screen.getByText('Manual')).toBeInTheDocument();
    expect(screen.getByText('Automatic')).toBeInTheDocument();

    // Select a revision and verify read-only preview (no formatting toolbar)
    fireEvent.click(screen.getByRole('button', { name: /Checkpoint Alpha/i }));
    const preview = await screen.findByLabelText('Revision preview');
    expect(preview).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Historical snapshot paragraph')).toBeInTheDocument();
    });
    expect(screen.queryByRole('toolbar', { name: 'Formatting options' })).not.toBeInTheDocument();

    // Create manual checkpoint refreshes list
    fireEvent.click(screen.getByRole('button', { name: 'Create checkpoint' }));
    expect(await screen.findByText('Checkpoint saved')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Latest checkpoint paragraph')).toBeInTheDocument();
    });
  });

  it('handles loading, empty, error/retry, and disables restore on unsaved/saving/error states', async () => {
    mockFetchPageRevisions
      .mockRejectedValueOnce(new ApiClientError(500, 'INTERNAL_ERROR', 'History unavailable'))
      .mockResolvedValueOnce({ revisions: [] })
      .mockResolvedValueOnce({
        revisions: [
          {
            id: 'r1',
            title: 'Saved Snapshot',
            reason: 'manual',
            createdAt: '2026-12-26T10:00:00.000Z',
          },
        ],
      });

    mockFetchPageRevisionById.mockResolvedValue({
      revision: {
        id: 'r1',
        title: 'Saved Snapshot',
        reason: 'manual',
        createdAt: '2026-12-26T10:00:00.000Z',
        contentJson: makeDoc('Snapshot body'),
      },
    });

    const onFlush = vi.fn();
    const { rerender } = render(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={2}
        saveStatus="saved"
        onFlushPendingSave={onFlush}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    expect(screen.getByLabelText('Loading revision history')).toBeInTheDocument();
    expect(await screen.findByText('History unavailable')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText(
        'No revisions yet. Edits are snapshotted every 5 minutes, or create a manual checkpoint.',
      ),
    ).toBeInTheDocument();

    // Load a revision while unsaved edits exist -> restore disabled, flush button offered
    rerender(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={2}
        saveStatus="unsaved"
        onFlushPendingSave={onFlush}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
        refreshToken={1}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Saved Snapshot/i }));
    await screen.findByText('Snapshot body');

    const restoreBtn = screen.getByRole('button', { name: 'Restore this version' });
    expect(restoreBtn).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save pending changes' }));
    expect(onFlush).toHaveBeenCalledTimes(1);

    // Saving or failed save also disables restore
    rerender(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={2}
        saveStatus="saving"
        onFlushPendingSave={onFlush}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
        refreshToken={1}
      />,
    );
    expect(screen.getByRole('button', { name: 'Restore this version' })).toBeDisabled();

    rerender(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={2}
        saveStatus="error"
        onFlushPendingSave={onFlush}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
        refreshToken={1}
      />,
    );
    expect(screen.getByRole('button', { name: 'Restore this version' })).toBeDisabled();
  });

  it('supports restore confirmation, cancellation, 409 conflict, and successful restore', async () => {
    const onRestoreSuccess = vi.fn();

    mockFetchPageRevisions.mockResolvedValue({
      revisions: [
        {
          id: 'r1',
          title: 'Restored Note',
          reason: 'manual',
          createdAt: '2026-12-26T10:00:00.000Z',
        },
      ],
    });
    mockFetchPageRevisionById.mockResolvedValue({
      revision: {
        id: 'r1',
        title: 'Restored Note',
        reason: 'manual',
        createdAt: '2026-12-26T10:00:00.000Z',
        contentJson: makeDoc('Historical body text'),
      },
    });
    mockRestorePageRevision
      .mockRejectedValueOnce(new ApiClientError(409, 'CONFLICT', 'Modified elsewhere'))
      .mockResolvedValueOnce({ page: SAMPLE_PAGE });

    render(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={4}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={onRestoreSuccess}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Restored Note/i }));
    await screen.findByText('Historical body text');

    // Open confirmation dialog and cancel
    fireEvent.click(screen.getByRole('button', { name: 'Restore this version' }));
    expect(screen.getByRole('dialog', { name: 'Restore this version?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockRestorePageRevision).not.toHaveBeenCalled();

    // Confirm -> 409 conflict handled safely
    fireEvent.click(screen.getByRole('button', { name: 'Restore this version' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm restore' }));
    expect(await screen.findByText('Version conflict')).toBeInTheDocument();
    expect(onRestoreSuccess).not.toHaveBeenCalled();

    // Retry confirm -> succeeds
    fireEvent.click(screen.getByRole('button', { name: 'Restore this version' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm restore' }));

    await waitFor(() => {
      expect(mockRestorePageRevision).toHaveBeenLastCalledWith('p1', 'r1', 4);
      expect(onRestoreSuccess).toHaveBeenCalledWith(SAMPLE_PAGE);
    });
    expect(await screen.findByText('Version restored')).toBeInTheDocument();
  });

  it('aborts pending requests and ignores stale responses on page switch or panel close', async () => {
    let resolveStale!: (val: PageRevisionsListResponse) => void;
    const stalePromise = new Promise<PageRevisionsListResponse>((resolve) => {
      resolveStale = resolve;
    });

    mockFetchPageRevisions.mockReturnValueOnce(stalePromise).mockResolvedValueOnce({
      revisions: [
        {
          id: 'r-fresh',
          title: 'Fresh Revision',
          reason: 'manual',
          createdAt: '2026-12-26T10:05:00.000Z',
        },
      ],
    });

    const { rerender } = render(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={1}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    const firstSignal = mockFetchPageRevisions.mock.calls[0]?.[1];
    expect(firstSignal?.aborted).toBe(false);

    // Closing panel aborts request
    rerender(
      <RevisionHistorySection
        pageId="p1"
        isOpen={false}
        currentVersion={1}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
      />,
    );
    expect(firstSignal?.aborted).toBe(true);

    // Reopening on p2 loads fresh revision and ignores stale resolution
    rerender(
      <RevisionHistorySection
        pageId="p2"
        isOpen
        currentVersion={1}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={vi.fn()}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    expect(await screen.findByText('Fresh Revision')).toBeInTheDocument();

    await act(async () => {
      resolveStale({
        revisions: [
          {
            id: 'r-stale',
            title: 'Stale Revision',
            reason: 'auto',
            createdAt: '2026-12-26T09:00:00.000Z',
          },
        ],
      });
      await Promise.resolve();
    });

    expect(screen.queryByText('Stale Revision')).not.toBeInTheDocument();
  });

  it('handles detail fetch error/retry, conflict state messaging, and isolates preview from active editor', async () => {
    mockFetchPageRevisions.mockResolvedValue({
      revisions: [
        {
          id: 'r1',
          title: 'Snapshot One',
          reason: 'manual',
          createdAt: '2026-12-26T10:00:00.000Z',
        },
      ],
    });
    mockFetchPageRevisionById
      .mockRejectedValueOnce(new ApiClientError(500, 'INTERNAL_ERROR', 'Snapshot fetch failed'))
      .mockResolvedValueOnce({
        revision: {
          id: 'r1',
          title: 'Snapshot One',
          reason: 'manual',
          createdAt: '2026-12-26T10:00:00.000Z',
          contentJson: makeDoc('Isolated preview body'),
        },
      });

    const onFlush = vi.fn();
    const onRestoreSuccess = vi.fn();

    render(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={3}
        saveStatus="conflict"
        onFlushPendingSave={onFlush}
        onRestoreSuccess={onRestoreSuccess}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Snapshot One/i }));
    expect(await screen.findByText('Snapshot fetch failed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('Isolated preview body')).toBeInTheDocument();
    });

    // Preview has no toolbar and does not trigger active editor callbacks
    expect(screen.queryByRole('toolbar', { name: 'Formatting options' })).not.toBeInTheDocument();
    expect(onFlush).not.toHaveBeenCalled();
    expect(onRestoreSuccess).not.toHaveBeenCalled();

    // Conflict state disables restore, shows conflict guidance, and hides pending-save button
    expect(screen.getByRole('button', { name: 'Restore this version' })).toBeDisabled();
    expect(
      screen.getByText(
        'This page has a version conflict. Resolve or reload the page before restoring.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save pending changes' })).not.toBeInTheDocument();
  });

  it('ignores stale restore and checkpoint responses arriving after page switch', async () => {
    let resolveStaleRestore!: (val: { page: PageSummaryDto }) => void;
    const staleRestorePromise = new Promise<{ page: PageSummaryDto }>((resolve) => {
      resolveStaleRestore = resolve;
    });
    let resolveStaleCheckpoint!: (val: { revision: PageRevisionSummaryDto }) => void;
    const staleCheckpointPromise = new Promise<{ revision: PageRevisionSummaryDto }>((resolve) => {
      resolveStaleCheckpoint = resolve;
    });

    mockFetchPageRevisions
      .mockResolvedValueOnce({
        revisions: [
          {
            id: 'r1',
            title: 'Page 1 Snapshot',
            reason: 'manual',
            createdAt: '2026-12-26T10:00:00.000Z',
          },
        ],
      })
      .mockResolvedValueOnce({
        revisions: [
          {
            id: 'r2',
            title: 'Page 2 Snapshot',
            reason: 'manual',
            createdAt: '2026-12-26T10:05:00.000Z',
          },
        ],
      });

    mockFetchPageRevisionById.mockResolvedValue({
      revision: {
        id: 'r1',
        title: 'Page 1 Snapshot',
        reason: 'manual',
        createdAt: '2026-12-26T10:00:00.000Z',
        contentJson: makeDoc('Page 1 body'),
      },
    });
    mockRestorePageRevision.mockReturnValueOnce(staleRestorePromise);
    mockCreatePageRevision.mockReturnValueOnce(staleCheckpointPromise);

    const onRestoreSuccess = vi.fn();
    const { rerender } = render(
      <RevisionHistorySection
        pageId="p1"
        isOpen
        currentVersion={2}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={onRestoreSuccess}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    // Start restore on p1
    fireEvent.click(await screen.findByRole('button', { name: /Page 1 Snapshot/i }));
    await screen.findByText('Page 1 body');
    fireEvent.click(screen.getByRole('button', { name: 'Restore this version' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm restore' }));

    // Also start checkpoint on p1
    fireEvent.click(screen.getByRole('button', { name: 'Create checkpoint' }));

    // Switch to p2 before either resolves
    rerender(
      <RevisionHistorySection
        pageId="p2"
        isOpen
        currentVersion={1}
        saveStatus="saved"
        onFlushPendingSave={vi.fn()}
        onRestoreSuccess={onRestoreSuccess}
        activePages={[]}
        trashedPages={[]}
      />,
    );

    expect(await screen.findByText('Page 2 Snapshot')).toBeInTheDocument();

    await act(async () => {
      resolveStaleRestore({ page: SAMPLE_PAGE });
      resolveStaleCheckpoint({
        revision: {
          id: 'r1-cp',
          title: 'Stale Checkpoint',
          reason: 'manual',
          createdAt: '2026-12-26T10:01:00.000Z',
        },
      });
      await Promise.resolve();
    });

    expect(onRestoreSuccess).not.toHaveBeenCalled();
    expect(screen.queryByText('Version restored')).not.toBeInTheDocument();
    expect(screen.queryByText('Checkpoint saved')).not.toBeInTheDocument();
    expect(screen.getByText('Page 2 Snapshot')).toBeInTheDocument();
  });
});
