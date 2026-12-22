import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { query, isDatabaseConfigured } from '../db/postgres';
import { verifyPassword, hashPassword } from '../utils/auth';
import { pgLogActivity } from '../db/postgres-db';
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

    await pgLogActivity({
      actor_id: user.id,
      actor_name: `${user.first_name} ${user.last_name}`,
      actor_role: user.role,
      action_type: 'user_login',
      entity_type: 'user',
      entity_id: user.id,
      entity_ref: user.email,
      description: `${user.first_name} ${user.last_name} signed in (${user.role})`,
      ip_address: req.ip,
    });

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

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database is not configured.' });
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      return res.status(400).json({ status: 'error', message: 'Please enter your email address.' });
    }
    const found = await query('SELECT id, first_name, email FROM users WHERE LOWER(email) = $1', [email]);
    if (found.rows.length > 0) {
      const token = crypto.randomBytes(24).toString('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000);
      await query(
        'UPDATE users SET reset_token = $1, reset_expires = $2 WHERE id = $3',
        [token, expires, found.rows[0].id]
      );
      await pgLogActivity({
        actor_id: found.rows[0].id,
        actor_name: found.rows[0].first_name,
        actor_role: 'user',
        action_type: 'password_reset_requested',
        entity_type: 'user',
        entity_id: found.rows[0].id,
        entity_ref: found.rows[0].email,
        description: `Password reset requested for ${found.rows[0].email}`,
        ip_address: req.ip,
      });
      return res.json({
        status: 'success',
        message: 'If an account exists for that email, a password reset link has been generated.',
        reset_token: process.env.NODE_ENV !== 'production' ? token : undefined,
      });
    }
    return res.json({
      status: 'success',
      message: 'If an account exists for that email, a password reset link has been generated.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to process request right now.' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database is not configured.' });
    }
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!token || password.length < 6) {
      return res.status(400).json({ status: 'error', message: 'A valid reset token and password (6+ characters) are required.' });
    }
    const found = await query(
      'SELECT id, email, first_name FROM users WHERE reset_token = $1 AND reset_expires > NOW()',
      [token]
    );
    if (!found.rows[0]) {
      return res.status(400).json({ status: 'error', message: 'This reset link is invalid or has expired.' });
    }
    const hashed = await hashPassword(password);
    await query(
      'UPDATE users SET password = $1, reset_token = NULL, reset_expires = NULL WHERE id = $2',
      [hashed, found.rows[0].id]
    );
    await pgLogActivity({
      actor_id: found.rows[0].id,
      actor_name: found.rows[0].first_name,
      actor_role: 'user',
      action_type: 'password_reset_completed',
      entity_type: 'user',
      entity_id: found.rows[0].id,
      entity_ref: found.rows[0].email,
      description: `Password reset completed for ${found.rows[0].email}`,
      ip_address: req.ip,
    });
    return res.json({ status: 'success', message: 'Your password has been updated. You can now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to reset password right now.' });
  }
});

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
