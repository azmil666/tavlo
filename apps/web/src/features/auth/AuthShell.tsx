import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TavloWordmark } from '../../components/ui/TavloWordmark';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * Shared warm-ivory editorial authentication shell backed by Tavlo's sunlit study illustration.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col bg-[#F7F2E7] text-[#1C241E] lg:justify-center">
      {/* Desktop full-bleed illustrated backdrop */}
      <div className="pointer-events-none fixed inset-0 hidden lg:block" aria-hidden="true">
        <img
          src="/images/auth-backdrop.webp"
          alt=""
          className="h-full w-full object-cover object-right"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(247,242,231,0.52) 0%, rgba(247,242,231,0.18) 44%, rgba(247,242,231,0) 74%)',
          }}
        />
      </div>

      {/* Mobile & tablet atmospheric illustrated banner */}
      <div
        className="relative h-44 w-full shrink-0 overflow-hidden sm:h-56 lg:hidden"
        aria-hidden="true"
      >
        <img
          src="/images/auth-backdrop-mobile.webp"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-16"
          style={{
            background: 'linear-gradient(180deg, rgba(247,242,231,0) 0%, #F7F2E7 100%)',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto -mt-6 flex w-full max-w-6xl flex-1 flex-col justify-start px-4 pb-10 sm:-mt-8 sm:px-8 lg:mt-0 lg:flex-none lg:py-12">
        <main className="w-full max-w-[440px] self-center rounded-[22px] border border-[#E4DDD0] bg-[#FCFBF7] p-6 shadow-[0_24px_60px_-15px_rgba(61,44,29,0.20)] sm:p-8 lg:self-start">
          <div className="border-b border-[#EAE3D5] pb-5">
            <div className="flex items-center justify-between gap-4">
              <Link
                to="/"
                aria-label="Tavlo home"
                className="inline-flex items-center text-[#1C241E] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8533D]"
              >
                <TavloWordmark size="md" />
              </Link>
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F3F1] px-2.5 py-1 text-[11px] font-medium text-[#236B67]"
                aria-hidden="true"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#236B67]" />
                Personal workspace
              </span>
            </div>

            <h1 className="mt-5 font-serif text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-[#1C241E]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C554B]">{subtitle}</p>
          </div>

          <div className="mt-6">{children}</div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE3D5] pt-4 text-xs text-[#5C554B]">
            {footer}
          </div>
        </main>
      </div>
    </div>
  );
}
