import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceShellPage } from './WorkspaceShellPage';

describe('WorkspaceShellPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ pages: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  it('renders three zones and toggles desktop side panels independently', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <WorkspaceShellPage />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('Workspace navigation')).toBeInTheDocument();
    expect(screen.getByLabelText('Page context')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Getting Started' })).toBeInTheDocument();

    const collapseLeft = screen.getByRole('button', { name: 'Collapse navigation sidebar' });
    await user.click(collapseLeft);
    expect(screen.queryByLabelText('Workspace navigation')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Page context')).toBeInTheDocument();

    const collapseRight = screen.getByRole('button', { name: 'Collapse context panel' });
    await user.click(collapseRight);
    expect(screen.queryByLabelText('Page context')).not.toBeInTheDocument();
  });
});
