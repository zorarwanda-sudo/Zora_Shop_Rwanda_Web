import { Router, Request, Response } from 'express';
import { query } from '../db/postgres';
import { getSessionUser } from '../utils/sessions';

const router = Router();

let notificationReadsSetup: Promise<void> | null = null;
let notificationDismissalsSetup: Promise<void> | null = null;

function ensureNotificationReadsTable() {
  if (!notificationReadsSetup) {
    notificationReadsSetup = query(`
      CREATE TABLE IF NOT EXISTS user_notification_reads (
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        notification_id integer NOT NULL REFERENCES user_notifications(id) ON DELETE CASCADE,
        read_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, notification_id)
      )
    `).then(() => undefined).catch(error => {
      notificationReadsSetup = null;
      throw error;
    });
  }
  return notificationReadsSetup;
}

function ensureNotificationDismissalsTable() {
  if (!notificationDismissalsSetup) {
    notificationDismissalsSetup = query(`
      CREATE TABLE IF NOT EXISTS user_notification_dismissals (
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        notification_id integer NOT NULL REFERENCES user_notifications(id) ON DELETE CASCADE,
        dismissed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, notification_id)
      )
    `).then(() => undefined).catch(error => {
      notificationDismissalsSetup = null;
      throw error;
    });
  }
  return notificationDismissalsSetup;
}

// GET /api/notifications
router.get('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to view notifications.' });
    }

    await Promise.all([ensureNotificationReadsTable(), ensureNotificationDismissalsTable()]);
    const result = await query(`
      SELECT n.id, n.message, n.link,
             CASE WHEN n.user_id IS NULL THEN (r.notification_id IS NOT NULL) ELSE n.is_read END AS is_read,
             n.created_at
      FROM user_notifications n
      LEFT JOIN user_notification_reads r
        ON r.notification_id = n.id AND r.user_id = $1
      WHERE (
              n.link LIKE '/products/%'
              OR n.link LIKE '/product/%'
              OR n.link LIKE '/shop%'
              OR n.link LIKE '/cart%'
              OR n.link LIKE 'product.php?id=%'
            )
        AND (n.user_id = $1 OR n.user_id IS NULL)
        AND n.created_at >= CURRENT_TIMESTAMP - INTERVAL '3 days'
        AND (n.expires_at IS NULL OR n.expires_at > CURRENT_TIMESTAMP)
        AND NOT EXISTS (
          SELECT 1
          FROM user_notification_dismissals d
          WHERE d.notification_id = n.id AND d.user_id = $1
        )
        AND NOT EXISTS (
          SELECT 1
          FROM user_notifications newer
          WHERE newer.link = n.link
            AND (newer.user_id = $1 OR newer.user_id IS NULL)
            AND (newer.expires_at IS NULL OR newer.expires_at > CURRENT_TIMESTAMP)
            AND NOT EXISTS (
              SELECT 1
              FROM user_notification_dismissals d2
              WHERE d2.notification_id = newer.id AND d2.user_id = $1
            )
            AND (
              newer.created_at > n.created_at
              OR (newer.created_at = n.created_at AND newer.id > n.id)
            )
        )
      ORDER BY n.created_at DESC
      LIMIT 25
    `, [user.id]);
    return res.json({ status: 'success', notifications: result.rows });
  } catch (error) {
    console.error('Customer notifications lookup failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to load notifications.' });
  }
});

// PATCH /api/notifications
router.patch('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to update notifications.' });
    }

    await ensureNotificationReadsTable();

    if (req.body?.markAllRead) {
      await query(`
        INSERT INTO user_notification_reads (user_id, notification_id)
        SELECT $1, id FROM user_notifications
        WHERE (user_id = $1 OR user_id IS NULL)
          AND created_at >= CURRENT_TIMESTAMP - INTERVAL '3 days'
          AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
        ON CONFLICT (user_id, notification_id)
        DO UPDATE SET read_at = CURRENT_TIMESTAMP
      `, [user.id]);
      await query(
        `UPDATE user_notifications SET is_read = TRUE WHERE user_id = $1`,
        [user.id]
      );
      return res.json({ status: 'success' });
    }

    const notificationId = Number(req.body.id);
    if (!Number.isSafeInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid notification is required.' });
    }

    const result = await query(`
      INSERT INTO user_notification_reads (user_id, notification_id)
      SELECT $2, id FROM user_notifications
      WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)
      ON CONFLICT (user_id, notification_id)
      DO UPDATE SET read_at = CURRENT_TIMESTAMP
    `, [notificationId, user.id]);

    if (!result.rowCount) {
      return res.status(404).json({ status: 'error', message: 'Notification not found.' });
    }

    return res.json({ status: 'success' });
  } catch (error) {
    console.error('Customer notification update failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to update notification.' });
  }
});

// DELETE /api/notifications (hides notifications for this customer only — never deletes admin or global records)
async function handleClearUserNotifications(req: Request, res: Response) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to clear notifications.' });
    }

    await ensureNotificationDismissalsTable();
    const result = await query(`
      INSERT INTO user_notification_dismissals (user_id, notification_id)
      SELECT $1, n.id
      FROM user_notifications n
      WHERE (n.user_id = $1 OR n.user_id IS NULL)
        AND NOT EXISTS (
          SELECT 1 FROM user_notification_dismissals d
          WHERE d.user_id = $1 AND d.notification_id = n.id
        )
      ON CONFLICT (user_id, notification_id) DO NOTHING
    `, [user.id]);

    return res.json({ status: 'success', clearedCount: result.rowCount ?? 0 });
  } catch (error) {
    console.error('Customer notification clear failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to clear notifications.' });
  }
}

router.delete('/', handleClearUserNotifications);
router.post('/clear', handleClearUserNotifications);

export default router;
