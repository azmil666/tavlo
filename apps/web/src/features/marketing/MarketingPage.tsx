import { TAVLO_PILLARS } from '@tavlo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, PauseIcon, PlayIcon } from '../../components/ui/Icons';
import { useOptionalAuth } from '../auth/AuthContext';

export function MarketingPage() {
  const auth = useOptionalAuth();
  const isAuthenticated = auth?.status === 'authenticated';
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

  return (
    <div
      data-motion={motionPaused ? 'paused' : 'active'}
      className="min-h-screen bg-canvas text-ink"
    >
      {/* Top Editorial Header */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
          >
            <span
              className="inline-flex h-5 w-5 items-center justify-center border border-vermilion text-[10px] font-sans font-semibold text-vermilion-text"
              aria-hidden="true"
            >
              T
            </span>
            <span>Tavlo</span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-5 sm:gap-7">
            <a
              href="#pillars"
              className="hidden text-sm text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo sm:inline-block"
            >
              Four Pillars
            </a>
            <Link
              to="/app"
              className="text-sm text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
            >
              Workspace
            </Link>
            {isAuthenticated ? (
              <Link
                to="/app"
                className="inline-flex min-h-9 items-center rounded-md bg-indigo px-3.5 text-sm font-medium text-canvas transition-colors hover:bg-indigo-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
              >
                Open Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-ink transition-colors hover:text-indigo focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-9 items-center rounded-md bg-indigo px-3.5 text-sm font-medium text-canvas transition-colors hover:bg-indigo-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Asymmetric Editorial Split Hero */}
        <section className="border-b border-hairline">
          <div className="mx-auto grid max-w-6xl grid-cols-1 lg:grid-cols-12">
            <div className="flex flex-col justify-between px-4 py-12 sm:px-8 lg:col-span-7 lg:border-r lg:border-hairline lg:py-20">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-secondary">
                  Personal Knowledge Workspace
                </p>
                <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.08] tracking-[-0.02em] text-ink sm:text-5xl lg:text-[3.5rem]">
                  Tavlo — Your ideas, connected.
                </h1>
                <p className="mt-6 max-w-[54ch] text-base leading-relaxed text-ink-secondary sm:text-lg">
                  An English-first personal knowledge space for quiet thinking. Write structured
                  notes, link pages by stable identity, and rediscover context through backlinks,
                  local graphs, and ranked search.
                </p>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-6 border-t border-hairline pt-6">
                <Link
                  to="/register"
                  className="inline-flex min-h-10 items-center gap-2 border-b border-border-strong pb-1 text-sm font-medium text-ink transition-colors hover:border-indigo hover:text-indigo focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
                >
                  <span>Create your workspace</span>
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <Link
                  to="/app"
                  className="inline-flex min-h-10 items-center gap-2 border-b border-hairline pb-1 text-sm text-ink-secondary transition-colors hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo"
                >
                  <span>Preview workspace shell</span>
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Restrained Indigo & Antique Gold Editorial Panel */}
            <div className="bg-cream px-4 py-10 sm:px-8 lg:col-span-5 lg:py-16">
              <div className="tavlo-seigaiha-accent relative flex h-full min-h-[280px] flex-col justify-between border border-hairline bg-indigo-band p-7 text-canvas">
                <div className="flex items-center justify-between border-b border-gold-soft/30 pb-4">
                  <span className="text-xs uppercase tracking-[0.12em] text-gold-soft">
                    Editorial Index
                  </span>
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full bg-vermilion-soft"
                    aria-hidden="true"
                  />
                </div>

                <div
                  className={`my-8 border-l border-gold-soft/50 pl-5 ${
                    motionPaused ? '' : 'tavlo-motion-float'
                  }`}
                >
                  <p className="font-serif text-2xl leading-snug text-canvas">
                    Notes should age with clarity, not vanish into nested folders.
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-canvas/80">
                    Every internal link stays anchored by page ID—so renaming a thought never breaks
                    the threads around it.
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-gold-soft/30 pt-4 text-xs text-gold-soft">
                  <span>Writing · Organising · Connecting · Discovering</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product Introduction */}
        <section className="border-b border-hairline bg-cream/60">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 lg:py-16">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  Built for depth, not team sprawl.
                </h2>
              </div>
              <div className="lg:col-span-8">
                <p className="max-w-[65ch] text-base leading-relaxed text-ink-secondary">
                  Tavlo leaves behind relational database boards, shared team permissions, and noisy
                  AI sidebars. It pairs an unhurried editorial surface with durable knowledge
                  connections so one person can maintain a lifetime of notes.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Four Pillars */}
        <section id="pillars" className="border-b border-hairline bg-canvas">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 lg:py-16">
            <div className="border-b border-hairline pb-4">
              <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                Four pillars of a connected workspace
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 divide-y divide-hairline border border-hairline md:grid-cols-2 md:divide-x md:divide-y-0">
              {TAVLO_PILLARS.map((pillar, index) => (
                <article
                  key={pillar.id}
                  className={`flex flex-col justify-between bg-canvas p-6 sm:p-8 ${
                    index >= 2 ? 'md:border-t md:border-hairline' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-xl font-semibold text-ink">{pillar.title}</h3>
                      <span className="font-mono text-xs text-ink-muted">0{index + 1}</span>
                    </div>
                    <p className="mt-3 max-w-[50ch] text-sm leading-relaxed text-ink-secondary">
                      {pillar.summary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Footer + Pause Motion Control */}
      <footer className="bg-cream">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-8">
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
            <span className="font-serif text-sm font-semibold text-ink">Tavlo</span>
            <span aria-hidden="true">·</span>
            <span>English-first personal knowledge workspace</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setMotionPaused((prev) => !prev)}
              aria-pressed={motionPaused}
              className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border-strong bg-elevated px-3 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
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
          </div>
        </div>
      </footer>
    </div>
  );
}
