import { Router, Request, Response } from 'express';
import { query } from '../db/postgres';
import { getSessionUser } from '../utils/sessions';

const router = Router();

// POST /api/support
// Guests can contact the store, while signed-in customers are linked to their account.
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, email, subject, message } = req.body;
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
    const cleanMessage = typeof message === 'string' ? message.trim() : '';

    if (!cleanName || !cleanEmail || !cleanSubject || !cleanMessage) {
      return res.status(400).json({ status: 'error', message: 'Name, email, subject, and message are required.' });
    }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail) || cleanName.length > 100 || cleanSubject.length > 255 || cleanMessage.length > 5000) {
      return res.status(400).json({ status: 'error', message: 'Please enter valid contact details.' });
    }

    const user = await getSessionUser(req);
    const result = await query(
      `INSERT INTO support_tickets (user_id, customer_name, customer_email, subject, message, status)
       VALUES ($1, $2, $3, $4, $5, 'open')
       RETURNING id, created_at`,
      [user?.id ?? null, cleanName, cleanEmail, cleanSubject, cleanMessage]
    );

    return res.status(201).json({ status: 'success', ticket: result.rows[0] });
  } catch (error) {
    console.error('Support ticket creation failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to send your message right now.' });
  }
});

export default router;
