import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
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
  XIcon,
} from '../../components/ui/Icons';
import { useOptionalAuth } from '../auth/AuthContext';

export function WorkspaceShellPage() {
  const auth = useOptionalAuth();
  const navigate = useNavigate();
  const [leftOpenDesktop, setLeftOpenDesktop] = useState(true);
  const [rightOpenDesktop, setRightOpenDesktop] = useState(true);
  const [leftDrawerMobile, setLeftDrawerMobile] = useState(false);
  const [rightDrawerMobile, setRightDrawerMobile] = useState(false);

  const workspaceName = auth?.workspace?.name ?? 'Personal Workspace';
  const userLabel = auth?.user?.displayName ?? auth?.user?.email ?? 'Workspace Member';

  const handleLogout = async () => {
    if (auth) {
      await auth.logout();
      navigate('/login', { replace: true });
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Branding & Workspace Identity */}
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-5 w-5 items-center justify-center border border-vermilion text-[10px] font-semibold text-vermilion-text"
              aria-hidden="true"
            >
              T
            </span>
            <div>
              <p className="font-serif text-sm font-semibold text-ink">Tavlo</p>
              <p className="truncate text-xs text-ink-secondary">{workspaceName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLeftDrawerMobile(false)}
            aria-label="Close navigation sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Search Entry Point Placeholder */}
        <button
          type="button"
          className="flex min-h-10 w-full items-center justify-between rounded-md border border-hairline bg-elevated px-3 text-xs text-ink-secondary transition-colors hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
        >
          <span className="flex items-center gap-2">
            <SearchIcon className="h-3.5 w-3.5" />
            <span>Search workspace…</span>
          </span>
          <kbd className="font-mono text-[11px] text-ink-muted">⌘K</kbd>
        </button>

        {/* Pages Placeholder */}
        <section aria-label="Pages">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Pages
            </h2>
            <span className="text-[11px] text-ink-muted">Phase 04</span>
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            <li>
              <div className="flex items-center gap-2 rounded-md bg-tint-indigo px-2.5 py-1.5 font-medium text-indigo">
                <FileTextIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">Getting Started</span>
              </div>
            </li>
            <li className="px-2.5 py-1.5 text-xs text-ink-muted">
              Nested page tree will appear here.
            </li>
          </ul>
        </section>

        {/* Collections Placeholder */}
        <section aria-label="Collections">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Collections
            </h2>
          </div>
          <div className="mt-2 flex items-center gap-2 px-2.5 py-1.5 text-xs text-ink-secondary">
            <FolderIcon className="h-3.5 w-3.5 shrink-0" />
            <span>No collections yet</span>
          </div>
        </section>

        {/* Tags Placeholder */}
        <section aria-label="Tags">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Tags
            </h2>
          </div>
          <div className="mt-2 flex items-center gap-2 px-2.5 py-1.5 text-xs text-ink-secondary">
            <TagIcon className="h-3.5 w-3.5 shrink-0" />
            <span>No tags yet</span>
          </div>
        </section>
      </div>

      <div className="space-y-2 border-t border-hairline pt-3 text-xs text-ink-secondary">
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
        <h3 className="text-xs font-semibold text-ink">Backlinks</h3>
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          Pages that link here using <code className="font-mono text-ink">[[page]]</code> will
          appear in this section.
        </div>
      </section>

      <section aria-label="Related pages" className="space-y-2">
        <h3 className="text-xs font-semibold text-ink">Related Pages</h3>
        <div className="rounded-md border border-hairline bg-canvas p-3 text-xs leading-relaxed text-ink-secondary">
          Rule-based suggestions with clear explanations will appear here as your workspace grows.
        </div>
      </section>

      <section aria-label="Page information" className="space-y-2">
        <h3 className="text-xs font-semibold text-ink">Page Information</h3>
        <dl className="space-y-1.5 rounded-md border border-hairline bg-canvas p-3 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-ink-secondary">Status</dt>
            <dd className="font-medium text-ink">Shell preview</dd>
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
    <div className="flex min-h-screen w-full overflow-x-hidden bg-canvas text-ink">
      {/* Desktop Left Sidebar */}
      {leftOpenDesktop ? (
        <aside
          aria-label="Workspace navigation"
          className="hidden w-[260px] shrink-0 border-r border-hairline bg-surface lg:block"
        >
          {sidebarContent}
        </aside>
      ) : null}

      {/* Mobile Left Sidebar Drawer */}
      {leftDrawerMobile ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation drawer"
        >
          <div
            className="fixed inset-0 bg-ink/35"
            onClick={() => setLeftDrawerMobile(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[270px] max-w-[85vw] border-r border-hairline bg-surface">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Center Main Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-canvas">
        {/* Workspace Top Bar */}
        <header className="flex min-h-13 items-center justify-between gap-3 border-b border-hairline px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {/* Mobile Sidebar Toggle */}
            <button
              type="button"
              onClick={() => setLeftDrawerMobile(true)}
              aria-label="Open navigation sidebar"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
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

            {/* Breadcrumb Placeholder */}
            <nav aria-label="Breadcrumb" className="min-w-0 truncate text-xs text-ink-secondary">
              <ol className="flex items-center gap-1.5">
                <li className="truncate">{workspaceName}</li>
                <li aria-hidden="true">/</li>
                <li className="truncate font-medium text-ink">Getting Started</li>
              </ol>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-hairline bg-cream px-2.5 py-0.5 text-xs text-ink-secondary sm:inline-block">
              Layout preview
            </span>

            {/* Mobile Context Drawer Toggle */}
            <button
              type="button"
              onClick={() => setRightDrawerMobile(true)}
              aria-label="Open page context panel"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-indigo lg:hidden"
            >
              <PanelRightIcon className="h-5 w-5" />
            </button>

            {/* Desktop Context Panel Toggle */}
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

        {/* Calm Writing Surface (Flat canvas, no decorative grain or patterns) */}
        <main className="flex-1 px-4 py-8 sm:px-8 lg:py-12">
          <div className="mx-auto max-w-[740px] space-y-8">
            <div className="border-b border-hairline pb-5">
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Getting Started
              </h1>
              <p className="mt-2 text-xs text-ink-secondary">
                Workspace shell placeholder · Structured editor arrives in Phase 05
              </p>
            </div>

            <EmptyState
              icon={<FileTextIcon className="h-5 w-5" />}
              title="Create your first connected page"
              description="In Tavlo, every note lives in your personal workspace tree and connects to other ideas with stable internal links. Once page management and the editor are enabled in Phases 04–05, you will start writing right here."
              action={
                <Button variant="primary" size="md" disabled>
                  <PlusIcon className="mr-1.5 inline h-4 w-4" />
                  New page (Phase 04)
                </Button>
              }
            />

            <section
              aria-label="Editor surface placeholder"
              className="rounded-lg border border-dashed border-border-strong bg-canvas p-6"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                Editor Surface Placeholder
              </p>
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-ink-secondary">
                This central column stays flat, quiet, and constrained to 65–72 characters per line
                for comfortable long-form reading and writing.
              </p>
            </section>
          </div>
        </main>
      </div>

      {/* Desktop Right Context Panel */}
      {rightOpenDesktop ? (
        <aside
          aria-label="Page context"
          className="hidden w-[320px] shrink-0 border-l border-hairline bg-surface lg:block"
        >
          {contextPanelContent}
        </aside>
      ) : null}

      {/* Mobile Right Context Drawer */}
      {rightDrawerMobile ? (
        <div
          className="fixed inset-0 z-40 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Page context drawer"
        >
          <div
            className="fixed inset-0 bg-ink/35"
            onClick={() => setRightDrawerMobile(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[300px] max-w-[85vw] border-l border-hairline bg-surface">
            {contextPanelContent}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
