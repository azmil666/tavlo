import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TrashPage } from './TrashPage';

describe('TrashPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty state when Trash has no pages', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ pages: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(
      <MemoryRouter>
        <TrashPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Trash is empty')).toBeInTheDocument();
  });

  it('lists trashed pages and opens confirmation dialog before permanent delete', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            pages: [
              {
                id: 'p-trash-1',
                parentPageId: null,
                title: 'Old Note',
                deletedAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ pages: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(
      <MemoryRouter>
        <TrashPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Old Note')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete permanently' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete "Old Note" permanently?' });
    expect(dialog).toBeInTheDocument();

    const confirmButtons = screen.getAllByRole('button', { name: 'Delete permanently' });
    await user.click(confirmButtons[confirmButtons.length - 1]!);

    await waitFor(() => {
      expect(screen.getByText('Trash is empty')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
