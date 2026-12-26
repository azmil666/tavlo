import type { PageGraphResponse } from '@tavlo/shared';
import { useId, useMemo } from 'react';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { groupGraphConnections } from './graphUtils';

export interface ConnectionsListProps {
  graph: PageGraphResponse | null;
  loading: boolean;
  error: string | null;
  depth: 1 | 2;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onNavigateNode: (nodeId: string) => void;
  onRetry?: () => void;
  headingLevel?: 'h3' | 'h4';
}

export function ConnectionsList({
  graph,
  loading,
  error,
  depth,
  selectedNodeId,
  onSelectNode,
  onNavigateNode,
  onRetry,
  headingLevel = 'h4',
}: ConnectionsListProps) {
  const HeadingTag = headingLevel;
  const hop1HeadingId = useId();
  const hop2HeadingId = useId();

  const { center, directConnections, secondHopConnections } = useMemo(
    () => groupGraphConnections(graph),
    [graph],
  );

  const effectiveSelectedId = selectedNodeId ?? center?.id ?? null;
  const selectedNode = useMemo(
    () => graph?.nodes.find((n) => n.id === effectiveSelectedId) ?? null,
    [graph, effectiveSelectedId],
  );

  if (loading) {
    return (
      <div role="status" className="space-y-2" aria-label="Loading connections list">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-2 rounded-md border border-vermilion/30 bg-canvas p-3 text-xs">
        <p className="text-vermilion-text">{error}</p>
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </div>
    );
  }

  if (!graph || !center) {
    return null;
  }

  const totalConnections = directConnections.length + secondHopConnections.length;

  return (
    <div aria-label="Connections list" className="space-y-3">
      <div className="sr-only" aria-live="polite">
        {selectedNode
          ? `Selected ${selectedNode.title || 'Untitled'}, ${
              selectedNode.isCenter ? 'center page' : `${selectedNode.hop}-hop connection`
            }. ${directConnections.length} direct connections${
              depth === 2 ? ` and ${secondHopConnections.length} second-degree connections` : ''
            }.`
          : `${totalConnections} connections shown.`}
      </div>

      {/* Center Page */}
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          Current page
        </p>
        <button
          type="button"
          aria-pressed={effectiveSelectedId === center.id}
          onClick={() => onSelectNode(center.id)}
          className={`flex w-full items-start justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
            effectiveSelectedId === center.id
              ? 'border-indigo bg-tint-indigo font-medium text-ink'
              : 'border-hairline bg-canvas text-ink hover:bg-surface'
          }`}
        >
          <span className="min-w-0 break-words font-medium">{center.title || 'Untitled'}</span>
          <span className="flex shrink-0 items-center gap-1">
            <span className="rounded bg-indigo px-1.5 py-0.5 text-[10px] font-medium text-canvas">
              Center
            </span>
            {effectiveSelectedId === center.id ? (
              <span className="rounded border border-indigo/30 bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-indigo">
                Selected
              </span>
            ) : null}
          </span>
        </button>
      </div>

      {totalConnections === 0 ? (
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          No connected pages at {depth} {depth === 1 ? 'hop' : 'hops'}.
        </div>
      ) : (
        <>
          {/* Direct Connections (1 hop) */}
          <section aria-labelledby={hop1HeadingId} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <HeadingTag
                id={hop1HeadingId}
                className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
              >
                Direct connections (1 hop)
              </HeadingTag>
              <span className="text-[11px] font-medium text-ink-secondary">
                {directConnections.length}
              </span>
            </div>

            <ul className="space-y-1.5">
              {directConnections.map((node) => {
                const isSelected = effectiveSelectedId === node.id;
                const title = node.title || 'Untitled';
                return (
                  <li
                    key={node.id}
                    className={`flex items-start justify-between gap-2 rounded-md border p-2 transition-colors ${
                      isSelected
                        ? 'border-indigo bg-tint-indigo'
                        : 'border-hairline bg-canvas hover:border-indigo/30'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectNode(node.id)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-indigo"
                    >
                      <p className="break-words text-xs font-medium text-ink">{title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-secondary">
                        <span>1 hop · {node.direction}</span>
                        {isSelected ? (
                          <span className="rounded border border-indigo/30 bg-canvas px-1 py-0.2 font-medium text-indigo">
                            Selected
                          </span>
                        ) : null}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Open ${title}`}
                      onClick={() => onNavigateNode(node.id)}
                      className="shrink-0 rounded border border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-indigo transition-colors hover:bg-tint-indigo focus-visible:outline-2 focus-visible:outline-indigo"
                    >
                      Open
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Second-Degree Connections (2 hops) */}
          {depth === 2 && secondHopConnections.length > 0 ? (
            <section aria-labelledby={hop2HeadingId} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <HeadingTag
                  id={hop2HeadingId}
                  className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
                >
                  Second-degree connections (2 hops)
                </HeadingTag>
                <span className="text-[11px] font-medium text-ink-secondary">
                  {secondHopConnections.length}
                </span>
              </div>

              <ul className="space-y-1.5">
                {secondHopConnections.map((node) => {
                  const isSelected = effectiveSelectedId === node.id;
                  const title = node.title || 'Untitled';
                  return (
                    <li
                      key={node.id}
                      className={`flex items-start justify-between gap-2 rounded-md border p-2 transition-colors ${
                        isSelected
                          ? 'border-indigo bg-tint-indigo'
                          : 'border-hairline bg-canvas hover:border-indigo/30'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelectNode(node.id)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-indigo"
                      >
                        <p className="break-words text-xs font-medium text-ink">{title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-secondary">
                          <span>2 hops</span>
                          {isSelected ? (
                            <span className="rounded border border-indigo/30 bg-canvas px-1 py-0.2 font-medium text-indigo">
                              Selected
                            </span>
                          ) : null}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Open ${title}`}
                        onClick={() => onNavigateNode(node.id)}
                        className="shrink-0 rounded border border-hairline bg-canvas px-2 py-1 text-[11px] font-medium text-indigo transition-colors hover:bg-tint-indigo focus-visible:outline-2 focus-visible:outline-indigo"
                      >
                        Open
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
