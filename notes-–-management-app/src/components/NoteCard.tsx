import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  Calendar,
  Download,
  Edit3,
  FileText,
  MoreVertical,
  Pin,
  PinOff,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import type { Note, NoteView } from '../types';

interface NoteCardProps {
  note: Note;
  categoryColor: string;
  selected: boolean;
  view: NoteView;
  onSelect: (note: Note) => void;
  onPin: (note: Note) => void;
  onFavorite: (note: Note) => void;
  onArchive: (note: Note) => void;
  onTrash: (note: Note) => void;
  onRestore: (note: Note) => void;
  onPermanentDelete: (note: Note) => void;
  onSetReminder: (note: Note) => void;
  onExportPdf: (note: Note) => void;
  onExportTxt: (note: Note) => void;
}

export default function NoteCard({
  note,
  categoryColor,
  selected,
  view,
  onSelect,
  onPin,
  onFavorite,
  onArchive,
  onTrash,
  onRestore,
  onPermanentDelete,
  onSetReminder,
  onExportPdf,
  onExportTxt,
}: NoteCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const previewText = note.plainText
    ? `${note.plainText.slice(0, 72)}${note.plainText.length > 72 ? '...' : '...'}`
    : 'No content yet...';

  const dateLabel = new Date(note.updatedAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const reminderDate = note.reminderAt ? new Date(note.reminderAt) : null;
  const isDueNow = Boolean(reminderDate && reminderDate.getTime() <= Date.now());
  const reminderLabel = reminderDate
    ? reminderDate.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      role="button"
      tabIndex={0}
      className={`note-card ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(note)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(note);
        }
      }}
      aria-pressed={selected}
      aria-label={`Open note ${note.title || 'Untitled Note'}`}
    >
      <div
        className="note-card-icon"
        style={{ backgroundColor: categoryColor }}
        aria-hidden="true"
      >
        <FileText size={18} />
      </div>

      <div className="note-card-body">
        <div className="note-card-top">
          <span className="note-card-title">{note.title || 'Untitled Note'}</span>
          <span className="note-card-indicators">
            {note.isPinned && (
              <span title="Pinned" style={{ display: 'inline-flex' }}>
                <Pin size={14} aria-label="Pinned note" />
              </span>
            )}
            {note.isFavorite && (
              <span title="Favorite" style={{ display: 'inline-flex', color: '#D97706' }}>
                <Star size={14} fill="currentColor" aria-label="Favorite note" />
              </span>
            )}
          </span>
        </div>

        <p className="note-card-preview">{previewText}</p>

        <div className="note-card-meta">
          <span className="note-meta-item tabular-nums">
            <Calendar size={13} aria-hidden="true" />
            {dateLabel}
          </span>

          {reminderLabel && (
            <span className="note-meta-item tabular-nums">
              <Bell size={13} aria-hidden="true" />
              {reminderLabel}
            </span>
          )}

          {isDueNow && !note.isDeleted && (
            <span className="status-badge-danger">
              <Bell size={11} aria-hidden="true" />
              Due now
            </span>
          )}
        </div>
      </div>

      <div
        className="note-card-menu-wrap"
        ref={menuRef}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="icon-btn"
          aria-label={`Actions for ${note.title || 'Untitled Note'}`}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <MoreVertical size={17} />
        </button>

        {menuOpen && (
          <div className="note-dropdown" role="menu">
            {view === 'trash' ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onRestore(note);
                  }}
                >
                  <RotateCcw size={15} />
                  Restore
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onPermanentDelete(note);
                  }}
                >
                  <Trash2 size={15} />
                  Delete Permanently
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onSelect(note);
                  }}
                >
                  <Edit3 size={15} />
                  Edit
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onPin(note);
                  }}
                >
                  {note.isPinned ? <PinOff size={15} /> : <Pin size={15} />}
                  {note.isPinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onFavorite(note);
                  }}
                >
                  <Star size={15} />
                  {note.isFavorite ? 'Unfavorite' : 'Favorite'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onSetReminder(note);
                  }}
                >
                  <Bell size={15} />
                  Set reminder
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportPdf(note);
                  }}
                >
                  <Download size={15} />
                  Export PDF
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportTxt(note);
                  }}
                >
                  <FileText size={15} />
                  Export TXT
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    onArchive(note);
                  }}
                >
                  {note.isArchived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                  {note.isArchived ? 'Unarchive' : 'Archive'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="note-dropdown-btn danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onTrash(note);
                  }}
                >
                  <Trash2 size={15} />
                  Move to Trash
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
