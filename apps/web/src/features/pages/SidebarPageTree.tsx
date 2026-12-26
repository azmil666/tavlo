import type { PageTreeNodeDto } from '@tavlo/shared';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileTextIcon,
  MoreHorizontalIcon,
  PlusIcon,
} from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';

export interface SidebarPageTreeProps {
  pages: PageTreeNodeDto[];
  loading: boolean;
  activePageId?: string;
  onSelectPage: (pageId: string) => void;
  onCreatePage: (parentPageId: string | null) => Promise<void>;
  onRenamePage: (pageId: string, newTitle: string) => Promise<void>;
  onMovePage: (
    pageId: string,
    targetParentPageId: string | null,
    sortOrder: number,
  ) => Promise<void>;
  onDeletePage: (pageId: string) => Promise<void>;
}

interface FlatTreeItem {
  node: PageTreeNodeDto;
  depth: number;
}

function flattenVisibleNodes(
  nodes: PageTreeNodeDto[],
  expandedIds: Set<string>,
  depth = 1,
): FlatTreeItem[] {
  const result: FlatTreeItem[] = [];
  for (const node of nodes) {
    result.push({ node, depth });
    if (node.children.length > 0 && expandedIds.has(node.id)) {
      result.push(...flattenVisibleNodes(node.children, expandedIds, depth + 1));
    }
  }
  return result;
}

function flattenAllOptions(
  nodes: PageTreeNodeDto[],
  depth = 0,
): Array<{ id: string; title: string; depth: number }> {
  const result: Array<{ id: string; title: string; depth: number }> = [];
  for (const node of nodes) {
    result.push({ id: node.id, title: node.title, depth });
    if (node.children.length > 0) {
      result.push(...flattenAllOptions(node.children, depth + 1));
    }
  }
  return result;
}

export function SidebarPageTree({
  pages,
  loading,
  activePageId,
  onSelectPage,
  onCreatePage,
  onRenamePage,
  onMovePage,
  onDeletePage,
}: SidebarPageTreeProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<PageTreeNodeDto | null>(null);
  const [moveParentId, setMoveParentId] = useState<string>('');
  const [moveSubmitting, setMoveSubmitting] = useState(false);

  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const visibleItems = useMemo(() => flattenVisibleNodes(pages, expandedIds), [pages, expandedIds]);
  const allOptions = useMemo(() => flattenAllOptions(pages), [pages]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const focusNode = (id: string) => {
    itemRefs.current.get(id)?.focus();
  };

  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>, item: FlatTreeItem) => {
    if (renamingId === item.node.id) return;

    const currentIndex = visibleItems.findIndex((v) => v.node.id === item.node.id);
    if (currentIndex === -1) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = visibleItems[currentIndex + 1];
      if (next) focusNode(next.node.id);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = visibleItems[currentIndex - 1];
      if (prev) focusNode(prev.node.id);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (item.node.children.length > 0) {
        if (!expandedIds.has(item.node.id)) {
          setExpandedIds((prev) => new Set(prev).add(item.node.id));
        } else if (item.node.children[0]) {
          focusNode(item.node.children[0].id);
        }
      }
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (expandedIds.has(item.node.id) && item.node.children.length > 0) {
        toggleExpand(item.node.id);
      } else if (item.node.parentPageId) {
        focusNode(item.node.parentPageId);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      onSelectPage(item.node.id);
    }
  };

  const startRename = (node: PageTreeNodeDto) => {
    setOpenMenuId(null);
    setRenamingId(node.id);
    setRenameValue(node.title);
  };

  const commitRename = async (pageId: string) => {
    const trimmed = renameValue.trim();
    setRenamingId(null);
    if (!trimmed) return;
    await onRenamePage(pageId, trimmed);
  };

  const openMoveDialog = (node: PageTreeNodeDto) => {
    setOpenMenuId(null);
    setMoveTarget(node);
    setMoveParentId(node.parentPageId ?? '');
  };

  const handleConfirmMove = async () => {
    if (!moveTarget) return;
    setMoveSubmitting(true);
    try {
      const targetParent = moveParentId === '' ? null : moveParentId;
      await onMovePage(moveTarget.id, targetParent, 0);
      if (targetParent) {
        setExpandedIds((prev) => new Set(prev).add(targetParent));
      }
      setMoveTarget(null);
    } finally {
      setMoveSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div role="status" className="space-y-2" aria-label="Loading pages">
        <Skeleton className="h-7 w-full" />
        <Skeleton className="h-7 w-5/6" />
        <Skeleton className="h-7 w-4/5" />
      </div>
    );
  }

  return (
    <section aria-label="Pages" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
          Pages
        </h2>
        <button
          type="button"
          onClick={() => void onCreatePage(null)}
          aria-label="New page"
          title="New page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
        >
          <PlusIcon className="h-4 w-4" />
        </button>
      </div>

      {pages.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-elevated p-3 text-xs text-ink-secondary">
          <p>No pages yet.</p>
          <button
            type="button"
            onClick={() => void onCreatePage(null)}
            className="mt-2 font-medium text-indigo hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            + Create your first page
          </button>
        </div>
      ) : (
        <div role="tree" aria-label="Workspace pages" className="space-y-0.5">
          {visibleItems.map((item) => {
            const { node, depth } = item;
            const hasChildren = node.children.length > 0;
            const isExpanded = expandedIds.has(node.id);
            const isActive = node.id === activePageId;

            return (
              <div key={node.id} className="relative">
                <div
                  ref={(el) => {
                    if (el) itemRefs.current.set(node.id, el);
                    else itemRefs.current.delete(node.id);
                  }}
                  role="treeitem"
                  aria-level={depth}
                  aria-expanded={hasChildren ? isExpanded : undefined}
                  aria-selected={isActive}
                  tabIndex={0}
                  onKeyDown={(e) => handleTreeKeyDown(e, item)}
                  style={{ paddingLeft: `${(depth - 1) * 14 + 6}px` }}
                  className={`group flex min-h-8 items-center justify-between gap-1 rounded-xl pr-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
                    isActive
                      ? 'bg-tint-indigo font-semibold text-indigo shadow-2xs'
                      : 'text-ink hover:bg-elevated/90'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1">
                    {hasChildren ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(node.id);
                        }}
                        aria-label={isExpanded ? `Collapse ${node.title}` : `Expand ${node.title}`}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-ink-secondary hover:bg-surface hover:text-ink"
                      >
                        {isExpanded ? (
                          <ChevronDownIcon className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRightIcon className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-ink-muted">
                        <FileTextIcon className="h-3.5 w-3.5" />
                      </span>
                    )}

                    {renamingId === node.id ? (
                      <input
                        aria-label={`Rename ${node.title}`}
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => void commitRename(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void commitRename(node.id);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setRenamingId(null);
                          }
                        }}
                        className="min-w-0 flex-1 rounded border border-border-strong bg-elevated px-1.5 py-0.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-indigo"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectPage(node.id)}
                        className="min-w-0 flex-1 truncate py-1 text-left"
                      >
                        {node.title}
                      </button>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedIds((prev) => new Set(prev).add(node.id));
                        void onCreatePage(node.id);
                      }}
                      aria-label={`Add child page to ${node.title}`}
                      title="Add child page"
                      className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-secondary opacity-0 transition-opacity hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId((prev) => (prev === node.id ? null : node.id));
                      }}
                      aria-label={`Actions for ${node.title}`}
                      aria-expanded={openMenuId === node.id}
                      className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-secondary opacity-0 transition-opacity hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <MoreHorizontalIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {openMenuId === node.id ? (
                  <div
                    role="menu"
                    aria-label={`Page menu for ${node.title}`}
                    className="absolute right-1 z-20 mt-1 w-44 rounded-md border border-hairline bg-elevated py-1 text-xs shadow-sm"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => startRename(node)}
                      className="block w-full px-3 py-1.5 text-left text-ink hover:bg-surface"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openMoveDialog(node)}
                      className="block w-full px-3 py-1.5 text-left text-ink hover:bg-surface"
                    >
                      Move to…
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        void onDeletePage(node.id);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-vermilion-text hover:bg-tint-vermilion"
                    >
                      Move to Trash
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={moveTarget !== null}
        onClose={() => setMoveTarget(null)}
        title={moveTarget ? `Move "${moveTarget.title}"` : 'Move page'}
        description="Choose a new parent location in your workspace."
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="move-parent-select" className="text-sm font-medium text-ink">
              Destination parent
            </label>
            <select
              id="move-parent-select"
              value={moveParentId}
              onChange={(e) => setMoveParentId(e.target.value)}
              className="min-h-10 w-full rounded-md border border-border-strong bg-elevated px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-indigo"
            >
              <option value="">Workspace Root</option>
              {allOptions
                .filter((opt) => opt.id !== moveTarget?.id)
                .map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {'— '.repeat(opt.depth)}
                    {opt.title}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMoveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={moveSubmitting}
              onClick={() => void handleConfirmMove()}
            >
              Move page
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}
