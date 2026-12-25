import { MAX_GRAPH_NODES, buildLocalGraph, type GraphLinkRecord } from './page-graph.utils';

function makePage(id: string, title = `Page ${id}`, updatedAt = new Date('2026-01-01T00:00:00Z')) {
  return { id, title, updatedAt };
}

function makeLink(
  source: ReturnType<typeof makePage>,
  target: ReturnType<typeof makePage>,
): GraphLinkRecord {
  return {
    sourcePageId: source.id,
    targetPageId: target.id,
    sourcePage: source,
    targetPage: target,
  };
}

describe('buildLocalGraph', () => {
  it('builds depth 1 neighborhood preserving incoming and outgoing edge directions', () => {
    const center = makePage('p0', 'Center');
    const out1 = makePage('p1', 'Outgoing');
    const in1 = makePage('p2', 'Incoming');
    const hop2 = makePage('p3', 'Two Hop');

    const result = buildLocalGraph(center, 1, [
      makeLink(center, out1),
      makeLink(in1, center),
      makeLink(out1, hop2),
    ]);

    expect(result.centerPageId).toBe('p0');
    expect(result.depth).toBe(1);
    expect(result.truncated).toBe(false);
    expect(result.nodes).toEqual([
      { id: 'p0', title: 'Center', isCenter: true, hop: 0 },
      { id: 'p2', title: 'Incoming', isCenter: false, hop: 1 },
      { id: 'p1', title: 'Outgoing', isCenter: false, hop: 1 },
    ]);
    expect(result.edges).toEqual([
      { source: 'p0', target: 'p1' },
      { source: 'p2', target: 'p0' },
    ]);
  });

  it('builds depth 2 neighborhood, handles cycles, deduplicates edges, and excludes hop 3', () => {
    const p0 = makePage('p0', 'Center');
    const p1 = makePage('p1', 'Hop 1');
    const p2 = makePage('p2', 'Hop 2');
    const p3 = makePage('p3', 'Hop 3');

    const links = [
      makeLink(p0, p1),
      makeLink(p0, p1), // duplicate edge
      makeLink(p1, p2),
      makeLink(p2, p0), // cycle back to center (actually makes p2 hop 1 directly too!)
      makeLink(p2, p3), // p3 is hop 2 via p2 if p2->p0 is present, wait: test pure hop 3:
    ];

    const p4 = makePage('p4', 'Pure Hop 2');
    const p5 = makePage('p5', 'Pure Hop 3');
    links.push(makeLink(p1, p4), makeLink(p4, p5));

    const result = buildLocalGraph(p0, 2, links);
    const ids = result.nodes.map((n) => n.id);
    expect(ids).toContain('p0');
    expect(ids).toContain('p1');
    expect(ids).toContain('p4');
    expect(ids).not.toContain('p5');
    expect(result.edges.filter((e) => e.source === 'p0' && e.target === 'p1')).toHaveLength(1);
  });

  it('enforces 100-node cap with deterministic truncation prioritizing hop 1 then highest degree', () => {
    const center = makePage('center', 'Center');
    const hop1A = makePage('h1-a', 'Hop1 A', new Date('2026-01-02T00:00:00Z'));
    const hop1B = makePage('h1-b', 'Hop1 B', new Date('2026-01-02T00:00:00Z'));
    const links: GraphLinkRecord[] = [makeLink(center, hop1A), makeLink(center, hop1B)];

    // Add 120 hop-2 nodes; give h2-hub extra edges so it has highest degree
    const hop2Nodes = Array.from({ length: 120 }, (_, i) =>
      makePage(`h2-${String(i).padStart(3, '0')}`, `Hop2 ${i}`),
    );
    for (const node of hop2Nodes) {
      links.push(makeLink(hop1A, node));
    }
    // Give h2-119 extra connections so degree = 2 > 1
    links.push(makeLink(hop1B, hop2Nodes[119]!));

    const result = buildLocalGraph(center, 2, links);
    expect(result.truncated).toBe(true);
    expect(result.nodes).toHaveLength(MAX_GRAPH_NODES);
    expect(result.nodes[0]).toEqual({ id: 'center', title: 'Center', isCenter: true, hop: 0 });

    const keptIds = new Set(result.nodes.map((n) => n.id));
    expect(keptIds.has('h1-a')).toBe(true);
    expect(keptIds.has('h1-b')).toBe(true);
    expect(keptIds.has('h2-119')).toBe(true);

    // Deterministic across repeated runs
    const secondRun = buildLocalGraph(center, 2, links);
    expect(secondRun).toEqual(result);
  });
});
