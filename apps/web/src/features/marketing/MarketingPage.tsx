import { TAVLO_PILLARS } from '@tavlo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  FileTextIcon,
  FolderIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
} from '../../components/ui/Icons';
import { useOptionalAuth } from '../auth/AuthContext';
import { HeroLandscape } from './HeroLandscape';
import { useScrollReveal } from './useScrollReveal';

type ShowcaseTab = 'editor' | 'graph' | 'search';

export function MarketingPage() {
  const auth = useOptionalAuth();
  const isAuthenticated = auth?.status === 'authenticated';
  const [scrolled, setScrolled] = useState(false);
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('editor');
  const showcaseReveal = useScrollReveal<HTMLElement>();
  const pillarsReveal = useScrollReveal<HTMLElement>();
  const discoverReveal = useScrollReveal<HTMLElement>();
  const [motionPaused, setMotionPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMotionPaused(true);
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      data-motion={motionPaused ? 'paused' : 'active'}
      className="min-h-screen bg-canvas text-ink"
    >
      {/* Floating Translucent Navigation */}
      <header className="fixed inset-x-0 top-0 z-40 px-4 pt-3 sm:px-8 sm:pt-4">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-4 py-2.5 transition-[background-color,border-color,box-shadow] duration-200 sm:px-5 ${
            scrolled
              ? 'border border-hairline bg-elevated/95 text-ink shadow-md backdrop-blur-md'
              : 'border border-white/25 bg-ink/25 text-white backdrop-blur-md'
          }`}
        >
          <Link
            to="/"
            aria-label="Tavlo home"
            className={`font-[family-name:var(--font-pixel)] text-[1.65rem] leading-none font-semibold tracking-[-0.02em] focus-visible:outline-2 focus-visible:outline-offset-4 ${
              scrolled
                ? 'text-ink focus-visible:outline-indigo'
                : 'text-white focus-visible:outline-white'
            }`}
          >
            tavlo
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-3 sm:gap-5">
            <a
              href="#showcase"
              className={`hidden text-sm font-medium transition-colors sm:inline-block ${
                scrolled ? 'text-ink-secondary hover:text-ink' : 'text-white/90 hover:text-white'
              }`}
            >
              Workspace
            </a>
            <a
              href="#pillars"
              className={`hidden text-sm font-medium transition-colors sm:inline-block ${
                scrolled ? 'text-ink-secondary hover:text-ink' : 'text-white/90 hover:text-white'
              }`}
            >
              Features
            </a>
            <a
              href="#discover"
              className={`hidden text-sm font-medium transition-colors md:inline-block ${
                scrolled ? 'text-ink-secondary hover:text-ink' : 'text-white/90 hover:text-white'
              }`}
            >
              Graph & Search
            </a>
            {isAuthenticated ? (
              <Link
                to="/app"
                className="inline-flex min-h-9 items-center rounded-xl bg-white px-4 text-sm font-semibold text-ink shadow-xs transition-transform duration-150 hover:bg-tint-indigo active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
              >
                Open Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium transition-colors ${
                    scrolled ? 'text-ink hover:bg-surface' : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className={`inline-flex min-h-9 items-center rounded-xl px-4 text-sm font-semibold shadow-xs transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    scrolled
                      ? 'bg-indigo text-white hover:bg-indigo-hover focus-visible:outline-indigo'
                      : 'bg-white text-ink hover:bg-tint-indigo focus-visible:outline-white'
                  }`}
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Immersive Sunlit Garden Workspace Hero */}
        <section className="relative flex min-h-[680px] flex-col justify-between overflow-hidden pt-24 pb-16 sm:min-h-[740px] sm:pt-28 lg:min-h-[780px]">
          <HeroLandscape />

          <div className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 pt-6 sm:px-8 lg:grid-cols-12 lg:pt-12">
            {/* Hero Left Copy */}
            <div className="lg:col-span-6">
              <h1 className="text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-white drop-shadow-xs sm:text-5xl lg:text-[3.75rem]">
                Tavlo — Your ideas, connected.
              </h1>
              <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-white/95 drop-shadow-xs sm:text-lg">
                Write structured notes, nest pages naturally, and rediscover every thread through
                stable internal links, backlinks, ranked search, and a local knowledge graph.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={isAuthenticated ? '/app' : '/register'}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink shadow-md transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-tint-indigo active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>{isAuthenticated ? 'Open workspace' : 'Create your workspace'}</span>
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <a
                  href="#showcase"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/35 bg-ink/25 px-5 text-sm font-medium text-white backdrop-blur-md transition-[background-color,transform] duration-150 hover:bg-ink/35 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Explore the workspace</span>
                </a>
              </div>
            </div>

            {/* Hero Right Floating Tavlo Knowledge Cards */}
            <div className="flex flex-col gap-3 sm:max-w-sm lg:col-span-6 lg:ml-auto lg:w-full lg:max-w-md lg:pt-8">
              <div
                className={`rounded-2xl border border-white/60 bg-elevated/92 p-4 text-ink shadow-lg backdrop-blur-md ${
                  motionPaused ? '' : 'tavlo-motion-float'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-indigo">
                    <span className="h-2 w-2 rounded-full bg-meadow" aria-hidden="true" />
                    Internal link synced
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">Just now</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-ink">
                  Distributed Systems → Database Indexing
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Stable page ID link added · Backlinks updated automatically
                </p>
              </div>

              <div
                className={`rounded-2xl border border-white/60 bg-elevated/92 p-4 text-ink shadow-lg backdrop-blur-md sm:ml-6 ${
                  motionPaused ? '' : 'tavlo-motion-float-delayed'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-meadow-deep">
                    <FolderIcon className="h-3.5 w-3.5 text-meadow" />2 new graph bridges
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">Depth 2</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-ink">PostgreSQL Full-Text Search</p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Connected across Architecture &amp; Learning collections
                </p>
              </div>

              <div className="rounded-2xl border border-white/60 bg-elevated/92 p-4 text-ink shadow-lg backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary">
                    <FileTextIcon className="h-3.5 w-3.5 text-indigo" />
                    Revision checkpoint saved
                  </span>
                  <span className="rounded-full bg-tint-meadow px-2 py-0.5 text-[11px] font-medium text-meadow-deep">
                    Saved
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-ink">
                  Tavlo Knowledge Workspace · v14
                </p>
              </div>
            </div>
          </div>

          {/* Bottom-Center Scroll Prompt Pill */}
          <div className="relative z-10 mx-auto mt-10 px-4">
            <a
              href="#showcase"
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-elevated px-4 py-2 text-xs font-semibold text-ink shadow-md transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
            >
              <span className="h-2 w-2 rounded-full bg-meadow" aria-hidden="true" />
              <span>See how Tavlo connects your knowledge</span>
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </section>

        {/* Product Showcase: Interactive Framed Workspace Window */}
        <section
          id="showcase"
          ref={showcaseReveal.ref}
          data-visible={showcaseReveal.visible}
          className="tavlo-reveal mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
              A calm workspace built for deep, connected thinking
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
              Switch between writing, local graph exploration, and ranked search inside one cohesive
              workspace.
            </p>
            <div
              role="tablist"
              aria-label="Workspace preview modes"
              className="mt-6 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-hairline bg-elevated p-1.5 shadow-xs"
            >
              {(
                [
                  { id: 'editor', label: 'Editor & Links' },
                  { id: 'graph', label: 'Knowledge Graph' },
                  { id: 'search', label: 'Search & Revisions' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-indigo ${
                    activeTab === tab.id
                      ? 'bg-ink text-white shadow-2xs'
                      : 'text-ink-secondary hover:bg-surface hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-10 overflow-hidden rounded-3xl border border-hairline bg-elevated shadow-xl">
            {/* Window Chrome */}
            <div className="flex items-center justify-between border-b border-hairline bg-cream px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-vermilion-soft" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-gold-soft" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-meadow" aria-hidden="true" />
                <span className="ml-2 font-mono text-xs text-ink-muted">
                  {activeTab === 'editor'
                    ? 'tavlo.app /app/pages/distributed-systems'
                    : activeTab === 'graph'
                      ? 'tavlo.app /app/graph?depth=2'
                      : 'tavlo.app /app/search?q=consensus'}
                </span>
              </div>
              <span className="rounded-full bg-tint-meadow px-2.5 py-0.5 text-xs font-medium text-meadow-deep">
                Autosaved
              </span>
            </div>

            {activeTab === 'editor' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="border-b border-hairline bg-cream/60 p-4 lg:col-span-3 lg:border-r lg:border-b-0">
                  <p className="text-xs font-semibold text-ink-muted">Workspace Pages</p>
                  <ul className="mt-3 space-y-1 text-sm">
                    <li className="rounded-xl px-2.5 py-1.5 font-medium text-ink-secondary">
                      Computer Science Hub
                    </li>
                    <li className="ml-3 rounded-xl bg-tint-indigo px-2.5 py-1.5 font-semibold text-indigo">
                      Distributed Systems
                    </li>
                    <li className="ml-3 rounded-xl px-2.5 py-1.5 text-ink-secondary">
                      Database Internals
                    </li>
                    <li className="rounded-xl px-2.5 py-1.5 font-medium text-ink-secondary">
                      AI &amp; Machine Learning
                    </li>
                    <li className="ml-3 rounded-xl px-2.5 py-1.5 text-ink-secondary">
                      Retrieval-Augmented Gen
                    </li>
                  </ul>
                </div>

                <div className="p-6 lg:col-span-6 lg:p-8">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-tint-indigo px-2.5 py-0.5 text-xs font-medium text-indigo">
                      #systems
                    </span>
                    <span className="rounded-full bg-tint-meadow px-2.5 py-0.5 text-xs font-medium text-meadow-deep">
                      #architecture
                    </span>
                    <span className="rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-xs text-ink-secondary">
                      Core Foundations
                    </span>
                  </div>
                  <h3 className="mt-4 text-2xl font-bold tracking-tight text-ink">
                    Distributed Systems &amp; Consensus
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                    Replication logs and Raft leader election ensure durable state across nodes.
                    Pair these invariants with{' '}
                    <span className="inline-flex items-center gap-1 rounded-md bg-tint-indigo px-1.5 py-0.5 font-medium text-indigo">
                      [[Database Internals &amp; Indexing]]
                    </span>{' '}
                    and{' '}
                    <span className="inline-flex items-center gap-1 rounded-md bg-tint-indigo px-1.5 py-0.5 font-medium text-indigo">
                      [[PostgreSQL Full-Text Search]]
                    </span>{' '}
                    when designing low-latency read paths.
                  </p>
                </div>

                <div className="border-t border-hairline bg-cream/40 p-4 lg:col-span-3 lg:border-t-0 lg:border-l">
                  <p className="text-xs font-semibold text-ink-muted">Local Graph (Depth 2)</p>
                  <div className="mt-3 rounded-xl border border-hairline bg-elevated p-3">
                    <svg viewBox="0 0 220 130" className="h-28 w-full" aria-hidden="true">
                      <line x1="110" y1="65" x2="45" y2="32" stroke="#B6C6BA" strokeWidth="1.75" />
                      <line x1="110" y1="65" x2="175" y2="34" stroke="#B6C6BA" strokeWidth="1.75" />
                      <line x1="110" y1="65" x2="55" y2="104" stroke="#B6C6BA" strokeWidth="1.75" />
                      <line
                        x1="110"
                        y1="65"
                        x2="172"
                        y2="102"
                        stroke="#B6C6BA"
                        strokeWidth="1.75"
                      />
                      <circle cx="110" cy="65" r="11" fill="#1677D2" />
                      <circle cx="45" cy="32" r="7" fill="#1E8247" />
                      <circle cx="175" cy="34" r="7" fill="#1E8247" />
                      <circle cx="55" cy="104" r="6" fill="#3496EE" />
                      <circle cx="172" cy="102" r="6" fill="#3496EE" />
                    </svg>
                  </div>
                  <p className="mt-4 text-xs font-semibold text-ink-muted">Backlinks (3)</p>
                  <div className="mt-2 space-y-1.5 text-xs">
                    <div className="rounded-xl border border-hairline bg-elevated px-2.5 py-1.5 font-medium text-ink">
                      System Design Interview Notes
                    </div>
                    <div className="rounded-xl border border-hairline bg-elevated px-2.5 py-1.5 font-medium text-ink">
                      Realtime Telemetry Dashboard
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === 'graph' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="tavlo-graph-backdrop flex min-h-[270px] items-center justify-center p-6 lg:col-span-8">
                  <svg viewBox="0 0 420 220" className="h-52 w-full max-w-md" aria-hidden="true">
                    <line x1="210" y1="110" x2="110" y2="54" stroke="#1677D2" strokeWidth="2" />
                    <line x1="210" y1="110" x2="318" y2="58" stroke="#1677D2" strokeWidth="2" />
                    <line x1="210" y1="110" x2="118" y2="170" stroke="#B6C6BA" strokeWidth="1.75" />
                    <line x1="210" y1="110" x2="310" y2="166" stroke="#B6C6BA" strokeWidth="1.75" />
                    <line x1="110" y1="54" x2="48" y2="108" stroke="#B6C6BA" strokeWidth="1.5" />
                    <line x1="318" y1="58" x2="372" y2="114" stroke="#B6C6BA" strokeWidth="1.5" />
                    <circle cx="210" cy="110" r="18" fill="#1677D2" />
                    <circle
                      cx="110"
                      cy="54"
                      r="12"
                      fill="#FFFFFF"
                      stroke="#1E8247"
                      strokeWidth="3"
                    />
                    <circle
                      cx="318"
                      cy="58"
                      r="12"
                      fill="#FFFFFF"
                      stroke="#1E8247"
                      strokeWidth="3"
                    />
                    <circle
                      cx="118"
                      cy="170"
                      r="12"
                      fill="#FFFFFF"
                      stroke="#1E8247"
                      strokeWidth="3"
                    />
                    <circle
                      cx="310"
                      cy="166"
                      r="12"
                      fill="#FFFFFF"
                      stroke="#1E8247"
                      strokeWidth="3"
                    />
                    <circle
                      cx="48"
                      cy="108"
                      r="8"
                      fill="#EAF1F7"
                      stroke="#7A8C9E"
                      strokeWidth="2"
                    />
                    <circle
                      cx="372"
                      cy="114"
                      r="8"
                      fill="#EAF1F7"
                      stroke="#7A8C9E"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <div className="border-t border-hairline bg-cream/40 p-5 lg:col-span-4 lg:border-t-0 lg:border-l">
                  <p className="text-xs font-semibold text-ink-muted">Synchronized Connections</p>
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="rounded-xl border border-indigo/25 bg-tint-indigo px-3 py-2 font-semibold text-indigo">
                      Tavlo Knowledge Workspace (Center)
                    </div>
                    <div className="rounded-xl border border-hairline bg-elevated px-3 py-2 font-medium text-ink">
                      NestJS Backend Architecture · 1 hop
                    </div>
                    <div className="rounded-xl border border-hairline bg-elevated px-3 py-2 font-medium text-ink">
                      PostgreSQL Full-Text Search · 1 hop
                    </div>
                    <div className="rounded-xl border border-hairline bg-elevated px-3 py-2 text-ink-secondary">
                      Graph Traversal (BFS &amp; DFS) · 2 hops
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 p-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <p className="text-xs font-semibold text-ink-muted">Ranked Full-Text Search</p>
                  <div className="rounded-xl border border-hairline bg-canvas p-3.5">
                    <p className="text-sm font-semibold text-ink">
                      Distributed Systems &amp; Consensus
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Replication logs and Raft{' '}
                      <mark className="rounded bg-tint-gold px-1 text-ink">consensus</mark> ensure
                      durable state across nodes.
                    </p>
                  </div>
                  <div className="rounded-xl border border-hairline bg-canvas p-3.5">
                    <p className="text-sm font-semibold text-ink">System Design Interview Notes</p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Related notes: Distributed Systems &amp;{' '}
                      <mark className="rounded bg-tint-gold px-1 text-ink">Consensus</mark>,
                      Database Internals.
                    </p>
                  </div>
                </div>
                <div className="space-y-3 border-t border-hairline pt-4 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
                  <p className="text-xs font-semibold text-ink-muted">Non-Destructive Revisions</p>
                  <div className="rounded-xl border border-hairline bg-cream/60 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink">Manual checkpoint</span>
                      <span className="rounded-full bg-tint-meadow px-2 py-0.5 font-medium text-meadow-deep">
                        manual
                      </span>
                    </div>
                    <p className="mt-1 text-ink-secondary">
                      Restoring always saves a pre_restore snapshot first.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Four Pillars — Art-Directed Illustrated Bento Scenes */}
        <section
          id="pillars"
          ref={pillarsReveal.ref}
          data-visible={pillarsReveal.visible}
          className="tavlo-reveal border-t border-hairline bg-canvas py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
                Four pillars designed to work together
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                Each capability lives in its own calm space — thoughtfully composed so writing,
                organising, connecting, and discovering reinforce one another.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {TAVLO_PILLARS.map((pillar, index) => {
                const config = [
                  {
                    span: 'lg:col-span-7',
                    image: '/images/pillar-writing.webp',
                    delay: '0ms',
                    previewTitle: 'Architecture Notes',
                    previewBadge: 'Saved',
                    previewBadgeClass: 'bg-tint-meadow text-meadow-deep',
                    previewBody:
                      'Structured TipTap headings, checklists, code blocks, and reliable autosave.',
                  },
                  {
                    span: 'lg:col-span-5',
                    image: '/images/pillar-organising.webp',
                    delay: '80ms',
                    previewTitle: 'Core Foundations',
                    previewBadge: '12 pages',
                    previewBadgeClass: 'bg-tint-indigo text-indigo',
                    previewBody: '#systems · #architecture · Nested up to 10 levels.',
                  },
                  {
                    span: 'lg:col-span-5',
                    image: '/images/pillar-connecting.webp',
                    delay: '120ms',
                    previewTitle: '[[Database Internals]]',
                    previewBadge: '7 backlinks',
                    previewBadgeClass: 'bg-tint-meadow text-meadow-deep',
                    previewBody: 'Stable UUID links survive every rename and tree move.',
                  },
                  {
                    span: 'lg:col-span-7',
                    image: '/images/pillar-discovering.webp',
                    delay: '180ms',
                    previewTitle: 'Local Graph & Related Pages',
                    previewBadge: 'Depth 2',
                    previewBadgeClass: 'bg-tint-indigo text-indigo',
                    previewBody:
                      'Explore 2-hop neighborhoods and explainable shared-tag suggestions.',
                  },
                ][index]!;

                return (
                  <article
                    key={pillar.id}
                    style={{ '--reveal-delay': config.delay } as React.CSSProperties}
                    className={`group relative flex min-h-[420px] flex-col justify-between overflow-hidden rounded-3xl border border-hairline bg-ink shadow-md transition-shadow duration-300 hover:shadow-xl ${config.span}`}
                  >
                    <img
                      src={config.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.03]"
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(14, 24, 18, 0.72) 0%, rgba(14, 24, 18, 0.25) 48%, rgba(14, 24, 18, 0.55) 100%)',
                      }}
                      aria-hidden="true"
                    />

                    {/* Top Typography Overlay */}
                    <div className="relative z-10 max-w-md p-6 text-white sm:p-8">
                      <h3 className="text-2xl font-bold tracking-tight text-white sm:text-[1.75rem]">
                        {pillar.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-white/90 sm:text-base">
                        {pillar.summary}
                      </p>
                    </div>

                    {/* Bottom Frosted Tavlo UI Overlay */}
                    <div className="relative z-10 p-5 sm:p-6">
                      <div className="rounded-2xl border border-white/55 bg-elevated/92 p-4 text-ink shadow-lg backdrop-blur-md transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-ink">{config.previewTitle}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${config.previewBadgeClass}`}
                          >
                            {config.previewBadge}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                          {config.previewBody}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Finding & Revisions Band */}
        <section
          id="discover"
          ref={discoverReveal.ref}
          data-visible={discoverReveal.visible}
          className="tavlo-reveal mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Search Card with Illustrated Study Window */}
            <article className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-hairline bg-elevated p-6 shadow-xs transition-shadow duration-300 hover:shadow-lg sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo/15 bg-tint-indigo px-3 py-1 text-xs font-semibold text-indigo">
                    <SearchIcon className="h-3.5 w-3.5" />
                    Ranked Full-Text Search
                  </span>
                  <span className="rounded-full border border-hairline bg-canvas px-2.5 py-1 font-mono text-[11px] font-medium text-ink-secondary">
                    Cmd+K
                  </span>
                </div>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
                  Ranked PostgreSQL search &amp; Cmd+K palette
                </h2>
                <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Find any note in milliseconds with weighted title/body ranking, tag &amp;
                  collection filters, and safe highlighted snippets.
                </p>
              </div>

              <div className="relative mt-6 flex min-h-[280px] flex-col justify-end overflow-hidden rounded-2xl border border-hairline p-4 sm:p-5">
                <img
                  src="/images/discover-search.webp"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.03]"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(19, 28, 22, 0.04) 0%, rgba(19, 28, 22, 0.34) 100%)',
                  }}
                  aria-hidden="true"
                />

                <div className="relative z-10 rounded-2xl border border-white/65 bg-elevated/95 p-4 text-ink shadow-xl backdrop-blur-md transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1">
                  <div className="flex items-center justify-between gap-2 border-b border-hairline pb-2.5 text-xs">
                    <span className="flex items-center gap-2 font-medium text-ink">
                      <SearchIcon className="h-3.5 w-3.5 text-indigo" />
                      <span>Search: &ldquo;consensus&rdquo;</span>
                    </span>
                    <kbd className="rounded-md border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                      Cmd+K
                    </kbd>
                  </div>
                  <div className="mt-3 rounded-xl border border-hairline bg-canvas/85 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        Distributed Systems &amp; Consensus
                      </p>
                      <span className="rounded-full bg-tint-indigo px-2 py-0.5 text-[10px] font-semibold text-indigo">
                        #systems
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      Replication logs and Raft{' '}
                      <mark className="rounded bg-tint-gold px-1 font-medium text-ink">
                        consensus
                      </mark>{' '}
                      ensure durable state across nodes.
                    </p>
                  </div>
                </div>
              </div>
            </article>

            {/* Revision History Card with Illustrated Archival Desk */}
            <article className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-hairline bg-elevated p-6 shadow-xs transition-shadow duration-300 hover:shadow-lg sm:p-8 lg:col-span-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-meadow/20 bg-tint-meadow px-3 py-1 text-xs font-semibold text-meadow-deep">
                    <FileTextIcon className="h-3.5 w-3.5" />
                    Revision History
                  </span>
                  <span className="rounded-full border border-hairline bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                    Non-destructive
                  </span>
                </div>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
                  Safe, non-destructive revision history
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Automatic 5-minute snapshots, manual checkpoints, side-by-side preview, and
                  non-destructive restore that always preserves your current draft first.
                </p>
              </div>

              <div className="relative mt-6 flex min-h-[280px] flex-col justify-end overflow-hidden rounded-2xl border border-hairline p-4 sm:p-5">
                <img
                  src="/images/discover-revisions.webp"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.03]"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(19, 28, 22, 0.04) 0%, rgba(19, 28, 22, 0.36) 100%)',
                  }}
                  aria-hidden="true"
                />

                <ul className="relative z-10 space-y-2.5 text-xs transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1">
                  <li className="flex items-center justify-between gap-2 rounded-xl border border-white/65 bg-elevated/95 px-3.5 py-3 text-ink shadow-lg backdrop-blur-md">
                    <span className="font-semibold">Checkpoint · Architecture finalized</span>
                    <span className="shrink-0 rounded-full bg-tint-meadow px-2.5 py-0.5 text-[11px] font-semibold text-meadow-deep">
                      manual
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2 rounded-xl border border-white/65 bg-elevated/95 px-3.5 py-3 text-ink shadow-lg backdrop-blur-md">
                    <span className="font-medium">Autosave snapshot</span>
                    <span className="font-mono text-[11px] text-ink-muted">5m ago</span>
                  </li>
                </ul>
              </div>
            </article>
          </div>
        </section>

        {/* Final CTA & Pixel-Sky Footer */}
        <footer className="relative overflow-hidden border-t border-hairline bg-elevated">
          <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-8 sm:py-20">
            <h2 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
              Start building your connected notebook
            </h2>
            <p className="mx-auto mt-3 max-w-[48ch] text-base text-ink-secondary">
              One private personal workspace. No team bloat, no distractions — just clear writing
              and lasting connections.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={isAuthenticated ? '/app' : '/register'}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white shadow-sm transition-transform duration-150 hover:bg-indigo active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
              >
                <span>{isAuthenticated ? 'Open workspace' : 'Create your workspace'}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center rounded-full border border-border-strong bg-elevated px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
              >
                Sign in
              </Link>
            </div>
          </div>

          {/* Full-Bleed Sunlit Sky & Leafy Branches Footer */}
          <div className="relative overflow-hidden px-4 pt-24 pb-10 text-white sm:px-8">
            <img
              src="/images/footer-sky.webp"
              alt=""
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, #ffffff 0%, rgba(255,255,255,0.35) 18%, rgba(16,58,108,0.48) 100%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 pt-10 sm:flex-row sm:items-end">
              <div>
                <p className="font-serif text-5xl font-semibold tracking-tight text-white sm:text-6xl">
                  Tavlo
                </p>
                <p className="mt-2 text-sm text-white/85">
                  Personal knowledge workspace — Writing, Organising, Connecting, Discovering.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setMotionPaused((prev) => !prev)}
                  aria-pressed={motionPaused}
                  className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {motionPaused ? (
                    <>
                      <PlayIcon className="h-3.5 w-3.5" />
                      <span>Resume motion</span>
                    </>
                  ) : (
                    <>
                      <PauseIcon className="h-3.5 w-3.5" />
                      <span>Pause motion</span>
                    </>
                  )}
                </button>
                <Link
                  to="/app"
                  className="text-xs font-medium text-white/90 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  Workspace
                </Link>
              </div>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
