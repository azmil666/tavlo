import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start rounded-lg border border-hairline bg-cream/60 p-6 sm:p-8">
      {icon ? (
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md border border-hairline bg-elevated text-indigo">
          {icon}
        </div>
      ) : null}
      <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
      <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-ink-secondary">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
