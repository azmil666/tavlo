import type { SearchResultDto } from '@tavlo/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { SearchResultItem } from './SearchResultItem';

const BASE_RESULT: SearchResultDto = {
  id: 'page-123',
  title: 'Japanese Editorial Typography',
  snippet:
    'Warm ivory paper with <script>alert(1)</script> <img src=x> <mark>fake</mark> and \u0001serif\u0002 headings.',
  rank: 0.75,
  updatedAt: '2026-12-25T12:00:00.000Z',
  tags: [
    { id: 't1', name: 'Design' },
    { id: 't2', name: 'Typography' },
  ],
};

describe('SearchResultItem', () => {
  it('renders title, date, tags, and safely highlighted snippet without HTML injection', () => {
    const { container } = render(
      <MemoryRouter>
        <SearchResultItem result={BASE_RESULT} href="/app/pages/page-123" />
      </MemoryRouter>,
    );

    expect(screen.getByText('Japanese Editorial Typography')).toBeInTheDocument();
    expect(screen.getByText('Design')).toBeInTheDocument();
    expect(screen.getByText('Typography')).toBeInTheDocument();
    expect(screen.getByText('Dec 25, 2026')).toBeInTheDocument();

    // Only the PostgreSQL-delimited token becomes a <mark> element
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveTextContent('serif');

    // Script and img tags are rendered strictly as text, never DOM nodes
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(screen.getByText(/<img src=x> <mark>fake<\/mark>/)).toBeInTheDocument();
  });

  it('supports button click interaction and accessible option state', () => {
    const onSelect = vi.fn();

    render(
      <SearchResultItem
        result={{ ...BASE_RESULT, snippet: '', tags: [] }}
        onSelect={onSelect}
        isActive
        compact
        role="option"
        id="search-opt-1"
      />,
    );

    const option = screen.getByRole('option', { name: /Japanese Editorial Typography/i });
    expect(option).toHaveAttribute('aria-selected', 'true');
    expect(option).toHaveAttribute('id', 'search-opt-1');

    fireEvent.click(option);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'page-123' }));
  });

  it('renders link navigation target when href is provided', () => {
    render(
      <MemoryRouter>
        <SearchResultItem result={BASE_RESULT} href="/app/pages/page-123" />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: /Japanese Editorial Typography/i });
    expect(link).toHaveAttribute('href', '/app/pages/page-123');
  });
});
