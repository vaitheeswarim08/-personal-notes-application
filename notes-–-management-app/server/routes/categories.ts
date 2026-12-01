import crypto from 'node:crypto';
import express from 'express';
import { db } from '../db.ts';
import { requireAuth, type AuthenticatedRequest } from '../auth.ts';
import { isValidHexColor } from '../sanitize.ts';

const router = express.Router();

router.use(requireAuth);

interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  is_default: number;
  created_at: string;
}

function formatCategory(row: CategoryRow) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

router.get('/', (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      'SELECT id, user_id, name, color, is_default, created_at FROM categories WHERE user_id = ? ORDER BY is_default DESC, created_at ASC'
    )
    .all(req.user!.id) as unknown as CategoryRow[];

  res.status(200).json(rows.map(formatCategory));
});

router.post('/', (req: AuthenticatedRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const color = typeof req.body?.color === 'string' ? req.body.color.trim() : '#6C47E0';

  if (name.length < 1 || name.length > 32) {
    res.status(400).json({ message: 'Category name must be 1 to 32 characters.' });
    return;
  }
  if (!isValidHexColor(color)) {
    res.status(400).json({ message: 'Please pick a valid color hex code.' });
    return;
  }

  const duplicate = db
    .prepare('SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?)')
    .get(req.user!.id, name);

  if (duplicate) {
    res.status(400).json({ message: 'A category with that name already exists.' });
    return;
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    'INSERT INTO categories (id, user_id, name, color, is_default, created_at) VALUES (?, ?, ?, ?, 0, ?)'
  ).run(id, req.user!.id, name, color, createdAt);

  res.status(201).json({
    id,
    name,
    color,
    isDefault: false,
    createdAt,
  });
});

router.put('/:id', (req: AuthenticatedRequest, res) => {
  const categoryId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT id, user_id, name, color, is_default, created_at FROM categories WHERE id = ? AND user_id = ?')
    .get(categoryId, req.user!.id) as CategoryRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Category not found.' });
    return;
  }

  const nextName =
    typeof req.body?.name === 'string' ? req.body.name.trim() : existing.name;
  const nextColor =
    typeof req.body?.color === 'string' ? req.body.color.trim() : existing.color;

  if (nextName.length < 1 || nextName.length > 32) {
    res.status(400).json({ message: 'Category name must be 1 to 32 characters.' });
    return;
  }
  if (!isValidHexColor(nextColor)) {
    res.status(400).json({ message: 'Please pick a valid color hex code.' });
    return;
  }

  if (nextName.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = db
      .prepare(
        'SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?) AND id != ?'
      )
      .get(req.user!.id, nextName, categoryId);
    if (duplicate) {
      res.status(400).json({ message: 'Another category already uses that name.' });
      return;
    }
  }

  db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ? AND user_id = ?').run(
    nextName,
    nextColor,
    categoryId,
    req.user!.id
  );

  if (nextName !== existing.name) {
    db.prepare('UPDATE notes SET category = ? WHERE user_id = ? AND category = ?').run(
      nextName,
      req.user!.id,
      existing.name
    );
  }

  res.status(200).json({
    id: existing.id,
    name: nextName,
    color: nextColor,
    isDefault: Boolean(existing.is_default),
    createdAt: existing.created_at,
  });
});

router.delete('/:id', (req: AuthenticatedRequest, res) => {
  const categoryId = String(req.params.id || '');
  const existing = db
    .prepare('SELECT id, name, is_default FROM categories WHERE id = ? AND user_id = ?')
    .get(categoryId, req.user!.id) as CategoryRow | undefined;

  if (!existing) {
    res.status(404).json({ message: 'Category not found.' });
    return;
  }

  if (existing.name === 'General') {
    res.status(400).json({ message: 'The General category cannot be deleted.' });
    return;
  }

  db.prepare('UPDATE notes SET category = ? WHERE user_id = ? AND category = ?').run(
    'General',
    req.user!.id,
    existing.name
  );
  db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(
    categoryId,
    req.user!.id
  );

  res.status(200).json({ message: 'Category deleted.', reassignedTo: 'General' });
});

export default router;
