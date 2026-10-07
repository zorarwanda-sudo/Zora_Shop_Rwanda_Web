import { NextResponse } from 'next/server';
import { query } from '@backend/postgres';
import { getSessionUser } from '@backend/sessions';

let notificationReadsSetup: Promise<void> | null = null;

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

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ status: 'error', message: 'Sign in to view notifications.' }, { status: 401 });

    await ensureNotificationReadsTable();
    const result = await query(`
      SELECT n.id, n.message, n.link,
             CASE WHEN n.user_id IS NULL THEN (r.notification_id IS NOT NULL) ELSE n.is_read END AS is_read,
             n.created_at
      FROM user_notifications n
      LEFT JOIN user_notification_reads r
        ON r.notification_id = n.id AND r.user_id = $1
      WHERE (n.user_id = $1 OR n.user_id IS NULL)
        AND (n.expires_at IS NULL OR n.expires_at > CURRENT_TIMESTAMP)
      ORDER BY n.created_at DESC
      LIMIT 20
    `, [user.id]);
    return NextResponse.json({ status: 'success', notifications: result.rows });
  } catch (error) {
    console.error('Customer notifications lookup failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to load notifications.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ status: 'error', message: 'Sign in to update notifications.' }, { status: 401 });

    await ensureNotificationReadsTable();
    const body = await request.json();
    const notificationId = Number(body.id);
    if (!Number.isSafeInteger(notificationId) || notificationId <= 0) {
      return NextResponse.json({ status: 'error', message: 'A valid notification is required.' }, { status: 400 });
    }
    const result = await query(`
      INSERT INTO user_notification_reads (user_id, notification_id)
      SELECT $2, id FROM user_notifications
      WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)
      ON CONFLICT (user_id, notification_id)
      DO UPDATE SET read_at = CURRENT_TIMESTAMP
    `, [notificationId, user.id]);
    if (!result.rowCount) {
      return NextResponse.json({ status: 'error', message: 'Notification not found.' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success' });
  } catch (error) {
    console.error('Customer notification update failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to update notification.' }, { status: 500 });
  }
}
