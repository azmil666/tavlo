import type { PageTreeNodeDto } from '@tavlo/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SidebarPageTree } from './SidebarPageTree';

const sampleTree: PageTreeNodeDto[] = [
  {
    id: 'p1',
    parentPageId: null,
    sortOrder: 0,
    title: 'Root One',
    isArchived: false,
    updatedAt: '2026-01-01T00:00:00.000Z',
    children: [
      {
        id: 'p2',
        parentPageId: 'p1',
        sortOrder: 0,
        title: 'Child One',
        isArchived: false,
        updatedAt: '2026-01-01T00:00:00.000Z',
        children: [],
      },
    ],
  },
];

describe('SidebarPageTree', () => {
  it('supports keyboard expand/collapse and arrow navigation', async () => {
    const user = userEvent.setup();
    const onSelectPage = vi.fn();

    render(
      <SidebarPageTree
        pages={sampleTree}
        loading={false}
        onSelectPage={onSelectPage}
        onCreatePage={vi.fn()}
        onRenamePage={vi.fn()}
        onMovePage={vi.fn()}
        onDeletePage={vi.fn()}
      />,
    );

    const rootItem = screen.getByRole('treeitem', { name: /Root One/ });
    rootItem.focus();
    expect(screen.queryByRole('treeitem', { name: /Child One/ })).not.toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    const childItem = screen.getByRole('treeitem', { name: /Child One/ });
    expect(childItem).toBeInTheDocument();

    await user.keyboard('{ArrowDown}');
    expect(childItem).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onSelectPage).toHaveBeenCalledWith('p2');
  });
});
