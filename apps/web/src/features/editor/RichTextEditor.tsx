import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';

export interface RichTextEditorProps {
  pageId: string;
  contentJson: Record<string, unknown>;
  contentRevisionKey: number;
  onChange: (json: Record<string, unknown>) => void;
  onBlur?: () => void;
  editable?: boolean;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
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
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-indigo disabled:opacity-40 ${
        active ? 'bg-tint-indigo text-indigo' : 'text-ink-secondary hover:bg-surface hover:text-ink'
      }`}
    >
      {shortLabel}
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
}: RichTextEditorProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onBlurRef = useRef(onBlur);
  onBlurRef.current = onBlur;
  const suppressNextUpdateRef = useRef(false);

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
    ],
    content: contentJson,
    editable,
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
      editor.commands.setContent(contentJson, false);
      suppressNextUpdateRef.current = false;
    }
  }, [editor, pageId, contentRevisionKey, contentJson]);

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
      <div
        role="toolbar"
        aria-label="Formatting options"
        className="flex flex-wrap items-center gap-1 border-y border-hairline bg-canvas py-1.5"
      >
        <ToolbarButton
          label="Heading 1"
          shortLabel="H1"
          active={editor?.isActive('heading', { level: 1 })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
        />
        <ToolbarButton
          label="Heading 2"
          shortLabel="H2"
          active={editor?.isActive('heading', { level: 2 })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        />
        <ToolbarButton
          label="Heading 3"
          shortLabel="H3"
          active={editor?.isActive('heading', { level: 3 })}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        />

        <span className="mx-1 h-4 w-px bg-hairline" aria-hidden="true" />

        <ToolbarButton
          label="Bold"
          shortLabel="B"
          active={editor?.isActive('bold')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        />
        <ToolbarButton
          label="Italic"
          shortLabel="I"
          active={editor?.isActive('italic')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        />
        <ToolbarButton
          label="Strikethrough"
          shortLabel="S"
          active={editor?.isActive('strike')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        />
        <ToolbarButton
          label="Inline code"
          shortLabel="</>"
          active={editor?.isActive('code')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        />
        <ToolbarButton
          label="External link"
          shortLabel="Link"
          active={editor?.isActive('link')}
          disabled={!editor}
          onClick={openLinkDialog}
        />

        <span className="mx-1 h-4 w-px bg-hairline" aria-hidden="true" />

        <ToolbarButton
          label="Bullet list"
          shortLabel="• List"
          active={editor?.isActive('bulletList')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        />
        <ToolbarButton
          label="Ordered list"
          shortLabel="1. List"
          active={editor?.isActive('orderedList')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarButton
          label="Task list"
          shortLabel="☑ Tasks"
          active={editor?.isActive('taskList')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleTaskList().run()}
        />
        <ToolbarButton
          label="Blockquote"
          shortLabel="Quote"
          active={editor?.isActive('blockquote')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        />
        <ToolbarButton
          label="Code block"
          shortLabel="Code"
          active={editor?.isActive('codeBlock')}
          disabled={!editor}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        />
        <ToolbarButton
          label="Horizontal rule"
          shortLabel="—"
          disabled={!editor}
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        />
      </div>

      <div className="tavlo-editor">
        <EditorContent editor={editor} />
      </div>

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
