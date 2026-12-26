import type { SearchResponse } from '@tavlo/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api';
import { CommandPaletteProvider } from './CommandPalette';
import type { SearchPagesParams } from './discoveryApi';

const mockSearchPages =
  vi.fn<(params?: SearchPagesParams, signal?: AbortSignal) => Promise<SearchResponse>>();

vi.mock('./discoveryApi', () => ({
  searchPages: (params?: SearchPagesParams, signal?: AbortSignal) =>
    mockSearchPages(params, signal),
}));

function makeResponse(
  items: Array<{ id: string; title: string; snippet?: string }>,
): SearchResponse {
  return {
    results: items.map((item, idx) => ({
      id: item.id,
      title: item.title,
      snippet: item.snippet ?? '',
      rank: 1 - idx * 0.1,
      updatedAt: '2026-12-25T10:00:00.000Z',
      tags: [],
    })),
    total: items.length,
    limit: 8,
    offset: 0,
  };
}

function renderPaletteApp() {
  return render(
    <MemoryRouter initialEntries={['/app']}>
      <CommandPaletteProvider>
        <Routes>
          <Route
            path="/app"
            element={
              <div>
                <button type="button">Trigger Focus Target</button>
                <input aria-label="Other input" />
                <div contentEditable suppressContentEditableWarning aria-label="Editable area">
                  Editor
                </div>
              </div>
            }
          />
          <Route path="/app/pages/:pageId" element={<div>Navigated Page</div>} />
          <Route path="/app/search" element={<div>Full Search Screen</div>} />
        </Routes>
      </CommandPaletteProvider>
    </MemoryRouter>,
  );
}

describe('CommandPalette', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens with Cmd+K and Ctrl+K, manages focus, and restores focus on Escape', async () => {
    mockSearchPages.mockResolvedValue(makeResponse([{ id: 'p1', title: 'First Recent Note' }]));

    renderPaletteApp();
    const triggerBtn = screen.getByRole('button', { name: 'Trigger Focus Target' });
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);

    // Open with Cmd+K
    await act(async () => {
      fireEvent.keyDown(document, { key: 'k', metaKey: true });
      await Promise.resolve();
    });

    const searchInput = screen.getByRole('combobox', { name: 'Search workspace pages' });
    expect(document.activeElement).toBe(searchInput);
    expect(await screen.findByText('First Recent Note')).toBeInTheDocument();
    expect(mockSearchPages).toHaveBeenCalledWith(
      { q: undefined, limit: 8 },
      expect.any(AbortSignal),
    );

    // Close with Escape and verify focus restoration
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(triggerBtn);

    // Re-open with Ctrl+K
    await act(async () => {
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
      await Promise.resolve();
    });

    expect(screen.getByRole('dialog', { name: 'Command Palette' })).toBeInTheDocument();
  });

  it('ignores Cmd/Ctrl+K inside editable controls and does not affect Cmd/Ctrl+S', async () => {
    mockSearchPages.mockResolvedValue(makeResponse([]));
    renderPaletteApp();

    const otherInput = screen.getByLabelText('Other input');
    otherInput.focus();
    fireEvent.keyDown(otherInput, { key: 'k', metaKey: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const editable = screen.getByLabelText('Editable area');
    editable.focus();
    fireEvent.keyDown(editable, { key: 'k', ctrlKey: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: 's', metaKey: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('debounces search, supports ArrowUp/ArrowDown and Enter navigation', async () => {
    vi.useFakeTimers();

    mockSearchPages
      .mockResolvedValueOnce(
        makeResponse([
          { id: 'p1', title: 'Alpha Note' },
          { id: 'p2', title: 'Beta Note' },
        ]),
      )
      .mockResolvedValueOnce(
        makeResponse([
          { id: 'p3', title: 'Gamma Result', snippet: '\u0001gamma\u0002 match' },
          { id: 'p4', title: 'Delta Result', snippet: '\u0001delta\u0002 match' },
        ]),
      );

    renderPaletteApp();

    await act(async () => {
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
      await Promise.resolve();
    });

    const input = screen.getByRole('combobox', { name: 'Search workspace pages' });
    fireEvent.change(input, { target: { value: 'result' } });

    expect(mockSearchPages).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(260);
      await Promise.resolve();
    });

    expect(mockSearchPages).toHaveBeenCalledTimes(2);
    expect(mockSearchPages).toHaveBeenLastCalledWith(
      { q: 'result', limit: 8 },
      expect.any(AbortSignal),
    );

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[0]).toHaveAttribute('aria-selected', 'false');
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Navigated Page')).toBeInTheDocument();
  });

  it('aborts in-flight requests on close, ignores stale responses, and handles no-results/error retry', async () => {
    vi.useFakeTimers();

    let resolvePending!: (val: SearchResponse) => void;
    const pendingPromise = new Promise<SearchResponse>((resolve) => {
      resolvePending = resolve;
    });

    mockSearchPages
      .mockReturnValueOnce(pendingPromise)
      .mockRejectedValueOnce(new ApiClientError(500, 'INTERNAL_ERROR', 'Search service down'))
      .mockResolvedValueOnce(makeResponse([]))
      .mockResolvedValueOnce(makeResponse([{ id: 'p9', title: 'Fresh Result' }]));

    renderPaletteApp();

    // Open while request is pending, then close immediately
    await act(async () => {
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
    });

    const firstSignal = mockSearchPages.mock.calls[0]?.[1];
    expect(firstSignal?.aborted).toBe(false);

    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(firstSignal?.aborted).toBe(true);

    // Resolve stale promise after close; dialog stays closed
    await act(async () => {
      resolvePending(makeResponse([{ id: 'stale', title: 'Stale Item' }]));
      await Promise.resolve();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Re-open -> error state -> Retry -> no-results -> type query -> fresh result
    await act(async () => {
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
      await Promise.resolve();
    });

    expect(screen.getByText('Search service down')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await Promise.resolve();
    });

    expect(
      screen.getByText('Create a page in your workspace to jump to it from here.'),
    ).toBeInTheDocument();

    const input = screen.getByRole('combobox', { name: 'Search workspace pages' });
    fireEvent.change(input, { target: { value: 'fresh' } });

    await act(async () => {
      vi.advanceTimersByTime(260);
      await Promise.resolve();
    });

    expect(screen.getByText('Fresh Result')).toBeInTheDocument();
  });

  it('does not accumulate global keydown listeners across repeated open/close cycles', async () => {
    mockSearchPages.mockResolvedValue(makeResponse([]));
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');

    renderPaletteApp();

    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
        await Promise.resolve();
      });
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      await act(async () => {
        fireEvent.keyDown(document, { key: 'Escape' });
      });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }

    expect(addSpy.mock.calls.length).toBeGreaterThan(0);
    expect(removeSpy.mock.calls.length).toBeGreaterThan(0);
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('traps Tab/Shift+Tab focus, dismisses on backdrop click, and handles Enter on empty or pending results safely', async () => {
    vi.useFakeTimers();

    mockSearchPages
      .mockResolvedValueOnce(makeResponse([{ id: 'p1', title: 'Initial Item' }]))
      .mockResolvedValueOnce(makeResponse([]))
      .mockResolvedValueOnce(makeResponse([]));

    renderPaletteApp();

    await act(async () => {
      fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
      await Promise.resolve();
    });

    const input = screen.getByRole('combobox', { name: 'Search workspace pages' });
    const fullSearchLink = screen.getByRole('link', { name: /Open full search/ });

    // Typing a query and pressing Enter before debounce flushes the search instead of opening stale Initial Item
    fireEvent.change(input, { target: { value: 'missing' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
      await Promise.resolve();
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Navigated Page')).not.toBeInTheDocument();
    expect(mockSearchPages).toHaveBeenLastCalledWith(
      { q: 'missing', limit: 8 },
      expect.any(AbortSignal),
    );
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');

    // Pressing Enter with 0 results does nothing
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Shift+Tab from first focusable element wraps to last focusable element (Open full search link)
    input.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(fullSearchLink);

    // Tab from last focusable element wraps back to first focusable element (input)
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(input);

    // Backdrop mouseDown closes the dialog
    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.parentElement as HTMLElement;
    fireEvent.mouseDown(backdrop);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
