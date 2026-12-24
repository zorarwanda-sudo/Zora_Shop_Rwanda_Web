'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';

const trustBadgeDefaults = [
  { id: 1, title: 'Fast Delivery', titleRw: 'Kugezwaho Vuba', subtitle: '40min – 1h (Kigali)', subtitleRw: 'Iminota 40 – 1h (Kigali)', icon: 'fas fa-truck' },
  { id: 2, title: 'Quality Guaranteed', titleRw: 'Ibicuruzwa Byizewe', subtitle: '100% authentic', subtitleRw: '100% Umwimerere', icon: 'fas fa-shield-alt' },
  { id: 3, title: '7-Day Return', titleRw: 'Guhindura mu Minsi 7', subtitle: 'Hassle free policy', subtitleRw: 'Bikorewe ku buntu', icon: 'fas fa-undo' },
  { id: 4, title: 'MoMo & Cash', titleRw: 'Kwishyura kuri MoMo & Cash', subtitle: 'Pay on delivery', subtitleRw: 'Wishyura ubonye ibyo watumije', icon: 'fas fa-credit-card' },
];

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'orders' | 'promo' | 'appearance' | 'socials' | 'trust'>('general');

  const [form, setForm] = useState<Record<string, any>>({
    store_name: 'ZORA Online Shopping',
    store_order_status: 'enable',
    store_order_message: '',
    store_order_delay_hours: '0',
    store_order_problem_faced: '',
    support_phone: '+250 785 242 513',
    support_email: 'zora@gmail.com',
    support_email_sales: '',
    support_working_hours: '',
    store_address: 'Kigali, Rwanda',
    global_delivery_days: '1',
    auto_cancel_days: '3',
    auto_cancel_unit: 'days',
    site_font_family: "'DM Sans', sans-serif",
    promo_bar_enabled: '0',
    promo_bar_mode: 'default',
    promo_bar_text: '',
    promo_bar_text_rw: '',
    promo_bar_btn_text: 'Shop Now',
    promo_bar_link: '/shop',
    header_holiday_enabled: '0',
    hero_holiday_enabled: '0',
    footer_holiday_enabled: '0',
    footer_holiday_style: 'christmas',
    logo_christmas_hat: '0',
    social_instagram: '',
    social_tiktok: '',
    social_facebook: '',
    social_twitter: '',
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
    fetch('/api/admin/settings')
      .then(r => r.json())
      .then(d => {
        if (d.settings) {
          setForm(prev => ({
            ...prev,
            ...d.settings,
            support_email: d.settings.support_email || d.settings.contact_email || prev.support_email,
          }));
        }
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const update = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Settings Saved',
          text: 'Store settings and appearance updated.',
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        Swal.fire('Error', data.message || 'Failed to save settings', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred while saving', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-end align-items-center mb-2">
        <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary rounded-pill px-3 text-decoration-none">
          <i className="fas fa-external-link-alt me-1"></i> View Live Store
        </a>
      </div>

      <ul className="nav nav-pills mb-3 gap-2 flex-wrap">
        {[
          { key: 'general', label: 'General & Contact', icon: 'fa-store' },
          { key: 'orders', label: 'Order Rules', icon: 'fa-truck' },
          { key: 'promo', label: 'Promo Bar', icon: 'fa-bullhorn' },
          { key: 'appearance', label: 'Holiday & Font', icon: 'fa-paint-brush' },
          { key: 'socials', label: 'Social Links', icon: 'fa-share-alt' },
          { key: 'trust', label: 'Trust Badges', icon: 'fa-shield-alt' },
        ].map(tab => (
          <li key={tab.key} className="nav-item">
            <button
              type="button"
              className={`nav-link btn-sm ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key as any)}
            >
              <i className={`fas ${tab.icon} me-1`}></i> {tab.label}
            </button>
          </li>
        ))}
      </ul>

      <div className="admin-card p-3 p-md-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : (
          <form onSubmit={handleSave}>
            {activeTab === 'general' && (
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Store Brand Name</label>
                  <input className="form-control" value={form.store_name || ''} onChange={e => update('store_name', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Store Address</label>
                  <input className="form-control" value={form.store_address || ''} onChange={e => update('store_address', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Support Phone / WhatsApp</label>
                  <input className="form-control" value={form.support_phone || ''} onChange={e => update('support_phone', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Contact Email</label>
                  <input type="email" className="form-control" value={form.support_email || ''} onChange={e => update('support_email', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Sales Email</label>
                  <input type="email" className="form-control" value={form.support_email_sales || ''} onChange={e => update('support_email_sales', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Working Hours</label>
                  <input className="form-control" placeholder="Mon-Sat 8:00 AM - 7:00 PM" value={form.support_working_hours || ''} onChange={e => update('support_working_hours', e.target.value)} />
                </div>
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Order Acceptance Status</label>
                  <select className="form-select" value={form.store_order_status || 'enable'} onChange={e => update('store_order_status', e.target.value)}>
                    <option value="enable">Enabled (Accepting Orders)</option>
                    <option value="disable">Disabled (Paused / Maintenance)</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Estimated Delivery Days</label>
                  <input type="number" min="0" className="form-control" value={form.global_delivery_days || '1'} onChange={e => update('global_delivery_days', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Auto-Cancel After</label>
                  <input type="number" min="1" className="form-control" value={form.auto_cancel_days || '3'} onChange={e => update('auto_cancel_days', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Auto-Cancel Unit</label>
                  <select className="form-select" value={form.auto_cancel_unit || 'days'} onChange={e => update('auto_cancel_unit', e.target.value)}>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Store Order Pause Message</label>
                  <textarea className="form-control" rows={2} value={form.store_order_message || ''} onChange={e => update('store_order_message', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Order Delay Hours Notice</label>
                  <input type="number" min="0" className="form-control" value={form.store_order_delay_hours || '0'} onChange={e => update('store_order_delay_hours', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Problem Faced Note</label>
                  <input className="form-control" value={form.store_order_problem_faced || ''} onChange={e => update('store_order_problem_faced', e.target.value)} />
                </div>
              </div>
            )}

            {activeTab === 'promo' && (
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Promo Bar Enabled</label>
                  <select className="form-select" value={form.promo_bar_enabled === '1' ? '1' : '0'} onChange={e => update('promo_bar_enabled', e.target.value)}>
                    <option value="0">Disabled</option>
                    <option value="1">Enabled</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Promo Bar Style Mode</label>
                  <select className="form-select" value={form.promo_bar_mode || 'default'} onChange={e => update('promo_bar_mode', e.target.value)}>
                    <option value="default">Brand Blue</option>
                    <option value="holiday">Holiday Festive</option>
                    <option value="warning">Amber Alert</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Promo Text (English)</label>
                  <input className="form-control" value={form.promo_bar_text || ''} onChange={e => update('promo_bar_text', e.target.value)} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Promo Text (Kinyarwanda)</label>
                  <input className="form-control" value={form.promo_bar_text_rw || ''} onChange={e => update('promo_bar_text_rw', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Button Label</label>
                  <input className="form-control" value={form.promo_bar_btn_text || ''} onChange={e => update('promo_bar_btn_text', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Button Link</label>
                  <input className="form-control" placeholder="/shop" value={form.promo_bar_link || ''} onChange={e => update('promo_bar_link', e.target.value)} />
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Site Font Family</label>
                  <input className="form-control" value={form.site_font_family || ''} onChange={e => update('site_font_family', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Holiday Theme Style</label>
                  <select className="form-select" value={form.footer_holiday_style || 'christmas'} onChange={e => update('footer_holiday_style', e.target.value)}>
                    <option value="christmas">Christmas</option>
                    <option value="winter">Winter</option>
                    <option value="new_year">New Year</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Holiday Header</label>
                  <select className="form-select" value={form.header_holiday_enabled === '1' ? '1' : '0'} onChange={e => update('header_holiday_enabled', e.target.value)}>
                    <option value="0">Off</option>
                    <option value="1">On</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Holiday Hero</label>
                  <select className="form-select" value={form.hero_holiday_enabled === '1' ? '1' : '0'} onChange={e => update('hero_holiday_enabled', e.target.value)}>
                    <option value="0">Off</option>
                    <option value="1">On</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Holiday Footer</label>
                  <select className="form-select" value={form.footer_holiday_enabled === '1' ? '1' : '0'} onChange={e => update('footer_holiday_enabled', e.target.value)}>
                    <option value="0">Off</option>
                    <option value="1">On</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Logo Christmas Hat</label>
                  <select className="form-select" value={form.logo_christmas_hat === '1' ? '1' : '0'} onChange={e => update('logo_christmas_hat', e.target.value)}>
                    <option value="0">Off</option>
                    <option value="1">On</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'socials' && (
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Instagram URL</label>
                  <input className="form-control" value={form.social_instagram || ''} onChange={e => update('social_instagram', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">TikTok URL</label>
                  <input className="form-control" value={form.social_tiktok || ''} onChange={e => update('social_tiktok', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Facebook URL</label>
                  <input className="form-control" value={form.social_facebook || ''} onChange={e => update('social_facebook', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Twitter / X URL</label>
                  <input className="form-control" value={form.social_twitter || ''} onChange={e => update('social_twitter', e.target.value)} />
                </div>
              </div>
            )}

            {activeTab === 'trust' && (
              <>
                <div className="mb-3">
                  <h3 className="h6 fw-bold mb-1">Product Detail Trust &amp; Delivery Badges</h3>
                  <p className="text-muted small mb-0">These four badges appear beneath the product purchase buttons. Add English and Kinyarwanda titles and subtitles; the Font Awesome icon is shared between languages.</p>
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
                              <div className="fw-bold">{form[titleKey] || badge.title}</div>
                              <div className="small text-muted">{form[subtitleKey] || badge.subtitle}</div>
                              <div className="small text-primary mt-1">{form[titleRwKey] || badge.titleRw} · {form[subtitleRwKey] || badge.subtitleRw}</div>
                            </div>
                            <span className="badge bg-light text-muted border ms-auto">Badge #{badge.id}</span>
                          </div>
                          <div className="row g-2">
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold" htmlFor={`${titleKey}-en`}>Title (English)</label>
                              <input id={`${titleKey}-en`} className="form-control" value={form[titleKey] ?? badge.title} onChange={e => update(titleKey, e.target.value)} />
                            </div>
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold" htmlFor={`${titleKey}-rw`}>Title (Kinyarwanda)</label>
                              <input id={`${titleKey}-rw`} className="form-control" value={form[titleRwKey] ?? badge.titleRw} onChange={e => update(titleRwKey, e.target.value)} />
                            </div>
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold" htmlFor={`${subtitleKey}-en`}>Subtitle (English)</label>
                              <input id={`${subtitleKey}-en`} className="form-control" value={form[subtitleKey] ?? badge.subtitle} onChange={e => update(subtitleKey, e.target.value)} />
                            </div>
                            <div className="col-sm-6">
                              <label className="form-label small fw-semibold" htmlFor={`${subtitleKey}-rw`}>Subtitle (Kinyarwanda)</label>
                              <input id={`${subtitleKey}-rw`} className="form-control" value={form[subtitleRwKey] ?? badge.subtitleRw} onChange={e => update(subtitleRwKey, e.target.value)} />
                            </div>
                            <div className="col-12">
                              <label className="form-label small fw-semibold" htmlFor={`${iconKey}-input`}>Font Awesome Icon Class</label>
                              <input id={`${iconKey}-input`} className="form-control font-monospace" value={form[iconKey] ?? badge.icon} onChange={e => update(iconKey, e.target.value)} />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mt-4 pt-3 border-top d-flex justify-content-end">
              <button type="submit" className="btn btn-primary fw-semibold px-4" disabled={saving}>
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
