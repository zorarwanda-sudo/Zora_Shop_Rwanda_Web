'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';

type SettingsTab =
  | 'profile'
  | 'trust'
  | 'orders'
  | 'about'
  | 'contact'
  | 'terms'
  | 'how_to_order'
  | 'return_policy';

interface CmsPage {
  id: number;
  title: string;
  slug: string;
  content: string;
  updated_at?: string;
}

const CMS_TAB_META: Record<
  'about' | 'contact' | 'terms' | 'how_to_order' | 'return_policy',
  { slug: string; defaultTitle: string; icon: string; heading: string; desc: string }
> = {
  about: {
    slug: 'about',
    defaultTitle: 'About Us',
    icon: 'fa-info-circle',
    heading: 'About Page Content',
    desc: 'Story, mission, and store background shown on the About page.',
  },
  contact: {
    slug: 'contact',
    defaultTitle: 'Contact Us',
    icon: 'fa-envelope',
    heading: 'Contact Page Content',
    desc: 'Additional guidance and support details displayed on the Contact page.',
  },
  terms: {
    slug: 'terms',
    defaultTitle: 'Terms & Conditions',
    icon: 'fa-file-alt',
    heading: 'Terms & Conditions',
    desc: 'Legal terms and purchasing conditions for Zora Shop Rwanda.',
  },
  how_to_order: {
    slug: 'how-to-order',
    defaultTitle: 'How to Order',
    icon: 'fa-shopping-bag',
    heading: 'How to Order Guide',
    desc: 'Step-by-step instructions explaining how customers place orders.',
  },
  return_policy: {
    slug: 'return-policy',
    defaultTitle: 'Return Policy',
    icon: 'fa-undo',
    heading: 'Return & Refund Policy',
    desc: 'Return eligibility, exchange rules, and refund timelines.',
  },
};

const HOLIDAY_GRADIENTS: Record<string, string> = {
  christmas: 'linear-gradient(135deg, #09261e 0%, #0f3a2e 50%, #3c1118 100%)',
  winter: 'linear-gradient(135deg, #09172e 0%, #102a52 55%, #1d3f72 100%)',
  new_year: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #3b2609 100%)',
};

const trustBadgeDefaults = [
  { id: 1, title: 'Fast Delivery', titleRw: 'Kugezwaho Vuba', subtitle: '40min – 1h (Kigali)', subtitleRw: 'Iminota 40 – 1h (Kigali)', icon: 'fas fa-truck' },
  { id: 2, title: 'Quality Guaranteed', titleRw: 'Ibicuruzwa Byizewe', subtitle: '100% authentic', subtitleRw: '100% Umwimerere', icon: 'fas fa-shield-alt' },
  { id: 3, title: '7-Day Return', titleRw: 'Guhindura mu Minsi 7', subtitle: 'Hassle free policy', subtitleRw: 'Bikorewe ku buntu', icon: 'fas fa-undo' },
  { id: 4, title: 'MoMo & Cash', titleRw: 'Kwishyura kuri MoMo & Cash', subtitle: 'Pay on delivery', subtitleRw: 'Wishyura ubonye ibyo watumije', icon: 'fas fa-credit-card' },
];

const TABS: Array<{ key: SettingsTab; label: string; icon: string }> = [
  { key: 'profile', label: 'Store Profile', icon: 'fa-store' },
  { key: 'trust', label: 'Trust Badges', icon: 'fa-shield-alt' },
  { key: 'orders', label: 'Order Operations', icon: 'fa-toggle-on' },
  { key: 'about', label: 'About Page', icon: 'fa-info-circle' },
  { key: 'contact', label: 'Contact Page', icon: 'fa-envelope' },
  { key: 'terms', label: 'Terms & Conditions', icon: 'fa-file-alt' },
  { key: 'how_to_order', label: 'How to Order', icon: 'fa-shopping-bag' },
  { key: 'return_policy', label: 'Return Policy', icon: 'fa-undo' },
];

function formatKigaliNow() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Kigali',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const get = (t: string) => parts.find(p => p.type === t)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
}

function FestiveToggleCard({
  label,
  value,
  onChange,
  preview,
}: {
  label: string;
  value: string;
  onChange: (next: '1' | '0') => void;
  preview: React.ReactNode;
}) {
  const isOn = value === '1';
  return (
    <div className="col-md-6">
      <label className="set-field-label">{label}</label>
      <div className="set-toggle-box">
        <div className="btn-group btn-group-sm" role="group" aria-label={label}>
          <button
            type="button"
            onClick={() => onChange('1')}
            className={`btn fw-semibold px-3 ${isOn ? 'btn-success' : 'btn-outline-secondary'}`}
            aria-pressed={isOn}
          >
            <i className="fas fa-check-circle me-1"></i> ON
          </button>
          <button
            type="button"
            onClick={() => onChange('0')}
            className={`btn fw-semibold px-3 ${!isOn ? 'btn-danger' : 'btn-outline-secondary'}`}
            aria-pressed={!isOn}
          >
            <i className="fas fa-power-off me-1"></i> OFF
          </button>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span
            className={`badge ${
              isOn
                ? 'bg-success-subtle text-success border border-success-subtle'
                : 'bg-secondary-subtle text-secondary border'
            }`}
            style={{ fontSize: '0.66rem', letterSpacing: '0.03em' }}
          >
            {isOn ? 'ON' : 'OFF'}
          </span>
          {preview}
        </div>
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [cmsDrafts, setCmsDrafts] = useState<Record<string, { title: string; content: string }>>({});
  const [kigaliNow, setKigaliNow] = useState('');

  const [form, setForm] = useState<Record<string, any>>({
    store_name: 'ZORA',
    contact_email: 'zora@gmail.com',
    support_email: 'zora@gmail.com',
    support_phone: '+250 791 746 046',
    whatsapp_number: '+250 791 746 046',
    support_working_hours: 'All Hours 7/24',
    store_address: 'Kigali, Rwanda',
    social_instagram: '',
    social_tiktok: '',
    social_facebook: '',
    social_twitter: '',
    promo_bar_enabled: '1',
    promo_bar_mode: 'auto',
    promo_bar_text: '',
    promo_bar_text_rw: '',
    promo_bar_btn_text: 'Shop Offer',
    promo_bar_link: '/shop?deals=1',
    logo_christmas_hat: '0',
    header_holiday_enabled: '0',
    hero_holiday_enabled: '0',
    footer_holiday_enabled: '0',
    footer_holiday_style: 'new_year',
    logo_christmas_hat_expiry: '',
    store_order_status: 'enable',
    store_order_message: '',
    store_order_delay_hours: '0',
    store_order_problem_faced: '',
    global_delivery_days: '1',
    auto_cancel_days: '3',
    auto_cancel_unit: 'days',
    trust_badge_1_title: trustBadgeDefaults[0].title,
    trust_badge_1_title_rw: trustBadgeDefaults[0].titleRw,
    trust_badge_1_subtitle: trustBadgeDefaults[0].subtitle,
    trust_badge_1_subtitle_rw: trustBadgeDefaults[0].subtitleRw,
    trust_badge_1_icon: trustBadgeDefaults[0].icon,
    trust_badge_2_title: trustBadgeDefaults[1].title,
    trust_badge_2_title_rw: trustBadgeDefaults[1].titleRw,
    trust_badge_2_subtitle: trustBadgeDefaults[1].subtitle,
    trust_badge_2_subtitle_rw: trustBadgeDefaults[1].subtitleRw,
    trust_badge_2_icon: trustBadgeDefaults[1].icon,
    trust_badge_3_title: trustBadgeDefaults[2].title,
    trust_badge_3_title_rw: trustBadgeDefaults[2].titleRw,
    trust_badge_3_subtitle: trustBadgeDefaults[2].subtitle,
    trust_badge_3_subtitle_rw: trustBadgeDefaults[2].subtitleRw,
    trust_badge_3_icon: trustBadgeDefaults[2].icon,
    trust_badge_4_title: trustBadgeDefaults[3].title,
    trust_badge_4_title_rw: trustBadgeDefaults[3].titleRw,
    trust_badge_4_subtitle: trustBadgeDefaults[3].subtitle,
    trust_badge_4_subtitle_rw: trustBadgeDefaults[3].subtitleRw,
    trust_badge_4_icon: trustBadgeDefaults[3].icon,
  });

  useEffect(() => {
    setKigaliNow(formatKigaliNow());
    const t = window.setInterval(() => setKigaliNow(formatKigaliNow()), 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/settings', { credentials: 'include', cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/admin/content', { credentials: 'include', cache: 'no-store' }).then(r => r.json()).catch(() => null),
    ])
      .then(([sData, cData]) => {
        if (sData?.settings) {
          const s = sData.settings;
          const rawExpiry = String(s.logo_christmas_hat_expiry || '').trim();
          const expiryForInput =
            rawExpiry && rawExpiry !== '0000-00-00 00:00:00' ? rawExpiry.replace(' ', 'T').slice(0, 16) : '';
          setForm(prev => ({
            ...prev,
            ...s,
            whatsapp_number: s.whatsapp_number || s.support_phone || prev.whatsapp_number,
            support_email: s.support_email || s.contact_email || prev.support_email,
            contact_email: s.contact_email || s.support_email || prev.contact_email,
            promo_bar_enabled: s.promo_bar_enabled === '0' ? '0' : '1',
            promo_bar_mode: s.promo_bar_mode === 'custom' ? 'custom' : 'auto',
            logo_christmas_hat: s.logo_christmas_hat === '1' ? '1' : '0',
            header_holiday_enabled: s.header_holiday_enabled === '1' ? '1' : '0',
            hero_holiday_enabled: s.hero_holiday_enabled === '1' ? '1' : '0',
            footer_holiday_enabled: s.footer_holiday_enabled === '1' ? '1' : '0',
            footer_holiday_style: s.footer_holiday_style || prev.footer_holiday_style,
            logo_christmas_hat_expiry: expiryForInput,
            promo_bar_link: String(s.promo_bar_link || '/shop?deals=1').replace(/^\/?shop\.php(\?.*)?$/i, '/shop$1'),
          }));
        }
        const loadedPages: CmsPage[] = Array.isArray(cData?.pages) ? cData.pages : [];
        setPages(loadedPages);
        const drafts: Record<string, { title: string; content: string }> = {};
        Object.values(CMS_TAB_META).forEach(meta => {
          const match = loadedPages.find(p => p.slug === meta.slug);
          drafts[meta.slug] = {
            title: match?.title || meta.defaultTitle,
            content: match?.content || '',
          };
        });
        setCmsDrafts(drafts);
      })
      .finally(() => setLoading(false));
  }, []);

  const update = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        contact_email: form.support_email || form.contact_email,
        support_email: form.support_email || form.contact_email,
        promo_bar_link: String(form.promo_bar_link || '/shop?deals=1').trim().replace(/^\/?shop\.php(\?.*)?$/i, '/shop$1'),
      };
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        throw new Error(res.ok ? 'Server returned an invalid response.' : `Server error (${res.status}). Please try again.`);
      }
      if (!res.ok || data?.status !== 'success') throw new Error(data?.message || `Failed to save settings (${res.status})`);
      window.dispatchEvent(new Event('zora:settings-updated'));
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'All settings saved!',
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCmsPage = async (tabKey: 'about' | 'contact' | 'terms' | 'how_to_order' | 'return_policy') => {
    const meta = CMS_TAB_META[tabKey];
    const draft = cmsDrafts[meta.slug] || { title: meta.defaultTitle, content: '' };
    if (!draft.content.trim()) {
      Swal.fire('Required', 'Please enter page content before saving.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const existing = pages.find(p => p.slug === meta.slug);
      const url = existing ? `/api/admin/content/${existing.id}` : '/api/admin/content';
      const method = existing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: draft.title.trim() || meta.defaultTitle, slug: meta.slug, content: draft.content }),
      });
      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        throw new Error(res.ok ? 'Server returned an invalid response.' : `Server error (${res.status}). Please try again.`);
      }
      if (!res.ok || data?.status !== 'success') throw new Error(data?.message || `Failed to save page (${res.status}).`);
      if (data.page) {
        setPages(prev => (existing ? prev.map(p => (p.id === existing.id ? data.page : p)) : [data.page, ...prev]));
      }
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `${meta.defaultTitle} saved`, timer: 1500, showConfirmButton: false });
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save page.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const renderHolidayChip = (isOn: boolean, label: string) => {
    const style = form.footer_holiday_style || 'christmas';
    if (isOn) {
      return (
        <span
          className="d-inline-flex align-items-center justify-content-center rounded-2 px-2 py-1 fw-semibold"
          style={{
            fontSize: '0.7rem',
            minWidth: '68px',
            background: HOLIDAY_GRADIENTS[style] || HOLIDAY_GRADIENTS.christmas,
            color: '#fde68a',
            border: '1px solid #eab308',
          }}
        >
          <i className="fas fa-snowflake me-1"></i> {label}
        </span>
      );
    }
    return (
      <span
        className="d-inline-flex align-items-center justify-content-center rounded-2 px-2 py-1 fw-semibold"
        style={{
          fontSize: '0.7rem',
          minWidth: '64px',
          background: 'var(--bg3)',
          color: 'var(--text3)',
          border: '1px solid var(--border)',
        }}
      >
        Default
      </span>
    );
  };

  const isCmsTab = activeTab in CMS_TAB_META;

  return (
    <div>
      {/* Top-Right View Live Store pill (1:1 from screenshot) */}
      <div className="d-flex justify-content-end mb-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold"
        >
          <i className="fas fa-external-link-alt me-1"></i> View Live Store
        </a>
      </div>

      {/* 8 Exact Rounded Tab Pills (1:1 from screenshot) */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {TABS.map(tab => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`set-tab-pill${isActive ? ' is-active' : ''}`}
            >
              <i className={`fas ${tab.icon}`}></i>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="admin-card p-5 text-center">
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      ) : isCmsTab ? (
        (() => {
          const meta = CMS_TAB_META[activeTab as keyof typeof CMS_TAB_META];
          const draft = cmsDrafts[meta.slug] || { title: meta.defaultTitle, content: '' };
          return (
            <>
              <div className="admin-card p-4 mb-3" style={{ borderRadius: '14px' }}>
                <div className="mb-3">
                  <div className="set-section-title">
                    <i className={`fas ${meta.icon} text-primary`}></i> {meta.heading}
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>{meta.desc}</p>
                </div>
                <div className="mb-3">
                  <label className="set-field-label">Page Title</label>
                  <input
                    className="form-control"
                    value={draft.title}
                    onChange={e =>
                      setCmsDrafts(prev => ({
                        ...prev,
                        [meta.slug]: { ...draft, title: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="set-field-label">Page Content (HTML supported)</label>
                  <textarea
                    className="form-control font-monospace"
                    rows={12}
                    value={draft.content}
                    placeholder={`Write content for ${meta.defaultTitle}...`}
                    onChange={e =>
                      setCmsDrafts(prev => ({
                        ...prev,
                        [meta.slug]: { ...draft, content: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="set-save-bar">
                <div className="small text-muted d-flex align-items-center gap-2">
                  <i className="fas fa-info-circle text-primary"></i>
                  <span>Changes apply instantly across the storefront upon saving.</span>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveCmsPage(activeTab as keyof typeof CMS_TAB_META)}
                  className="btn btn-primary rounded-pill fw-bold px-4"
                >
                  <i className="fas fa-save me-2"></i> {saving ? 'Saving...' : `Save ${meta.defaultTitle}`}
                </button>
              </div>
            </>
          );
        })()
      ) : (
        <form onSubmit={handleSaveSettings}>
          <div className="admin-card p-4 mb-3" style={{ borderRadius: '14px' }}>
            {activeTab === 'profile' && (
              <div>
                {/* 1. General Store Information */}
                <div className="mb-3">
                  <div className="set-section-title">
                    <i className="fas fa-store text-primary"></i> General Store Information
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                    Basic contact details and operating hours shown in the header, footer, and checkout pages.
                  </p>
                </div>
                <div className="row g-3 mb-2">
                  <div className="col-md-6">
                    <label className="set-field-label">
                      <i className="fas fa-tag"></i> Store Public Name
                    </label>
                    <input
                      className="form-control"
                      value={form.store_name || ''}
                      onChange={e => update('store_name', e.target.value)}
                      placeholder="e.g. Zora Shop Rwanda"
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">
                      <i className="fas fa-envelope"></i> Customer Support Email
                    </label>
                    <input
                      type="email"
                      className="form-control"
                      value={form.support_email || ''}
                      onChange={e => update('support_email', e.target.value)}
                      placeholder="e.g. support@zora.rw"
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label" htmlFor="set-support-phone">
                      <i className="fas fa-phone-alt"></i> Support Phone Number
                    </label>
                    <input
                      id="set-support-phone"
                      type="tel"
                      className="form-control"
                      value={form.support_phone || ''}
                      onChange={e => update('support_phone', e.target.value)}
                      placeholder="e.g. +250 791 746 046"
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label" htmlFor="set-whatsapp-number">
                      <i className="fab fa-whatsapp text-success"></i> WhatsApp Number
                    </label>
                    <input
                      id="set-whatsapp-number"
                      type="tel"
                      className="form-control"
                      value={form.whatsapp_number || ''}
                      onChange={e => update('whatsapp_number', e.target.value)}
                      placeholder="e.g. +250 791 746 046"
                      pattern="^\+?[0-9\s\-()]{8,20}$"
                      title="Enter a valid WhatsApp phone number including country code (e.g. +250 791 746 046)."
                    />
                    <div className="form-text d-flex align-items-center justify-content-between flex-wrap gap-1" style={{ fontSize: '0.72rem' }}>
                      <span>Used for &ldquo;Ask via WhatsApp&rdquo;, Contact, Returns, and Chat widget.</span>
                      {form.whatsapp_number && (
                        <a
                          href={`https://wa.me/${String(form.whatsapp_number).replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-success fw-semibold text-decoration-none"
                        >
                          <i className="fab fa-whatsapp me-1"></i>Test link
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label" htmlFor="set-working-hours">
                      <i className="fas fa-clock"></i> Working Hours
                    </label>
                    <input
                      id="set-working-hours"
                      className="form-control"
                      placeholder="e.g. All Hours 7/24"
                      value={form.support_working_hours || ''}
                      onChange={e => update('support_working_hours', e.target.value)}
                    />
                  </div>
                  <div className="col-12">
                    <label className="set-field-label">
                      <i className="fas fa-map-marker-alt"></i> Physical Store Address / Headquarters
                    </label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={form.store_address || ''}
                      onChange={e => update('store_address', e.target.value)}
                      placeholder="Enter physical location..."
                    />
                  </div>
                </div>

                <hr className="my-4" style={{ borderColor: 'var(--border)' }} />

                {/* 2. Official Social Media Channels (1:1 from screenshot 2) */}
                <div className="mb-3">
                  <div className="set-section-title">
                    <i className="fas fa-share-alt text-primary"></i> Official Social Media Channels
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                    Direct links to your verified social media accounts, linked across footer and contacts.
                  </p>
                </div>
                <div className="row g-3 mb-2">
                  <div className="col-md-6">
                    <label className="set-field-label">
                      <i className="fab fa-instagram text-danger"></i> Instagram Profile URL
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text set-social-prefix"><i className="fab fa-instagram text-danger"></i></span>
                      <input
                        type="url"
                        className="form-control"
                        value={form.social_instagram || ''}
                        onChange={e => update('social_instagram', e.target.value)}
                        placeholder="https://instagram.com/yourhandle"
                      />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">
                      <i className="fab fa-tiktok" style={{ color: 'var(--text)' }}></i> TikTok Profile URL
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text set-social-prefix"><i className="fab fa-tiktok" style={{ color: 'var(--text)' }}></i></span>
                      <input
                        type="url"
                        className="form-control"
                        value={form.social_tiktok || ''}
                        onChange={e => update('social_tiktok', e.target.value)}
                        placeholder="https://tiktok.com/@yourhandle"
                      />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">
                      <i className="fab fa-facebook text-primary"></i> Facebook Page URL
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text set-social-prefix"><i className="fab fa-facebook text-primary"></i></span>
                      <input
                        type="url"
                        className="form-control"
                        value={form.social_facebook || ''}
                        onChange={e => update('social_facebook', e.target.value)}
                        placeholder="https://facebook.com/yourpage"
                      />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">
                      <i className="fab fa-twitter text-info"></i> Twitter / X Profile URL
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text set-social-prefix"><i className="fab fa-twitter text-info"></i></span>
                      <input
                        type="url"
                        className="form-control"
                        value={form.social_twitter || ''}
                        onChange={e => update('social_twitter', e.target.value)}
                        placeholder="https://x.com/yourhandle"
                      />
                    </div>
                  </div>
                </div>

                <hr className="my-4" style={{ borderColor: 'var(--border)' }} />

                {/* 3. Top Offer Bar & Festive Holiday Theme (1:1 from screenshots 2 & 3) */}
                <div className="mb-3">
                  <div className="set-section-title">
                    <i className="fas fa-bullhorn text-primary"></i> Top Offer Bar &amp; Festive Holiday Theme
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                    Advertise discounted products above the navbar, toggle the Christmas hat on all logos &amp; favicons, and switch the storefront header, hero banner, and footer to a festive holiday theme.
                  </p>
                </div>

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="set-field-label">Top Offer Announcement Bar</label>
                    <select
                      className="form-select"
                      value={form.promo_bar_enabled === '0' ? '0' : '1'}
                      onChange={e => update('promo_bar_enabled', e.target.value)}
                    >
                      <option value="1">Enabled (Show above navbar)</option>
                      <option value="0">Disabled (Hidden)</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Offer Source Mode</label>
                    <select
                      className="form-select"
                      value={form.promo_bar_mode === 'custom' ? 'custom' : 'auto'}
                      onChange={e => update('promo_bar_mode', e.target.value)}
                    >
                      <option value="auto">Auto Advertise Active Discounts</option>
                      <option value="custom">Always Use Custom Offer Text</option>
                    </select>
                    <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                      Auto mode highlights discounted items automatically and falls back to custom text if none exist.
                    </small>
                  </div>

                  {/* 4 ON/OFF Festive Toggle Cards */}
                  <FestiveToggleCard
                    label="Logo & Favicon Christmas Hat"
                    value={form.logo_christmas_hat === '1' ? '1' : '0'}
                    onChange={val => update('logo_christmas_hat', val)}
                    preview={
                      <span className="position-relative d-inline-flex align-items-center ms-1">
                        {form.logo_christmas_hat === '1' && (
                          <svg
                            viewBox="0 0 64 54"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            style={{
                              position: 'absolute',
                              top: '-9px',
                              left: '-7px',
                              width: '22px',
                              height: '19px',
                              transform: 'rotate(-16deg)',
                              pointerEvents: 'none',
                              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.22))',
                              zIndex: 2,
                            }}
                          >
                            <path d="M12 36C14 17 28 7 45 10C52 11 57 16 58 22C50 18 43 22 41 34L12 36Z" fill="#DC2626" />
                            <path d="M22 14C30 9 40 9 48 12C40 12 31 15 24 22L22 14Z" fill="#EF4444" opacity="0.7" />
                            <circle cx="57" cy="24" r="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
                            <rect x="7" y="33" width="38" height="11" rx="5.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
                          </svg>
                        )}
                        <img src="/uploads/logo.png" alt="Logo Preview" style={{ height: '24px', width: 'auto' }} />
                      </span>
                    }
                  />

                  <FestiveToggleCard
                    label="Holiday Header Background"
                    value={form.header_holiday_enabled === '1' ? '1' : '0'}
                    onChange={val => update('header_holiday_enabled', val)}
                    preview={renderHolidayChip(form.header_holiday_enabled === '1', 'Header')}
                  />

                  <FestiveToggleCard
                    label="Holiday Hero Effects (Lights & Snow)"
                    value={form.hero_holiday_enabled === '1' ? '1' : '0'}
                    onChange={val => update('hero_holiday_enabled', val)}
                    preview={renderHolidayChip(form.hero_holiday_enabled === '1', 'Hero')}
                  />

                  <FestiveToggleCard
                    label="Holiday Footer Background"
                    value={form.footer_holiday_enabled === '1' ? '1' : '0'}
                    onChange={val => update('footer_holiday_enabled', val)}
                    preview={renderHolidayChip(form.footer_holiday_enabled === '1', 'Footer')}
                  />

                  <div className="col-md-6">
                    <label className="set-field-label">Holiday Header, Hero &amp; Footer Theme Style</label>
                    <select
                      className="form-select"
                      value={form.footer_holiday_style || 'new_year'}
                      onChange={e => update('footer_holiday_style', e.target.value)}
                    >
                      <option value="christmas">Christmas (Evergreen Pine, Crimson &amp; Gold)</option>
                      <option value="winter">Winter Holiday (Midnight Blue &amp; Snow)</option>
                      <option value="new_year">New Year Celebration (Royal Navy &amp; Gold)</option>
                    </select>
                    <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                      Applies the selected festive palette to Header, Hero Banner, and Footer when enabled.
                    </small>
                  </div>

                  <div className="col-md-6">
                    <label className="set-field-label">Festive Auto-Off Date &amp; Time (Hats, Header, Hero &amp; Footer)</label>
                    <div className="input-group input-group-sm">
                      <input
                        type="datetime-local"
                        className="form-control"
                        value={form.logo_christmas_hat_expiry || ''}
                        onChange={e => update('logo_christmas_hat_expiry', e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        title="Clear expiration date"
                        onClick={() => update('logo_christmas_hat_expiry', '')}
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                    <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                      When reached (Africa/Kigali, now: {kigaliNow || '—'}), the Christmas hats, Holiday Header, Holiday Hero, and Holiday Footer automatically turn OFF.
                    </small>
                  </div>

                  <div className="col-md-6">
                    <label className="set-field-label">Custom Offer Text (English)</label>
                    <input
                      className="form-control"
                      value={form.promo_bar_text || ''}
                      onChange={e => update('promo_bar_text', e.target.value)}
                      placeholder="e.g. Festive Sale! Up to 30% OFF selected items this week"
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Custom Offer Text (Kinyarwanda)</label>
                    <input
                      className="form-control"
                      value={form.promo_bar_text_rw || ''}
                      onChange={e => update('promo_bar_text_rw', e.target.value)}
                      placeholder="e.g. Igabanyirizwa ridasanzwe kuri Noheli!"
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Offer Button Label</label>
                    <input
                      className="form-control"
                      value={form.promo_bar_btn_text || ''}
                      onChange={e => update('promo_bar_btn_text', e.target.value)}
                      placeholder="Shop Offer"
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Offer Target URL</label>
                    <input
                      className="form-control"
                      value={form.promo_bar_link || ''}
                      onChange={e => update('promo_bar_link', e.target.value)}
                      placeholder="/shop?deals=1"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'trust' && (
              <>
                <div className="mb-3">
                  <div className="set-section-title">
                    <i className="fas fa-shield-alt text-primary"></i> Trust &amp; Delivery Badges
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                    These four badges appear beneath the product purchase buttons in English and Kinyarwanda.
                  </p>
                </div>
                <div className="row g-3">
                  {trustBadgeDefaults.map(badge => {
                    const titleKey = `trust_badge_${badge.id}_title`;
                    const titleRwKey = `${titleKey}_rw`;
                    const subtitleKey = `trust_badge_${badge.id}_subtitle`;
                    const subtitleRwKey = `${subtitleKey}_rw`;
                    const iconKey = `trust_badge_${badge.id}_icon`;
                    return (
                      <div className="col-12 col-lg-6" key={badge.id}>
                        <div className="admin-card p-3 h-100">
                          <div className="d-flex align-items-center gap-3 mb-3">
                            <div className="perk-icon-wrap">
                              <i className={form[iconKey] || badge.icon} aria-hidden="true"></i>
                            </div>
                            <div>
                              <div className="fw-bold small">{form[titleKey] || badge.title}</div>
                              <div className="text-muted" style={{ fontSize: '0.72rem' }}>{form[subtitleKey] || badge.subtitle}</div>
                            </div>
                            <span className="badge bg-light text-muted border ms-auto">Badge #{badge.id}</span>
                          </div>
                          <div className="row g-2">
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold mb-1">Title (English)</label>
                              <input className="form-control" value={form[titleKey] ?? badge.title} onChange={e => update(titleKey, e.target.value)} />
                            </div>
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold mb-1">Title (Kinyarwanda)</label>
                              <input className="form-control" value={form[titleRwKey] ?? badge.titleRw} onChange={e => update(titleRwKey, e.target.value)} />
                            </div>
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold mb-1">Subtitle (English)</label>
                              <input className="form-control" value={form[subtitleKey] ?? badge.subtitle} onChange={e => update(subtitleKey, e.target.value)} />
                            </div>
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold mb-1">Subtitle (Kinyarwanda)</label>
                              <input className="form-control" value={form[subtitleRwKey] ?? badge.subtitleRw} onChange={e => update(subtitleRwKey, e.target.value)} />
                            </div>
                            <div className="col-12">
                              <label className="form-label small fw-semibold mb-1">Font Awesome Icon Class</label>
                              <input className="form-control font-monospace" value={form[iconKey] ?? badge.icon} onChange={e => update(iconKey, e.target.value)} />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {activeTab === 'orders' && (
              <div>
                <div className="mb-3">
                  <div className="set-section-title">
                    <i className="fas fa-toggle-on text-primary"></i> Order Operations
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>
                    Control whether customers can place orders and configure automatic order cancellation.
                  </p>
                </div>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="set-field-label">Order Acceptance Status</label>
                    <select className="form-select" value={form.store_order_status || 'enable'} onChange={e => update('store_order_status', e.target.value)}>
                      <option value="enable">Enabled (Accepting Orders)</option>
                      <option value="disable">Disabled (Paused / Maintenance)</option>
                      <option value="schedule">Auto Follow Schedule</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Estimated Delivery Days</label>
                    <input type="number" min="0" className="form-control" value={form.global_delivery_days || '1'} onChange={e => update('global_delivery_days', e.target.value)} />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Auto-Cancel After</label>
                    <input type="number" min="0" className="form-control" value={form.auto_cancel_days || '3'} onChange={e => update('auto_cancel_days', e.target.value)} />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Auto-Cancel Unit</label>
                    <select className="form-select" value={form.auto_cancel_unit || 'days'} onChange={e => update('auto_cancel_unit', e.target.value)}>
                      <option value="minutes">Minutes</option>
                      <option value="hours">Hours</option>
                      <option value="days">Days</option>
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="set-field-label">Store Order Pause Message</label>
                    <textarea className="form-control" rows={2} value={form.store_order_message || ''} onChange={e => update('store_order_message', e.target.value)} />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Order Delay Hours Notice</label>
                    <input type="number" min="0" className="form-control" value={form.store_order_delay_hours || '0'} onChange={e => update('store_order_delay_hours', e.target.value)} />
                  </div>
                  <div className="col-md-6">
                    <label className="set-field-label">Admin Note / Problem Faced</label>
                    <input className="form-control" value={form.store_order_problem_faced || ''} onChange={e => update('store_order_problem_faced', e.target.value)} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Save Bar (1:1 from screenshot 3) */}
          <div className="set-save-bar">
            <div className="small text-muted d-flex align-items-center gap-2">
              <i className="fas fa-info-circle text-primary"></i>
              <span>Changes apply instantly across the storefront upon saving.</span>
            </div>
            <button type="submit" className="btn btn-primary rounded-pill fw-bold px-4" disabled={saving}>
              <i className="fas fa-save me-2"></i> {saving ? 'Saving...' : 'Save All Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
