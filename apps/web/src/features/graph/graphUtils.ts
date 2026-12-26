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
        'background-color': '#FFFFFF',
        'border-color': '#1E8247',
        'border-width': 2,
        color: '#131C16',
        'font-size': 10,
        'font-family': 'Plus Jakarta Sans, Inter, system-ui, -apple-system, sans-serif',
        'text-valign': 'bottom',
        'text-margin-y': 6,
        'text-wrap': 'ellipsis',
        'text-max-width': '96px',
        width: 20,
        height: 20,
      },
    },
    {
      selector: 'node[?isCenter]',
      style: {
        'background-color': '#1677D2',
        'border-color': '#1161AE',
        'border-width': 3,
        color: '#1677D2',
        'font-weight': 'bold',
        width: 28,
        height: 28,
      },
    },
    {
      selector: 'node[hop = 2]',
      style: {
        'background-color': '#EAF1F7',
        'border-color': '#7A8C9E',
        'border-width': 1.5,
        color: '#46574B',
        width: 15,
        height: 15,
      },
    },
    {
      selector: 'edge',
      style: {
        width: 1.4,
        'line-color': '#B6C6BA',
        'target-arrow-color': '#B6C6BA',
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier',
        'arrow-scale': 0.75,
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
        'border-color': '#1677D2',
        'border-width': 2.5,
        'line-color': '#1677D2',
        'target-arrow-color': '#1677D2',
        opacity: 1,
      },
    },
    {
      selector: '.selected-node',
      style: {
        'background-color': '#E5F1FC',
        'border-color': '#1677D2',
        'border-width': 2.8,
      },
    },
    {
      selector: 'node[?isCenter].selected-node',
      style: {
        'background-color': '#1677D2',
      },
    },
  ];
}
