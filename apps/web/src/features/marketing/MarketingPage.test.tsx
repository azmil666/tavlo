import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MarketingPage } from './MarketingPage';

describe('MarketingPage', () => {
  it('renders the hero headline, four pillars, and working Pause motion toggle', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <MemoryRouter>
        <MarketingPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Tavlo — Your ideas, connected.' }),
    ).toBeInTheDocument();

    for (const pillar of ['Writing', 'Organising', 'Connecting', 'Discovering']) {
      expect(screen.getByRole('heading', { level: 3, name: pillar })).toBeInTheDocument();
    }

    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute('data-motion', 'active');

    const pauseBtn = screen.getByRole('button', { name: 'Pause motion' });
    expect(pauseBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(pauseBtn);
    expect(root).toHaveAttribute('data-motion', 'paused');
    const resumeBtn = screen.getByRole('button', { name: 'Resume motion' });
    expect(resumeBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
