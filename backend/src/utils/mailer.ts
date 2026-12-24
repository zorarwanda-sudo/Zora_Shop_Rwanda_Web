import nodemailer from 'nodemailer';
import path from 'path';
import fs from 'fs';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function getSiteBaseUrl(): string {
  const configured = (process.env.FRONTEND_URL || '').split(',')[0]?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return 'https://zorarwanda.com';
}

export function isMailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createTransporter() {
  const port = Number(process.env.SMTP_PORT || 587);
  const secureSetting = String(process.env.SMTP_SECURE || 'tls').toLowerCase();
  const isSecure = secureSetting === 'ssl' || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: isSecure,
    auth:
      String(process.env.SMTP_AUTH ?? 'true').toLowerCase() === 'false'
        ? undefined
        : {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
  });
}

export function buildBrandedEmailTemplate(options: {
  title: string;
  greeting: string;
  bodyHtml: string;
  ctaText?: string;
  ctaLink?: string;
  subNote?: string;
}): string {
  const baseUrl = getSiteBaseUrl();
  const shopUrl = `${baseUrl}/shop`;
  const trackUrl = `${baseUrl}/order-track`;
  const contactUrl = `${baseUrl}/contact`;
  const year = new Date().getFullYear();
  const supportEmail = process.env.SMTP_FROM_EMAIL || 'zorarwanda@gmail.com';

  const buttonHtml =
    options.ctaText && options.ctaLink
      ? `
      <div style="text-align:center;margin:35px 0;">
        <a href="${escapeHtml(options.ctaLink)}" style="background:linear-gradient(135deg,#02387e 0%,#2563eb 100%);color:#ffffff;padding:14px 34px;text-decoration:none;border-radius:50px;font-weight:700;font-size:15px;display:inline-block;box-shadow:0 4px 12px rgba(37,99,235,0.28);letter-spacing:0.4px;">
          ${escapeHtml(options.ctaText)} &rarr;
        </a>
      </div>`
      : '';

  const subNoteHtml = options.subNote
    ? `<div style="margin-top:25px;padding:12px 16px;background:#f1f5f9;border-left:4px solid #2563eb;border-radius:4px;font-size:13px;color:#475569;">${options.subNote}</div>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#334155;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f9;padding:30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.06);border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#02387e 0%,#052652 100%);padding:30px 25px 25px;text-align:center;">
              <a href="${escapeHtml(baseUrl)}" style="text-decoration:none;display:inline-block;">
                <span style="display:inline-block;background-color:#ffffff;border-radius:12px;padding:10px 18px;box-shadow:0 4px 12px rgba(0,0,0,0.18);">
                  <img src="cid:site_logo" alt="ZORA Rwanda" width="170" style="height:auto;max-height:54px;max-width:170px;width:auto;border:0;display:block;margin:0 auto;">
                </span>
                <h2 style="margin:14px 0 0;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:1px;">ZORA SHOP RWANDA</h2>
              </a>
              <div style="color:#94a3b8;font-size:12px;letter-spacing:2px;text-transform:uppercase;margin-top:4px;">Kigali &bull; Rwanda</div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;padding:14px 25px;text-align:center;">
              <span style="font-size:14px;font-weight:700;color:#02387e;text-transform:uppercase;letter-spacing:1px;">${escapeHtml(options.title)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 30px 25px;">
              <p style="font-size:16px;margin:0 0 16px;color:#1e293b;">Hello <strong>${escapeHtml(options.greeting)}</strong>,</p>
              <div style="font-size:15px;color:#475569;">${options.bodyHtml}</div>
              ${buttonHtml}
              ${subNoteHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:0 30px 25px;">
              <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:15px 20px;text-align:center;">
                <p style="margin:0;font-size:13px;color:#64748b;">Have a question? Reach us at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#2563eb;font-weight:600;text-decoration:none;">${escapeHtml(supportEmail)}</a>.</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0f172a;color:#94a3b8;padding:25px 20px;text-align:center;font-size:13px;">
              <div style="margin-bottom:14px;">
                <a href="${escapeHtml(baseUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 10px;font-weight:600;">Home</a> &bull;
                <a href="${escapeHtml(shopUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 10px;font-weight:600;">Shop</a> &bull;
                <a href="${escapeHtml(trackUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 10px;font-weight:600;">Track Orders</a> &bull;
                <a href="${escapeHtml(contactUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 10px;font-weight:600;">Contact Us</a>
              </div>
              <p style="margin:0;font-size:11px;color:#64748b;">&copy; ${year} Zora Shop Rwanda. All rights reserved.<br>Delivering fashion and quality essentials across Rwanda.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendMail(options: {
  to: string;
  toName?: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  if (!isMailConfigured()) {
    console.warn('SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS in backend/.env). Skipping email:', options.subject);
    return false;
  }

  try {
    const transporter = createTransporter();
    const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER!;
    const fromName = process.env.SMTP_FROM_NAME || 'Zora Online Shopping Rwanda';

    const logoPath = path.resolve(__dirname, '../../public/uploads/logo.png');
    const attachments = fs.existsSync(logoPath)
      ? [{ filename: 'logo.png', path: logoPath, cid: 'site_logo' }]
      : [];

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: options.toName ? `"${options.toName}" <${options.to}>` : options.to,
      subject: options.subject,
      html: options.html,
      text: options.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      attachments,
    });
    return true;
  } catch (err) {
    console.error('Mailer error:', err instanceof Error ? err.message : err);
    return false;
  }
}

export async function sendPasswordResetEmail(to: string, name: string, token: string): Promise<boolean> {
  const resetLink = `${getSiteBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const html = buildBrandedEmailTemplate({
    title: 'Password Reset Request',
    greeting: name || 'Valued Customer',
    bodyHtml: `
      <p>We received a request to reset your password for your Zora Shop Rwanda account.</p>
      <p>Click the button below to choose a new password. This link expires in <strong>1 hour</strong>.</p>
    `,
    ctaText: 'Reset Password',
    ctaLink: resetLink,
    subNote: 'If you did not request a password reset, you can safely ignore this email.',
  });
  return sendMail({ to, toName: name, subject: 'Reset Your Password - Zora Shop Rwanda', html });
}

export async function sendOrderConfirmationEmail(order: {
  order_number: string;
  customer_name: string;
  customer_email?: string | null;
  total_amount: number;
  shipping_address?: string;
}): Promise<boolean> {
  if (!order.customer_email) return false;
  const trackLink = `${getSiteBaseUrl()}/order-track?order=${encodeURIComponent(order.order_number)}`;
  const html = buildBrandedEmailTemplate({
    title: `Order Confirmed · ${order.order_number}`,
    greeting: order.customer_name || 'Customer',
    bodyHtml: `
      <p>Thank you for shopping with Zora Shop Rwanda! Your order <strong>#${escapeHtml(order.order_number)}</strong> has been received and is now being prepared.</p>
      <p><strong>Total:</strong> ${Number(order.total_amount || 0).toLocaleString()} RWF<br>
      <strong>Delivery Address:</strong> ${escapeHtml(order.shipping_address || 'Kigali, Rwanda')}</p>
    `,
    ctaText: 'Track Your Order',
    ctaLink: trackLink,
    subNote: 'Our team will contact you shortly to confirm delivery.',
  });
  return sendMail({
    to: order.customer_email,
    toName: order.customer_name,
    subject: `Order Confirmed #${order.order_number} - Zora Shop Rwanda`,
    html,
  });
}

export async function sendOrderStatusEmail(order: {
  order_number: string;
  customer_name: string;
  customer_email?: string | null;
  status: string;
  reason?: string;
}): Promise<boolean> {
  if (!order.customer_email) return false;
  const trackLink = `${getSiteBaseUrl()}/order-track?order=${encodeURIComponent(order.order_number)}`;
  const html = buildBrandedEmailTemplate({
    title: `Order Update · ${order.status}`,
    greeting: order.customer_name || 'Customer',
    bodyHtml: `
      <p>Your order <strong>#${escapeHtml(order.order_number)}</strong> status has been updated to <strong>${escapeHtml(order.status)}</strong>.</p>
      ${order.reason ? `<p><strong>Note:</strong> ${escapeHtml(order.reason)}</p>` : ''}
    `,
    ctaText: 'View Order Status',
    ctaLink: trackLink,
  });
  return sendMail({
    to: order.customer_email,
    toName: order.customer_name,
    subject: `Order #${order.order_number} is now ${order.status} - Zora Shop Rwanda`,
    html,
  });
}
