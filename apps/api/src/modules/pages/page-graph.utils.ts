import type { GraphEdgeDto, GraphNodeDto, PageGraphResponse } from '@tavlo/shared';

export const MAX_GRAPH_NODES = 100;

export interface GraphPageRecord {
  id: string;
  title: string;
  updatedAt: Date;
}

export interface GraphLinkRecord {
  sourcePageId: string;
  targetPageId: string;
  sourcePage: GraphPageRecord;
  targetPage: GraphPageRecord;
}

/**
 * Builds a bounded, deterministic 1-hop or 2-hop local knowledge graph around a center page.
 *
 * Selection order when truncating above MAX_GRAPH_NODES (100):
 * 1. Center node (hop 0) is always retained.
 * 2. Hop distance ascending (Hop-1 neighbors before Hop-2 neighbors).
 * 3. Subgraph degree descending (highest-degree neighbors first).
 * 4. Page updatedAt descending (most recently updated first).
 * 5. Page ID ascending (deterministic tie-breaker).
 */
export function buildLocalGraph(
  center: { id: string; title: string },
  depth: 1 | 2,
  links: GraphLinkRecord[],
  maxNodes = MAX_GRAPH_NODES,
): PageGraphResponse {
  const pageById = new Map<string, { id: string; title: string; updatedAtMs: number }>();
  pageById.set(center.id, {
    id: center.id,
    title: center.title,
    updatedAtMs: Number.MAX_SAFE_INTEGER,
  });

  const undirectedAdj = new Map<string, Set<string>>();
  const directedEdges = new Map<string, GraphEdgeDto>();

  const ensureAdj = (id: string): Set<string> => {
    let set = undirectedAdj.get(id);
    if (!set) {
      set = new Set<string>();
      undirectedAdj.set(id, set);
    }
    return set;
  };

  for (const link of links) {
    pageById.set(link.sourcePage.id, {
      id: link.sourcePage.id,
      title: link.sourcePage.title,
      updatedAtMs: link.sourcePage.updatedAt.getTime(),
    });
    pageById.set(link.targetPage.id, {
      id: link.targetPage.id,
      title: link.targetPage.title,
      updatedAtMs: link.targetPage.updatedAt.getTime(),
    });

    ensureAdj(link.sourcePageId).add(link.targetPageId);
    ensureAdj(link.targetPageId).add(link.sourcePageId);

    const edgeKey = `${link.sourcePageId}->${link.targetPageId}`;
    if (!directedEdges.has(edgeKey)) {
      directedEdges.set(edgeKey, {
        source: link.sourcePageId,
        target: link.targetPageId,
      });
    }
  }

  // BFS traversal up to `depth` (1 or 2), preventing cycles via `hopById`
  const hopById = new Map<string, 0 | 1 | 2>([[center.id, 0]]);
  const queue: Array<{ id: string; hop: 0 | 1 | 2 }> = [{ id: center.id, hop: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.hop >= depth) continue;

    const nextHop = (current.hop + 1) as 1 | 2;
    const neighbors = undirectedAdj.get(current.id);
    if (!neighbors) continue;

    for (const neighborId of neighbors) {
      if (!hopById.has(neighborId)) {
        hopById.set(neighborId, nextHop);
        queue.push({ id: neighborId, hop: nextHop });
      }
    }
  }

  // Compute degree within the discovered BFS neighborhood
  const degreeById = new Map<string, number>();
  for (const edge of directedEdges.values()) {
    if (hopById.has(edge.source) && hopById.has(edge.target)) {
      degreeById.set(edge.source, (degreeById.get(edge.source) ?? 0) + 1);
      degreeById.set(edge.target, (degreeById.get(edge.target) ?? 0) + 1);
    }
  }

  const nonCenterNodes = Array.from(hopById.entries())
    .filter(([id]) => id !== center.id)
    .map(([id, hop]) => {
      const info = pageById.get(id)!;
      return {
        id,
        title: info.title,
        hop,
        degree: degreeById.get(id) ?? 0,
        updatedAtMs: info.updatedAtMs,
      };
    });

  nonCenterNodes.sort((a, b) => {
    if (a.hop !== b.hop) return a.hop - b.hop;
    if (a.degree !== b.degree) return b.degree - a.degree;
    if (a.updatedAtMs !== b.updatedAtMs) return b.updatedAtMs - a.updatedAtMs;
    return a.id.localeCompare(b.id);
  });

  const effectiveLimit = Math.max(1, maxNodes);
  const truncated = 1 + nonCenterNodes.length > effectiveLimit;
  const keptNonCenter = nonCenterNodes.slice(0, effectiveLimit - 1);

  const keptIds = new Set<string>([center.id, ...keptNonCenter.map((n) => n.id)]);

  const nodes: GraphNodeDto[] = [
    {
      id: center.id,
      title: center.title,
      isCenter: true,
      hop: 0,
    },
    ...keptNonCenter
      .sort((a, b) => {
        if (a.hop !== b.hop) return a.hop - b.hop;
        const titleCmp = a.title.localeCompare(b.title);
        if (titleCmp !== 0) return titleCmp;
        return a.id.localeCompare(b.id);
      })
      .map((n) => ({
        id: n.id,
        title: n.title,
        isCenter: false,
        hop: n.hop,
      })),
  ];

  const edges: GraphEdgeDto[] = Array.from(directedEdges.values())
    .filter((e) => keptIds.has(e.source) && keptIds.has(e.target))
    .sort((a, b) => {
      const srcCmp = a.source.localeCompare(b.source);
      if (srcCmp !== 0) return srcCmp;
      return a.target.localeCompare(b.target);
    });

  return {
    centerPageId: center.id,
    depth,
    truncated,
    nodes,
    edges,
  };
}
