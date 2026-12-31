import nodemailer from 'nodemailer';
import path from 'path';
import fs from 'fs';
import { query, isDatabaseConfigured } from '../db/postgres';

const UPLOADS_DIR = path.resolve(__dirname, '../../public/uploads');
const MAX_INLINE_IMAGES = 25;
const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);

export interface EmailAttachment {
  filename: string;
  path: string;
  cid: string;
  contentDisposition?: 'inline' | 'attachment';
}

export interface EmailPayload {
  subject: string;
  html: string;
  attachments: EmailAttachment[];
}

export interface RichOrderItem {
  product_id?: number;
  product_name?: string;
  name?: string;
  image?: string | null;
  color?: string | null;
  size?: string | null;
  variant_name?: string | null;
  quantity: number;
  price: number;
}

export interface RichOrderEmailData {
  order_number: string;
  customer_name: string;
  customer_email?: string | null;
  customer_phone?: string | null;
  status?: string | null;
  total_amount: number;
  subtotal?: number | null;
  delivery_fee?: number | null;
  shipping_fee?: number | null;
  discount_amount?: number | null;
  coupon_code?: string | null;
  shipping_address?: string | null;
  shipping_gate?: string | null;
  shipping_method?: string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  order_notes?: string | null;
  cancel_reason?: string | null;
  cancelled_by_name?: string | null;
  cancelled_by_role?: string | null;
  reason?: string | null;
  updated_by?: string | null;
  created_at?: string | Date | null;
  items?: RichOrderItem[];
}

export interface ProductOfferEmailItem {
  id: number;
  name: string;
  category_name?: string | null;
  cat_name?: string | null;
  short_description?: string | null;
  description?: string | null;
  price: number;
  discount_price: number;
  discount_expiry?: string | Date | null;
  image?: string | null;
  stock?: number | null;
  brand?: string | null;
  sku?: string | null;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function stripHtmlTags(value: string): string {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getSiteBaseUrl(): string {
  const configured = (process.env.FRONTEND_URL || '').split(',')[0]?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return 'https://zorarwanda.com';
}

export function getApiPublicBaseUrl(): string {
  const configured = (process.env.BACKEND_PUBLIC_URL || process.env.API_URL || '').split(',')[0]?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return getSiteBaseUrl();
}

export function encodePublicProductId(id: number | string): string {
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId < 1) return '';
  const payload = `${numericId}:ZORA_PUBLIC_PRODUCT:7f3a91c8e4b2d6a0:2026`;
  return `p${Buffer.from(payload, 'utf8').toString('base64url')}`;
}

export function getProductPublicUrl(id: number | string): string {
  const encoded = encodePublicProductId(id);
  return encoded ? `${getSiteBaseUrl()}/product/${encoded}` : `${getSiteBaseUrl()}/shop`;
}

export function isMailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function formatRwf(amount: number | string | null | undefined): string {
  return `${Math.round(Number(amount || 0)).toLocaleString('en-US')} RWF`;
}

function formatKigaliDate(value?: string | Date | null): string {
  if (!value) return 'N/A';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Kigali',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatPaymentMethod(method?: string | null): string {
  const key = String(method || '').trim().toLowerCase();
  if (key === 'mtn_momo' || key === 'momo') return 'MTN Mobile Money';
  if (key === 'airtel_money') return 'Airtel Money';
  if (key === 'cash_on_delivery' || key === 'cod') return 'Cash on Delivery';
  if (!key) return 'Not specified';
  return String(method)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

function getOrderStatusTheme(status?: string | null): {
  label: string;
  bg: string;
  color: string;
  border: string;
  accent: string;
  message: string;
} {
  const s = String(status || 'Pending').trim();
  switch (s) {
    case 'Processing':
      return {
        label: 'Processing',
        bg: '#eff6ff',
        color: '#1d4ed8',
        border: '#bfdbfe',
        accent: '#2563eb',
        message: 'Your order is currently being packed and prepared for dispatch.',
      };
    case 'Shipped':
      return {
        label: 'Shipped',
        bg: '#f0f9ff',
        color: '#0369a1',
        border: '#bae6fd',
        accent: '#0284c7',
        message: 'Your order is on the way! Our delivery rider will reach out shortly.',
      };
    case 'Delivery Requested':
      return {
        label: 'Delivery Requested',
        bg: '#fefce8',
        color: '#a16207',
        border: '#fde68a',
        accent: '#ca8a04',
        message: 'Our rider has requested delivery confirmation for your order.',
      };
    case 'Delivered':
      return {
        label: 'Delivered',
        bg: '#ecfdf5',
        color: '#047857',
        border: '#a7f3d0',
        accent: '#059669',
        message: 'Your order has been delivered successfully. Thank you for shopping with us!',
      };
    case 'Cancelled':
      return {
        label: 'Cancelled',
        bg: '#fef2f2',
        color: '#b91c1c',
        border: '#fecaca',
        accent: '#dc2626',
        message: 'This order has been cancelled. See the reason and full summary below.',
      };
    case 'Declined':
      return {
        label: 'Declined',
        bg: '#fef2f2',
        color: '#991b1b',
        border: '#fecaca',
        accent: '#dc2626',
        message: 'Unfortunately, this order was declined. See the reason and details below.',
      };
    case 'Failed':
      return {
        label: 'Failed',
        bg: '#fff7ed',
        color: '#c2410c',
        border: '#fed7aa',
        accent: '#ea580c',
        message: 'There was an issue completing delivery for this order. See the details below.',
      };
    default:
      return {
        label: s || 'Pending',
        bg: '#eff6ff',
        color: '#02387e',
        border: '#bfdbfe',
        accent: '#2563eb',
        message: 'We have received your order and our team is reviewing it now.',
      };
  }
}

class InlineImageRegistry {
  private byFilename = new Map<string, EmailAttachment>();
  private counter = 0;

  register(imageInput: string | null | undefined, prefix: string): string | null {
    const raw = String(imageInput || '').trim();
    if (!raw) return null;

    if (/^https?:\/\//i.test(raw)) {
      return raw;
    }

    const stripped = raw
      .split('?')[0]
      .split('#')[0]
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/^uploads\/+/i, '');

    if (!stripped || stripped.includes('..')) return null;

    const filename = path.basename(stripped);
    const ext = path.extname(filename).toLowerCase();
    if (!ALLOWED_IMAGE_EXT.has(ext)) return null;

    const existing = this.byFilename.get(filename);
    if (existing) return `cid:${existing.cid}`;

    const resolved = path.resolve(UPLOADS_DIR, filename);
    const safePrefix = UPLOADS_DIR.endsWith(path.sep) ? UPLOADS_DIR : UPLOADS_DIR + path.sep;
    if (!resolved.startsWith(safePrefix) || !fs.existsSync(resolved)) {
      return `${getApiPublicBaseUrl()}/uploads/${encodeURIComponent(filename)}`;
    }

    if (this.byFilename.size >= MAX_INLINE_IMAGES) {
      return `${getApiPublicBaseUrl()}/uploads/${encodeURIComponent(filename)}`;
    }

    this.counter += 1;
    const safePrefixToken = prefix.replace(/[^a-zA-Z0-9_]/g, '_') || 'img';
    const cid = `${safePrefixToken}_${this.counter}`;
    const attachment: EmailAttachment = {
      filename,
      path: resolved,
      cid,
      contentDisposition: 'inline',
    };
    this.byFilename.set(filename, attachment);
    return `cid:${cid}`;
  }

  getAttachments(): EmailAttachment[] {
    return Array.from(this.byFilename.values());
  }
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
  maxWidth?: number;
  accentColor?: string;
}): string {
  const baseUrl = getSiteBaseUrl();
  const shopUrl = `${baseUrl}/shop`;
  const trackUrl = `${baseUrl}/order-track`;
  const contactUrl = `${baseUrl}/contact`;
  const year = new Date().getFullYear();
  const supportEmail = process.env.SMTP_FROM_EMAIL || 'zorarwanda@gmail.com';
  const maxWidth = options.maxWidth || 640;
  const accent = options.accentColor || '#2563eb';

  const buttonHtml =
    options.ctaText && options.ctaLink
      ? `
      <div style="text-align:center;margin:28px 0 20px;">
        <a href="${escapeHtml(options.ctaLink)}" style="background:linear-gradient(135deg,#02387e 0%,${escapeHtml(accent)} 100%);color:#ffffff;padding:13px 32px;text-decoration:none;border-radius:50px;font-weight:700;font-size:14px;display:inline-block;box-shadow:0 4px 12px rgba(37,99,235,0.28);letter-spacing:0.3px;">
          ${escapeHtml(options.ctaText)} &rarr;
        </a>
      </div>`
      : '';

  const subNoteHtml = options.subNote
    ? `<div style="margin-top:20px;padding:12px 16px;background:#f1f5f9;border-left:4px solid ${escapeHtml(accent)};border-radius:4px;font-size:13px;color:#475569;">${options.subNote}</div>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.55;color:#334155;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f9;padding:26px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:${maxWidth}px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.06);border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#02387e 0%,#052652 100%);padding:26px 24px 22px;text-align:center;">
              <a href="${escapeHtml(baseUrl)}" style="text-decoration:none;display:inline-block;">
                <span style="display:inline-block;background-color:#ffffff;border-radius:12px;padding:8px 16px;box-shadow:0 4px 12px rgba(0,0,0,0.18);">
                  <img src="cid:site_logo" alt="ZORA Rwanda" width="155" style="height:auto;max-height:48px;max-width:155px;width:auto;border:0;display:block;margin:0 auto;">
                </span>
                <h2 style="margin:12px 0 0;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:1px;">ZORA SHOP RWANDA</h2>
              </a>
              <div style="color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-top:4px;">Kigali &bull; Rwanda</div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;border-bottom:1px solid #e2e8f0;padding:12px 24px;text-align:center;">
              <span style="font-size:13px;font-weight:800;color:#02387e;text-transform:uppercase;letter-spacing:0.9px;">${escapeHtml(options.title)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 26px 22px;">
              <p style="font-size:15px;margin:0 0 14px;color:#1e293b;">Hello <strong>${escapeHtml(options.greeting)}</strong>,</p>
              <div style="font-size:14px;color:#334155;">${options.bodyHtml}</div>
              ${buttonHtml}
              ${subNoteHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:0 26px 22px;">
              <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:13px 18px;text-align:center;">
                <p style="margin:0;font-size:12.5px;color:#64748b;">Need help? Contact us at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#2563eb;font-weight:600;text-decoration:none;">${escapeHtml(supportEmail)}</a>.</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0f172a;color:#94a3b8;padding:22px 18px;text-align:center;font-size:12px;">
              <div style="margin-bottom:12px;">
                <a href="${escapeHtml(baseUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 8px;font-weight:600;">Home</a> &bull;
                <a href="${escapeHtml(shopUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 8px;font-weight:600;">Shop</a> &bull;
                <a href="${escapeHtml(trackUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 8px;font-weight:600;">Track Orders</a> &bull;
                <a href="${escapeHtml(contactUrl)}" style="color:#cbd5e1;text-decoration:none;margin:0 8px;font-weight:600;">Contact Us</a>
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

function buildOrderDetailsHtml(
  order: RichOrderEmailData,
  registry: InlineImageRegistry,
  options: { showReasonBanner?: boolean; showPaymentStatus?: boolean } = {}
): string {
  const statusTheme = getOrderStatusTheme(order.status);
  const items = Array.isArray(order.items) ? order.items : [];
  const computedSubtotal = items.reduce(
    (sum, item) => sum + Number(item.price || 0) * Math.max(1, Number(item.quantity || 1)),
    0
  );
  const subtotal = order.subtotal !== undefined && order.subtotal !== null && Number(order.subtotal) > 0
    ? Number(order.subtotal)
    : computedSubtotal;
  const totalAmount = Number(order.total_amount || 0);
  const explicitDelivery = order.delivery_fee ?? order.shipping_fee;
  const deliveryFee =
    explicitDelivery !== undefined && explicitDelivery !== null && Number(explicitDelivery) >= 0
      ? Number(explicitDelivery)
      : totalAmount > subtotal
        ? totalAmount - subtotal
        : 0;
  const discountAmount =
    order.discount_amount !== undefined && order.discount_amount !== null && Number(order.discount_amount) > 0
      ? Number(order.discount_amount)
      : subtotal > totalAmount
        ? subtotal - totalAmount
        : 0;

  const reasonText = String(order.reason || order.cancel_reason || '').trim();
  const actorLabel = order.updated_by
    ? order.updated_by
    : order.cancelled_by_name
      ? `${order.cancelled_by_name}${order.cancelled_by_role ? ` (${order.cancelled_by_role})` : ''}`
      : '';

  const showReason =
    options.showReasonBanner ||
    (['Cancelled', 'Declined', 'Failed'].includes(statusTheme.label) && !!reasonText);

  const reasonBannerHtml =
    showReason && reasonText
      ? `
      <div style="margin:16px 0;padding:12px 15px;background:${statusTheme.bg};border:1px solid ${statusTheme.border};border-left:4px solid ${statusTheme.accent};border-radius:8px;">
        <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:${statusTheme.color};margin-bottom:4px;">
          Reason for ${escapeHtml(statusTheme.label)}
        </div>
        <div style="font-size:13.5px;color:#1e293b;font-weight:500;">${escapeHtml(reasonText)}</div>
        ${actorLabel ? `<div style="margin-top:5px;font-size:12px;color:#64748b;">Updated by: <strong>${escapeHtml(actorLabel)}</strong></div>` : ''}
      </div>`
      : '';

  const fullAddress = [
    order.shipping_address ? String(order.shipping_address).trim() : '',
    order.shipping_gate ? `Gate/Landmark: ${String(order.shipping_gate).trim()}` : '',
  ]
    .filter(Boolean)
    .join(' — ') || 'Kigali, Rwanda';

  const itemsRowsHtml = items.length
    ? items
        .map((item, idx) => {
          const itemName = item.product_name || item.name || `Product #${item.product_id || idx + 1}`;
          const qty = Math.max(1, Number(item.quantity || 1));
          const unitPrice = Number(item.price || 0);
          const lineTotal = unitPrice * qty;
          const imgSrc = registry.register(item.image, `ord_prod_${item.product_id || idx}`);
          const productLink = item.product_id ? getProductPublicUrl(item.product_id) : `${getSiteBaseUrl()}/shop`;

          const variants = [
            item.variant_name ? `${item.variant_name}` : '',
            item.color ? `Color: ${item.color}` : '',
            item.size ? `Size: ${item.size}` : '',
          ].filter(Boolean);

          const thumbHtml = imgSrc
            ? `<a href="${escapeHtml(productLink)}" style="display:block;width:58px;height:58px;border-radius:8px;overflow:hidden;border:1px solid #e2e8f0;background:#f8fafc;">
                 <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(itemName)}" width="58" height="58" style="width:58px;height:58px;object-fit:cover;display:block;border:0;">
               </a>`
            : `<div style="width:58px;height:58px;border-radius:8px;border:1px solid #e2e8f0;background:#f1f5f9;color:#94a3b8;font-size:10px;font-weight:700;text-align:center;line-height:58px;">ITEM</div>`;

          return `
          <tr>
            <td style="padding:11px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;width:66px;">
              ${thumbHtml}
            </td>
            <td style="padding:11px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;">
              <a href="${escapeHtml(productLink)}" style="font-size:13.5px;font-weight:700;color:#0f172a;text-decoration:none;display:block;margin-bottom:3px;">${escapeHtml(itemName)}</a>
              ${
                variants.length
                  ? `<div style="font-size:11.5px;color:#64748b;line-height:1.4;">${variants.map(v => `<span style="display:inline-block;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:4px;padding:1px 6px;margin:2px 4px 0 0;">${escapeHtml(v)}</span>`).join('')}</div>`
                  : ''
              }
              <div style="font-size:12px;color:#64748b;margin-top:4px;">${escapeHtml(formatRwf(unitPrice))} &times; ${qty}</div>
            </td>
            <td align="center" style="padding:11px 6px;border-bottom:1px solid #e2e8f0;vertical-align:middle;font-size:13px;font-weight:700;color:#334155;white-space:nowrap;">
              ${qty}
            </td>
            <td align="right" style="padding:11px 8px;border-bottom:1px solid #e2e8f0;vertical-align:middle;font-size:13px;font-weight:700;color:#0f172a;white-space:nowrap;">
              ${escapeHtml(formatRwf(lineTotal))}
            </td>
          </tr>`;
        })
        .join('')
    : `
      <tr>
        <td colspan="4" style="padding:14px;text-align:center;color:#64748b;font-size:13px;border-bottom:1px solid #e2e8f0;">
          Order item details are available in your tracking page.
        </td>
      </tr>`;

  const notesHtml =
    order.order_notes && String(order.order_notes).trim() && String(order.order_notes).trim() !== reasonText
      ? `
      <div style="margin-top:14px;padding:11px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:12.5px;color:#475569;">
        <strong style="color:#0f172a;">Order Notes:</strong> ${escapeHtml(String(order.order_notes).trim())}
      </div>`
      : '';

  const isDelivered = statusTheme.label.toLowerCase() === 'delivered';
  const payStatus = isDelivered ? 'Paid' : String(order.payment_status || 'Pending');
  const showPayStatus = isDelivered || options.showPaymentStatus !== false;
  const payBadgeBg = payStatus.toLowerCase() === 'paid' ? '#ecfdf5' : payStatus.toLowerCase() === 'failed' ? '#fef2f2' : '#fefce8';
  const payBadgeColor = payStatus.toLowerCase() === 'paid' ? '#047857' : payStatus.toLowerCase() === 'failed' ? '#b91c1c' : '#a16207';

  return `
    ${reasonBannerHtml}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
      <tr>
        <td width="50%" valign="top" style="padding:14px 16px;border-right:1px solid #e2e8f0;">
          <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#64748b;margin-bottom:8px;">Order Information</div>
          <div style="font-size:12.5px;color:#334155;margin-bottom:5px;"><strong>Order #:</strong> <span style="color:#02387e;font-weight:700;">#${escapeHtml(order.order_number)}</span></div>
          <div style="font-size:12.5px;color:#334155;margin-bottom:5px;"><strong>Date:</strong> ${escapeHtml(formatKigaliDate(order.created_at || new Date()))}</div>
          <div style="font-size:12.5px;color:#334155;margin-bottom:6px;">
            <strong>Status:</strong>
            <span style="display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800;background:${statusTheme.bg};color:${statusTheme.color};border:1px solid ${statusTheme.border};">${escapeHtml(statusTheme.label)}</span>
          </div>
          <div style="font-size:12.5px;color:#334155;${showPayStatus ? 'margin-bottom:4px;' : ''}"><strong>Payment:</strong> ${escapeHtml(formatPaymentMethod(order.payment_method))}</div>
          ${showPayStatus ? `
          <div style="font-size:12.5px;color:#334155;">
            <strong>Pay Status:</strong>
            <span style="display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${payBadgeBg};color:${payBadgeColor};">${escapeHtml(payStatus)}</span>
          </div>` : ''}
        </td>
        <td width="50%" valign="top" style="padding:14px 16px;">
          <div style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#64748b;margin-bottom:8px;">Customer &amp; Delivery</div>
          <div style="font-size:12.5px;color:#334155;margin-bottom:5px;"><strong>Name:</strong> ${escapeHtml(order.customer_name || 'Customer')}</div>
          ${order.customer_phone ? `<div style="font-size:12.5px;color:#334155;margin-bottom:5px;"><strong>Phone:</strong> ${escapeHtml(order.customer_phone)}</div>` : ''}
          ${order.customer_email ? `<div style="font-size:12.5px;color:#334155;margin-bottom:5px;"><strong>Email:</strong> ${escapeHtml(order.customer_email)}</div>` : ''}
          <div style="font-size:12.5px;color:#334155;line-height:1.45;"><strong>Address:</strong> ${escapeHtml(fullAddress)}</div>
          ${order.shipping_method ? `<div style="font-size:12px;color:#64748b;margin-top:5px;"><strong>Method:</strong> ${escapeHtml(order.shipping_method)}</div>` : ''}
        </td>
      </tr>
    </table>

    <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#02387e;margin:18px 0 8px;">Ordered Products (${items.length})</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;border-collapse:separate;border-spacing:0;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th colspan="2" align="left" style="padding:9px 10px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#475569;border-bottom:1px solid #e2e8f0;">Product</th>
          <th align="center" style="padding:9px 6px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#475569;border-bottom:1px solid #e2e8f0;">Qty</th>
          <th align="right" style="padding:9px 10px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#475569;border-bottom:1px solid #e2e8f0;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRowsHtml}
      </tbody>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:8px 14px;font-size:13px;color:#475569;">Items Subtotal</td>
        <td align="right" style="padding:8px 14px;font-size:13px;font-weight:600;color:#1e293b;">${escapeHtml(formatRwf(subtotal))}</td>
      </tr>
      ${
        discountAmount > 0
          ? `
      <tr>
        <td style="padding:6px 14px;font-size:13px;color:#059669;">Discount${order.coupon_code ? ` (${escapeHtml(order.coupon_code)})` : ''}</td>
        <td align="right" style="padding:6px 14px;font-size:13px;font-weight:700;color:#059669;">-${escapeHtml(formatRwf(discountAmount))}</td>
      </tr>`
          : ''
      }
      <tr>
        <td style="padding:6px 14px;font-size:13px;color:#475569;">Delivery Fee</td>
        <td align="right" style="padding:6px 14px;font-size:13px;font-weight:600;color:#1e293b;">${deliveryFee > 0 ? escapeHtml(formatRwf(deliveryFee)) : 'Free'}</td>
      </tr>
      <tr style="background:#02387e;">
        <td style="padding:11px 14px;font-size:14px;font-weight:800;color:#ffffff;">GRAND TOTAL</td>
        <td align="right" style="padding:11px 14px;font-size:15px;font-weight:800;color:#ffffff;">${escapeHtml(formatRwf(totalAmount))}</td>
      </tr>
    </table>
    ${notesHtml}
  `;
}

export async function sendMail(options: {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
}): Promise<boolean> {
  if (!isMailConfigured()) {
    console.warn('SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS in backend/.env). Skipping email:', options.subject);
    return false;
  }

  try {
    const transporter = createTransporter();
    const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER!;
    const fromName = process.env.SMTP_FROM_NAME || 'Zora Online Shopping Rwanda';

    const logoPath = path.resolve(UPLOADS_DIR, 'logo.png');
    const attachments: EmailAttachment[] = fs.existsSync(logoPath)
      ? [{ filename: 'logo.png', path: logoPath, cid: 'site_logo', contentDisposition: 'inline' }]
      : [];

    if (Array.isArray(options.attachments)) {
      const seenCids = new Set(attachments.map(a => a.cid));
      for (const att of options.attachments) {
        if (!seenCids.has(att.cid) && fs.existsSync(att.path)) {
          attachments.push({ ...att, contentDisposition: att.contentDisposition || 'inline' });
          seenCids.add(att.cid);
        }
      }
    }

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: options.toName ? `"${options.toName}" <${options.to}>` : options.to,
      subject: options.subject,
      html: options.html,
      text: stripHtmlTags(options.html),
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

export function buildOrderConfirmationEmailPayload(order: RichOrderEmailData): EmailPayload {
  const registry = new InlineImageRegistry();
  const trackLink = `${getSiteBaseUrl()}/order-track?order=${encodeURIComponent(order.order_number)}`;
  const detailsHtml = buildOrderDetailsHtml(order, registry, {
    showPaymentStatus: String(order.status || '').trim().toLowerCase() === 'delivered',
  });

  const html = buildBrandedEmailTemplate({
    title: `Order Confirmed · ${order.order_number}`,
    greeting: order.customer_name || 'Customer',
    bodyHtml: `
      <p style="margin:0 0 12px;">Thank you for shopping with <strong>Zora Shop Rwanda</strong>! Your order <strong>#${escapeHtml(order.order_number)}</strong> has been received and is now being prepared for delivery.</p>
      ${detailsHtml}
    `,
    ctaText: 'Track Your Order',
    ctaLink: trackLink,
    subNote: 'Our team will contact you shortly to confirm your delivery details. Keep your order number handy for quick tracking.',
  });

  return {
    subject: `Order Confirmed #${order.order_number} - Zora Shop Rwanda`,
    html,
    attachments: registry.getAttachments(),
  };
}

export async function sendOrderConfirmationEmail(order: RichOrderEmailData): Promise<boolean> {
  if (!order.customer_email) return false;
  const payload = buildOrderConfirmationEmailPayload(order);
  return sendMail({
    to: order.customer_email,
    toName: order.customer_name,
    subject: payload.subject,
    html: payload.html,
    attachments: payload.attachments,
  });
}

export function buildOrderStatusEmailPayload(order: RichOrderEmailData): EmailPayload {
  const registry = new InlineImageRegistry();
  const statusTheme = getOrderStatusTheme(order.status);
  const trackLink = `${getSiteBaseUrl()}/order-track?order=${encodeURIComponent(order.order_number)}`;
  const detailsHtml = buildOrderDetailsHtml(order, registry, {
    showReasonBanner: ['Cancelled', 'Declined', 'Failed'].includes(statusTheme.label),
  });

  const html = buildBrandedEmailTemplate({
    title: `Order ${statusTheme.label} · ${order.order_number}`,
    greeting: order.customer_name || 'Customer',
    accentColor: statusTheme.accent,
    bodyHtml: `
      <p style="margin:0 0 12px;">${escapeHtml(statusTheme.message)}</p>
      ${detailsHtml}
    `,
    ctaText: 'View Order Status',
    ctaLink: trackLink,
    subNote: 'If you have any questions about this update, reply to this email or contact our support team anytime.',
  });

  return {
    subject: `Order #${order.order_number} is now ${statusTheme.label} - Zora Shop Rwanda`,
    html,
    attachments: registry.getAttachments(),
  };
}

export async function sendOrderStatusEmail(order: RichOrderEmailData): Promise<boolean> {
  if (!order.customer_email) return false;
  const payload = buildOrderStatusEmailPayload(order);
  return sendMail({
    to: order.customer_email,
    toName: order.customer_name,
    subject: payload.subject,
    html: payload.html,
    attachments: payload.attachments,
  });
}

export function buildAccountCreatedEmailPayload(user: {
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  phone?: string | null;
  created_at?: string | Date | null;
}): EmailPayload {
  const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Valued Customer';
  const shopLink = `${getSiteBaseUrl()}/shop`;
  const accountLink = `${getSiteBaseUrl()}/user`;
  const html = buildBrandedEmailTemplate({
    title: 'Welcome to Zora Shop Rwanda!',
    greeting: fullName,
    accentColor: '#059669',
    bodyHtml: `
      <p style="margin:0 0 12px;">Your <strong>Zora Shop Rwanda</strong> account has been created successfully! You can now shop faster, track your deliveries in real time, save your favorite products, and receive exclusive offers.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <tr>
          <td style="padding:14px 18px;">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#059669;margin-bottom:8px;">Account Summary</div>
            <div style="font-size:13px;color:#334155;margin-bottom:5px;"><strong>Full Name:</strong> ${escapeHtml(fullName)}</div>
            <div style="font-size:13px;color:#334155;margin-bottom:5px;"><strong>Email:</strong> ${escapeHtml(user.email)}</div>
            ${user.phone ? `<div style="font-size:13px;color:#334155;margin-bottom:5px;"><strong>Phone:</strong> ${escapeHtml(user.phone)}</div>` : ''}
            <div style="font-size:13px;color:#334155;"><strong>Created On:</strong> ${escapeHtml(formatKigaliDate(user.created_at || new Date()))}</div>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;color:#475569;">Manage your profile and orders anytime from <a href="${escapeHtml(accountLink)}" style="color:#2563eb;font-weight:600;text-decoration:none;">My Account</a>.</p>
    `,
    ctaText: 'Start Shopping Now',
    ctaLink: shopLink,
    subNote: 'For your security, never share your account password with anyone. If you did not create this account, please contact our support team immediately.',
  });

  return {
    subject: 'Welcome to Zora Shop Rwanda — Account Created!',
    html,
    attachments: [],
  };
}

export async function sendAccountCreatedEmail(user: {
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  phone?: string | null;
  created_at?: string | Date | null;
}): Promise<boolean> {
  if (!user.email) return false;
  const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Valued Customer';
  const payload = buildAccountCreatedEmailPayload(user);
  return sendMail({
    to: user.email,
    toName: fullName,
    subject: payload.subject,
    html: payload.html,
    attachments: payload.attachments,
  });
}

export function buildAccountDeletedEmailPayload(user: {
  name?: string | null;
  email: string;
  deleted_at?: string | Date | null;
}): EmailPayload {
  const fullName = (user.name || '').trim() || 'Valued Customer';
  const shopLink = `${getSiteBaseUrl()}/shop`;
  const html = buildBrandedEmailTemplate({
    title: 'Account Deleted Confirmation',
    greeting: fullName,
    accentColor: '#dc2626',
    bodyHtml: `
      <p style="margin:0 0 12px;">This email confirms that your <strong>Zora Shop Rwanda</strong> account has been permanently deleted as requested.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#fef2f2;border:1px solid #fecaca;border-left:4px solid #dc2626;border-radius:8px;">
        <tr>
          <td style="padding:14px 18px;">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#b91c1c;margin-bottom:8px;">Deletion Details</div>
            <div style="font-size:13px;color:#334155;margin-bottom:5px;"><strong>Account Name:</strong> ${escapeHtml(fullName)}</div>
            <div style="font-size:13px;color:#334155;margin-bottom:5px;"><strong>Email Removed:</strong> ${escapeHtml(user.email)}</div>
            <div style="font-size:13px;color:#334155;"><strong>Deleted On:</strong> ${escapeHtml(formatKigaliDate(user.deleted_at || new Date()))}</div>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 10px;font-size:13.5px;color:#475569;">Your saved wishlist, notifications, and profile picture have been removed. Please note that any past order records remain securely archived solely for delivery completion and accounting requirements.</p>
      <p style="margin:0;font-size:13.5px;color:#475569;">You are always welcome to create a new account or shop as a guest anytime.</p>
    `,
    ctaText: 'Visit Zora Shop Rwanda',
    ctaLink: shopLink,
    subNote: 'If you did not request this account deletion, please contact our support team immediately.',
  });

  return {
    subject: 'Your Zora Shop Rwanda Account Has Been Deleted',
    html,
    attachments: [],
  };
}

export async function sendAccountDeletedEmail(user: {
  name?: string | null;
  email: string;
  deleted_at?: string | Date | null;
}): Promise<boolean> {
  if (!user.email) return false;
  const fullName = (user.name || '').trim() || 'Valued Customer';
  const payload = buildAccountDeletedEmailPayload(user);
  return sendMail({
    to: user.email,
    toName: fullName,
    subject: payload.subject,
    html: payload.html,
    attachments: payload.attachments,
  });
}

export function buildProductOffersEmailPayload(
  offers: ProductOfferEmailItem[],
  recipientName?: string | null
): EmailPayload {
  const validOffers = (Array.isArray(offers) ? offers : []).filter(
    p => p && Number(p.id) > 0 && Number(p.price) > 0 && Number(p.discount_price) > 0 && Number(p.discount_price) < Number(p.price)
  );
  const registry = new InlineImageRegistry();
  const isSingle = validOffers.length === 1;
  const dealsUrl = `${getSiteBaseUrl()}/shop?deals=1`;

  const offerCardsHtml = validOffers
    .map((offer, idx) => {
      const regularPrice = Number(offer.price || 0);
      const salePrice = Number(offer.discount_price || 0);
      const savings = Math.max(0, regularPrice - salePrice);
      const pctOff = regularPrice > 0 ? Math.round((savings / regularPrice) * 100) : 0;
      const categoryLabel = offer.category_name || offer.cat_name || '';
      const rawDesc = stripHtmlTags(offer.short_description || offer.description || '');
      const descSnippet = rawDesc.length > 150 ? `${rawDesc.slice(0, 147).trim()}...` : rawDesc;
      const expiryLabel = offer.discount_expiry ? formatKigaliDate(offer.discount_expiry) : null;
      const imgSrc = registry.register(offer.image, `offer_${offer.id || idx}`);
      const link = getProductPublicUrl(offer.id);

      const imageHtml = imgSrc
        ? `<a href="${escapeHtml(link)}" style="display:block;width:${isSingle ? '210px' : '120px'};height:${isSingle ? '210px' : '120px'};border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;background:#ffffff;margin:${isSingle ? '0 auto 14px' : '0'};">
             <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(offer.name)}" width="${isSingle ? 210 : 120}" height="${isSingle ? 210 : 120}" style="width:${isSingle ? '210px' : '120px'};height:${isSingle ? '210px' : '120px'};object-fit:cover;display:block;border:0;">
           </a>`
        : `<div style="width:${isSingle ? '180px' : '120px'};height:${isSingle ? '180px' : '120px'};border-radius:10px;border:1px solid #e2e8f0;background:#f1f5f9;color:#94a3b8;font-size:12px;font-weight:700;text-align:center;line-height:${isSingle ? '180px' : '120px'};margin:${isSingle ? '0 auto 14px' : '0'};">PRODUCT</div>`;

      if (isSingle) {
        return `
        <div style="margin:18px 0;padding:20px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 4px 16px rgba(15,23,42,0.05);text-align:center;">
          <div style="display:inline-block;background:#dc2626;color:#ffffff;font-size:12px;font-weight:800;padding:4px 12px;border-radius:999px;letter-spacing:0.5px;margin-bottom:14px;">
            SAVE ${pctOff}% &bull; LIMITED OFFER
          </div>
          ${imageHtml}
          ${categoryLabel ? `<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.7px;color:#2563eb;margin-bottom:4px;">${escapeHtml(categoryLabel)}</div>` : ''}
          <h3 style="margin:0 0 8px;font-size:19px;font-weight:800;color:#0f172a;">${escapeHtml(offer.name)}</h3>
          ${offer.brand ? `<div style="font-size:12px;color:#64748b;margin-bottom:6px;">Brand: <strong>${escapeHtml(offer.brand)}</strong></div>` : ''}
          ${descSnippet ? `<p style="margin:0 0 14px;font-size:13.5px;color:#475569;line-height:1.5;">${escapeHtml(descSnippet)}</p>` : ''}
          <div style="margin:10px 0 12px;">
            <span style="font-size:24px;font-weight:800;color:#dc2626;margin-right:10px;">${escapeHtml(formatRwf(salePrice))}</span>
            <span style="font-size:15px;color:#94a3b8;text-decoration:line-through;">${escapeHtml(formatRwf(regularPrice))}</span>
          </div>
          <div style="font-size:12.5px;color:#059669;font-weight:700;margin-bottom:10px;">You save ${escapeHtml(formatRwf(savings))}!</div>
          ${expiryLabel ? `<div style="display:inline-block;background:#fff7ed;border:1px solid #fed7aa;color:#c2410c;font-size:12px;font-weight:700;padding:5px 12px;border-radius:8px;margin-bottom:12px;">&#9200; Offer expires: ${escapeHtml(expiryLabel)} (Kigali time)</div>` : ''}
          ${offer.stock !== undefined && offer.stock !== null && Number(offer.stock) > 0 ? `<div style="font-size:12px;color:#64748b;">Available stock: <strong>${Number(offer.stock)}</strong> left</div>` : ''}
        </div>`;
      }

      return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <tr>
          <td width="136" valign="top" style="padding:12px;">
            ${imageHtml}
          </td>
          <td valign="top" style="padding:12px 14px 12px 0;">
            <div style="margin-bottom:5px;">
              <span style="display:inline-block;background:#dc2626;color:#ffffff;font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:999px;letter-spacing:0.4px;">-${pctOff}% OFF</span>
              ${categoryLabel ? `<span style="display:inline-block;margin-left:6px;font-size:10.5px;font-weight:700;color:#2563eb;text-transform:uppercase;">${escapeHtml(categoryLabel)}</span>` : ''}
            </div>
            <a href="${escapeHtml(link)}" style="font-size:15px;font-weight:800;color:#0f172a;text-decoration:none;display:block;margin-bottom:4px;">${escapeHtml(offer.name)}</a>
            ${descSnippet ? `<div style="font-size:12px;color:#475569;line-height:1.45;margin-bottom:8px;">${escapeHtml(descSnippet)}</div>` : ''}
            <div style="margin-bottom:5px;">
              <span style="font-size:17px;font-weight:800;color:#dc2626;margin-right:8px;">${escapeHtml(formatRwf(salePrice))}</span>
              <span style="font-size:12.5px;color:#94a3b8;text-decoration:line-through;">${escapeHtml(formatRwf(regularPrice))}</span>
            </div>
            <div style="font-size:11.5px;color:#059669;font-weight:700;margin-bottom:4px;">Save ${escapeHtml(formatRwf(savings))}</div>
            ${expiryLabel ? `<div style="font-size:11.5px;color:#c2410c;font-weight:600;margin-bottom:8px;">&#9200; Ends: ${escapeHtml(expiryLabel)}</div>` : ''}
            <a href="${escapeHtml(link)}" style="display:inline-block;background:#02387e;color:#ffffff;text-decoration:none;padding:6px 14px;border-radius:999px;font-size:11.5px;font-weight:700;">Shop Offer &rarr;</a>
          </td>
        </tr>
      </table>`;
    })
    .join('');

  const title = isSingle
    ? `Special Discount Offer · ${validOffers[0].name}`
    : `${validOffers.length} Hot Discount Offers Just For You!`;

  const subject = isSingle
    ? `Hot Deal: ${validOffers[0].name} — Now ${formatRwf(validOffers[0].discount_price)}!`
    : `${validOffers.length} Special Discount Offers at Zora Shop Rwanda!`;

  const html = buildBrandedEmailTemplate({
    title,
    greeting: (recipientName || '').trim() || 'Valued Customer',
    accentColor: '#dc2626',
    bodyHtml: `
      <p style="margin:0 0 14px;">
        ${
          isSingle
            ? `Great news! We just dropped the price on a product you'll love at <strong>Zora Shop Rwanda</strong>. Grab it before the offer expires:`
            : `We've combined <strong>${validOffers.length} active discount offers</strong> into one message so you never miss a deal at <strong>Zora Shop Rwanda</strong>:`
        }
      </p>
      ${offerCardsHtml}
    `,
    ctaText: isSingle ? 'Grab This Offer' : 'Browse All Deals',
    ctaLink: isSingle ? getProductPublicUrl(validOffers[0].id) : dealsUrl,
    subNote: 'Prices and availability are valid while stocks last or until the offer expiration date shown above.',
  });

  return {
    subject,
    html,
    attachments: registry.getAttachments(),
  };
}

export async function sendProductOffersEmail(options: {
  to: string;
  toName?: string | null;
  offers: ProductOfferEmailItem[];
}): Promise<boolean> {
  const validOffers = (Array.isArray(options.offers) ? options.offers : []).filter(
    p => p && Number(p.id) > 0 && Number(p.price) > 0 && Number(p.discount_price) > 0 && Number(p.discount_price) < Number(p.price)
  );
  if (!options.to || validOffers.length === 0) return false;
  const payload = buildProductOffersEmailPayload(validOffers, options.toName);
  return sendMail({
    to: options.to,
    toName: options.toName || undefined,
    subject: payload.subject,
    html: payload.html,
    attachments: payload.attachments,
  });
}

export async function sendOffersBroadcastToCustomers(
  offers: ProductOfferEmailItem[],
  options: { onlyEmail?: string } = {}
): Promise<{ offersCount: number; sentCount: number; totalRecipients: number }> {
  const validOffers = (Array.isArray(offers) ? offers : []).filter(
    p => p && Number(p.id) > 0 && Number(p.price) > 0 && Number(p.discount_price) > 0 && Number(p.discount_price) < Number(p.price)
  );
  if (validOffers.length === 0) {
    return { offersCount: 0, sentCount: 0, totalRecipients: 0 };
  }

  let recipients: Array<{ email: string; name: string }> = [];

  if (options.onlyEmail && options.onlyEmail.trim()) {
    recipients = [{ email: options.onlyEmail.trim().toLowerCase(), name: 'Valued Customer' }];
  } else if (isDatabaseConfigured()) {
    const res = await query(
      `SELECT DISTINCT LOWER(TRIM(email)) AS email,
              TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')) AS name
       FROM users
       WHERE role = 'user'
         AND email IS NOT NULL
         AND TRIM(email) <> ''`
    );
    recipients = res.rows
      .map((r: any) => ({ email: String(r.email || '').trim(), name: String(r.name || '').trim() || 'Valued Customer' }))
      .filter((r: { email: string }) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));
  }

  if (recipients.length === 0) {
    return { offersCount: validOffers.length, sentCount: 0, totalRecipients: 0 };
  }

  // Deduplicate by email
  const uniqueMap = new Map<string, string>();
  for (const r of recipients) {
    if (!uniqueMap.has(r.email)) uniqueMap.set(r.email, r.name);
  }
  const uniqueRecipients = Array.from(uniqueMap.entries()).map(([email, name]) => ({ email, name }));

  let sentCount = 0;
  const BATCH_SIZE = 3;
  for (let i = 0; i < uniqueRecipients.length; i += BATCH_SIZE) {
    const batch = uniqueRecipients.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(rec =>
        sendProductOffersEmail({
          to: rec.email,
          toName: rec.name,
          offers: validOffers,
        })
      )
    );
    sentCount += results.filter(Boolean).length;
  }

  return {
    offersCount: validOffers.length,
    sentCount,
    totalRecipients: uniqueRecipients.length,
  };
}

export interface PromotionCouponEmailData {
  id?: number;
  code: string;
  discount_type: 'percentage' | 'fixed' | string;
  discount_value: number;
  min_spend?: number | null;
  expiry_date?: string | Date | null;
  product_id?: number | null;
  product_name?: string | null;
}

export interface PromotionEmailInput {
  title: string;
  message: string;
  badge_text?: string | null;
  apply_all_products?: boolean;
  image_product_ids?: number[];
  locked_to_email?: string | null;
  coupon: PromotionCouponEmailData;
  products?: Array<{
    id: number;
    name: string;
    category_name?: string | null;
    cat_name?: string | null;
    short_description?: string | null;
    description?: string | null;
    price: number;
    discount_price?: number | null;
    discount_expiry?: string | Date | null;
    image?: string | null;
    stock?: number | null;
  }>;
  recipientName?: string | null;
}

export function buildPromotionEmailPayload(input: PromotionEmailInput): EmailPayload {
  const registry = new InlineImageRegistry();
  const baseUrl = getSiteBaseUrl();
  const coupon = input.coupon;
  const code = String(coupon.code || '').trim().toUpperCase();
  const isPct = String(coupon.discount_type || '').toLowerCase() === 'percentage';
  const discountLabel = isPct
    ? `${Number(coupon.discount_value || 0)}% OFF`
    : `${formatRwf(coupon.discount_value)} OFF`;
  const minSpend = Number(coupon.min_spend || 0);
  const expiryLabel = coupon.expiry_date ? formatKigaliDate(coupon.expiry_date) : 'No expiration date';
  const badge = String(input.badge_text || 'EXCLUSIVE PROMOTION').trim().toUpperCase();
  const applyAllProducts = Boolean(input.apply_all_products);
  const lockedEmail = input.locked_to_email ? String(input.locked_to_email).trim().toLowerCase() : '';

  const targetLink = !applyAllProducts && coupon.product_id
    ? `${getProductPublicUrl(coupon.product_id)}?coupon=${encodeURIComponent(code)}`
    : `${baseUrl}/shop?coupon=${encodeURIComponent(code)}`;

  const products = applyAllProducts ? [] : (Array.isArray(input.products) ? input.products : []);
  // Enforce strictly fewer than 3 product images (max 2) in the email.
  // Any remaining selected products render as clickable product names only (no images).
  const preferredImageIds = new Set(
    (Array.isArray(input.image_product_ids) ? input.image_product_ids : [])
      .map(Number)
      .filter(n => Number.isSafeInteger(n) && n > 0)
      .slice(0, 2)
  );

  const imageProducts: typeof products = [];
  const nameOnlyProducts: typeof products = [];

  if (preferredImageIds.size > 0) {
    for (const prod of products) {
      if (preferredImageIds.has(Number(prod.id)) && imageProducts.length < 2) {
        imageProducts.push(prod);
      } else {
        nameOnlyProducts.push(prod);
      }
    }
  } else {
    for (const prod of products) {
      if (imageProducts.length < 2) {
        imageProducts.push(prod);
      } else {
        nameOnlyProducts.push(prod);
      }
    }
  }

  const imageCardsHtml = imageProducts.length
    ? `
      <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.7px;color:#02387e;margin:20px 0 10px;">
        Featured Product${imageProducts.length === 1 ? '' : `s (${imageProducts.length})`}
      </div>
      ${imageProducts
        .map((prod, idx) => {
          const price = Number(prod.price || 0);
          const disc = prod.discount_price && Number(prod.discount_price) > 0 && Number(prod.discount_price) < price
            ? Number(prod.discount_price)
            : null;
          const displayPrice = disc ?? price;
          const pct = disc && price > 0 ? Math.round(((price - disc) / price) * 100) : 0;
          const rawDesc = stripHtmlTags(prod.short_description || prod.description || '');
          const snippet = rawDesc.length > 130 ? `${rawDesc.slice(0, 127).trim()}...` : rawDesc;
          const imgSrc = registry.register(prod.image, `promo_prod_${prod.id || idx}`);
          const link = `${getProductPublicUrl(prod.id)}?coupon=${encodeURIComponent(code)}`;
          const imgHtml = imgSrc
            ? `<a href="${escapeHtml(link)}" style="display:block;width:96px;height:96px;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;background:#ffffff;">
                 <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(prod.name)}" width="96" height="96" style="width:96px;height:96px;object-fit:cover;display:block;border:0;">
               </a>`
            : `<div style="width:96px;height:96px;border-radius:10px;border:1px solid #e2e8f0;background:#f1f5f9;color:#94a3b8;font-size:10px;font-weight:700;text-align:center;line-height:96px;">PRODUCT</div>`;

          return `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
            <tr>
              <td width="112" valign="top" style="padding:10px;">
                ${imgHtml}
              </td>
              <td valign="top" style="padding:10px 14px 10px 0;">
                ${pct > 0 ? `<span style="display:inline-block;background:#dc2626;color:#ffffff;font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;margin-bottom:4px;">-${pct}% OFF</span>` : ''}
                ${(prod.category_name || prod.cat_name) ? `<span style="display:inline-block;margin-left:${pct > 0 ? '6px' : '0'};font-size:10px;font-weight:700;color:#2563eb;text-transform:uppercase;">${escapeHtml(prod.category_name || prod.cat_name)}</span>` : ''}
                <a href="${escapeHtml(link)}" style="font-size:14.5px;font-weight:800;color:#0f172a;text-decoration:none;display:block;margin:2px 0 4px;">${escapeHtml(prod.name)}</a>
                ${snippet ? `<div style="font-size:12px;color:#475569;line-height:1.4;margin-bottom:6px;">${escapeHtml(snippet)}</div>` : ''}
                <div style="margin-bottom:6px;">
                  <span style="font-size:15px;font-weight:800;color:${disc ? '#dc2626' : '#02387e'};margin-right:8px;">${escapeHtml(formatRwf(displayPrice))}</span>
                  ${disc ? `<span style="font-size:12px;color:#94a3b8;text-decoration:line-through;">${escapeHtml(formatRwf(price))}</span>` : ''}
                </div>
                <a href="${escapeHtml(link)}" style="display:inline-block;background:#02387e;color:#ffffff;text-decoration:none;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;">Shop With Coupon &rarr;</a>
              </td>
            </tr>
          </table>`;
        })
        .join('')}`
    : '';

  const nameOnlyListHtml = nameOnlyProducts.length
    ? `
      <div style="margin:14px 0 8px;padding:12px 15px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <div style="font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#02387e;margin-bottom:8px;">
          ${imageProducts.length > 0 ? 'More Eligible Products' : 'Eligible Products'} (${nameOnlyProducts.length})
        </div>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#334155;line-height:1.7;">
          ${nameOnlyProducts
            .map(prod => {
              const link = `${getProductPublicUrl(prod.id)}?coupon=${encodeURIComponent(code)}`;
              return `<li><a href="${escapeHtml(link)}" style="color:#02387e;font-weight:700;text-decoration:none;">${escapeHtml(prod.name)}</a></li>`;
            })
            .join('')}
        </ul>
      </div>`
    : '';

  const appliesToLabel = applyAllProducts
    ? 'All Store Products'
    : products.length > 0
      ? products.length === 1
        ? products[0].name
        : `${products.length} Selected Products`
      : coupon.product_id
        ? (coupon.product_name || `Selected Product #${coupon.product_id}`)
        : 'All Store Products';

  const productCardsHtml = applyAllProducts
    ? `<div style="margin:14px 0;padding:11px 14px;background:#ecfdf5;border:1px solid #a7f3d0;border-left:4px solid #059669;border-radius:8px;font-size:13px;color:#065f46;font-weight:600;">
         &#10003; This promotion applies to <strong>ALL products</strong> in Zora Shop Rwanda.
       </div>`
    : `${imageCardsHtml}${nameOnlyListHtml}`;

  const lockedNoticeHtml = lockedEmail
    ? `<div style="margin-top:10px;padding:7px 12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;font-size:11.5px;color:#9a3412;display:inline-block;">
         &#128274; Personal coupon locked to <strong>${escapeHtml(lockedEmail)}</strong> &mdash; valid only for this email address.
       </div>`
    : '';

  const html = buildBrandedEmailTemplate({
    title: input.title,
    greeting: (input.recipientName || '').trim() || 'Valued Customer',
    accentColor: '#2563eb',
    bodyHtml: `
      <div style="text-align:center;margin-bottom:14px;">
        <span style="display:inline-block;background:linear-gradient(135deg,#02387e 0%,#2563eb 100%);color:#ffffff;font-size:11px;font-weight:800;letter-spacing:1px;padding:4px 14px;border-radius:999px;">
          ${escapeHtml(badge)}
        </span>
      </div>
      <div style="font-size:14.5px;color:#334155;line-height:1.65;margin-bottom:18px;">
        ${escapeHtml(input.message).replace(/\n/g, '<br>')}
      </div>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:linear-gradient(135deg,#eff6ff 0%,#f8fafc 100%);border:2px dashed #2563eb;border-radius:14px;">
        <tr>
          <td style="padding:20px 18px;text-align:center;">
            <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#1d4ed8;margin-bottom:6px;">
              Your Connected Coupon Code
            </div>
            <div style="font-size:28px;font-weight:900;letter-spacing:3px;color:#02387e;background:#ffffff;display:inline-block;padding:8px 22px;border-radius:10px;border:1px solid #bfdbfe;margin:6px 0 10px;">
              ${escapeHtml(code)}
            </div>
            <div style="font-size:17px;font-weight:800;color:#dc2626;margin-bottom:8px;">
              ${escapeHtml(discountLabel)}
            </div>
            <div style="font-size:12.5px;color:#475569;line-height:1.6;">
              ${minSpend > 0 ? `<strong>Minimum Spend:</strong> ${escapeHtml(formatRwf(minSpend))}<br>` : ''}
              <strong>Applies To:</strong> ${escapeHtml(appliesToLabel)}<br>
              <strong>Valid Until:</strong> ${escapeHtml(expiryLabel)}
            </div>
            ${lockedNoticeHtml}
          </td>
        </tr>
      </table>

      ${productCardsHtml}
    `,
    ctaText: `Use Coupon ${code}`,
    ctaLink: targetLink,
    subNote: lockedEmail
      ? `Enter code <strong>${escapeHtml(code)}</strong> at your cart or checkout using email <strong>${escapeHtml(lockedEmail)}</strong> to claim this promotion before it expires.`
      : `Enter code <strong>${escapeHtml(code)}</strong> at your cart or checkout to claim this promotion before it expires.`,
  });

  return {
    subject: `${input.title} — Use Code ${code} (${discountLabel})`,
    html,
    attachments: registry.getAttachments(),
  };
}

export async function sendPromotionEmail(
  options: PromotionEmailInput & { to: string }
): Promise<boolean> {
  if (!options.to) return false;
  const payload = buildPromotionEmailPayload(options);
  return sendMail({
    to: options.to,
    toName: options.recipientName || undefined,
    subject: payload.subject,
    html: payload.html,
    attachments: payload.attachments,
  });
}
