'use client';

import React, { useState, useEffect } from 'react';
import { StoreSettings } from '@/types';
import Swal from 'sweetalert2';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form states
  const [storeName, setStoreName] = useState('ZORA Online Shopping');
  const [storeOpen, setStoreOpen] = useState(true);
  const [bannerMessage, setBannerMessage] = useState('Free delivery in Kigali on orders over 50,000 RWF!');
  const [supportPhone, setSupportPhone] = useState('+250 788 123 456');
  const [supportEmail, setSupportEmail] = useState('support@zora.rw');
  const [currency, setCurrency] = useState('RWF');
  const [freeShippingMin, setFreeShippingMin] = useState(50000);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          const s: StoreSettings = d.settings;
          setSettings(s);
          setStoreName(s.store_name || 'ZORA Online Shopping');
          setStoreOpen(s.store_open ?? true);
          setBannerMessage(s.announcement_banner || '');
          setSupportPhone(s.support_phone || '+250 788 123 456');
          setSupportEmail(s.support_email || 'support@zora.rw');
          setCurrency(s.currency || 'RWF');
          setFreeShippingMin(s.free_shipping_threshold || 50000);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload: Partial<StoreSettings> = {
        store_name: storeName,
        store_open: storeOpen,
        announcement_banner: bannerMessage,
        support_phone: supportPhone,
        support_email: supportEmail,
        currency,
        free_shipping_threshold: Number(freeShippingMin),
      };

      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Settings Saved',
          text: 'Configuration parameters updated successfully across the platform.',
          timer: 1600,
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
    <div style={{ maxWidth: '840px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2 className="admin-page-title mb-1 fw-bold" style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}>
            Store Settings & Operations
          </h2>
          <p className="text-muted small mb-0">
            Control global storefront status, announcement banners, contact desks, and currency defaults
          </p>
        </div>
      </div>

      <div className="dashboard-card p-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : (
          <form onSubmit={handleSave}>
            <h5 className="fw-bold mb-3" style={{ color: 'var(--primary)' }}>
              1. Store Status & Availability
            </h5>
            <div className="p-3 mb-4 rounded border" style={{ background: 'var(--bg2)' }}>
              <div className="form-check form-switch d-flex align-items-center justify-content-between ps-0">
                <div>
                  <label className="form-check-label fw-bold mb-0" htmlFor="storeOpenSwitch">
                    {storeOpen ? 'Store is Currently Open & Accepting Orders' : 'Store is Temporarily Closed / Maintenance Mode'}
                  </label>
                  <p className="text-muted small mb-0">
                    When closed, public shoppers are notified with an alert at checkout.
                  </p>
                </div>
                <input
                  className="form-check-input ms-3"
                  type="checkbox"
                  role="switch"
                  id="storeOpenSwitch"
                  checked={storeOpen}
                  onChange={(e) => setStoreOpen(e.target.checked)}
                  style={{ width: '48px', height: '24px', cursor: 'pointer' }}
                />
              </div>
            </div>

            <h5 className="fw-bold mb-3" style={{ color: 'var(--primary)' }}>
              2. General Store Identity
            </h5>
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">Store Brand Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">Default Operational Currency</label>
                <select
                  className="form-select"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  <option value="RWF">Rwandan Franc (RWF / FRW)</option>
                  <option value="USD">US Dollar (USD)</option>
                </select>
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Top Announcement Banner Message</label>
                <input
                  type="text"
                  className="form-control"
                  value={bannerMessage}
                  onChange={(e) => setBannerMessage(e.target.value)}
                  placeholder="Displayed at the top of the homepage"
                />
              </div>
            </div>

            <h5 className="fw-bold mb-3" style={{ color: 'var(--primary)' }}>
              3. Support Desk & WhatsApp Hotlines
            </h5>
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">Support WhatsApp & Hotline</label>
                <div className="input-group">
                  <span className="input-group-text bg-light"><i className="fab fa-whatsapp text-success"></i></span>
                  <input
                    type="text"
                    className="form-control"
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">Customer Care Email</label>
                <div className="input-group">
                  <span className="input-group-text bg-light"><i className="fas fa-envelope text-muted"></i></span>
                  <input
                    type="email"
                    className="form-control"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <h5 className="fw-bold mb-3" style={{ color: 'var(--primary)' }}>
              4. Delivery Promotions
            </h5>
            <div className="row g-3 mb-4">
              <div className="col-12 col-md-6">
                <label className="form-label small fw-semibold">Free Delivery Spend Threshold (RWF)</label>
                <div className="input-group">
                  <input
                    type="number"
                    className="form-control"
                    min="0"
                    step="5000"
                    value={freeShippingMin}
                    onChange={(e) => setFreeShippingMin(Number(e.target.value))}
                  />
                  <span className="input-group-text bg-light small">RWF</span>
                </div>
                <small className="text-muted">Orders exceeding this amount receive free delivery.</small>
              </div>
            </div>

            <div className="pt-3 border-top d-flex justify-content-end">
              <button
                type="submit"
                className="btn btn-primary px-4 fw-semibold"
                disabled={saving}
                style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
              >
                {saving ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span>
                    Saving Configuration...
                  </>
                ) : (
                  <>
                    <i className="fas fa-save me-2"></i>
                    Save Store Settings
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
