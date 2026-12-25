import type { SearchResultDto } from '@tavlo/shared';
import { Link } from 'react-router-dom';
import { FileTextIcon } from '../../components/ui/Icons';
import { parseSearchSnippet } from './snippetParser';

export interface SearchResultItemProps {
  result: SearchResultDto;
  onSelect?: (result: SearchResultDto) => void;
  href?: string;
  isActive?: boolean;
  compact?: boolean;
  id?: string;
  role?: 'option' | 'listitem';
}

function formatUpdatedDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function SearchResultItem({
  result,
  onSelect,
  href,
  isActive = false,
  compact = false,
  id,
  role,
}: SearchResultItemProps) {
  const segments = result.snippet ? parseSearchSnippet(result.snippet) : [];
  const formattedDate = formatUpdatedDate(result.updatedAt);

  const containerClassName = [
    'group flex w-full items-start gap-3 rounded-lg border text-left transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo',
    compact ? 'px-3 py-2.5' : 'px-4 py-3.5',
    isActive
      ? 'border-indigo/30 bg-tint-indigo'
      : 'border-hairline bg-elevated hover:border-border-strong hover:bg-cream',
  ].join(' ');

  const content = (
    <>
      <span className="mt-0.5 shrink-0 text-ink-muted group-hover:text-indigo" aria-hidden="true">
        <FileTextIcon className="h-4 w-4" />
      </span>

      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="min-w-0 truncate text-sm font-medium text-ink">
            {result.title || 'Untitled'}
          </span>
          {formattedDate ? (
            <span className="shrink-0 text-xs text-ink-muted">{formattedDate}</span>
          ) : null}
        </span>

        {segments.length > 0 ? (
          <span className="block line-clamp-2 text-xs leading-relaxed text-ink-secondary">
            {segments.map((segment, index) =>
              segment.highlighted ? (
                <mark key={index} className="rounded-xs bg-tint-gold px-0.5 font-medium text-ink">
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
          </span>
        ) : null}

        {result.tags.length > 0 ? (
          <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {result.tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex max-w-full items-center truncate rounded-full border border-hairline bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary"
              >
                {tag.name}
              </span>
            ))}
          </span>
        ) : null}
      </span>
    </>
  );

  if (href) {
    return (
      <Link
        id={id}
        role={role}
        aria-selected={role === 'option' ? isActive : undefined}
        to={href}
        onClick={() => onSelect?.(result)}
        className={containerClassName}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      id={id}
      type="button"
      role={role}
      aria-selected={role === 'option' ? isActive : undefined}
      onClick={() => onSelect?.(result)}
      className={containerClassName}
    >
      {content}
    </button>
  );
}
