import type { LinkSuggestionOption } from './internalLinkUtils';

export interface InternalLinkPopoverProps {
  open: boolean;
  query: string;
  options: LinkSuggestionOption[];
  selectedIndex: number;
  coords: { top: number; left: number } | null;
  creating: boolean;
  onSelectIndex: (index: number) => void;
  onConfirmOption: (option: LinkSuggestionOption) => void;
}

export function InternalLinkPopover({
  open,
  query,
  options,
  selectedIndex,
  coords,
  creating,
  onSelectIndex,
  onConfirmOption,
}: InternalLinkPopoverProps) {
  if (!open || !coords) return null;

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const maxLeft = Math.max(12, viewportWidth - 292);
  const clampedLeft = Math.min(Math.max(12, coords.left), maxLeft);

  return (
    <div
      role="listbox"
      aria-label="Link to page"
      style={{
        position: 'fixed',
        top: `${coords.top + 6}px`,
        left: `${clampedLeft}px`,
      }}
      className="z-50 w-[276px] max-w-[calc(100vw-24px)] rounded-md border border-hairline bg-canvas p-1.5 shadow-lg"
    >
      <div className="border-b border-hairline px-2 py-1 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-secondary">
        {query.trim() ? `Link page: "${query.trim()}"` : 'Link to page'}
      </div>

      {options.length === 0 ? (
        <div className="px-2.5 py-2 text-xs text-ink-secondary">
          Type a page title to search or create…
        </div>
      ) : (
        <ul className="mt-1 max-h-56 overflow-y-auto">
          {options.map((option, index) => {
            const isSelected = index === selectedIndex;
            const key = option.kind === 'page' ? option.page.id : `create:${option.title}`;

            return (
              <li key={key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={creating}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => onSelectIndex(index)}
                  onClick={() => onConfirmOption(option)}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${
                    isSelected
                      ? 'bg-tint-indigo font-medium text-indigo'
                      : 'text-ink hover:bg-surface'
                  }`}
                >
                  {option.kind === 'page' ? (
                    <span className="truncate">{option.page.title || 'Untitled'}</span>
                  ) : (
                    <span className="truncate text-indigo">
                      {creating ? `Creating "${option.title}"…` : `Create "${option.title}"`}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
