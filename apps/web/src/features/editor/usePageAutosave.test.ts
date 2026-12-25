import type { PageSummaryDto } from '@tavlo/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';
import { usePageAutosave } from './usePageAutosave';

function makePage(overrides: Partial<PageSummaryDto> = {}): PageSummaryDto {
  return {
    id: 'page-1',
    workspaceId: 'ws-1',
    parentPageId: null,
    sortOrder: 0,
    title: 'Initial Title',
    contentJson: { type: 'doc', content: [] },
    contentText: '',
    version: 1,
    isArchived: false,
    deletedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('usePageAutosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces saves by 1000ms and transitions unsaved -> saving -> saved', async () => {
    const page = makePage();
    const saveFn = vi.fn(async (_id, payload) => ({
      page: makePage({ title: payload.title, contentJson: payload.contentJson, version: 2 }),
    }));

    const { result } = renderHook(() => usePageAutosave({ page, saveFn, debounceMs: 1000 }));

    expect(result.current.status).toBe('saved');

    act(() => {
      result.current.queueChange({ title: 'Updated Title' });
    });
    expect(result.current.status).toBe('unsaved');
    expect(saveFn).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(saveFn).toHaveBeenCalledTimes(1);
    expect(saveFn).toHaveBeenCalledWith('page-1', {
      title: 'Updated Title',
      contentJson: { type: 'doc', content: [] },
      expectedVersion: 1,
    });
    expect(result.current.status).toBe('saved');
  });

  it('serializes saves and queues edits made during an in-flight request using the new version', async () => {
    const page = makePage();
    let resolveFirst!: (val: { page: PageSummaryDto }) => void;
    const firstPromise = new Promise<{ page: PageSummaryDto }>((resolve) => {
      resolveFirst = resolve;
    });

    const saveFn = vi
      .fn()
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce({
        page: makePage({ title: 'Second Edit', version: 3 }),
      });

    const { result } = renderHook(() => usePageAutosave({ page, saveFn, debounceMs: 1000 }));

    act(() => {
      result.current.queueChange({ title: 'First Edit' });
      result.current.flushNow();
    });
    expect(result.current.status).toBe('saving');
    expect(saveFn).toHaveBeenCalledTimes(1);

    // Edit while first request is still in-flight
    act(() => {
      result.current.queueChange({ title: 'Second Edit' });
    });
    expect(saveFn).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirst({ page: makePage({ title: 'First Edit', version: 2 }) });
      await Promise.resolve();
    });

    expect(saveFn).toHaveBeenCalledTimes(2);
    expect(saveFn).toHaveBeenNthCalledWith(2, 'page-1', {
      title: 'Second Edit',
      contentJson: { type: 'doc', content: [] },
      expectedVersion: 2,
    });
    expect(result.current.status).toBe('saved');
  });

  it('transitions to error on network failure, retries, and handles 409 conflict without losing state', async () => {
    const page = makePage();
    const saveFn = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockRejectedValueOnce(new ApiClientError(409, 'CONFLICT', 'Version mismatch'));

    const { result } = renderHook(() => usePageAutosave({ page, saveFn, debounceMs: 1000 }));

    act(() => {
      result.current.queueChange({ title: 'Draft' });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(result.current.status).toBe('error');

    await act(async () => {
      result.current.retry();
      await Promise.resolve();
    });
    expect(result.current.status).toBe('conflict');
  });

  it('ignores stale responses after switching pages', async () => {
    const page1 = makePage({ id: 'page-1', title: 'Page 1', version: 1 });
    const page2 = makePage({ id: 'page-2', title: 'Page 2', version: 1 });

    let resolveOld!: (val: { page: PageSummaryDto }) => void;
    const oldPromise = new Promise<{ page: PageSummaryDto }>((resolve) => {
      resolveOld = resolve;
    });
    const saveFn = vi.fn().mockReturnValueOnce(oldPromise);

    const { result, rerender } = renderHook(
      ({ current }) => usePageAutosave({ page: current, saveFn, debounceMs: 1000 }),
      { initialProps: { current: page1 } },
    );

    act(() => {
      result.current.queueChange({ title: 'Page 1 Edited' });
      result.current.flushNow();
    });

    // Switch to page 2 before page 1's save resolves
    rerender({ current: page2 });
    expect(result.current.status).toBe('saved');

    await act(async () => {
      resolveOld({ page: makePage({ id: 'page-1', title: 'Page 1 Edited', version: 2 }) });
      await Promise.resolve();
    });

    expect(result.current.status).toBe('saved');
  });
});
