import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getClient, query, isDatabaseConfigured } from '../db/postgres';
import { verifyPassword, hashPassword } from '../utils/auth';
import { pgLogActivity } from '../db/postgres-db';
import {
  isMailConfigured,
  sendPasswordResetEmail,
  sendAccountCreatedEmail,
  sendAccountDeletedEmail,
} from '../utils/mailer';
import {
  createUserSession,
  getSessionUser,
  deleteUserSession,
  setSessionCookie,
  clearSessionCookie,
} from '../utils/sessions';

const router = Router();
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
const uploadsDir = path.resolve(__dirname, '../../public/uploads');

async function removeProfilePicture(filename: unknown, userId: number) {
  if (typeof filename !== 'string' || !new RegExp(`^profile_${userId}_[a-zA-Z0-9_-]+\\.(jpg|jpeg|png|gif|webp)$`, 'i').test(filename)) {
    return;
  }

  try {
    await fs.promises.unlink(path.join(uploadsDir, filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Unable to remove profile picture:', error);
    }
  }
}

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
      'SELECT id, first_name, last_name, email, password, role, phone, profile_picture, created_at FROM users WHERE LOWER(email) = $1',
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
        profile_picture: user.profile_picture,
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
    if (typeof password !== 'string' || !STRONG_PASSWORD.test(password)) {
      return res.status(400).json({
        status: 'error',
        message: 'Password must be at least 8 characters and include an uppercase letter, a number, and a symbol.',
      });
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
      RETURNING id, first_name, last_name, email, phone, role, profile_picture, created_at
    `, [cleanFirst, cleanLast, cleanEmail, hashedPassword, cleanPhone]);

    const user = insertRes.rows[0];
    const sessionToken = await createUserSession(user.id);
    setSessionCookie(res, sessionToken);

    void sendAccountCreatedEmail({
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      phone: user.phone,
      created_at: user.created_at,
    }).catch(mailErr => console.error('Account created email failed:', mailErr));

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
    const profile = await query(
      'SELECT id, first_name, last_name, email, phone, role, profile_picture, created_at FROM users WHERE id = $1',
      [user.id]
    );
    return res.json({ status: 'success', user: profile.rows[0] ?? null });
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
      RETURNING id, first_name, last_name, email, phone, role, profile_picture, created_at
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

// POST /api/auth/change-password
router.post('/change-password', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== 'user') {
      return res.status(401).json({ status: 'error', message: 'Sign in to change your password.' });
    }

    const newPassword = typeof req.body?.new_password === 'string' ? req.body.new_password : '';
    if (!STRONG_PASSWORD.test(newPassword)) {
      return res.status(400).json({
        status: 'error',
        message: 'Password must be at least 8 characters long, and contain at least 1 uppercase letter, 1 number, and 1 special character.',
      });
    }

    const hashedPassword = await hashPassword(newPassword);
    const result = await query(
      "UPDATE users SET password = $1 WHERE id = $2 AND role = 'user' RETURNING id",
      [hashedPassword, user.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
    }

    return res.json({ status: 'success', message: 'Your password has been updated.' });
  } catch (error) {
    console.error('Customer password update failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to update your password right now.' });
  }
});

// DELETE /api/auth/account
router.delete('/account', async (req: Request, res: Response) => {
  const user = await getSessionUser(req);
  if (!user || user.role !== 'user') {
    return res.status(401).json({ status: 'error', message: 'Sign in to delete your account.' });
  }

  const confirmPassword = typeof req.body?.confirm_password === 'string' ? req.body.confirm_password : '';
  if (!confirmPassword) {
    return res.status(400).json({ status: 'error', message: 'Enter your current password to delete your account.' });
  }

  let client;
  try {
    client = await getClient();
    await client.query('BEGIN');

    const accountResult = await client.query(
      "SELECT id, first_name, last_name, email, password, profile_picture FROM users WHERE id = $1 AND role = 'user' FOR UPDATE",
      [user.id]
    );
    const account = accountResult.rows[0];
    if (!account) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'User account not found or cannot be deleted.' });
    }
    if (!(await verifyPassword(confirmPassword, account.password))) {
      await client.query('ROLLBACK');
      return res.status(401).json({ status: 'error', message: 'Incorrect password. Account deletion cancelled.' });
    }

    const customerName = `${account.first_name || ''} ${account.last_name || ''}`.trim();
    await client.query(`
      UPDATE orders
      SET shipping_name = CASE
            WHEN shipping_name IS NULL OR shipping_name = '' OR shipping_name = 'N/A' THEN $1
            ELSE shipping_name
          END,
          guest_email = CASE
            WHEN guest_email IS NULL OR guest_email = '' THEN $2
            ELSE guest_email
          END
      WHERE user_id = $3
    `, [customerName, account.email, user.id]);
    await client.query('UPDATE orders SET user_id = NULL WHERE user_id = $1', [user.id]);
    await client.query('UPDATE support_tickets SET user_id = NULL WHERE user_id = $1', [user.id]);
    await client.query('DELETE FROM wishlist WHERE user_id = $1', [user.id]);
    await client.query('DELETE FROM user_notifications WHERE user_id = $1', [user.id]);

    const deletedAccount = await client.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [user.id]
    );
    if (!deletedAccount.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'User account not found or cannot be deleted.' });
    }

    await client.query('COMMIT');
    await removeProfilePicture(account.profile_picture, user.id);
    clearSessionCookie(res);

    void sendAccountDeletedEmail({
      name: customerName,
      email: account.email,
      deleted_at: new Date(),
    }).catch(mailErr => console.error('Account deleted email failed:', mailErr));

    return res.json({
      status: 'success',
      message: 'Your account has been deleted successfully. Your past order history is preserved for store records.',
    });
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Account deletion rollback failed:', rollbackError);
      }
    }
    console.error('Customer account deletion failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to delete your account right now.' });
  } finally {
    client?.release();
  }
});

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
      const sent = await sendPasswordResetEmail(
        found.rows[0].email,
        found.rows[0].first_name || 'Customer',
        token
      );
      return res.json({
        status: 'success',
        message: sent
          ? 'If an account exists for that email, a password reset link has been sent to your inbox.'
          : 'If an account exists for that email, a password reset link has been generated.',
        reset_token: !sent && process.env.NODE_ENV !== 'production' ? token : undefined,
      });
    }
    return res.json({
      status: 'success',
      message: isMailConfigured()
        ? 'If an account exists for that email, a password reset link has been sent to your inbox.'
        : 'If an account exists for that email, a password reset link has been generated.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to process request right now.' });
  }
});

// GET /api/auth/reset-password
router.get('/reset-password', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database is not configured.' });
    }
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!token) {
      return res.json({ status: 'success', valid: false });
    }
    const found = await query(
      'SELECT 1 FROM users WHERE reset_token = $1 AND reset_expires > NOW()',
      [token]
    );
    return res.json({ status: 'success', valid: found.rows.length > 0 });
  } catch (err) {
    console.error('Reset token validation failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to validate this reset link.' });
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
    if (!token || !STRONG_PASSWORD.test(password)) {
      return res.status(400).json({
        status: 'error',
        message: 'A valid reset token and a strong password are required (8+ characters, uppercase, number, and symbol).',
      });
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
    const result = await query(
      'SELECT id, first_name, last_name, email, phone, role, profile_picture, created_at FROM users WHERE id = $1',
      [user.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
    }
    return res.json({ status: 'success', user: result.rows[0] });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: 'Unable to load profile.' });
  }
});

export default router;
