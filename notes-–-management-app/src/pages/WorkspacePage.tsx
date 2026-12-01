import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/axios';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import NoteList from '../components/NoteList';
import NoteEditor from '../components/NoteEditor';
import CategoryModal from '../components/CategoryModal';
import ConfirmModal from '../components/ConfirmModal';
import { useToast } from '../context/ToastContext';
import { exportNoteAsPdf, exportNoteAsTxt } from '../utils/exportNote';
import { sendReminderNotification } from '../utils/reminderNotifier';
import type { Category, Note, NoteView, SortOption } from '../types';

interface WorkspacePageProps {
  view: Exclude<NoteView, 'settings'>;
}

export default function WorkspacePage({ view }: WorkspacePageProps) {
  const { showToast } = useToast();

  const [notes, setNotes] = useState<Note[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<Note[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedTag, setSelectedTag] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [mobileShowEditor, setMobileShowEditor] = useState(false);
  const [focusReminderSignal, setFocusReminderSignal] = useState(0);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<Note | null>(null);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);

  // Debounce search by ~400ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Reset mobile pane when switching sidebar view
  useEffect(() => {
    setMobileShowEditor(false);
    setSelectedCategory('All');
    setSelectedTag('');
  }, [view]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get<Category[]>('/categories');
      setCategories(res.data);
    } catch {
      showToast('Failed to load categories.', 'error');
    }
  }, [showToast]);

  const fetchUpcomingReminders = useCallback(async () => {
    try {
      const res = await api.get<Note[]>('/notes/reminders/upcoming');
      setUpcomingReminders(res.data);
    } catch {
      // Ignore silent background refresh errors
    }
  }, []);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const apiView = view === 'search' ? 'home' : view;
      const res = await api.get<Note[]>('/notes', {
        params: {
          view: apiView,
          search: debouncedSearch,
          category: selectedCategory,
          tag: selectedTag,
          sort: sortBy,
        },
      });
      setNotes(res.data);
      setSelectedNote((prev) => {
        if (!prev) return res.data[0] || null;
        const match = res.data.find((n) => n.id === prev.id);
        return match || res.data[0] || null;
      });
    } catch {
      showToast('Could not load notes.', 'error');
    } finally {
      setLoading(false);
    }
  }, [view, debouncedSearch, selectedCategory, selectedTag, sortBy, showToast]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchNotes();
    fetchUpcomingReminders();
  }, [fetchNotes, fetchUpcomingReminders]);

  // Check reminders every 30 seconds while app is open
  useEffect(() => {
    const checkDueReminders = async () => {
      try {
        const res = await api.get<Note[]>('/notes/reminders/upcoming');
        setUpcomingReminders(res.data);
        const now = Date.now();
        for (const rem of res.data) {
          if (rem.reminderAt && !rem.reminderNotified) {
            const dueMs = new Date(rem.reminderAt).getTime();
            if (dueMs <= now) {
              sendReminderNotification(rem.title, rem.plainText.slice(0, 100));
              showToast(`Reminder due: ${rem.title || 'Untitled Note'}`, 'info');
              await api.patch(`/notes/${rem.id}/reminder`, { reminderNotified: true });
            }
          }
        }
      } catch {
        // Ignore polling errors
      }
    };

    checkDueReminders();
    const interval = window.setInterval(checkDueReminders, 30000);
    return () => window.clearInterval(interval);
  }, [showToast]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      for (const t of n.tags) {
        set.add(t);
      }
    }
    return Array.from(set).sort();
  }, [notes]);

  const handleNewNote = () => {
    setSelectedNote(null);
    setMobileShowEditor(true);
  };

  const handleSelectNote = (note: Note) => {
    setSelectedNote(note);
    setMobileShowEditor(true);
  };

  const handleSaveNote = useCallback(
    async (
      payload: {
        id?: string;
        title: string;
        content: string;
        category: string;
        tags: string[];
        reminderAt: string | null;
      },
      silent = false
    ): Promise<Note | null> => {
      try {
        let saved: Note;
        if (payload.id) {
          const res = await api.put<Note>(`/notes/${payload.id}`, payload);
          saved = res.data;
          setNotes((prev) => prev.map((n) => (n.id === saved.id ? saved : n)));
        } else {
          const res = await api.post<Note>('/notes', payload);
          saved = res.data;
          setNotes((prev) => [saved, ...prev]);
        }
        setSelectedNote(saved);
        fetchUpcomingReminders();
        if (!silent) {
          showToast('Notes saved successfully!');
        }
        return saved;
      } catch {
        if (!silent) {
          showToast('Failed to save note.', 'error');
        }
        return null;
      }
    },
    [fetchUpcomingReminders, showToast]
  );

  const handlePin = async (note: Note) => {
    try {
      await api.patch(`/notes/${note.id}/pin`);
      showToast(note.isPinned ? 'Note unpinned.' : 'Note pinned to top.');
      fetchNotes();
    } catch {
      showToast('Failed to update pin status.', 'error');
    }
  };

  const handleFavorite = async (note: Note) => {
    try {
      await api.patch(`/notes/${note.id}/favorite`);
      showToast(note.isFavorite ? 'Removed from favorites.' : 'Added to favorites!');
      fetchNotes();
    } catch {
      showToast('Failed to update favorite status.', 'error');
    }
  };

  const handleArchive = async (note: Note) => {
    try {
      await api.patch(`/notes/${note.id}/archive`);
      showToast(note.isArchived ? 'Note restored from archive.' : 'Note archived.');
      fetchNotes();
      fetchUpcomingReminders();
    } catch {
      showToast('Failed to archive note.', 'error');
    }
  };

  const handleTrash = async (note: Note) => {
    try {
      await api.patch(`/notes/${note.id}/trash`);
      showToast('Note moved to Trash.');
      if (selectedNote?.id === note.id) {
        setSelectedNote(null);
      }
      fetchNotes();
      fetchUpcomingReminders();
    } catch {
      showToast('Failed to move note to Trash.', 'error');
    }
  };

  const handleRestore = async (note: Note) => {
    try {
      await api.patch(`/notes/${note.id}/restore`);
      showToast('Note restored!');
      fetchNotes();
      fetchUpcomingReminders();
    } catch {
      showToast('Failed to restore note.', 'error');
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!permanentDeleteTarget) return;
    try {
      await api.delete(`/notes/${permanentDeleteTarget.id}`);
      showToast('Note permanently deleted.');
      setPermanentDeleteTarget(null);
      fetchNotes();
    } catch {
      showToast('Failed to delete note.', 'error');
    }
  };

  const handleConfirmEmptyTrash = async () => {
    try {
      await api.delete('/notes/trash/empty');
      showToast('Trash emptied.');
      setEmptyTrashOpen(false);
      setSelectedNote(null);
      fetchNotes();
    } catch {
      showToast('Failed to empty Trash.', 'error');
    }
  };

  const handleSetReminder = (note: Note) => {
    setSelectedNote(note);
    setMobileShowEditor(true);
    setFocusReminderSignal((prev) => prev + 1);
  };

  const handleCreateCategory = async (name: string, color: string) => {
    try {
      await api.post('/categories', { name, color });
      showToast(`Category "${name}" created!`);
      fetchCategories();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not create category.';
      showToast(msg, 'error');
    }
  };

  const handleUpdateCategory = async (id: string, name: string, color: string) => {
    try {
      await api.put(`/categories/${id}`, { name, color });
      showToast('Category updated!');
      fetchCategories();
      fetchNotes();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not update category.';
      showToast(msg, 'error');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await api.delete(`/categories/${id}`);
      showToast('Category deleted. Notes moved to General.');
      setSelectedCategory('All');
      fetchCategories();
      fetchNotes();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not delete category.';
      showToast(msg, 'error');
    }
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-area">
        <Header />
        <main
          className={`workspace-grid ${
            mobileShowEditor ? 'mobile-show-editor' : 'mobile-show-list'
          }`}
        >
          <NoteList
            view={view}
            notes={notes}
            upcomingReminders={upcomingReminders}
            categories={categories}
            availableTags={availableTags}
            selectedNoteId={selectedNote?.id || null}
            loading={loading}
            searchQuery={searchInput}
            selectedCategory={selectedCategory}
            selectedTag={selectedTag}
            sortBy={sortBy}
            onSearchChange={setSearchInput}
            onCategoryChange={setSelectedCategory}
            onTagChange={setSelectedTag}
            onSortChange={setSortBy}
            onNewNote={handleNewNote}
            onSelectNote={handleSelectNote}
            onOpenCategoryModal={() => setCategoryModalOpen(true)}
            onEmptyTrash={() => setEmptyTrashOpen(true)}
            onPin={handlePin}
            onFavorite={handleFavorite}
            onArchive={handleArchive}
            onTrash={handleTrash}
            onRestore={handleRestore}
            onPermanentDelete={(n) => setPermanentDeleteTarget(n)}
            onSetReminder={handleSetReminder}
            onExportPdf={(n) => {
              exportNoteAsPdf(n);
              showToast('Exported note as PDF!');
            }}
            onExportTxt={(n) => {
              exportNoteAsTxt(n);
              showToast('Exported note as TXT!');
            }}
          />

          <NoteEditor
            note={selectedNote}
            categories={categories}
            focusReminderSignal={focusReminderSignal}
            onSave={handleSaveNote}
            onCancelNew={() => {
              setMobileShowEditor(false);
            }}
            onMobileBack={() => setMobileShowEditor(false)}
            onExportPdf={(n) => {
              exportNoteAsPdf(n);
              showToast('Exported note as PDF!');
            }}
            onExportTxt={(n) => {
              exportNoteAsTxt(n);
              showToast('Exported note as TXT!');
            }}
          />
        </main>
      </div>

      <CategoryModal
        open={categoryModalOpen}
        categories={categories}
        onClose={() => setCategoryModalOpen(false)}
        onCreate={handleCreateCategory}
        onUpdate={handleUpdateCategory}
        onDelete={handleDeleteCategory}
      />

      <ConfirmModal
        open={Boolean(permanentDeleteTarget)}
        title="Delete Permanently?"
        message={`"${permanentDeleteTarget?.title || 'This note'}" will be deleted forever and cannot be recovered.`}
        confirmLabel="Delete Permanently"
        danger
        onConfirm={handleConfirmPermanentDelete}
        onCancel={() => setPermanentDeleteTarget(null)}
      />

      <ConfirmModal
        open={emptyTrashOpen}
        title="Empty Trash?"
        message="All notes in Trash will be permanently deleted. This action cannot be undone."
        confirmLabel="Empty Trash"
        danger
        onConfirm={handleConfirmEmptyTrash}
        onCancel={() => setEmptyTrashOpen(false)}
      />
    </div>
  );
}
