import { Router, Request, Response } from 'express';
import { query, isDatabaseConfigured } from '../db/postgres';
import { verifyPassword, hashPassword } from '../utils/auth';
import {
  createUserSession,
  getSessionUser,
  deleteUserSession,
  setSessionCookie,
  clearSessionCookie,
} from '../utils/sessions';

const router = Router();

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ status: 'error', message: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!isDatabaseConfigured()) {
      return res.status(503).json({
        status: 'error',
        message: 'Sign-in is unavailable until the PostgreSQL database is configured.',
      });
    }

    const dbRes = await query(
      'SELECT id, first_name, last_name, email, password, role, phone, created_at FROM users WHERE LOWER(email) = $1',
      [cleanEmail]
    );

    if (dbRes.rows.length === 0 || !(await verifyPassword(password, dbRes.rows[0].password))) {
      return res.status(401).json({ status: 'error', message: 'Invalid email or password.' });
    }

    const user = dbRes.rows[0];
    const sessionToken = await createUserSession(user.id);
    setSessionCookie(res, sessionToken);

    return res.json({
      status: 'success',
      token: sessionToken,
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        created_at: user.created_at,
      },
    });
  } catch (err: any) {
    console.error('Sign-in failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to sign in right now.' });
  }
});

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { first_name, last_name, email, password, phone } = req.body;

    if (!first_name || !last_name || !email || !password) {
      return res.status(400).json({ status: 'error', message: 'First name, last name, email, and password are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanFirst = String(first_name).trim();
    const cleanLast = String(last_name).trim();
    const cleanPhone = phone ? String(phone).trim() : null;

    if (!isDatabaseConfigured()) {
      return res.status(503).json({
        status: 'error',
        message: 'Registration is unavailable until the PostgreSQL database is configured.',
      });
    }

    const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ status: 'error', message: 'An account with this email already exists.' });
    }

    const hashedPassword = await hashPassword(String(password));

    const insertRes = await query(`
      INSERT INTO users (first_name, last_name, email, password, phone, role)
      VALUES ($1, $2, $3, $4, $5, 'user')
      RETURNING id, first_name, last_name, email, phone, role, created_at
    `, [cleanFirst, cleanLast, cleanEmail, hashedPassword, cleanPhone]);

    const user = insertRes.rows[0];
    const sessionToken = await createUserSession(user.id);
    setSessionCookie(res, sessionToken);

    return res.status(201).json({
      status: 'success',
      token: sessionToken,
      user,
    });
  } catch (err: any) {
    console.error('Registration failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to create your account right now.' });
  }
});

// GET /api/auth/session
router.get('/session', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({
        status: 'error',
        message: 'Authentication is unavailable until the database is configured.',
      });
    }

    const user = await getSessionUser(req);
    if (!user) {
      clearSessionCookie(res);
      return res.json({ status: 'success', user: null });
    }
    return res.json({ status: 'success', user });
  } catch (error) {
    console.error('Session lookup failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to check your sign-in session.' });
  }
});

// DELETE /api/auth/session
router.delete('/session', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      await deleteUserSession(req);
    }
    clearSessionCookie(res);
    return res.json({ status: 'success' });
  } catch (error) {
    console.error('Session logout failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to end your sign-in session.' });
  }
});

// PATCH & PUT /api/auth/profile
const handleProfileUpdate = async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to update your profile.' });
    }

    const { first_name, last_name, phone } = req.body;
    const firstName = typeof first_name === 'string' ? first_name.trim() : '';
    const lastName = typeof last_name === 'string' ? last_name.trim() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';

    if (!firstName || !lastName || firstName.length > 50 || lastName.length > 50 || cleanPhone.length > 20) {
      return res.status(400).json({ status: 'error', message: 'Enter a valid first name, last name, and phone number.' });
    }

    const result = await query(`
      UPDATE users
      SET first_name = $1, last_name = $2, phone = NULLIF($3, '')
      WHERE id = $4
      RETURNING id, first_name, last_name, email, phone, role, created_at
    `, [firstName, lastName, cleanPhone, user.id]);

    if (!result.rows[0]) {
      return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
    }

    return res.json({ status: 'success', user: result.rows[0] });
  } catch (error) {
    console.error('Customer profile update failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to update your profile right now.' });
  }
};

router.patch('/profile', handleProfileUpdate);
router.put('/profile', handleProfileUpdate);

// GET /api/auth/profile
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to view your profile.' });
    }
    return res.json({ status: 'success', user });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Unable to load profile.' });
  }
});

export default router;
