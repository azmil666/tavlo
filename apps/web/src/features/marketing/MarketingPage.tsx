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
  TagIcon,
} from '../../components/ui/Icons';
import { TavloBrandMark } from '../../components/ui/TavloBrandMark';
import { useOptionalAuth } from '../auth/AuthContext';
import { HeroLandscape } from './HeroLandscape';

export function MarketingPage() {
  const auth = useOptionalAuth();
  const isAuthenticated = auth?.status === 'authenticated';
  const [scrolled, setScrolled] = useState(false);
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
            className={`flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 ${
              scrolled
                ? 'text-ink focus-visible:outline-indigo'
                : 'text-white focus-visible:outline-white'
            }`}
          >
            <TavloBrandMark className="h-6 w-6 shrink-0" />
            <span>Tavlo</span>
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

        {/* Product Showcase: Framed Workspace Window */}
        <section id="showcase" className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
              A calm workspace built for deep, connected thinking
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
              Every page combines distraction-free rich-text writing with live backlinks, tags,
              collections, and an interactive neighborhood graph.
            </p>
          </div>

          <div className="mt-12 overflow-hidden rounded-2xl border border-hairline bg-elevated shadow-xl">
            {/* Window Chrome */}
            <div className="flex items-center justify-between border-b border-hairline bg-cream px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-vermilion-soft" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-gold-soft" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-meadow" aria-hidden="true" />
                <span className="ml-2 font-mono text-xs text-ink-muted">
                  tavlo.app /app/pages/distributed-systems
                </span>
              </div>
              <span className="rounded-full bg-tint-meadow px-2.5 py-0.5 text-xs font-medium text-meadow-deep">
                Autosaved
              </span>
            </div>

            {/* Three-Pane Workspace Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Sidebar Preview */}
              <div className="border-b border-hairline bg-cream/60 p-4 lg:col-span-3 lg:border-r lg:border-b-0">
                <p className="text-xs font-semibold text-ink-muted">Workspace Pages</p>
                <ul className="mt-3 space-y-1 text-sm">
                  <li className="rounded-lg px-2.5 py-1.5 font-medium text-ink-secondary">
                    Computer Science Hub
                  </li>
                  <li className="ml-3 rounded-lg bg-tint-indigo px-2.5 py-1.5 font-semibold text-indigo">
                    Distributed Systems
                  </li>
                  <li className="ml-3 rounded-lg px-2.5 py-1.5 text-ink-secondary">
                    Database Internals
                  </li>
                  <li className="rounded-lg px-2.5 py-1.5 font-medium text-ink-secondary">
                    AI &amp; Machine Learning
                  </li>
                  <li className="ml-3 rounded-lg px-2.5 py-1.5 text-ink-secondary">
                    Retrieval-Augmented Gen
                  </li>
                </ul>
              </div>

              {/* Center Editor Preview */}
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
                  Replication logs and Raft leader election ensure durable state across nodes. Pair
                  these invariants with{' '}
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

              {/* Right Context Panel Preview */}
              <div className="border-t border-hairline bg-cream/40 p-4 lg:col-span-3 lg:border-t-0 lg:border-l">
                <p className="text-xs font-semibold text-ink-muted">Local Graph (Depth 2)</p>
                <div className="mt-3 rounded-xl border border-hairline bg-elevated p-3">
                  <svg viewBox="0 0 220 130" className="h-28 w-full" aria-hidden="true">
                    <line x1="110" y1="65" x2="45" y2="32" stroke="#B6C6BA" strokeWidth="1.75" />
                    <line x1="110" y1="65" x2="175" y2="34" stroke="#B6C6BA" strokeWidth="1.75" />
                    <line x1="110" y1="65" x2="55" y2="104" stroke="#B6C6BA" strokeWidth="1.75" />
                    <line x1="110" y1="65" x2="172" y2="102" stroke="#B6C6BA" strokeWidth="1.75" />
                    <circle cx="110" cy="65" r="11" fill="#1677D2" />
                    <circle cx="45" cy="32" r="7" fill="#1E8247" />
                    <circle cx="175" cy="34" r="7" fill="#1E8247" />
                    <circle cx="55" cy="104" r="6" fill="#3496EE" />
                    <circle cx="172" cy="102" r="6" fill="#3496EE" />
                  </svg>
                </div>
                <p className="mt-4 text-xs font-semibold text-ink-muted">Backlinks (3)</p>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="rounded-lg border border-hairline bg-elevated px-2.5 py-1.5 font-medium text-ink">
                    System Design Interview Notes
                  </div>
                  <div className="rounded-lg border border-hairline bg-elevated px-2.5 py-1.5 font-medium text-ink">
                    Realtime Telemetry Dashboard
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Four Pillars — Asymmetric Alternating Compositions */}
        <section id="pillars" className="border-t border-hairline bg-elevated py-16 sm:py-24">
          <div className="mx-auto max-w-6xl space-y-16 px-4 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
                Four pillars designed to work together
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                No cluttered dashboards or bolted-on AI chat. Every part of Tavlo reinforces clear
                writing and lasting connections.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              {TAVLO_PILLARS.map((pillar, index) => {
                const accents = [
                  { badge: 'bg-tint-indigo text-indigo', border: 'border-indigo/20' },
                  { badge: 'bg-tint-meadow text-meadow-deep', border: 'border-meadow/20' },
                  { badge: 'bg-tint-gold text-gold', border: 'border-gold/25' },
                  { badge: 'bg-tint-indigo text-indigo', border: 'border-sky/25' },
                ];
                const style = accents[index % accents.length]!;
                return (
                  <article
                    key={pillar.id}
                    className={`flex flex-col justify-between rounded-2xl border ${style.border} bg-canvas p-7 transition-shadow duration-150 hover:shadow-md`}
                  >
                    <div>
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${style.badge}`}
                      >
                        {pillar.title}
                      </span>
                      <h3 className="mt-4 text-2xl font-bold tracking-tight text-ink">
                        {pillar.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
                        {pillar.summary}
                      </p>
                    </div>

                    <div className="mt-6 rounded-xl border border-hairline bg-elevated p-4 text-xs text-ink-secondary">
                      {pillar.id === 'writing' && (
                        <div className="flex items-center justify-between">
                          <span>TipTap rich blocks · Slash commands · Reliable autosave</span>
                          <span className="rounded-full bg-tint-meadow px-2 py-0.5 font-medium text-meadow-deep">
                            Saved
                          </span>
                        </div>
                      )}
                      {pillar.id === 'organising' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <TagIcon className="h-3.5 w-3.5 text-meadow" />
                          <span>Nested pages (up to 10 levels) · Tags · Collections</span>
                        </div>
                      )}
                      {pillar.id === 'connecting' && (
                        <div className="flex items-center gap-2">
                          <FileTextIcon className="h-3.5 w-3.5 text-indigo" />
                          <span>Stable UUID internal links · Automatic backlinks</span>
                        </div>
                      )}
                      {pillar.id === 'discovering' && (
                        <div className="flex items-center gap-2">
                          <SearchIcon className="h-3.5 w-3.5 text-indigo" />
                          <span>Interactive 1–2 hop graph · Explainable related pages</span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Finding & Revisions Band */}
        <section id="discover" className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-2xl border border-hairline bg-elevated p-7 shadow-xs lg:col-span-7">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-tint-indigo text-indigo">
                <SearchIcon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink">
                Ranked PostgreSQL search &amp; Cmd+K palette
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Find any note in milliseconds with weighted title/body ranking, tag &amp; collection
                filters, and safe highlighted snippets.
              </p>
              <div className="mt-5 rounded-xl border border-hairline bg-canvas p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Search: &ldquo;consensus&rdquo;</span>
                  <span className="font-mono">Cmd+K</span>
                </div>
                <div className="mt-3 rounded-lg border border-hairline bg-elevated p-3">
                  <p className="text-sm font-semibold text-ink">
                    Distributed Systems &amp; Consensus
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Replication logs and Raft{' '}
                    <mark className="rounded bg-tint-gold px-1 text-ink">consensus</mark> ensure
                    durable state across nodes.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-indigo-band p-7 text-white shadow-xs lg:col-span-5">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-gold-soft">
                <FileTextIcon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
                Safe, non-destructive revision history
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85">
                Automatic 5-minute snapshots, manual checkpoints, side-by-side preview, and
                non-destructive restore that always preserves your current draft first.
              </p>
              <ul className="mt-5 space-y-2 text-xs">
                <li className="flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2.5">
                  <span className="font-medium">Checkpoint · Architecture finalized</span>
                  <span className="rounded-full bg-meadow px-2 py-0.5 text-[11px] font-semibold">
                    manual
                  </span>
                </li>
                <li className="flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2.5">
                  <span className="font-medium">Autosave snapshot</span>
                  <span className="text-white/75">5m ago</span>
                </li>
              </ul>
            </div>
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

          {/* Sunlit Sky Footer Band */}
          <div
            className="relative px-4 pt-14 pb-10 text-white sm:px-8"
            style={{
              background: 'linear-gradient(180deg, #5BB2F7 0%, #1677D2 100%)',
            }}
          >
            <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 pt-4 sm:flex-row sm:items-end">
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
