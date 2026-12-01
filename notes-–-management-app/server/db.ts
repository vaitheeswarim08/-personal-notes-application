import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'notes.db');
export const db = new DatabaseSync(dbPath);

export function initDatabase(): void {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      plain_text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      tags TEXT NOT NULL DEFAULT '[]',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      reminder_at TEXT,
      reminder_notified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);
    CREATE INDEX IF NOT EXISTS idx_notes_user_state ON notes(user_id, is_deleted, is_archived);
    CREATE INDEX IF NOT EXISTS idx_notes_reminder ON notes(user_id, reminder_at);
  `);
}

export const DEFAULT_CATEGORIES = [
  { name: 'Study', color: '#6C47E0' },
  { name: 'Career', color: '#F45D7A' },
  { name: 'Ideas', color: '#3BB574' },
  { name: 'To-Do', color: '#F5B731' },
  { name: 'General', color: '#2563EB' },
];

export function seedDefaultCategories(userId: string): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO categories (id, user_id, name, color, is_default, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `);

  for (const cat of DEFAULT_CATEGORIES) {
    stmt.run(crypto.randomUUID(), userId, cat.name, cat.color, now);
  }
}

export function seedSampleNotes(userId: string): void {
  const now = Date.now();
  const inTwoHours = new Date(now + 2 * 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
  const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();

  const sampleNotes = [
    {
      title: 'Study Plan',
      content:
        '<h2>My Weekly Study Plan 🎓</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Learn UI/UX basics</p></div></li><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Practice Java programs</p></div></li><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Improve English speaking</p></div></li><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Complete assignments</p></div></li></ul><p><em><strong><span style="color: #6c47e0">You can do it! 💪</span></strong></em></p>',
      plainText:
        'My weekly study plan for UI/UX basics, Java programs, English speaking, and assignments.',
      category: 'Study',
      tags: ['study', 'weekly'],
      isPinned: 0,
      isFavorite: 1,
      reminderAt: inTwoHours,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      title: 'Career Goals',
      content:
        '<h2>Career Roadmap</h2><p>Get a good job and go abroad by building real full-stack projects and practicing interviews daily.</p><ul><li>Build 3 polished MERN portfolio projects</li><li>Practice DSA & system design 45 mins/day</li></ul>',
      plainText:
        'Get a good job and go abroad by building real full-stack projects and practicing interviews daily.',
      category: 'Career',
      tags: ['career', 'goals'],
      isPinned: 0,
      isFavorite: 0,
      reminderAt: null,
      createdAt: oneDayAgo,
      updatedAt: oneDayAgo,
    },
    {
      title: 'Project Ideas',
      content:
        '<h2>Smart Study Assistant App</h2><p>An AI-free distraction-free planner that tracks study streaks, flashcards, and daily revision reminders.</p>',
      plainText:
        'Smart study assistant app for tracking study streaks, flashcards, and daily revision.',
      category: 'Ideas',
      tags: ['ideas', 'app'],
      isPinned: 0,
      isFavorite: 0,
      reminderAt: null,
      createdAt: twoDaysAgo,
      updatedAt: twoDaysAgo,
    },
    {
      title: 'Daily To-Do',
      content:
        '<ol><li>Learn React</li><li>Practice English</li><li>Review Java notes</li></ol>',
      plainText: '1. Learn React 2. Practice English 3. Review Java notes',
      category: 'To-Do',
      tags: ['daily'],
      isPinned: 0,
      isFavorite: 0,
      reminderAt: null,
      createdAt: threeDaysAgo,
      updatedAt: threeDaysAgo,
    },
  ];

  const insert = db.prepare(`
    INSERT INTO notes (
      id, user_id, title, content, plain_text, category, tags,
      is_pinned, is_favorite, is_archived, is_deleted, deleted_at,
      reminder_at, reminder_notified, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?, 0, ?, ?)
  `);

  for (const n of sampleNotes) {
    insert.run(
      crypto.randomUUID(),
      userId,
      n.title,
      n.content,
      n.plainText,
      n.category,
      JSON.stringify(n.tags),
      n.isPinned,
      n.isFavorite,
      n.reminderAt,
      n.createdAt,
      n.updatedAt
    );
  }
}
