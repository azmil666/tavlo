import type { ReactNode } from 'react';
import { XIcon } from './Icons';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastProps {
  variant?: ToastVariant;
  title: string;
  description?: string;
  onDismiss?: () => void;
  action?: ReactNode;
}

const variantStyles: Record<ToastVariant, string> = {
  info: 'border-hairline bg-elevated text-ink shadow-md',
  success: 'border-meadow/30 bg-tint-meadow text-meadow-deep shadow-md',
  warning: 'border-gold/40 bg-tint-gold text-ink shadow-md',
  error: 'border-vermilion/40 bg-tint-vermilion text-vermilion-text shadow-md',
};

export function Toast({ variant = 'info', title, description, onDismiss, action }: ToastProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${variantStyles[variant]}`}
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {description ? <p className="mt-0.5 text-xs opacity-90">{description}</p> : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
        >
          <XIcon className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}
