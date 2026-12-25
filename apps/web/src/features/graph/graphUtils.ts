import type { GraphEdgeDto, GraphNodeDto, PageGraphResponse } from '@tavlo/shared';
import type { ElementDefinition, StylesheetStyle } from 'cytoscape';

export type DirectConnectionDirection = 'Incoming' | 'Outgoing' | 'Incoming & Outgoing';

export interface DirectConnectionItem extends GraphNodeDto {
  direction: DirectConnectionDirection;
}

export interface GroupedGraphConnections {
  center: GraphNodeDto | null;
  directConnections: DirectConnectionItem[];
  secondHopConnections: GraphNodeDto[];
}

export function groupGraphConnections(graph: PageGraphResponse | null): GroupedGraphConnections {
  if (!graph) {
    return { center: null, directConnections: [], secondHopConnections: [] };
  }

  const center =
    graph.nodes.find((n) => n.isCenter) ??
    graph.nodes.find((n) => n.id === graph.centerPageId) ??
    null;

  const outgoingFromCenter = new Set<string>();
  const incomingToCenter = new Set<string>();
  if (center) {
    for (const edge of graph.edges) {
      if (edge.source === center.id) outgoingFromCenter.add(edge.target);
      if (edge.target === center.id) incomingToCenter.add(edge.source);
    }
  }

  const seenDirect = new Set<string>();
  const directConnections: DirectConnectionItem[] = [];
  const seenSecondHop = new Set<string>();
  const secondHopConnections: GraphNodeDto[] = [];

  for (const node of graph.nodes) {
    if (center && node.id === center.id) continue;

    if (node.hop === 1) {
      if (seenDirect.has(node.id)) continue;
      seenDirect.add(node.id);
      const isOut = outgoingFromCenter.has(node.id);
      const isIn = incomingToCenter.has(node.id);
      const direction: DirectConnectionDirection =
        isOut && isIn ? 'Incoming & Outgoing' : isIn ? 'Incoming' : 'Outgoing';
      directConnections.push({ ...node, direction });
    } else if (node.hop === 2 && graph.depth === 2) {
      if (seenSecondHop.has(node.id)) continue;
      seenSecondHop.add(node.id);
      secondHopConnections.push(node);
    }
  }

  return { center, directConnections, secondHopConnections };
}

export function truncateGraphLabel(title: string, maxLength = 22): string {
  const normalized = title.trim() || 'Untitled';
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

export function getDirectNeighborIds(nodeId: string, edges: GraphEdgeDto[]): Set<string> {
  const neighbors = new Set<string>([nodeId]);
  for (const edge of edges) {
    if (edge.source === nodeId) neighbors.add(edge.target);
    if (edge.target === nodeId) neighbors.add(edge.source);
  }
  return neighbors;
}

export function buildCytoscapeElements(graph: PageGraphResponse): ElementDefinition[] {
  const nodes: ElementDefinition[] = graph.nodes.map((node) => ({
    data: {
      id: node.id,
      label: truncateGraphLabel(node.title, 22),
      fullTitle: node.title || 'Untitled',
      hop: node.hop,
      isCenter: node.isCenter,
    },
  }));

  const edges: ElementDefinition[] = graph.edges.map((edge) => ({
    data: {
      id: `${edge.source}->${edge.target}`,
      source: edge.source,
      target: edge.target,
    },
  }));

  return [...nodes, ...edges];
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getCytoscapeStylesheet(): StylesheetStyle[] {
  return [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        'background-color': '#FAF7F2',
        'border-color': '#1C1B19',
        'border-width': 1.5,
        color: '#1C1B19',
        'font-size': 10,
        'font-family': 'Inter, system-ui, -apple-system, sans-serif',
        'text-valign': 'bottom',
        'text-margin-y': 5,
        'text-wrap': 'ellipsis',
        'text-max-width': '92px',
        width: 18,
        height: 18,
      },
    },
    {
      selector: 'node[?isCenter]',
      style: {
        'background-color': '#223A5E',
        'border-color': '#223A5E',
        'border-width': 2.5,
        color: '#223A5E',
        'font-weight': 'bold',
        width: 26,
        height: 26,
      },
    },
    {
      selector: 'node[hop = 2]',
      style: {
        'background-color': '#F3EFE6',
        'border-color': '#8A8378',
        'border-width': 1.2,
        color: '#57534E',
        width: 14,
        height: 14,
      },
    },
    {
      selector: 'edge',
      style: {
        width: 1.2,
        'line-color': '#C8BFA8',
        'target-arrow-color': '#C8BFA8',
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier',
        'arrow-scale': 0.7,
      },
    },
    {
      selector: '.dimmed',
      style: {
        opacity: 0.22,
      },
    },
    {
      selector: '.highlighted',
      style: {
        'border-color': '#223A5E',
        'border-width': 2.2,
        'line-color': '#223A5E',
        'target-arrow-color': '#223A5E',
        opacity: 1,
      },
    },
    {
      selector: '.selected-node',
      style: {
        'background-color': '#EBF0F5',
        'border-color': '#223A5E',
        'border-width': 2.5,
      },
    },
    {
      selector: 'node[?isCenter].selected-node',
      style: {
        'background-color': '#223A5E',
      },
    },
  ];
}
