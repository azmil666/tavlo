import type { PageGraphResponse } from '@tavlo/shared';
import cytoscape, { type Core } from 'cytoscape';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  buildCytoscapeElements,
  getCytoscapeStylesheet,
  getDirectNeighborIds,
  prefersReducedMotion,
} from './graphUtils';

export interface LocalGraphCanvasProps {
  graph: PageGraphResponse | null;
  loading: boolean;
  error: string | null;
  depth: 1 | 2;
  onDepthChange: (depth: 1 | 2) => void;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onNavigateNode: (nodeId: string) => void;
  onRetry?: () => void;
  onExpand?: () => void;
  height?: number;
}

export function LocalGraphCanvas({
  graph,
  loading,
  error,
  depth,
  onDepthChange,
  selectedNodeId,
  onSelectNode,
  onNavigateNode,
  onRetry,
  onExpand,
  height = 240,
}: LocalGraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const onSelectRef = useRef(onSelectNode);
  onSelectRef.current = onSelectNode;
  const onNavigateRef = useRef(onNavigateNode);
  onNavigateRef.current = onNavigateNode;

  const hasConnections = Boolean(graph && graph.edges.length > 0 && graph.nodes.length > 1);
  const canRenderCanvas = !loading && !error && hasConnections;
  const activeCenterId = graph?.centerPageId ?? null;
  const effectiveSelectedId = selectedNodeId ?? activeCenterId;

  const selectedNode = useMemo(
    () => graph?.nodes.find((n) => n.id === effectiveSelectedId) ?? null,
    [graph, effectiveSelectedId],
  );

  // Initialize Cytoscape instance when the live canvas container is mounted
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canRenderCanvas) {
      if (cyRef.current) {
        cyRef.current.destroy();
        cyRef.current = null;
      }
      return;
    }

    if (cyRef.current) return;

    const cy = cytoscape({
      container,
      elements: [],
      style: getCytoscapeStylesheet(),
      minZoom: 0.3,
      maxZoom: 2.5,
      wheelSensitivity: 0.25,
    });

    cy.on('tap', 'node', (evt) => {
      const tappedId = evt.target.id() as string;
      onSelectRef.current(tappedId);
    });

    cy.on('dbltap', 'node', (evt) => {
      const tappedId = evt.target.id() as string;
      onNavigateRef.current(tappedId);
    });

    cy.on('mouseover', 'node', (evt) => {
      setHoveredNodeId(evt.target.id() as string);
    });

    cy.on('mouseout', 'node', () => {
      setHoveredNodeId(null);
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [canRenderCanvas]);

  // Update elements and run concentric layout when graph data changes
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !graph || !canRenderCanvas) return;

    const elements = buildCytoscapeElements(graph);
    const animate = !prefersReducedMotion();

    cy.batch(() => {
      cy.elements().remove();
      cy.add(elements);
    });

    const layout = cy.layout({
      name: 'concentric',
      concentric: (node) => {
        const hop = node.data('hop') as number;
        return hop === 0 ? 3 : hop === 1 ? 2 : 1;
      },
      levelWidth: () => 1,
      minNodeSpacing: 26,
      padding: 20,
      animate,
      animationDuration: animate ? 220 : 0,
    });
    layout.run();
  }, [graph, canRenderCanvas]);

  // Update highlight classes without recreating Cytoscape instance
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !graph || !canRenderCanvas) return;

    const focusId = hoveredNodeId ?? effectiveSelectedId;
    if (!focusId) return;

    const neighbors = getDirectNeighborIds(focusId, graph.edges);

    cy.batch(() => {
      cy.elements().removeClass('dimmed highlighted selected-node');
      cy.nodes().forEach((n) => {
        const id = n.id();
        if (id === effectiveSelectedId) {
          n.addClass('selected-node');
        }
        if (neighbors.has(id)) {
          n.addClass('highlighted');
        } else {
          n.addClass('dimmed');
        }
      });
      cy.edges().forEach((e) => {
        if (e.source().id() === focusId || e.target().id() === focusId) {
          e.addClass('highlighted');
        } else {
          e.addClass('dimmed');
        }
      });
    });
  }, [graph, canRenderCanvas, hoveredNodeId, effectiveSelectedId]);

  const handleFitToView = () => {
    cyRef.current?.fit(undefined, 20);
  };

  const handleReCenter = () => {
    const cy = cyRef.current;
    if (!cy || !activeCenterId) return;
    onSelectNode(activeCenterId);
    const centerNode = cy.getElementById(activeCenterId);
    if (centerNode.length > 0) {
      cy.center(centerNode);
    } else {
      cy.fit(undefined, 20);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div
          role="group"
          aria-label="Graph depth"
          className="inline-flex rounded-md border border-hairline bg-canvas p-0.5"
        >
          <button
            type="button"
            aria-pressed={depth === 1}
            onClick={() => onDepthChange(1)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
              depth === 1
                ? 'bg-indigo text-canvas'
                : 'text-ink-secondary hover:bg-surface hover:text-ink'
            }`}
          >
            1 hop
          </button>
          <button
            type="button"
            aria-pressed={depth === 2}
            onClick={() => onDepthChange(2)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
              depth === 2
                ? 'bg-indigo text-canvas'
                : 'text-ink-secondary hover:bg-surface hover:text-ink'
            }`}
          >
            2 hops
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleReCenter}
            disabled={!hasConnections}
            className="rounded border border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
          >
            Re-center
          </button>
          <button
            type="button"
            onClick={handleFitToView}
            disabled={!hasConnections}
            className="rounded border border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40"
          >
            Fit to View
          </button>
          {onExpand ? (
            <button
              type="button"
              onClick={onExpand}
              className="rounded-lg border border-hairline bg-elevated px-2.5 py-1 text-[11px] font-medium text-indigo shadow-2xs transition-colors hover:bg-tint-indigo focus-visible:outline-2 focus-visible:outline-indigo"
            >
              Expand
            </button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div role="status" aria-label="Loading local graph" style={{ height: `${height}px` }}>
          <Skeleton className="h-full w-full" />
        </div>
      ) : error ? (
        <div className="space-y-2 rounded-md border border-vermilion/30 bg-canvas p-3 text-xs">
          <p className="text-vermilion-text">{error}</p>
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : !hasConnections ? (
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          No connected pages yet at {depth} {depth === 1 ? 'hop' : 'hops'}. Add{' '}
          <code className="font-mono text-ink">[[links]]</code> to see your local knowledge graph.
        </div>
      ) : (
        <>
          <div
            ref={containerRef}
            data-testid="local-graph-canvas"
            role="img"
            aria-label="Local knowledge graph canvas"
            style={{ height: `${height}px` }}
            className="tavlo-graph-backdrop w-full overflow-hidden rounded-2xl border border-hairline shadow-xs"
          />

          {graph?.truncated ? (
            <p className="text-[11px] text-ink-secondary">
              Showing top 100 connected pages in this neighborhood.
            </p>
          ) : null}

          {selectedNode ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-elevated px-3 py-2 text-xs shadow-2xs">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{selectedNode.title || 'Untitled'}</p>
                <p className="text-[11px] text-ink-secondary">
                  {selectedNode.isCenter
                    ? 'Current page (center)'
                    : `${selectedNode.hop}-hop neighbor`}
                </p>
              </div>
              {!selectedNode.isCenter ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateNode(selectedNode.id)}
                >
                  Open page
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default LocalGraphCanvas;
