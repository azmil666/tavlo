import { Plugin, PluginKey } from '@tiptap/pm/state';
import {
  mergeAttributes,
  Node,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from '@tiptap/react';
import { createContext, useContext } from 'react';
import {
  resolveInternalLinkDisplay,
  type LinkablePageItem,
  type ResolvedLinkStatus,
  findInternalLinkTrigger,
} from './internalLinkUtils';

export interface InternalLinkContextValue {
  activePagesById: ReadonlyMap<string, LinkablePageItem>;
  trashedPagesById: ReadonlyMap<string, LinkablePageItem>;
  onNavigateLink: (targetPageId: string, status: ResolvedLinkStatus, label: string) => void;
}

export const InternalLinkContext = createContext<InternalLinkContextValue>({
  activePagesById: new Map(),
  trashedPagesById: new Map(),
  onNavigateLink: () => {},
});

export interface TriggerState {
  open: boolean;
  from: number;
  to: number;
  query: string;
  coords: { top: number; left: number } | null;
}

export interface InternalLinkExtensionOptions {
  isTriggerActive: () => boolean;
  getDismissedPos: () => number | null;
  setDismissedPos: (pos: number | null) => void;
  onTriggerChange: (state: TriggerState) => void;
  onTriggerKeyDown: (key: 'ArrowDown' | 'ArrowUp' | 'Enter' | 'Escape') => boolean;
}

function InternalLinkNodeView({ node, selected }: NodeViewProps) {
  const { activePagesById, trashedPagesById, onNavigateLink } = useContext(InternalLinkContext);
  const targetPageId = (node.attrs.targetPageId as string | null | undefined) ?? null;
  const labelFallback = (node.attrs.labelFallback as string | null | undefined) ?? 'Untitled';

  const resolved = resolveInternalLinkDisplay(
    targetPageId,
    labelFallback,
    activePagesById,
    trashedPagesById,
  );

  const handleActivate = () => {
    if (!targetPageId) return;
    onNavigateLink(targetPageId, resolved.status, resolved.title);
  };

  const pillClasses =
    resolved.status === 'active'
      ? 'border-indigo/25 bg-tint-indigo text-indigo hover:bg-indigo/15'
      : 'border-hairline bg-surface text-ink-muted line-through hover:text-ink-secondary';

  const displayLabel =
    resolved.status === 'trashed'
      ? `${resolved.title} (In Trash)`
      : resolved.status === 'missing'
        ? `${resolved.title} (Unavailable)`
        : resolved.title;

  return (
    <NodeViewWrapper as="span" className="inline">
      <button
        type="button"
        data-internal-link="true"
        data-target-page-id={targetPageId ?? ''}
        data-link-status={resolved.status}
        onClick={handleActivate}
        className={`mx-0.5 inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 align-baseline text-[0.9em] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo ${pillClasses} ${
          selected ? 'ring-2 ring-indigo/40' : ''
        }`}
      >
        <span aria-hidden="true" className="text-[0.8em] opacity-75">
          [[
        </span>
        <span className="truncate">{displayLabel}</span>
      </button>
    </NodeViewWrapper>
  );
}

const internalLinkTriggerPluginKey = new PluginKey('internalLinkTrigger');

export const InternalLinkExtension = Node.create<InternalLinkExtensionOptions>({
  name: 'internalLink',
  priority: 2000,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return {
      isTriggerActive: () => false,
      getDismissedPos: () => null,
      setDismissedPos: () => {},
      onTriggerChange: () => {},
      onTriggerKeyDown: () => false,
    };
  },

  addAttributes() {
    return {
      targetPageId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-target-page-id'),
        renderHTML: (attributes) =>
          attributes.targetPageId ? { 'data-target-page-id': String(attributes.targetPageId) } : {},
      },
      labelFallback: {
        default: 'Untitled',
        parseHTML: (element) => element.getAttribute('data-label-fallback') ?? 'Untitled',
        renderHTML: (attributes) => ({
          'data-label-fallback': String(attributes.labelFallback ?? 'Untitled'),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-internal-link]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const label = String(HTMLAttributes['data-label-fallback'] ?? 'Untitled');
    return [
      'span',
      mergeAttributes(HTMLAttributes, { 'data-internal-link': 'true' }),
      `[[${label}]]`,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(InternalLinkNodeView);
  },

  addKeyboardShortcuts() {
    return {
      ArrowDown: () =>
        this.options.isTriggerActive() ? this.options.onTriggerKeyDown('ArrowDown') : false,
      ArrowUp: () =>
        this.options.isTriggerActive() ? this.options.onTriggerKeyDown('ArrowUp') : false,
      Enter: () =>
        this.options.isTriggerActive() ? this.options.onTriggerKeyDown('Enter') : false,
      Escape: () =>
        this.options.isTriggerActive() ? this.options.onTriggerKeyDown('Escape') : false,
    };
  },

  addProseMirrorPlugins() {
    const options = this.options;

    return [
      new Plugin({
        key: internalLinkTriggerPluginKey,
        view: () => ({
          update: (view, prevState) => {
            const { state } = view;
            if (
              prevState &&
              prevState.doc.eq(state.doc) &&
              prevState.selection.eq(state.selection)
            ) {
              return;
            }

            const { selection } = state;
            if (!selection.empty) {
              if (options.isTriggerActive()) {
                options.onTriggerChange({
                  open: false,
                  from: 0,
                  to: 0,
                  query: '',
                  coords: null,
                });
              }
              return;
            }

            const { $from } = selection;
            if ($from.parent.type.name === 'codeBlock') {
              if (options.isTriggerActive()) {
                options.onTriggerChange({
                  open: false,
                  from: 0,
                  to: 0,
                  query: '',
                  coords: null,
                });
              }
              return;
            }

            const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
            const match = findInternalLinkTrigger(textBefore);

            if (!match) {
              options.setDismissedPos(null);
              if (options.isTriggerActive()) {
                options.onTriggerChange({
                  open: false,
                  from: 0,
                  to: 0,
                  query: '',
                  coords: null,
                });
              }
              return;
            }

            const from = $from.pos - match.matchLength;
            const to = $from.pos;

            if (options.getDismissedPos() === from) {
              return;
            }
            options.setDismissedPos(null);

            const coords = view.coordsAtPos($from.pos);
            options.onTriggerChange({
              open: true,
              from,
              to,
              query: match.query,
              coords: { top: coords.bottom, left: coords.left },
            });
          },
        }),
      }),
    ];
  },
});
