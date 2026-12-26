import type {
  BacklinkDto,
  CollectionDto,
  PageGraphResponse,
  PageSummaryDto,
  PageTreeNodeDto,
  TagDto,
} from '@tavlo/shared';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog, getFocusableElements } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  FileTextIcon,
  FolderIcon,
  MenuIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
  TrashIcon,
  XIcon,
} from '../../components/ui/Icons';
import { Skeleton } from '../../components/ui/Skeleton';
import { TavloWordmark } from '../../components/ui/TavloWordmark';
import { Toast } from '../../components/ui/Toast';
import { ApiClientError } from '../../lib/api';
import { useOptionalAuth } from '../auth/AuthContext';
import { useOptionalCommandPalette } from '../discovery/CommandPalette';
import { RelatedPagesSection } from '../discovery/RelatedPagesSection';
import type { LinkablePageItem, ResolvedLinkStatus } from '../editor/internalLinkUtils';
import { RichTextEditor } from '../editor/RichTextEditor';
import { usePageAutosave, type SaveStatus } from '../editor/usePageAutosave';
import { ConnectionsList } from '../graph/ConnectionsList';
import { SidebarPageTree } from '../pages/SidebarPageTree';
import {
  createPage,
  fetchPageBacklinks,
  fetchPageById,
  fetchPageGraph,
  fetchPageTree,
  fetchTrashPages,
  movePage,
  restorePage,
  softDeletePage,
  updatePage,
} from '../pages/pagesApi';
import { PageMetadataStrip } from '../taxonomy/PageMetadataStrip';
import { fetchCollections, fetchTags } from '../taxonomy/taxonomyApi';
import { RevisionHistorySection } from '../pages/RevisionHistorySection';

const LocalGraphCanvas = lazy(() => import('../graph/LocalGraphCanvas'));

function findFirstPageId(nodes: PageTreeNodeDto[]): string | null {
  return nodes[0]?.id ?? null;
}

function flattenPageTree(nodes: PageTreeNodeDto[]): LinkablePageItem[] {
  const result: LinkablePageItem[] = [];
  const walk = (list: PageTreeNodeDto[]) => {
    for (const node of list) {
      result.push({ id: node.id, title: node.title });
      if (node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return result;
}

function updateNodeTitleInTree(
  nodes: PageTreeNodeDto[],
  pageId: string,
  title: string,
): PageTreeNodeDto[] {
  return nodes.map((node) => ({
    ...node,
    title: node.id === pageId ? title : node.title,
    children: updateNodeTitleInTree(node.children, pageId, title),
  }));
}

export function WorkspaceShellPage() {
  const auth = useOptionalAuth();
  const commandPalette = useOptionalCommandPalette();
  const navigate = useNavigate();
  const { pageId } = useParams<{ pageId?: string }>();

  const [leftOpenDesktop, setLeftOpenDesktop] = useState(true);
  const [rightOpenDesktop, setRightOpenDesktop] = useState(true);
  const [leftDrawerMobile, setLeftDrawerMobile] = useState(false);
  const [rightDrawerMobile, setRightDrawerMobile] = useState(false);
  const leftDrawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const rightDrawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const leftDrawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const rightDrawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const leftDrawerPanelRef = useRef<HTMLElement | null>(null);
  const rightDrawerPanelRef = useRef<HTMLElement | null>(null);

  const openLeftDrawer = useCallback(() => {
    setRightDrawerMobile(false);
    setLeftDrawerMobile(true);
  }, []);

  const openRightDrawer = useCallback(() => {
    setLeftDrawerMobile(false);
    setRightDrawerMobile(true);
  }, []);

  const closeLeftDrawer = useCallback(() => {
    setLeftDrawerMobile(false);
    requestAnimationFrame(() => leftDrawerTriggerRef.current?.focus());
  }, []);

  const closeRightDrawer = useCallback(() => {
    setRightDrawerMobile(false);
    requestAnimationFrame(() => rightDrawerTriggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!leftDrawerMobile) return;
    if (leftDrawerCloseRef.current) {
      leftDrawerCloseRef.current.focus();
      return;
    }
    const panel = leftDrawerPanelRef.current;
    if (panel) {
      const focusables = getFocusableElements(panel);
      (focusables[0] ?? panel).focus();
    }
  }, [leftDrawerMobile]);

  useEffect(() => {
    if (!rightDrawerMobile) return;
    if (rightDrawerCloseRef.current) {
      rightDrawerCloseRef.current.focus();
      return;
    }
    const panel = rightDrawerPanelRef.current;
    if (panel) {
      const focusables = getFocusableElements(panel);
      (focusables[0] ?? panel).focus();
    }
  }, [rightDrawerMobile]);

  useEffect(() => {
    if (!leftDrawerMobile && !rightDrawerMobile) return;
    const activePanel = leftDrawerMobile ? leftDrawerPanelRef.current : rightDrawerPanelRef.current;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (leftDrawerMobile) closeLeftDrawer();
        if (rightDrawerMobile) closeRightDrawer();
        return;
      }

      if (event.key === 'Tab' && activePanel) {
        const focusables = getFocusableElements(activePanel);
        if (focusables.length === 0) {
          event.preventDefault();
          activePanel.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;

        const current = document.activeElement as HTMLElement | null;
        if (!current || !activePanel.contains(current)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }

        if (event.shiftKey && current === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && current === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeLeftDrawer, closeRightDrawer, leftDrawerMobile, rightDrawerMobile]);

  const [treePages, setTreePages] = useState<PageTreeNodeDto[]>([]);
  const [trashedPages, setTrashedPages] = useState<LinkablePageItem[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [activePage, setActivePage] = useState<PageSummaryDto | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [editorRevisionKey, setEditorRevisionKey] = useState(1);
  const [pageLoading, setPageLoading] = useState(false);
  const [pageNotFound, setPageNotFound] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [reloadingConflict, setReloadingConflict] = useState(false);
  const [trashedLinkTarget, setTrashedLinkTarget] = useState<LinkablePageItem | null>(null);
  const [restoringTrashedLink, setRestoringTrashedLink] = useState(false);
  const [backlinks, setBacklinks] = useState<BacklinkDto[]>([]);
  const [backlinksLoading, setBacklinksLoading] = useState(false);
  const [backlinksError, setBacklinksError] = useState<string | null>(null);
  const [graphData, setGraphData] = useState<PageGraphResponse | null>(null);
  const [graphDepth, setGraphDepth] = useState<1 | 2>(1);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphError, setGraphError] = useState<string | null>(null);
  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string | null>(null);
  const [availableTags, setAvailableTags] = useState<TagDto[]>([]);
  const [availableCollections, setAvailableCollections] = useState<CollectionDto[]>([]);
  const [pageTags, setPageTags] = useState<Array<{ id: string; name: string }>>([]);
  const [pageCollections, setPageCollections] = useState<Array<{ id: string; name: string }>>([]);
  const [sidebarTagsOpen, setSidebarTagsOpen] = useState(false);
  const [relatedRefreshToken, setRelatedRefreshToken] = useState(0);
  const [historyRefreshToken, setHistoryRefreshToken] = useState(0);

  const activeLinkablePages = useMemo(() => flattenPageTree(treePages), [treePages]);

  const loadTaxonomy = useCallback(async () => {
    const [tagsRes, colsRes] = await Promise.allSettled([fetchTags(), fetchCollections()]);
    if (tagsRes.status === 'fulfilled' && Array.isArray(tagsRes.value?.tags)) {
      setAvailableTags(tagsRes.value.tags);
    }
    if (colsRes.status === 'fulfilled' && Array.isArray(colsRes.value?.collections)) {
      setAvailableCollections(colsRes.value.collections);
    }
  }, []);

  const loadBacklinks = useCallback(async (targetId: string) => {
    setBacklinksLoading(true);
    setBacklinksError(null);
    try {
      const data = await fetchPageBacklinks(targetId);
      setBacklinks(data.backlinks);
    } catch {
      setBacklinksError('Unable to load backlinks.');
    } finally {
      setBacklinksLoading(false);
    }
  }, []);

  const loadGraph = useCallback(async (targetId: string, depth: 1 | 2) => {
    setGraphLoading(true);
    setGraphError(null);
    try {
      const data = await fetchPageGraph(targetId, depth);
      setGraphData(data);
    } catch {
      setGraphError('Unable to load local graph.');
    } finally {
      setGraphLoading(false);
    }
  }, []);

  const {
    status: saveStatus,
    errorMessage: saveErrorMessage,
    queueChange,
    flushNow,
    retry,
    resetForPage,
  } = usePageAutosave({
    page: activePage,
    saveFn: (id, payload) => updatePage(id, payload),
    onSaved: (savedPage) => {
      setActivePage(savedPage);
      setTreePages((prev) => updateNodeTitleInTree(prev, savedPage.id, savedPage.title));
      void loadBacklinks(savedPage.id);
      void loadGraph(savedPage.id, graphDepth);
      setRelatedRefreshToken((n) => n + 1);
      setHistoryRefreshToken((n) => n + 1);
    },
  });

  const workspaceName = auth?.workspace?.name ?? 'Personal Workspace';
  const userLabel = auth?.user?.displayName ?? auth?.user?.email ?? 'Workspace Member';

  const loadTree = useCallback(async () => {
    setTreeLoading(true);
    try {
      const [treeRes, trashRes] = await Promise.allSettled([fetchPageTree(), fetchTrashPages()]);
      const pages = treeRes.status === 'fulfilled' ? treeRes.value.pages : [];
      if (treeRes.status === 'fulfilled') {
        setTreePages(pages);
      }
      if (trashRes.status === 'fulfilled') {
        setTrashedPages(trashRes.value.pages.map((p) => ({ id: p.id, title: p.title })));
      }
      return pages;
    } catch {
      return [];
    } finally {
      setTreeLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTaxonomy();
  }, [loadTaxonomy]);

  useEffect(() => {
    void loadTree().then((pages) => {
      if (!pageId && pages.length > 0) {
        const firstId = findFirstPageId(pages);
        if (firstId) {
          navigate(`/app/pages/${firstId}`, { replace: true });
        }
      }
    });
  }, [loadTree, navigate, pageId]);

  useEffect(() => {
    if (!pageId) {
      setActivePage(null);
      setPageNotFound(false);
      setBacklinks([]);
      setBacklinksError(null);
      setGraphData(null);
      setGraphError(null);
      setSelectedGraphNodeId(null);
      setPageTags([]);
      setPageCollections([]);
      return;
    }

    setSelectedGraphNodeId(pageId);
    void loadBacklinks(pageId);

    let cancelled = false;
    setPageLoading(true);
    setPageNotFound(false);
    setPageTags([]);
    setPageCollections([]);

    void fetchPageById(pageId)
      .then((res) => {
        if (!cancelled) {
          setActivePage(res.page);
          setTitleDraft(res.page.title);
          setPageTags(res.tags ?? []);
          setPageCollections(res.collections ?? []);
          setEditorRevisionKey((k) => k + 1);
          resetForPage(res.page);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setActivePage(null);
          if (error instanceof ApiClientError && error.status === 404) {
            setPageNotFound(true);
          } else {
            setToastError('Unable to load page.');
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setPageLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pageId, resetForPage]);

  useEffect(() => {
    if (!pageId) return;
    void loadGraph(pageId, graphDepth);
  }, [pageId, graphDepth, loadGraph]);

  const handleCreateLinkedPage = useCallback(
    async (title: string): Promise<LinkablePageItem | null> => {
      setToastError(null);
      try {
        const { page } = await createPage({ title, parentPageId: null });
        await loadTree();
        return { id: page.id, title: page.title };
      } catch (error: unknown) {
        setToastError(error instanceof ApiClientError ? error.message : 'Unable to create page.');
        return null;
      }
    },
    [loadTree],
  );

  const handleNavigateLinkedPage = useCallback(
    (targetPageId: string, status: ResolvedLinkStatus, label: string) => {
      if (status === 'active') {
        setRightDrawerMobile(false);
        setLeftDrawerMobile(false);
        if (targetPageId !== pageId && (saveStatus === 'unsaved' || saveStatus === 'error')) {
          flushNow();
        }
        navigate(`/app/pages/${targetPageId}`);
        return;
      }
      if (status === 'trashed') {
        setTrashedLinkTarget({ id: targetPageId, title: label });
        return;
      }
      setToastError(`"${label}" is no longer available in this workspace.`);
    },
    [flushNow, navigate, pageId, saveStatus],
  );

  const handleRestoreTrashedLink = async () => {
    if (!trashedLinkTarget) return;
    setRestoringTrashedLink(true);
    try {
      const restored = await restorePage(trashedLinkTarget.id);
      await loadTree();
      setTrashedLinkTarget(null);
      navigate(`/app/pages/${restored.page.id}`);
    } catch (error: unknown) {
      setToastError(error instanceof ApiClientError ? error.message : 'Unable to restore page.');
    } finally {
      setRestoringTrashedLink(false);
    }
  };

  const handleSelectPage = (id: string) => {
    setLeftDrawerMobile(false);
    if (id !== pageId && (saveStatus === 'unsaved' || saveStatus === 'error')) {
      flushNow();
    }
    navigate(`/app/pages/${id}`);
  };

  const handleReloadAfterConflict = async () => {
    if (!activePage) return;
    setReloadingConflict(true);
    try {
      const res = await fetchPageById(activePage.id);
      setActivePage(res.page);
      setTitleDraft(res.page.title);
      setEditorRevisionKey((k) => k + 1);
      resetForPage(res.page);
      setTreePages((prev) => updateNodeTitleInTree(prev, res.page.id, res.page.title));
      setConflictDialogOpen(false);
    } catch {
      setToastError('Unable to reload latest page version.');
    } finally {
      setReloadingConflict(false);
    }
  };

  const handleCreatePage = async (parentPageId: string | null) => {
    setToastError(null);
    try {
      const { page } = await createPage({ title: 'Untitled', parentPageId });
      await loadTree();
      navigate(`/app/pages/${page.id}`);
    } catch (error: unknown) {
      setToastError(error instanceof ApiClientError ? error.message : 'Unable to create page.');
    }
  };

  const handleRenamePage = async (id: string, newTitle: string) => {
    setToastError(null);
    const previousTree = treePages;
    setTreePages((prev) => updateNodeTitleInTree(prev, id, newTitle));
    try {
      const current =
        activePage && activePage.id === id ? activePage : (await fetchPageById(id)).page;
      const { page } = await updatePage(id, {
        title: newTitle,
        expectedVersion: current.version,
      });
      if (activePage?.id === id) {
        setActivePage(page);
      }
      await loadTree();
    } catch (error: unknown) {
      setTreePages(previousTree);
      setToastError(error instanceof ApiClientError ? error.message : 'Unable to rename page.');
    }
  };

  const handleMovePage = async (
    id: string,
    targetParentPageId: string | null,
    sortOrder: number,
  ) => {
    setToastError(null);
    const previousTree = treePages;
    try {
      await movePage(id, { parentPageId: targetParentPageId, sortOrder });
      await loadTree();
    } catch (error: unknown) {
      setTreePages(previousTree);
      setToastError(error instanceof ApiClientError ? error.message : 'Unable to move page.');
    }
  };

  const handleDeletePage = async (id: string) => {
    setToastError(null);
    try {
      await softDeletePage(id);
      const updated = await loadTree();
      void loadTaxonomy();
      if (pageId === id) {
        const nextId = findFirstPageId(updated);
        if (nextId) {
          navigate(`/app/pages/${nextId}`, { replace: true });
        } else {
          navigate('/app', { replace: true });
        }
      } else if (pageId) {
        void loadBacklinks(pageId);
        void loadGraph(pageId, graphDepth);
      }
    } catch (error: unknown) {
      setToastError(
        error instanceof ApiClientError ? error.message : 'Unable to move page to Trash.',
      );
    }
  };

  const saveStatusBadge = (status: SaveStatus) => {
    switch (status) {
      case 'saved':
        return {
          label: 'Saved',
          className: 'border-meadow/30 bg-tint-meadow text-meadow-deep',
        };
      case 'unsaved':
        return { label: 'Unsaved changes', className: 'border-gold/40 bg-tint-gold text-ink' };
      case 'saving':
        return { label: 'Saving…', className: 'border-sky/30 bg-tint-indigo text-indigo' };
      case 'error':
        return {
          label: 'Save failed',
          className: 'border-vermilion/40 bg-tint-vermilion text-vermilion-text',
        };
      case 'conflict':
        return {
          label: 'Conflict',
          className: 'border-vermilion/40 bg-tint-vermilion text-vermilion-text',
        };
    }
  };

  // Cmd+S / Ctrl+S immediate save shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        if (activePage) {
          event.preventDefault();
          flushNow();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePage, flushNow]);

  // Warn before closing/reloading browser tab when unsaved changes exist
  useEffect(() => {
    const hasUnsaved =
      activePage !== null &&
      (saveStatus === 'unsaved' ||
        saveStatus === 'saving' ||
        saveStatus === 'error' ||
        saveStatus === 'conflict');

    if (!hasUnsaved) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [activePage, saveStatus]);
  const handleLogout = async () => {
    if (auth) {
      await auth.logout();
      navigate('/login', { replace: true });
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <div className="min-w-0 space-y-1">
            <Link
              to="/app"
              aria-label="Tavlo workspace"
              className="inline-block text-ink transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
            >
              <TavloWordmark size="sm" />
            </Link>
            <p className="truncate text-xs text-ink-secondary">{workspaceName}</p>
          </div>
          <button
            ref={leftDrawerCloseRef}
            type="button"
            onClick={closeLeftDrawer}
            aria-label="Close navigation sidebar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-secondary hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setLeftDrawerMobile(false);
            commandPalette?.openPalette();
          }}
          className="flex min-h-10 w-full items-center justify-between rounded-xl border border-hairline bg-elevated px-3 text-xs text-ink-secondary shadow-2xs transition-colors hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
        >
          <span className="flex items-center gap-2">
            <SearchIcon className="h-3.5 w-3.5" />
            <span>Search workspace…</span>
          </span>
          <kbd className="font-mono text-[11px] text-ink-muted">⌘K</kbd>
        </button>

        <SidebarPageTree
          pages={treePages}
          loading={treeLoading}
          activePageId={pageId}
          onSelectPage={handleSelectPage}
          onCreatePage={handleCreatePage}
          onRenamePage={handleRenamePage}
          onMovePage={handleMovePage}
          onDeletePage={handleDeletePage}
        />

        <section aria-label="Collections">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Collections
            </h2>
            <Link
              to="/app/collections"
              onClick={() => setLeftDrawerMobile(false)}
              className="text-xs font-medium text-indigo hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
            >
              Manage
            </Link>
          </div>
          {availableCollections.length === 0 ? (
            <Link
              to="/app/collections"
              onClick={() => setLeftDrawerMobile(false)}
              className="mt-2 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-ink-secondary transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
            >
              <FolderIcon className="h-3.5 w-3.5 shrink-0" />
              <span>No collections yet</span>
            </Link>
          ) : (
            <ul className="mt-2 max-h-36 space-y-0.5 overflow-y-auto">
              {availableCollections.map((col) => (
                <li key={col.id}>
                  <Link
                    to={`/app/collections/${col.id}`}
                    onClick={() => setLeftDrawerMobile(false)}
                    className="flex min-h-8 items-center justify-between gap-2 rounded-md px-2.5 py-1 text-xs text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-indigo"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FolderIcon className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                      <span className="truncate">{col.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-ink-muted">{col.pageCount}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Tags">
          <button
            type="button"
            aria-expanded={sidebarTagsOpen}
            onClick={() => setSidebarTagsOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 rounded px-0.5 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-indigo"
          >
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Tags
            </h2>
            <span className="text-[11px] font-medium text-ink-secondary">
              {availableTags.length} · {sidebarTagsOpen ? 'Hide' : 'Show'}
            </span>
          </button>

          {sidebarTagsOpen ? (
            availableTags.length === 0 ? (
              <div className="mt-2 flex items-center gap-2 px-2.5 py-1.5 text-xs text-ink-secondary">
                <TagIcon className="h-3.5 w-3.5 shrink-0" />
                <span>No tags yet</span>
              </div>
            ) : (
              <ul className="mt-2 max-h-36 space-y-0.5 overflow-y-auto">
                {availableTags.map((tag) => (
                  <li key={tag.id}>
                    <Link
                      to={`/app/tags/${tag.id}`}
                      onClick={() => setLeftDrawerMobile(false)}
                      className="flex min-h-8 items-center justify-between gap-2 rounded-md px-2.5 py-1 text-xs text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-indigo"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <TagIcon className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                        <span className="truncate">{tag.name}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-ink-muted">{tag.pageCount}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </section>

        <div>
          <Link
            to="/app/trash"
            className="flex min-h-8 items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
          >
            <TrashIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Trash</span>
          </Link>
        </div>
      </div>

      <div className="mt-6 space-y-2 border-t border-hairline pt-3 text-xs text-ink-secondary">
        <p className="truncate font-medium text-ink">{userLabel}</p>
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/app/settings"
            className="inline-flex min-h-8 items-center text-ink-secondary underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
          >
            Settings
          </Link>
          {auth ? (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-8 items-center text-ink-secondary underline-offset-4 hover:text-vermilion-text hover:underline focus-visible:outline-2 focus-visible:outline-indigo"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  const contextPanelContent = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center justify-between border-b border-hairline pb-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
          Page Context
        </h2>
        <button
          type="button"
          onClick={() => setRightDrawerMobile(false)}
          aria-label="Close context panel"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>

      <section aria-label="Backlinks" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-ink">Backlinks</h3>
          <span
            aria-label={`${backlinks.length} backlinks`}
            className="rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary"
          >
            {backlinks.length}
          </span>
        </div>

        {!pageId ? (
          <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
            Select a page to see incoming links from other notes.
          </div>
        ) : backlinksLoading ? (
          <div role="status" className="space-y-2" aria-label="Loading backlinks">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : backlinksError ? (
          <div className="space-y-2 rounded-md border border-vermilion/30 bg-canvas p-3 text-xs text-ink">
            <p className="text-vermilion-text">{backlinksError}</p>
            <Button variant="secondary" size="sm" onClick={() => void loadBacklinks(pageId)}>
              Retry
            </Button>
          </div>
        ) : backlinks.length === 0 ? (
          <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
            Pages that link here using <code className="font-mono text-ink">[[page]]</code> will
            appear in this section.
          </div>
        ) : (
          <ul className="space-y-2">
            {backlinks.map((item) => (
              <li key={item.sourcePageId}>
                <button
                  type="button"
                  onClick={() => handleSelectPage(item.sourcePageId)}
                  className="w-full rounded-md border border-hairline bg-canvas p-2.5 text-left transition-colors hover:border-indigo/40 hover:bg-tint-indigo/40 focus-visible:outline-2 focus-visible:outline-indigo"
                >
                  <p className="truncate text-xs font-medium text-ink">
                    {item.sourceTitle || 'Untitled'}
                  </p>
                  {item.contextSnippet ? (
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-secondary">
                      {item.contextSnippet}
                    </p>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Local graph" className="space-y-2">
        <h3 className="text-xs font-semibold text-ink">Local Graph</h3>
        {!pageId ? (
          <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
            Select a page to explore its local knowledge graph.
          </div>
        ) : (
          <div className="space-y-3">
            <Suspense
              fallback={
                <div style={{ height: '240px' }}>
                  <Skeleton className="h-full w-full" />
                </div>
              }
            >
              <LocalGraphCanvas
                graph={graphData}
                loading={graphLoading}
                error={graphError}
                depth={graphDepth}
                onDepthChange={setGraphDepth}
                selectedNodeId={selectedGraphNodeId}
                onSelectNode={setSelectedGraphNodeId}
                onNavigateNode={handleSelectPage}
                onRetry={() => void loadGraph(pageId, graphDepth)}
                onExpand={() => navigate(`/app/graph?center=${pageId}`)}
                height={240}
              />
            </Suspense>

            <ConnectionsList
              graph={graphData}
              loading={graphLoading}
              error={graphError}
              depth={graphDepth}
              selectedNodeId={selectedGraphNodeId}
              onSelectNode={setSelectedGraphNodeId}
              onNavigateNode={handleSelectPage}
              onRetry={() => void loadGraph(pageId, graphDepth)}
            />
          </div>
        )}
      </section>

      <RelatedPagesSection
        pageId={pageId}
        isOpen={rightOpenDesktop || rightDrawerMobile}
        onOpenPage={handleSelectPage}
        refreshToken={relatedRefreshToken}
      />

      <RevisionHistorySection
        pageId={pageId}
        isOpen={rightOpenDesktop || rightDrawerMobile}
        currentVersion={activePage?.version ?? null}
        saveStatus={saveStatus}
        onFlushPendingSave={flushNow}
        onRestoreSuccess={(restoredPage) => {
          resetForPage(restoredPage);
          setActivePage(restoredPage);
          setTitleDraft(restoredPage.title);
          setEditorRevisionKey((k) => k + 1);
          setTreePages((prev) => updateNodeTitleInTree(prev, restoredPage.id, restoredPage.title));
          void loadBacklinks(restoredPage.id);
          void loadGraph(restoredPage.id, graphDepth);
          setRelatedRefreshToken((n) => n + 1);
        }}
        activePages={activeLinkablePages}
        trashedPages={trashedPages}
        refreshToken={historyRefreshToken}
      />

      <section aria-label="Page information" className="space-y-2">
        <h3 className="text-xs font-semibold text-ink">Page Information</h3>
        <dl className="space-y-1.5 rounded-md border border-hairline bg-canvas p-3 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-ink-secondary">Version</dt>
            <dd className="font-medium text-ink">{activePage?.version ?? '—'}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-ink-secondary">Editor</dt>
            <dd className="text-ink-secondary">Scheduled for Phase 05</dd>
          </div>
        </dl>
      </section>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-elevated text-ink">
      {leftOpenDesktop ? (
        <aside
          aria-label="Workspace navigation"
          className="hidden w-[264px] shrink-0 border-r border-hairline bg-cream/90 lg:block"
        >
          {sidebarContent}
        </aside>
      ) : null}

      {leftDrawerMobile ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation drawer"
        >
          <div
            className="fixed inset-0 bg-ink/35 backdrop-blur-[1px]"
            onClick={closeLeftDrawer}
            aria-hidden="true"
          />
          <aside
            ref={leftDrawerPanelRef}
            tabIndex={-1}
            className="relative z-10 h-full w-[270px] max-w-[85vw] border-r border-hairline bg-cream shadow-xl focus:outline-none"
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div
        inert={leftDrawerMobile || rightDrawerMobile}
        aria-hidden={leftDrawerMobile || rightDrawerMobile || undefined}
        className="flex min-w-0 flex-1 flex-col bg-elevated"
      >
        <header className="sticky top-0 z-20 flex min-h-13 items-center justify-between gap-3 border-b border-hairline bg-elevated/90 px-4 py-2 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              ref={leftDrawerTriggerRef}
              type="button"
              onClick={openLeftDrawer}
              aria-label="Open navigation sidebar"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setLeftOpenDesktop((prev) => !prev)}
              aria-label={
                leftOpenDesktop ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'
              }
              aria-expanded={leftOpenDesktop}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:inline-flex"
            >
              <PanelLeftIcon className="h-4 w-4" />
            </button>

            <nav aria-label="Breadcrumb" className="min-w-0 truncate text-xs text-ink-secondary">
              <ol className="flex items-center gap-1.5">
                <li className="truncate">{workspaceName}</li>
                <li aria-hidden="true">/</li>
                <li className="truncate font-medium text-ink">
                  {activePage?.title ?? (pageId ? 'Page' : 'Getting Started')}
                </li>
              </ol>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activePage ? (
              <span
                role="status"
                aria-live="polite"
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  saveStatusBadge(saveStatus).className
                }`}
              >
                {saveStatusBadge(saveStatus).label}
              </span>
            ) : null}

            <button
              ref={rightDrawerTriggerRef}
              type="button"
              onClick={openRightDrawer}
              aria-label="Open page context panel"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
            >
              <PanelRightIcon className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setRightOpenDesktop((prev) => !prev)}
              aria-label={rightOpenDesktop ? 'Collapse context panel' : 'Expand context panel'}
              aria-expanded={rightOpenDesktop}
              className="hidden h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:inline-flex"
            >
              <PanelRightIcon className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-8 sm:px-8 lg:py-12">
          <div className="mx-auto max-w-[740px] space-y-6">
            {toastError ? (
              <Toast variant="error" title={toastError} onDismiss={() => setToastError(null)} />
            ) : null}

            {activePage && saveStatus === 'error' ? (
              <Toast
                variant="error"
                title="Save failed — Retry"
                description={saveErrorMessage ?? 'Your local edits are preserved.'}
                action={
                  <Button variant="secondary" size="sm" onClick={() => retry()}>
                    Retry
                  </Button>
                }
              />
            ) : null}

            {activePage && saveStatus === 'conflict' ? (
              <Toast
                variant="warning"
                title="Version conflict detected"
                description="This page was updated elsewhere. Your local edits are preserved and have not been overwritten."
                action={
                  <Button variant="secondary" size="sm" onClick={() => setConflictDialogOpen(true)}>
                    Reload server version
                  </Button>
                }
              />
            ) : null}

            {pageLoading ? (
              <div role="status" aria-label="Loading page" className="space-y-4">
                <h1 className="sr-only">Loading page</h1>
                <Skeleton className="h-9 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : pageNotFound ? (
              <EmptyState
                icon={<FileTextIcon className="h-5 w-5" />}
                title="Page not found"
                description="This page does not exist or was moved to Trash."
                action={
                  <Button variant="primary" onClick={() => navigate('/app')}>
                    Back to workspace
                  </Button>
                }
              />
            ) : activePage ? (
              <>
                <div className="border-b border-hairline pb-4">
                  <h1 className="sr-only">{titleDraft || 'Untitled'}</h1>
                  <input
                    aria-label="Page title"
                    value={titleDraft}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setTitleDraft(nextTitle);
                      setTreePages((prev) =>
                        updateNodeTitleInTree(prev, activePage.id, nextTitle || 'Untitled'),
                      );
                      queueChange({ title: nextTitle });
                    }}
                    onBlur={() => flushNow()}
                    placeholder="Untitled"
                    className="w-full bg-transparent text-3xl font-bold tracking-[-0.025em] text-ink placeholder:text-ink-muted focus:outline-none sm:text-4xl"
                  />
                  <p className="mt-2 text-xs text-ink-secondary">Version {activePage.version}</p>
                  <PageMetadataStrip
                    pageId={activePage.id}
                    assignedTags={pageTags}
                    assignedCollections={pageCollections}
                    availableTags={availableTags}
                    availableCollections={availableCollections}
                    loading={pageLoading}
                    onPageTagsChange={(targetId, nextTags) => {
                      if (targetId === activePage.id) {
                        setPageTags(nextTags);
                        setRelatedRefreshToken((n) => n + 1);
                      }
                    }}
                    onPageCollectionsChange={(targetId, nextCollections) => {
                      if (targetId === activePage.id) {
                        setPageCollections(nextCollections);
                        setRelatedRefreshToken((n) => n + 1);
                      }
                    }}
                    onRefreshTaxonomy={loadTaxonomy}
                  />
                </div>

                <RichTextEditor
                  pageId={activePage.id}
                  contentJson={activePage.contentJson}
                  contentRevisionKey={editorRevisionKey}
                  onChange={(json) => queueChange({ contentJson: json })}
                  onBlur={() => flushNow()}
                  activePages={activeLinkablePages}
                  trashedPages={trashedPages}
                  onCreateLinkedPage={handleCreateLinkedPage}
                  onNavigateLinkedPage={handleNavigateLinkedPage}
                />
              </>
            ) : (
              <>
                <div className="border-b border-hairline pb-5">
                  <h1 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
                    Getting Started
                  </h1>
                  <p className="mt-2 text-xs text-ink-secondary">
                    Your personal knowledge workspace
                  </p>
                </div>

                <EmptyState
                  icon={<FileTextIcon className="h-5 w-5" />}
                  title="Create your first connected page"
                  description="Organise your notes into nested pages in the sidebar, rename them inline, or move them anywhere in your workspace tree."
                  action={
                    <Button variant="primary" size="md" onClick={() => void handleCreatePage(null)}>
                      <PlusIcon className="mr-1.5 inline h-4 w-4" />
                      New page
                    </Button>
                  }
                />
              </>
            )}
          </div>
        </main>
      </div>

      {rightOpenDesktop ? (
        <aside
          aria-label="Page context"
          className="hidden w-[332px] shrink-0 border-l border-hairline bg-canvas/95 lg:block"
        >
          {contextPanelContent}
        </aside>
      ) : null}

      {rightDrawerMobile ? (
        <div
          className="fixed inset-0 z-40 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Page context drawer"
        >
          <div
            className="fixed inset-0 bg-ink/35 backdrop-blur-[1px]"
            onClick={closeRightDrawer}
            aria-hidden="true"
          />
          <aside
            ref={rightDrawerPanelRef}
            tabIndex={-1}
            className="relative z-10 flex h-full w-[308px] max-w-[85vw] flex-col border-l border-hairline bg-canvas shadow-xl focus:outline-none"
          >
            <div className="flex justify-start border-b border-hairline px-3 py-2">
              <button
                ref={rightDrawerCloseRef}
                type="button"
                onClick={closeRightDrawer}
                aria-label="Close page context panel"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-secondary hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{contextPanelContent}</div>
          </aside>
        </div>
      ) : null}

      <Dialog
        open={conflictDialogOpen}
        onClose={() => setConflictDialogOpen(false)}
        title="Reload server version?"
        description="Reloading will discard your local unsaved changes on this page and load the latest saved version from the server."
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConflictDialogOpen(false)}>
            Keep local edits
          </Button>
          <Button
            variant="danger"
            loading={reloadingConflict}
            onClick={() => void handleReloadAfterConflict()}
          >
            Discard local & reload
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={trashedLinkTarget !== null}
        onClose={() => setTrashedLinkTarget(null)}
        title="Linked page is in Trash"
        description={
          trashedLinkTarget
            ? `"${trashedLinkTarget.title}" is currently in Trash. Restore it to open it, or review items in Trash.`
            : undefined
        }
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setTrashedLinkTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setTrashedLinkTarget(null);
              navigate('/app/trash');
            }}
          >
            Go to Trash
          </Button>
          <Button
            variant="primary"
            loading={restoringTrashedLink}
            onClick={() => void handleRestoreTrashedLink()}
          >
            Restore & open
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
