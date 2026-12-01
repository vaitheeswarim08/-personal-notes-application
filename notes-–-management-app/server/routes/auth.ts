import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { db, seedDefaultCategories, seedSampleNotes } from '../db.ts';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signToken,
  type AuthenticatedRequest,
} from '../auth.ts';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/signup', async (req, res) => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (rawName.length < 2 || rawName.length > 80) {
      res.status(400).json({ message: 'Name must be between 2 and 80 characters.' });
      return;
    }
    if (!EMAIL_REGEX.test(rawEmail)) {
      res.status(400).json({ message: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ message: 'Password must be at least 6 characters long.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(rawEmail);
    if (existing) {
      res.status(400).json({ message: 'An account with this email already exists.' });
      return;
    }

    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);
    const createdAt = new Date().toISOString();

    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, rawName, rawEmail, passwordHash, createdAt);

    seedDefaultCategories(id);

    const user = { id, name: rawName, email: rawEmail };
    const token = signToken(user);
    setAuthCookie(res, req, token);

    res.status(201).json({ token, user });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ message: 'Unable to create account right now.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(rawEmail) || !password) {
      res.status(400).json({ message: 'Please enter both a valid email and password.' });
      return;
    }

    const row = db
      .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
      .get(rawEmail) as
      | { id: string; name: string; email: string; password_hash: string }
      | undefined;

    if (!row) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      res.status(401).json({ message: 'Invalid email or password.' });
      return;
    }

    const user = { id: row.id, name: row.name, email: row.email };
    const token = signToken(user);
    setAuthCookie(res, req, token);

    res.status(200).json({ token, user });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Unable to sign in right now.' });
  }
});

router.post('/demo', async (req, res) => {
  try {
    const id = crypto.randomUUID();
    const shortId = id.slice(0, 6);
    const name = 'Alex Morgan';
    const email = `demo.${shortId}@notes.local`;
    const randomPass = crypto.randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(randomPass, 10);
    const createdAt = new Date().toISOString();

    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, name, email, passwordHash, createdAt);

    seedDefaultCategories(id);
    seedSampleNotes(id);

    const user = { id, name, email };
    const token = signToken(user);
    setAuthCookie(res, req, token);

    res.status(201).json({ token, user });
  } catch (error) {
    console.error('Demo workspace error:', error);
    res.status(500).json({ message: 'Unable to launch demo workspace.' });
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res, req);
  res.status(200).json({ message: 'Logged out successfully.' });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }
  const freshToken = signToken(req.user);
  setAuthCookie(res, req, freshToken);
  res.status(200).json({ user: req.user, token: freshToken });
});

export default router;
