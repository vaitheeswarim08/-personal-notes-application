import { useState } from 'react';
import { Bell, FolderCog, Notebook, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Category, Note, NoteView, SortOption } from '../types';
import NoteCard from './NoteCard';

interface NoteListProps {
  view: NoteView;
  notes: Note[];
  upcomingReminders: Note[];
  categories: Category[];
  availableTags: string[];
  selectedNoteId: string | null;
  loading: boolean;
  searchQuery: string;
  selectedCategory: string;
  selectedTag: string;
  sortBy: SortOption;
  onSearchChange: (q: string) => void;
  onCategoryChange: (cat: string) => void;
  onTagChange: (tag: string) => void;
  onSortChange: (sort: SortOption) => void;
  onNewNote: () => void;
  onSelectNote: (note: Note) => void;
  onOpenCategoryModal: () => void;
  onEmptyTrash: () => void;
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

export default function NoteList({
  view,
  notes,
  upcomingReminders,
  categories,
  availableTags,
  selectedNoteId,
  loading,
  searchQuery,
  selectedCategory,
  selectedTag,
  sortBy,
  onSearchChange,
  onCategoryChange,
  onTagChange,
  onSortChange,
  onNewNote,
  onSelectNote,
  onOpenCategoryModal,
  onEmptyTrash,
  onPin,
  onFavorite,
  onArchive,
  onTrash,
  onRestore,
  onPermanentDelete,
  onSetReminder,
  onExportPdf,
  onExportTxt,
}: NoteListProps) {
  const [filtersOpen, setFiltersOpen] = useState(view === 'search');
  const [remindersOpen, setRemindersOpen] = useState(false);

  const categoryColorMap = new Map(categories.map((c) => [c.name, c.color]));
  const hasActiveFilter = selectedCategory !== 'All' || Boolean(selectedTag) || sortBy !== 'newest';
  const showFilters = view === 'search' || filtersOpen || hasActiveFilter;
  const overdueCount = upcomingReminders.filter(
    (r) => r.reminderAt && new Date(r.reminderAt).getTime() <= Date.now()
  ).length;

  const emptyMessage = (() => {
    if (searchQuery || selectedCategory !== 'All' || selectedTag) {
      return {
        title: 'No matching notes',
        desc: 'Try clearing your search or switching category and tag filters.',
      };
    }
    switch (view) {
      case 'favorites':
        return {
          title: 'No favorite notes yet',
          desc: 'Star important notes from the three-dot menu to keep them here.',
        };
      case 'archive':
        return {
          title: 'Archive is empty',
          desc: 'Archive older notes to tidy up your workspace without deleting them.',
        };
      case 'trash':
        return {
          title: 'Trash is empty',
          desc: 'Deleted notes appear here so you can restore them anytime.',
        };
      default:
        return {
          title: 'No notes yet',
          desc: 'Click "+ New Note" above to capture your first idea or checklist.',
        };
    }
  })();

  return (
    <section className="list-column" aria-label="Notes List">
      {view === 'trash' ? (
        <div className="trash-banner">
          <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-heading)' }}>
            Trash ({notes.length})
          </span>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={notes.length === 0}
            onClick={onEmptyTrash}
          >
            <Trash2 size={14} />
            Empty Trash
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-primary new-note-btn" onClick={onNewNote}>
          <Plus size={19} />
          New Note
        </button>
      )}

      {/* Sleek Single-Line Search + Filter / Reminder Toggles */}
      <div className="search-sort-row">
        <div className="search-box">
          <Search size={15} className="search-box-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search notes by title or content"
            autoFocus={view === 'search'}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={`compact-toggle-btn ${showFilters ? 'active' : ''}`}
          onClick={() => setFiltersOpen((prev) => !prev)}
          aria-expanded={showFilters}
          aria-label="Toggle category, tag, and sort filters"
          title="Filters & Sort"
        >
          <SlidersHorizontal size={14} />
          <span>Filter</span>
        </button>

        {view === 'home' && upcomingReminders.length > 0 && (
          <button
            type="button"
            className={`compact-toggle-btn ${remindersOpen ? 'active' : ''}`}
            onClick={() => setRemindersOpen((prev) => !prev)}
            aria-expanded={remindersOpen}
            aria-label={`Upcoming reminders (${upcomingReminders.length})`}
            title="Upcoming Reminders"
            style={overdueCount > 0 ? { color: 'var(--danger)', borderColor: 'var(--danger-bg)' } : undefined}
          >
            <Bell size={14} />
            <span className="tabular-nums">{upcomingReminders.length}</span>
          </button>
        )}
      </div>

      {/* Expandable Category, Tag & Sort Panel (Always open on /search) */}
      {showFilters && (
        <div className="filters-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Categories & Sort
            </span>
            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort notes"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="az">A to Z</option>
              <option value="reminder">By reminder</option>
            </select>
          </div>

          <div className="filter-strip" role="group" aria-label="Filter by category">
            <button
              type="button"
              className={`filter-chip ${selectedCategory === 'All' ? 'active' : ''}`}
              onClick={() => onCategoryChange('All')}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-chip ${selectedCategory === cat.name ? 'active' : ''}`}
                onClick={() => onCategoryChange(cat.name)}
              >
                <span
                  className="category-swatch"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                {cat.name}
              </button>
            ))}
            <button
              type="button"
              className="filter-chip"
              onClick={onOpenCategoryModal}
              aria-label="Manage categories"
            >
              <FolderCog size={12} />
              Manage
            </button>
          </div>

          {availableTags.length > 0 && (
            <div className="filter-strip" role="group" aria-label="Filter by tag">
              {selectedTag && (
                <button type="button" className="filter-chip" onClick={() => onTagChange('')}>
                  <X size={12} />
                  Clear tag
                </button>
              )}
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`filter-chip ${selectedTag === tag ? 'active' : ''}`}
                  onClick={() => onTagChange(selectedTag === tag ? '' : tag)}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Expandable Upcoming Reminders Panel */}
      {view === 'home' && remindersOpen && upcomingReminders.length > 0 && (
        <div className="upcoming-box" aria-label="Upcoming Reminders">
          <div className="upcoming-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Bell size={14} style={{ color: 'var(--primary)' }} aria-hidden="true" />
              Upcoming Reminders
            </span>
            <button
              type="button"
              className="icon-btn"
              style={{ width: '24px', height: '24px' }}
              onClick={() => setRemindersOpen(false)}
              aria-label="Close reminders panel"
            >
              <X size={14} />
            </button>
          </div>
          <div className="upcoming-list">
            {upcomingReminders.map((remNote) => {
              const remTime = remNote.reminderAt ? new Date(remNote.reminderAt) : null;
              const isOverdue = Boolean(remTime && remTime.getTime() < Date.now());
              return (
                <button
                  key={remNote.id}
                  type="button"
                  className="upcoming-item"
                  onClick={() => onSelectNote(remNote)}
                >
                  <span className="upcoming-item-title">
                    {remNote.title || 'Untitled Note'}
                  </span>
                  {isOverdue ? (
                    <span className="status-badge-danger">Overdue</span>
                  ) : (
                    <span className="upcoming-item-time tabular-nums">
                      {remTime?.toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Notes Cards List */}
      <div className="notes-scroll">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="note-card"
              style={{ opacity: 0.6, cursor: 'default' }}
              aria-hidden="true"
            >
              <div className="note-card-icon" style={{ backgroundColor: 'var(--border-strong)' }} />
              <div className="note-card-body">
                <div
                  style={{
                    height: '14px',
                    width: '60%',
                    borderRadius: '6px',
                    backgroundColor: 'var(--border-color)',
                  }}
                />
                <div
                  style={{
                    height: '11px',
                    width: '88%',
                    borderRadius: '6px',
                    backgroundColor: 'var(--bg-subtle)',
                    marginTop: '6px',
                  }}
                />
              </div>
            </div>
          ))
        ) : notes.length === 0 ? (
          <div className="empty-state">
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              aria-hidden="true"
            >
              <Notebook size={26} />
            </div>
            <h3 className="empty-state-title">{emptyMessage.title}</h3>
            <p className="empty-state-desc">{emptyMessage.desc}</p>
            {view !== 'trash' && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onNewNote}>
                <Plus size={15} />
                Create a Note
              </button>
            )}
          </div>
        ) : (
          notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              categoryColor={categoryColorMap.get(note.category) || '#6C47E0'}
              selected={note.id === selectedNoteId}
              view={view}
              onSelect={onSelectNote}
              onPin={onPin}
              onFavorite={onFavorite}
              onArchive={onArchive}
              onTrash={onTrash}
              onRestore={onRestore}
              onPermanentDelete={onPermanentDelete}
              onSetReminder={onSetReminder}
              onExportPdf={onExportPdf}
              onExportTxt={onExportTxt}
            />
          ))
        )}
      </div>
    </section>
  );
}
