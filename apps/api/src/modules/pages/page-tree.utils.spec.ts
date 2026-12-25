import {
  MAX_PAGE_DEPTH,
  buildChildrenMap,
  buildPageTree,
  collectDescendantIds,
  getPageDepth,
  getSubtreeHeight,
  validateMoveDepth,
  wouldCreateCycle,
} from './page-tree.utils';

describe('page-tree.utils', () => {
  const mkNode = (id: string, parentPageId: string | null, sortOrder = 0) => ({
    id,
    parentPageId,
    sortOrder,
    title: `Page ${id}`,
    isArchived: false,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  });

  it('detects self-cycles and descendant cycles while allowing valid moves', () => {
    const nodes = [mkNode('a', null), mkNode('b', 'a'), mkNode('c', 'b'), mkNode('d', null)];
    const map = new Map(nodes.map((n) => [n.id, n]));

    expect(wouldCreateCycle(map, 'a', 'a')).toBe(true);
    expect(wouldCreateCycle(map, 'a', 'b')).toBe(true);
    expect(wouldCreateCycle(map, 'a', 'c')).toBe(true);
    expect(wouldCreateCycle(map, 'a', 'd')).toBe(false);
    expect(wouldCreateCycle(map, 'c', null)).toBe(false);
  });

  it('computes depth (root = 1) and validates entire moved subtree against MAX_PAGE_DEPTH (10)', () => {
    // Chain of 8 nodes: n1 -> n2 -> ... -> n8 (depth 8)
    const chain = Array.from({ length: 8 }, (_, idx) =>
      mkNode(`n${idx + 1}`, idx === 0 ? null : `n${idx}`),
    );
    // Subtree of height 3: s1 -> s2 -> s3
    const subtree = [mkNode('s1', null), mkNode('s2', 's1'), mkNode('s3', 's2')];
    const all = [...chain, ...subtree];
    const map = new Map(all.map((n) => [n.id, n]));
    const childrenMap = buildChildrenMap(all);

    expect(getPageDepth(map, 'n1')).toBe(1);
    expect(getPageDepth(map, 'n8')).toBe(8);
    expect(getSubtreeHeight(childrenMap, 's1')).toBe(3);

    // Moving s1 (height 3) under n7 (depth 7) => 7 + 3 = 10 (allowed)
    expect(validateMoveDepth(map, childrenMap, 's1', 'n7', MAX_PAGE_DEPTH)).toEqual({
      valid: true,
      resultingMaxDepth: 10,
    });

    // Moving s1 (height 3) under n8 (depth 8) => 8 + 3 = 11 (rejected)
    expect(validateMoveDepth(map, childrenMap, 's1', 'n8', MAX_PAGE_DEPTH)).toEqual({
      valid: false,
      resultingMaxDepth: 11,
    });
  });

  it('builds a sorted hierarchical tree excluding deleted pages and collects descendants', () => {
    const pages = [
      mkNode('root-2', null, 1),
      mkNode('root-1', null, 0),
      mkNode('child-1', 'root-1', 0),
      mkNode('grandchild-1', 'child-1', 0),
      { ...mkNode('trashed', 'root-1', 1), deletedAt: new Date() },
    ];

    const tree = buildPageTree(pages);
    expect(tree.map((n) => n.id)).toEqual(['root-1', 'root-2']);
    expect(tree[0]!.children.map((n) => n.id)).toEqual(['child-1']);
    expect(tree[0]!.children[0]!.children.map((n) => n.id)).toEqual(['grandchild-1']);

    const childrenMap = buildChildrenMap(pages);
    expect(collectDescendantIds(childrenMap, 'root-1')).toEqual([
      'child-1',
      'trashed',
      'grandchild-1',
    ]);
  });
});
