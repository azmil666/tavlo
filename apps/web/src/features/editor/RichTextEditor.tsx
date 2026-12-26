import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import {
  InternalLinkContext,
  InternalLinkExtension,
  type TriggerState,
} from './InternalLinkExtension';
import { InternalLinkPopover } from './InternalLinkPopover';
import {
  buildLinkSuggestionOptions,
  type LinkablePageItem,
  type LinkSuggestionOption,
  type ResolvedLinkStatus,
} from './internalLinkUtils';

export interface RichTextEditorProps {
  pageId: string;
  contentJson: Record<string, unknown>;
  contentRevisionKey: number;
  onChange: (json: Record<string, unknown>) => void;
  onBlur?: () => void;
  editable?: boolean;
  activePages?: LinkablePageItem[];
  trashedPages?: LinkablePageItem[];
  onCreateLinkedPage?: (title: string) => Promise<LinkablePageItem | null>;
  onNavigateLinkedPage?: (targetPageId: string, status: ResolvedLinkStatus, label: string) => void;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeContentJson(json: Record<string, unknown>): Record<string, unknown> {
  if (json.type === 'doc' && (!Array.isArray(json.content) || json.content.length === 0)) {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }
  return json;
}

interface ToolbarButtonProps {
  label: string;
  shortLabel: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolbarButton({ label, shortLabel, active, disabled, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40 ${
        active
          ? 'bg-tint-indigo text-indigo shadow-2xs'
          : 'text-ink-secondary hover:bg-elevated hover:text-ink'
      }`}
    >
      <span aria-hidden="true">{shortLabel}</span>
    </button>
  );
}

export function RichTextEditor({
  pageId,
  contentJson,
  contentRevisionKey,
  onChange,
  onBlur,
  editable = true,
  activePages = [],
  trashedPages = [],
  onCreateLinkedPage,
  onNavigateLinkedPage,
}: RichTextEditorProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const [triggerState, setTriggerState] = useState<TriggerState>({
    open: false,
    from: 0,
    to: 0,
    query: '',
    coords: null,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [creatingLink, setCreatingLink] = useState(false);

  const triggerActiveRef = useRef(false);
  const dismissedPosRef = useRef<number | null>(null);
  const triggerKeyDownRef = useRef<(key: 'ArrowDown' | 'ArrowUp' | 'Enter' | 'Escape') => boolean>(
    () => false,
  );

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onBlurRef = useRef(onBlur);
  onBlurRef.current = onBlur;
  const suppressNextUpdateRef = useRef(false);

  const suggestionOptions = useMemo(
    () => buildLinkSuggestionOptions(activePages, triggerState.query, pageId),
    [activePages, triggerState.query, pageId],
  );

  const activePagesById = useMemo(() => new Map(activePages.map((p) => [p.id, p])), [activePages]);
  const trashedPagesById = useMemo(
    () => new Map(trashedPages.map((p) => [p.id, p])),
    [trashedPages],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      LinkExtension.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        protocols: ['http', 'https'],
        validate: (href) => isValidHttpUrl(href),
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      Placeholder.configure({
        placeholder: 'Start writing your note…',
      }),
      InternalLinkExtension.configure({
        isTriggerActive: () => triggerActiveRef.current,
        getDismissedPos: () => dismissedPosRef.current,
        setDismissedPos: (pos) => {
          dismissedPosRef.current = pos;
        },
        onTriggerChange: (next) => {
          triggerActiveRef.current = next.open;
          setTriggerState(next);
          if (next.open) {
            setSelectedIndex(0);
          }
        },
        onTriggerKeyDown: (key) => triggerKeyDownRef.current(key),
      }),
    ],
    content: normalizeContentJson(contentJson),
    editable,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Page content',
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (suppressNextUpdateRef.current) {
        suppressNextUpdateRef.current = false;
        return;
      }
      onChangeRef.current(ed.getJSON() as Record<string, unknown>);
    },
    onBlur: () => {
      onBlurRef.current?.();
    },
  });

  // Reset editor content only when switching pages or explicitly reloading server state
  const lastLoadedRef = useRef<{ pageId: string; key: number }>({
    pageId,
    key: contentRevisionKey,
  });

  useEffect(() => {
    if (!editor) return;
    if (
      lastLoadedRef.current.pageId !== pageId ||
      lastLoadedRef.current.key !== contentRevisionKey
    ) {
      lastLoadedRef.current = { pageId, key: contentRevisionKey };
      suppressNextUpdateRef.current = true;
      editor.commands.setContent(normalizeContentJson(contentJson), false);
      suppressNextUpdateRef.current = false;
    }
  }, [editor, pageId, contentRevisionKey, contentJson]);

  const closeTrigger = useCallback(
    (dismissCurrentPos = false) => {
      if (dismissCurrentPos) {
        dismissedPosRef.current = triggerState.from;
      }
      triggerActiveRef.current = false;
      setTriggerState((prev) => ({ ...prev, open: false }));
    },
    [triggerState.from],
  );

  const handleConfirmSuggestion = useCallback(
    async (option: LinkSuggestionOption) => {
      if (!editor || creatingLink) return;
      const { from, to } = triggerState;

      let target: LinkablePageItem | null = null;
      if (option.kind === 'page') {
        target = option.page;
      } else if (onCreateLinkedPage) {
        setCreatingLink(true);
        try {
          target = await onCreateLinkedPage(option.title);
        } finally {
          setCreatingLink(false);
        }
      }

      if (!target) {
        closeTrigger(true);
        return;
      }

      triggerActiveRef.current = false;
      setTriggerState((prev) => ({ ...prev, open: false }));

      editor
        .chain()
        .focus()
        .insertContentAt({ from, to }, [
          {
            type: 'internalLink',
            attrs: {
              targetPageId: target.id,
              labelFallback: target.title || 'Untitled',
            },
          },
          { type: 'text', text: ' ' },
        ])
        .run();
    },
    [editor, creatingLink, triggerState, onCreateLinkedPage, closeTrigger],
  );

  triggerKeyDownRef.current = (key) => {
    if (!triggerState.open) return false;
    if (key === 'Escape') {
      closeTrigger(true);
      return true;
    }
    if (suggestionOptions.length === 0) return false;
    if (key === 'ArrowDown') {
      setSelectedIndex((prev) => (prev + 1) % suggestionOptions.length);
      return true;
    }
    if (key === 'ArrowUp') {
      setSelectedIndex((prev) => (prev - 1 + suggestionOptions.length) % suggestionOptions.length);
      return true;
    }
    if (key === 'Enter') {
      const chosen = suggestionOptions[selectedIndex] ?? suggestionOptions[0];
      if (chosen) {
        void handleConfirmSuggestion(chosen);
      }
      return true;
    }
    return false;
  };

  const internalLinkContextValue = useMemo(
    () => ({
      activePagesById,
      trashedPagesById,
      onNavigateLink: editable
        ? (targetPageId: string, status: ResolvedLinkStatus, label: string) => {
            onNavigateLinkedPage?.(targetPageId, status, label);
          }
        : () => {},
    }),
    [activePagesById, editable, onNavigateLinkedPage, trashedPagesById],
  );

  const openLinkDialog = () => {
    if (!editor) return;
    const currentHref = (editor.getAttributes('link').href as string | undefined) ?? '';
    setLinkUrl(currentHref);
    setLinkError(null);
    setLinkDialogOpen(true);
  };

  const handleApplyLink = () => {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (trimmed === '') {
      editor.chain().focus().unsetLink().run();
      setLinkDialogOpen(false);
      return;
    }
    if (!isValidHttpUrl(trimmed)) {
      setLinkError('Link must start with http:// or https://');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    setLinkDialogOpen(false);
  };

  return (
    <div className="space-y-4">
      {editable ? (
        <div
          role="toolbar"
          aria-label="Formatting options"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-hairline bg-canvas/90 px-2 py-1.5 shadow-2xs"
        >
          <ToolbarButton
            label="H1 Heading 1"
            shortLabel="H1"
            active={editor?.isActive('heading', { level: 1 })}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
          />
          <ToolbarButton
            label="H2 Heading 2"
            shortLabel="H2"
            active={editor?.isActive('heading', { level: 2 })}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          />
          <ToolbarButton
            label="H3 Heading 3"
            shortLabel="H3"
            active={editor?.isActive('heading', { level: 3 })}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
          />

          <span className="mx-1 h-4 w-px bg-hairline" aria-hidden="true" />

          <ToolbarButton
            label="B Bold"
            shortLabel="B"
            active={editor?.isActive('bold')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          />
          <ToolbarButton
            label="I Italic"
            shortLabel="I"
            active={editor?.isActive('italic')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          />
          <ToolbarButton
            label="S Strikethrough"
            shortLabel="S"
            active={editor?.isActive('strike')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          />
          <ToolbarButton
            label="</> Inline code"
            shortLabel="</>"
            active={editor?.isActive('code')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleCode().run()}
          />
          <ToolbarButton
            label="Link"
            shortLabel="Link"
            active={editor?.isActive('link')}
            disabled={!editor}
            onClick={openLinkDialog}
          />

          <span className="mx-1 h-4 w-px bg-hairline" aria-hidden="true" />

          <ToolbarButton
            label="• List Bullet list"
            shortLabel="• List"
            active={editor?.isActive('bulletList')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          />
          <ToolbarButton
            label="1. List Ordered list"
            shortLabel="1. List"
            active={editor?.isActive('orderedList')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          />
          <ToolbarButton
            label="☑ Tasks Task list"
            shortLabel="☑ Tasks"
            active={editor?.isActive('taskList')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleTaskList().run()}
          />
          <ToolbarButton
            label="Quote"
            shortLabel="Quote"
            active={editor?.isActive('blockquote')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          />
          <ToolbarButton
            label="Code block"
            shortLabel="Code block"
            active={editor?.isActive('codeBlock')}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          />
          <ToolbarButton
            label="— Horizontal rule"
            shortLabel="—"
            disabled={!editor}
            onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          />
        </div>
      ) : null}

      <InternalLinkContext.Provider value={internalLinkContextValue}>
        <div className="tavlo-editor">
          <EditorContent editor={editor} />
        </div>
      </InternalLinkContext.Provider>

      <InternalLinkPopover
        open={triggerState.open}
        query={triggerState.query}
        options={suggestionOptions}
        selectedIndex={selectedIndex}
        coords={triggerState.coords}
        creating={creatingLink}
        onSelectIndex={setSelectedIndex}
        onConfirmOption={(opt) => void handleConfirmSuggestion(opt)}
      />

      <Dialog
        open={linkDialogOpen}
        onClose={() => setLinkDialogOpen(false)}
        title="External link"
        description="Add an HTTP or HTTPS URL. Leave empty to remove the link."
      >
        <div className="space-y-4">
          <Input
            label="URL"
            name="linkUrl"
            type="url"
            placeholder="https://example.com"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            error={linkError ?? undefined}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleApplyLink}>
              Apply link
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
