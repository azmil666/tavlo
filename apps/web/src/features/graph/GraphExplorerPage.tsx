import type { PageGraphResponse, PageTreeNodeDto } from '@tavlo/shared';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FileTextIcon } from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';
import { ApiClientError } from '../../lib/api';
import { fetchPageGraph, fetchPageTree } from '../pages/pagesApi';
import { ConnectionsList } from './ConnectionsList';

const LocalGraphCanvas = lazy(() => import('./LocalGraphCanvas'));

interface FlatPageItem {
  id: string;
  title: string;
}

function flattenPages(nodes: PageTreeNodeDto[]): FlatPageItem[] {
  const result: FlatPageItem[] = [];
  const walk = (list: PageTreeNodeDto[]) => {
    for (const node of list) {
      result.push({ id: node.id, title: node.title || 'Untitled' });
      if (node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return result;
}

export function GraphExplorerPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedCenterId = searchParams.get('center');
  const depthParam: 1 | 2 = searchParams.get('depth') === '2' ? 2 : 1;

  const [workspacePages, setWorkspacePages] = useState<FlatPageItem[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [graphData, setGraphData] = useState<PageGraphResponse | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphError, setGraphError] = useState<string | null>(null);
  const [centerMissing, setCenterMissing] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setTreeLoading(true);
    void fetchPageTree()
      .then((res) => {
        if (!cancelled) {
          setWorkspacePages(flattenPages(res.pages));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWorkspacePages([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTreeLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const defaultCenterId = workspacePages[0]?.id ?? null;
  const activeCenterId = requestedCenterId ?? defaultCenterId;

  const loadGraph = useCallback(async (targetId: string, depth: 1 | 2) => {
    setGraphLoading(true);
    setGraphError(null);
    setCenterMissing(false);
    try {
      const data = await fetchPageGraph(targetId, depth);
      setGraphData(data);
    } catch (error: unknown) {
      setGraphData(null);
      if (error instanceof ApiClientError && (error.status === 404 || error.status === 400)) {
        setCenterMissing(true);
        setGraphError('The requested page was not found or is no longer available.');
      } else {
        setGraphError('Unable to load local knowledge graph.');
      }
    } finally {
      setGraphLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activeCenterId) {
      setGraphData(null);
      setGraphError(null);
      setCenterMissing(false);
      setSelectedNodeId(null);
      return;
    }

    let cancelled = false;
    setSelectedNodeId(activeCenterId);
    setGraphLoading(true);
    setGraphError(null);
    setCenterMissing(false);

    void fetchPageGraph(activeCenterId, depthParam)
      .then((data) => {
        if (!cancelled) {
          setGraphData(data);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setGraphData(null);
          if (error instanceof ApiClientError && (error.status === 404 || error.status === 400)) {
            setCenterMissing(true);
            setGraphError('The requested page was not found or is no longer available.');
          } else {
            setGraphError('Unable to load local knowledge graph.');
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setGraphLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeCenterId, depthParam]);

  const centerTitle = useMemo(() => {
    if (graphData) {
      const centerNode = graphData.nodes.find((n) => n.isCenter);
      if (centerNode) return centerNode.title || 'Untitled';
    }
    if (activeCenterId) {
      const match = workspacePages.find((p) => p.id === activeCenterId);
      if (match) return match.title;
    }
    return 'Graph Explorer';
  }, [graphData, activeCenterId, workspacePages]);

  const handleDepthChange = (nextDepth: 1 | 2) => {
    const next = new URLSearchParams(searchParams);
    next.set('depth', String(nextDepth));
    setSearchParams(next);
  };

  const handleSetCenter = (nextCenterId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('center', nextCenterId);
    next.set('depth', String(depthParam));
    setSearchParams(next);
  };

  const backHref = activeCenterId && !centerMissing ? `/app/pages/${activeCenterId}` : '/app';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-hairline bg-elevated/90 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Local Knowledge Graph
            </p>
            <h1 className="truncate text-2xl font-bold tracking-tight text-ink">{centerTitle}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {workspacePages.length > 0 ? (
              <label className="flex items-center gap-2 text-xs text-ink-secondary">
                <span>Center:</span>
                <select
                  aria-label="Center page"
                  value={activeCenterId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) handleSetCenter(e.target.value);
                  }}
                  className="max-w-[200px] rounded-xl border border-hairline bg-canvas px-3 py-1.5 text-xs text-ink focus-visible:outline-2 focus-visible:outline-indigo"
                >
                  {centerMissing && requestedCenterId ? (
                    <option value={requestedCenterId}>Unavailable page</option>
                  ) : null}
                  {workspacePages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <Link
              to={backHref}
              className="inline-flex min-h-9 items-center rounded-xl border border-hairline bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-indigo"
            >
              {activeCenterId && !centerMissing ? 'Back to page' : 'Back to workspace'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {treeLoading && !requestedCenterId ? (
          <div role="status" className="space-y-4" aria-label="Loading graph explorer">
            <Skeleton className="h-[420px] w-full" />
          </div>
        ) : !activeCenterId ? (
          <EmptyState
            icon={<FileTextIcon className="h-5 w-5" />}
            title="No pages to explore yet"
            description="Create and link pages in your workspace to explore their local knowledge graph."
            action={
              <Button variant="primary" onClick={() => navigate('/app')}>
                Open workspace
              </Button>
            }
          />
        ) : centerMissing ? (
          <EmptyState
            icon={<FileTextIcon className="h-5 w-5" />}
            title="Center page unavailable"
            description={graphError ?? 'This page does not exist or was moved to Trash.'}
            action={
              defaultCenterId ? (
                <Button variant="primary" onClick={() => handleSetCenter(defaultCenterId)}>
                  Open default page graph
                </Button>
              ) : (
                <Button variant="primary" onClick={() => navigate('/app')}>
                  Back to workspace
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section aria-label="Interactive graph view" className="min-w-0 space-y-3">
              <div className="rounded-2xl border border-hairline bg-elevated p-4 shadow-xs">
                <Suspense
                  fallback={
                    <div style={{ height: '480px' }}>
                      <Skeleton className="h-full w-full" />
                    </div>
                  }
                >
                  <LocalGraphCanvas
                    graph={graphData}
                    loading={graphLoading}
                    error={graphError}
                    depth={depthParam}
                    onDepthChange={handleDepthChange}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={setSelectedNodeId}
                    onNavigateNode={(id) => navigate(`/app/pages/${id}`)}
                    onRetry={() => void loadGraph(activeCenterId, depthParam)}
                    height={460}
                  />
                </Suspense>

                {selectedNodeId && selectedNodeId !== activeCenterId ? (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-hairline pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleSetCenter(selectedNodeId)}
                    >
                      Set as center
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/app/pages/${selectedNodeId}`)}
                    >
                      Open selected page
                    </Button>
                  </div>
                ) : null}
              </div>
            </section>

            <aside
              aria-label="Synchronized connections"
              className="min-w-0 rounded-lg border border-hairline bg-surface p-4"
            >
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                Connections
              </h2>
              <ConnectionsList
                graph={graphData}
                loading={graphLoading}
                error={graphError}
                depth={depthParam}
                selectedNodeId={selectedNodeId}
                onSelectNode={setSelectedNodeId}
                onNavigateNode={(id) => navigate(`/app/pages/${id}`)}
                onRetry={() => void loadGraph(activeCenterId, depthParam)}
                headingLevel="h3"
              />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
