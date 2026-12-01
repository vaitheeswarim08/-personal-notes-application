import crypto from 'node:crypto';
import express from 'express';
import { db } from '../db.ts';
import { requireAuth, type AuthenticatedRequest } from '../auth.ts';
import { htmlToPlainText, normalizeTags, sanitizeNoteHtml } from '../sanitize.ts';

const router = express.Router();

router.use(requireAuth);

interface NoteRow {
  id: string;
  user_id: string;
  title: string;
  content: string;
  plain_text: string;
  category: string;
  tags: string;
  is_pinned: number;
  is_favorite: number;
  is_archived: number;
  is_deleted: number;
  deleted_at: string | null;
  reminder_at: string | null;
  reminder_notified: number;
  created_at: string;
  updated_at: string;
}

function formatNote(row: NoteRow) {
  let parsedTags: string[] = [];
  try {
    parsedTags = JSON.parse(row.tags);
  } catch {
    parsedTags = [];
  }
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    plainText: row.plain_text,
    category: row.category,
    tags: parsedTags,
    isPinned: Boolean(row.is_pinned),
    isFavorite: Boolean(row.is_favorite),
    isArchived: Boolean(row.is_archived),
    isDeleted: Boolean(row.is_deleted),
    deletedAt: row.deleted_at,
    reminderAt: row.reminder_at,
    reminderNotified: Boolean(row.reminder_notified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/', (req: AuthenticatedRequest, res) => {
  const view = typeof req.query.view === 'string' ? req.query.view : 'home';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

  const conditions: string[] = ['user_id = ?'];
  const params: Array<string | number> = [req.user!.id];

  switch (view) {
    case 'trash':
      conditions.push('is_deleted = 1');
      break;
    case 'archive':
      conditions.push('is_deleted = 0 AND is_archived = 1');
      break;
    case 'favorites':
      conditions.push('is_deleted = 0 AND is_archived = 0 AND is_favorite = 1');
      break;
    case 'home':
    default:
      conditions.push('is_deleted = 0 AND is_archived = 0');
      break;
  }

  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }

  if (search) {
    const escaped = search.replace(/[%_\\]/g, '\\$&');
    const pattern = `%${escaped}%`;
    conditions.push("(title LIKE ? ESCAPE '\\' OR plain_text LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }

  let orderBy = 'is_pinned DESC, updated_at DESC';
  switch (sort) {
    case 'oldest':
      orderBy = 'is_pinned DESC, created_at ASC';
      break;
    case 'az':
      orderBy = 'is_pinned DESC, LOWER(title) ASC';
      break;
    case 'reminder':
      orderBy =
        'is_pinned DESC, CASE WHEN reminder_at IS NULL THEN 1 ELSE 0 END ASC, reminder_at ASC, updated_at DESC';
      break;
    case 'newest':
    default:
      orderBy = 'is_pinned DESC, updated_at DESC';
      break;
  }

  const sql = `SELECT * FROM notes WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`;
  const rows = db.prepare(sql).all(...params) as unknown as NoteRow[];

  let notes = rows.map(formatNote);
  if (tag) {
    notes = notes.filter((n) => n.tags.includes(tag));
  }

  res.status(200).json(notes);
});

router.get('/reminders/upcoming', (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM notes
       WHERE user_id = ? AND is_deleted = 0 AND is_archived = 0 AND reminder_at IS NOT NULL
       ORDER BY reminder_at ASC`
    )
    .all(req.user!.id) as unknown as NoteRow[];

  res.status(200).json(rows.map(formatNote));
});

router.post('/', (req: AuthenticatedRequest, res) => {
  const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const rawContent = typeof req.body?.content === 'string' ? req.body.content : '';
  const category =
    typeof req.body?.category === 'string' && req.body.category.trim()
      ? req.body.category.trim().slice(0, 32)
      : 'General';
  const tags = normalizeTags(req.body?.tags);

  const sanitizedContent = sanitizeNoteHtml(rawContent);
  const plainText = htmlToPlainText(sanitizedContent);
  const title = rawTitle || 'Untitled Note';

  let reminderAt: string | null = null;
  if (typeof req.body?.reminderAt === 'string' && req.body.reminderAt.trim()) {
    const parsed = new Date(req.body.reminderAt);
    if (Number.isNaN(parsed.getTime())) {
      res.status(400).json({ message: 'Invalid reminder date and time.' });
      return;
    }
    reminderAt = parsed.toISOString();
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO notes (
      id, user_id, title, content, plain_text, category, tags,
      is_pinned, is_favorite, is_archived, is_deleted, deleted_at,
      reminder_at, reminder_notified, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?, 0, ?, ?)`
  ).run(
    id,
    req.user!.id,
    title.slice(0, 200),
    sanitizedContent,
    plainText,
    category,
    JSON.stringify(tags),
    req.body?.isPinned ? 1 : 0,
    req.body?.isFavorite ? 1 : 0,
    reminderAt,
    now,
    now
  );

  const created = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id) as unknown as NoteRow;

  res.status(201).json(formatNote(created));
});

router.get('/:id', (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(String(req.params.id || ''), req.user!.id) as NoteRow | undefined;

  if (!row) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  res.status(200).json(formatNote(row));
});

router.put('/:id', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  const rawTitle =
    typeof req.body?.title === 'string' ? req.body.title.trim() : existing.title;
  const title = (rawTitle || 'Untitled Note').slice(0, 200);

  const content =
    typeof req.body?.content === 'string'
      ? sanitizeNoteHtml(req.body.content)
      : existing.content;
  const plainText = htmlToPlainText(content);

  const category =
    typeof req.body?.category === 'string' && req.body.category.trim()
      ? req.body.category.trim().slice(0, 32)
      : existing.category;

  const tags =
    req.body?.tags !== undefined
      ? normalizeTags(req.body.tags)
      : (JSON.parse(existing.tags) as string[]);

  let reminderAt = existing.reminder_at;
  let reminderNotified = existing.reminder_notified;

  if (req.body?.reminderAt === null || req.body?.reminderAt === '') {
    reminderAt = null;
    reminderNotified = 0;
  } else if (typeof req.body?.reminderAt === 'string') {
    const parsed = new Date(req.body.reminderAt);
    if (Number.isNaN(parsed.getTime())) {
      res.status(400).json({ message: 'Invalid reminder date and time.' });
      return;
    }
    const nextIso = parsed.toISOString();
    if (nextIso !== existing.reminder_at) {
      reminderNotified = 0;
    }
    reminderAt = nextIso;
  }

  const now = new Date().toISOString();

  db.prepare(
    `UPDATE notes
     SET title = ?, content = ?, plain_text = ?, category = ?, tags = ?,
         reminder_at = ?, reminder_notified = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    title,
    content,
    plainText,
    category,
    JSON.stringify(tags),
    reminderAt,
    reminderNotified,
    now,
    noteId,
    req.user!.id
  );

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.patch('/:id/pin', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  const nextVal = existing.is_pinned ? 0 : 1;
  db.prepare('UPDATE notes SET is_pinned = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    nextVal,
    new Date().toISOString(),
    noteId,
    req.user!.id
  );

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.patch('/:id/favorite', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  const nextVal = existing.is_favorite ? 0 : 1;
  db.prepare(
    'UPDATE notes SET is_favorite = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(nextVal, new Date().toISOString(), noteId, req.user!.id);

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.patch('/:id/archive', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  const nextVal = existing.is_archived ? 0 : 1;
  db.prepare(
    'UPDATE notes SET is_archived = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(nextVal, new Date().toISOString(), noteId, req.user!.id);

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.patch('/:id/trash', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE notes SET is_deleted = 1, is_pinned = 0, deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(now, now, noteId, req.user!.id);

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.patch('/:id/restore', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  db.prepare(
    'UPDATE notes SET is_deleted = 0, is_archived = 0, deleted_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(new Date().toISOString(), noteId, req.user!.id);

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.patch('/:id/reminder', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as NoteRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  let reminderAt: string | null = null;
  let reminderNotified = 0;

  if (req.body?.reminderNotified === true) {
    reminderAt = existing.reminder_at;
    reminderNotified = 1;
  } else if (req.body?.reminderAt) {
    const parsed = new Date(String(req.body.reminderAt));
    if (Number.isNaN(parsed.getTime())) {
      res.status(400).json({ message: 'Invalid reminder date and time.' });
      return;
    }
    reminderAt = parsed.toISOString();
    reminderNotified = 0;
  }

  db.prepare(
    'UPDATE notes SET reminder_at = ?, reminder_notified = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(reminderAt, reminderNotified, new Date().toISOString(), noteId, req.user!.id);

  const updated = db
    .prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user!.id) as unknown as NoteRow;

  res.status(200).json(formatNote(updated));
});

router.delete('/trash/empty', (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM notes WHERE user_id = ? AND is_deleted = 1')
    .run(req.user!.id);

  res.status(200).json({
    message: 'Trash emptied successfully.',
    deletedCount: Number(result.changes),
  });
});

router.delete('/:id', (req: AuthenticatedRequest, res) => {
  const noteId = String(req.params.id || '');
  const result = db
    .prepare('DELETE FROM notes WHERE id = ? AND user_id = ?')
    .run(noteId, req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({ message: 'Note not found.' });
    return;
  }

  res.status(200).json({ message: 'Note permanently deleted.' });
});

export default router;
