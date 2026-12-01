import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import {
  ArrowLeft,
  Bell,
  Bold,
  CheckSquare,
  Download,
  FileText,
  Heading1,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  Save,
  SlidersHorizontal,
  Trash2,
  Underline as UnderlineIcon,
  X,
} from 'lucide-react';
import type { Category, Note } from '../types';
import ConfirmModal from './ConfirmModal';

interface NoteEditorProps {
  note: Note | null;
  categories: Category[];
  focusReminderSignal: number;
  onSave: (
    payload: {
      id?: string;
      title: string;
      content: string;
      category: string;
      tags: string[];
      reminderAt: string | null;
    },
    silent?: boolean
  ) => Promise<Note | null>;
  onCancelNew: () => void;
  onMobileBack: () => void;
  onExportPdf: (note: Pick<Note, 'title' | 'content' | 'category' | 'tags' | 'updatedAt'>) => void;
  onExportTxt: (note: Pick<Note, 'title' | 'content' | 'category' | 'tags' | 'updatedAt'>) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function NoteEditor({
  note,
  categories,
  focusReminderSignal,
  onSave,
  onCancelNew,
  onMobileBack,
  onExportPdf,
  onExportTxt,
}: NoteEditorProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Study');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [reminderLocal, setReminderLocal] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Inline popovers for Link & Image
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [imagePopoverOpen, setImagePopoverOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  const reminderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const isHydratingRef = useRef(false);
  const activeNoteIdRef = useRef<string | undefined>(note?.id);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        validate: (href) => /^https?:\/\/|^mailto:/i.test(href),
      }),
      Image.configure({
        inline: false,
        allowBase64: true,
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: 'Write your thoughts, checklists, or study notes here...',
      }),
      CharacterCount,
    ],
    editorProps: {
      attributes: {
        class: 'tiptap-editor',
        'aria-label': 'Note body editor',
      },
    },
    content: note?.content || '',
    onUpdate: () => {
      if (!isHydratingRef.current) {
        setIsDirty(true);
        setSaveState('idle');
      }
    },
  });

  // Sync editor state when selected note changes
  useEffect(() => {
    isHydratingRef.current = true;
    activeNoteIdRef.current = note?.id;
    setTitle(note?.title || '');
    setCategory(note?.category || categories[0]?.name || 'Study');
    setTags(note?.tags || []);
    setTagInput('');
    setReminderLocal(toDatetimeLocalValue(note?.reminderAt || null));
    setIsDirty(false);
    setSaveState(note ? 'saved' : 'idle');

    if (editor) {
      const targetHtml = note?.content || '';
      if (editor.getHTML() !== targetHtml) {
        editor.commands.setContent(targetHtml, { emitUpdate: false });
      }
    }

    const timer = window.setTimeout(() => {
      isHydratingRef.current = false;
    }, 30);

    return () => window.clearTimeout(timer);
  }, [note?.id, editor]);

  // Open details and focus reminder picker when triggered from card menu
  useEffect(() => {
    if (focusReminderSignal > 0) {
      setDetailsOpen(true);
      window.setTimeout(() => {
        reminderInputRef.current?.focus();
      }, 40);
    }
  }, [focusReminderSignal]);

  // Warn user before leaving page with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Debounced auto-save (~2 seconds)
  useEffect(() => {
    if (!isDirty || !editor) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = window.setTimeout(async () => {
      const html = editor.getHTML();
      const hasContent = Boolean(title.trim() || editor.getText().trim());
      if (!activeNoteIdRef.current && !hasContent) return;

      setSaveState('saving');
      const saved = await onSave(
        {
          id: activeNoteIdRef.current,
          title,
          content: html,
          category,
          tags,
          reminderAt: reminderLocal ? new Date(reminderLocal).toISOString() : null,
        },
        true
      );
      if (saved) {
        activeNoteIdRef.current = saved.id;
        setIsDirty(false);
        setSaveState('saved');
      } else {
        setSaveState('idle');
      }
    }, 2000);

    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [isDirty, title, category, tags, reminderLocal, editor, onSave]);

  const handleManualSave = async () => {
    if (!editor) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    setSaveState('saving');
    const saved = await onSave(
      {
        id: activeNoteIdRef.current,
        title,
        content: editor.getHTML(),
        category,
        tags,
        reminderAt: reminderLocal ? new Date(reminderLocal).toISOString() : null,
      },
      false
    );
    if (saved) {
      activeNoteIdRef.current = saved.id;
      setIsDirty(false);
      setSaveState('saved');
    } else {
      setSaveState('idle');
    }
  };

  const handleClear = () => {
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    setTitle('');
    setTags([]);
    setTagInput('');
    setReminderLocal('');
    editor?.commands.clearContent(true);
    setIsDirty(true);
    setSaveState('idle');
  };

  const handleCancelClick = () => {
    if (isDirty) {
      setDiscardModalOpen(true);
    } else {
      onCancelNew();
    }
  };

  const confirmDiscard = () => {
    setDiscardModalOpen(false);
    if (note) {
      isHydratingRef.current = true;
      setTitle(note.title);
      setCategory(note.category);
      setTags(note.tags);
      setReminderLocal(toDatetimeLocalValue(note.reminderAt));
      editor?.commands.setContent(note.content || '', { emitUpdate: false });
      setIsDirty(false);
      setSaveState('saved');
      window.setTimeout(() => {
        isHydratingRef.current = false;
      }, 20);
    } else {
      handleClear();
      setIsDirty(false);
      onCancelNew();
    }
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = tagInput.trim().replace(/^#+/, '').toLowerCase();
      if (cleaned && !tags.includes(cleaned) && tags.length < 20) {
        setTags((prev) => [...prev, cleaned]);
        setIsDirty(true);
        setSaveState('idle');
      }
      setTagInput('');
    }
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
    setIsDirty(true);
    setSaveState('idle');
  };

  const applyLink = () => {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else if (/^https?:\/\/|^mailto:/i.test(trimmed)) {
      editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    }
    setLinkUrl('');
    setLinkPopoverOpen(false);
  };

  const applyImageUrl = () => {
    if (!editor) return;
    const trimmed = imageUrl.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      editor.chain().focus().setImage({ src: trimmed }).run();
    }
    setImageUrl('');
    setImagePopoverOpen(false);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editor) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        editor.chain().focus().setImage({ src: reader.result }).run();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
    setImagePopoverOpen(false);
  };

  const characters = editor?.storage.characterCount?.characters() ?? 0;
  const words = editor?.storage.characterCount?.words() ?? 0;

  const exportPayload = {
    title: title || 'Untitled Note',
    content: editor?.getHTML() || '',
    category,
    tags,
    updatedAt: note?.updatedAt || new Date().toISOString(),
  };

  return (
    <section className="editor-column" aria-label="Note Editor">
      {/* Bordered Title Input Row */}
      <div className="editor-title-row">
        <button
          type="button"
          className="btn btn-outline btn-sm mobile-back-btn"
          onClick={onMobileBack}
          aria-label="Back to notes list"
        >
          <ArrowLeft size={15} />
          Notes
        </button>
        <input
          type="text"
          className="editor-title-input"
          placeholder="Note title..."
          value={title}
          maxLength={200}
          onChange={(e) => {
            setTitle(e.target.value);
            setIsDirty(true);
            setSaveState('idle');
          }}
          aria-label="Note title"
        />
      </div>

      {/* Bordered Editor Body Card (Toolbar + Content + Subtle Status) */}
      <div className="editor-body-box">
        <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
          <div className="editor-toolbar-left">
            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('bold') ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleBold().run()}
              aria-label="Bold"
              title="Bold"
            >
              <Bold size={16} />
            </button>
            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('italic') ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              aria-label="Italic"
              title="Italic"
            >
              <Italic size={16} />
            </button>
            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('underline') ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              aria-label="Underline"
              title="Underline"
            >
              <UnderlineIcon size={16} />
            </button>

            <span className="toolbar-sep" aria-hidden="true" />

            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('bulletList') ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              aria-label="Bullet list"
              title="Bullet list"
            >
              <List size={16} />
            </button>
            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('taskList') ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleTaskList().run()}
              aria-label="Checklist"
              title="Checklist"
            >
              <CheckSquare size={16} />
            </button>

            <span className="toolbar-sep" aria-hidden="true" />

            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('link') || linkPopoverOpen ? 'is-active' : ''}`}
              onClick={() => {
                setImagePopoverOpen(false);
                setLinkUrl(editor?.getAttributes('link')?.href || '');
                setLinkPopoverOpen((prev) => !prev);
              }}
              aria-label="Insert link"
              title="Insert link"
            >
              <Link2 size={16} />
            </button>
            <button
              type="button"
              className={`toolbar-btn ${imagePopoverOpen ? 'is-active' : ''}`}
              onClick={() => {
                setLinkPopoverOpen(false);
                setImagePopoverOpen((prev) => !prev);
              }}
              aria-label="Insert image"
              title="Insert image"
            >
              <ImageIcon size={16} />
            </button>

            <span className="toolbar-sep" aria-hidden="true" />

            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('heading', { level: 1 }) ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
              aria-label="Heading 1"
              title="Heading 1"
            >
              <Heading1 size={16} />
            </button>
            <button
              type="button"
              className={`toolbar-btn ${editor?.isActive('heading', { level: 2 }) ? 'is-active' : ''}`}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              aria-label="Heading 2"
              title="Heading 2"
            >
              <Heading2 size={16} />
            </button>
          </div>

          <div className="editor-toolbar-right">
            <select
              className="editor-select"
              value={category}
              aria-label="Category"
              onChange={(e) => {
                setCategory(e.target.value);
                setIsDirty(true);
                setSaveState('idle');
              }}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`toolbar-btn ${detailsOpen ? 'is-active' : ''}`}
              onClick={() => setDetailsOpen((prev) => !prev)}
              aria-expanded={detailsOpen}
              aria-label="Tags, Reminder & Export"
              title="Tags, Reminder & Export"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        </div>

        {/* Collapsible Details Strip (Tags, Reminder, Export) */}
        {detailsOpen && (
          <div className="editor-meta-row">
            <div className="editor-field">
              <label htmlFor="note-reminder-input">
                <Bell size={13} style={{ display: 'inline', marginRight: '4px' }} />
                Reminder
              </label>
              <input
                ref={reminderInputRef}
                id="note-reminder-input"
                type="datetime-local"
                className="editor-input-sm"
                value={reminderLocal}
                onChange={(e) => {
                  setReminderLocal(e.target.value);
                  setIsDirty(true);
                  setSaveState('idle');
                }}
              />
              {reminderLocal && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: '26px', height: '26px' }}
                  onClick={() => {
                    setReminderLocal('');
                    setIsDirty(true);
                    setSaveState('idle');
                  }}
                  aria-label="Remove reminder"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="editor-field tags-editor-box">
              <label htmlFor="note-tag-input">Tags</label>
              {tags.map((tag) => (
                <span key={tag} className="tag-item">
                  #{tag}
                  <button
                    type="button"
                    className="tag-remove-btn"
                    onClick={() => removeTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <input
                id="note-tag-input"
                type="text"
                className="editor-input-sm"
                placeholder="Add tag + Enter"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                style={{ minWidth: '110px', flex: '1' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onExportPdf(exportPayload)}
              >
                <Download size={13} />
                PDF
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onExportTxt(exportPayload)}
              >
                <FileText size={13} />
                TXT
              </button>
            </div>
          </div>
        )}

        {/* Inline Link Popover */}
        {linkPopoverOpen && (
          <div className="inline-popover">
            <input
              type="url"
              className="editor-input-sm"
              style={{ flex: 1 }}
              placeholder="https://example.com"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyLink();
                } else if (e.key === 'Escape') {
                  setLinkPopoverOpen(false);
                }
              }}
              aria-label="Link URL"
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={applyLink}>
              Apply Link
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setLinkPopoverOpen(false)}
            >
              Close
            </button>
          </div>
        )}

        {/* Inline Image Popover */}
        {imagePopoverOpen && (
          <div className="inline-popover">
            <input
              type="url"
              className="editor-input-sm"
              style={{ flex: 1 }}
              placeholder="Paste image URL (https://...) or upload"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyImageUrl();
                } else if (e.key === 'Escape') {
                  setImagePopoverOpen(false);
                }
              }}
              aria-label="Image URL"
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={applyImageUrl}>
              Add URL
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              hidden
              onChange={handleImageUpload}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Upload File
            </button>
          </div>
        )}

        {/* Rich Text Writing Area */}
        <div className="tiptap-wrapper">
          <EditorContent editor={editor} />
        </div>

        {/* Quiet Counts & Auto-save Status */}
        <div className="editor-status-bar">
          <span className="tabular-nums">
            {words} words · {characters} characters
          </span>
          <span aria-live="polite" style={{ fontWeight: 600 }}>
            {saveState === 'saving' && 'Saving...'}
            {saveState === 'saved' && 'Saved'}
            {saveState === 'idle' && isDirty && 'Unsaved changes'}
          </span>
        </div>
      </div>

      {/* Screenshot 3-Button Row */}
      <div className="editor-actions-row">
        <button type="button" className="btn btn-primary" onClick={handleManualSave}>
          <Save size={17} />
          Save Note
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleClear}>
          <Trash2 size={17} />
          Clear
        </button>
        <button type="button" className="btn btn-outline" onClick={handleCancelClick}>
          Cancel
        </button>
      </div>

      <ConfirmModal
        open={discardModalOpen}
        title="Discard changes?"
        message="You have unsaved changes in this note. Are you sure you want to discard them?"
        confirmLabel="Discard Changes"
        danger
        onConfirm={confirmDiscard}
        onCancel={() => setDiscardModalOpen(false)}
      />
    </section>
  );
}
