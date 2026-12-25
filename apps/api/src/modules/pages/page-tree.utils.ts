import type { PageTreeNodeDto } from '@tavlo/shared';

export const MAX_PAGE_DEPTH = 10;

export interface TreeSourcePage {
  id: string;
  parentPageId: string | null;
  sortOrder: number;
  title: string;
  isArchived: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function buildPageTree(pages: TreeSourcePage[]): PageTreeNodeDto[] {
  const activePages = pages.filter((p) => p.deletedAt === null);
  const nodeMap = new Map<string, PageTreeNodeDto>();

  const sorted = [...activePages].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    const createdDiff = a.createdAt.getTime() - b.createdAt.getTime();
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });

  for (const page of sorted) {
    nodeMap.set(page.id, {
      id: page.id,
      parentPageId: page.parentPageId,
      sortOrder: page.sortOrder,
      title: page.title,
      isArchived: page.isArchived,
      updatedAt: page.updatedAt.toISOString(),
      children: [],
    });
  }

  const roots: PageTreeNodeDto[] = [];
  for (const page of sorted) {
    const node = nodeMap.get(page.id)!;
    if (page.parentPageId && nodeMap.has(page.parentPageId)) {
      nodeMap.get(page.parentPageId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export function buildChildrenMap<T extends { id: string; parentPageId: string | null }>(
  pages: T[],
): Map<string, string[]> {
  const childrenMap = new Map<string, string[]>();
  for (const page of pages) {
    if (page.parentPageId) {
      const list = childrenMap.get(page.parentPageId) ?? [];
      list.push(page.id);
      childrenMap.set(page.parentPageId, list);
    }
  }
  return childrenMap;
}

export function collectDescendantIds(childrenMap: Map<string, string[]>, rootId: string): string[] {
  const descendants: string[] = [];
  const queue: string[] = [...(childrenMap.get(rootId) ?? [])];
  const visited = new Set<string>([rootId]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    descendants.push(current);

    const children = childrenMap.get(current);
    if (children) {
      for (const childId of children) {
        if (!visited.has(childId)) {
          queue.push(childId);
        }
      }
    }
  }

  return descendants;
}

export function wouldCreateCycle<T extends { id: string; parentPageId: string | null }>(
  pagesById: Map<string, T>,
  pageId: string,
  targetParentPageId: string | null,
): boolean {
  if (!targetParentPageId) return false;
  if (targetParentPageId === pageId) return true;

  let currentId: string | null = targetParentPageId;
  const visited = new Set<string>();

  while (currentId) {
    if (currentId === pageId) return true;
    if (visited.has(currentId)) break;
    visited.add(currentId);
    const current = pagesById.get(currentId);
    currentId = current?.parentPageId ?? null;
  }

  return false;
}

export function getPageDepth<T extends { id: string; parentPageId: string | null }>(
  pagesById: Map<string, T>,
  pageId: string,
): number {
  let depth = 0;
  let currentId: string | null = pageId;
  const visited = new Set<string>();

  while (currentId) {
    if (visited.has(currentId)) break;
    visited.add(currentId);
    const node = pagesById.get(currentId);
    if (!node) break;
    depth += 1;
    currentId = node.parentPageId;
  }

  return depth;
}

export function getSubtreeHeight(childrenMap: Map<string, string[]>, pageId: string): number {
  const visited = new Set<string>();

  const dfs = (id: string): number => {
    if (visited.has(id)) return 0;
    visited.add(id);
    const children = childrenMap.get(id) ?? [];
    if (children.length === 0) return 1;
    let maxChildHeight = 0;
    for (const childId of children) {
      const h = dfs(childId);
      if (h > maxChildHeight) maxChildHeight = h;
    }
    return 1 + maxChildHeight;
  };

  return dfs(pageId);
}

export function validateMoveDepth<T extends { id: string; parentPageId: string | null }>(
  pagesById: Map<string, T>,
  childrenMap: Map<string, string[]>,
  pageId: string,
  targetParentPageId: string | null,
  maxDepth = MAX_PAGE_DEPTH,
): { valid: boolean; resultingMaxDepth: number } {
  const parentDepth = targetParentPageId ? getPageDepth(pagesById, targetParentPageId) : 0;
  const subtreeHeight = getSubtreeHeight(childrenMap, pageId);
  const resultingMaxDepth = parentDepth + subtreeHeight;
  return {
    valid: resultingMaxDepth <= maxDepth,
    resultingMaxDepth,
  };
}
