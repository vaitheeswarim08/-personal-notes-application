export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  plainText: string;
  category: string;
  tags: string[];
  isPinned: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  deletedAt: string | null;
  reminderAt: string | null;
  reminderNotified: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NoteView = 'home' | 'search' | 'favorites' | 'archive' | 'trash' | 'settings';

export type SortOption = 'newest' | 'oldest' | 'az' | 'reminder';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
