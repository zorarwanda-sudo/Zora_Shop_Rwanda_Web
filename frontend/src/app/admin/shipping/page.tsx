'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';

type LocationType = 'province' | 'district' | 'sector' | 'cell' | 'village';

interface LocationOption {
  id: number;
  name: string;
  type?: LocationType;
  parent_id?: number | null;
  delivery_fee: number;
  hierarchy?: string;
}

interface ShippingSummary {
  total_locations: number;
  distinct_fees: number;
  common_fee: number;
  is_uniform: boolean;
}

const LOCATION_LEVELS: { type: LocationType; label: string }[] = [
  { type: 'province', label: 'Province' },
  { type: 'district', label: 'District' },
  { type: 'sector', label: 'Sector' },
  { type: 'cell', label: 'Cell' },
  { type: 'village', label: 'Village' },
];

const EMPTY_LEVELS: Record<LocationType, LocationOption[]> = {
  province: [],
  district: [],
  sector: [],
  cell: [],
  village: [],
};

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok || data.status !== 'success') {
    throw new Error(data.message || 'The request could not be completed.');
  }
  return data as T;
}

export default function AdminShippingPage() {
  const [summary, setSummary] = useState<ShippingSummary | null>(null);
  const [levels, setLevels] = useState(EMPTY_LEVELS);
  const [selectedIds, setSelectedIds] = useState<Record<LocationType, string>>({
    province: '',
    district: '',
    sector: '',
    cell: '',
    village: '',
  });
  const [selectedLocation, setSelectedLocation] = useState<LocationOption | null>(null);
  const [fee, setFee] = useState('');
  const [cascade, setCascade] = useState(true);
  const [flatFee, setFlatFee] = useState('');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<LocationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    const data = await readResponse<{ summary: ShippingSummary }>(await fetch('/api/admin/shipping'));
    setSummary(data.summary);
    setFlatFee(String(data.summary.common_fee || ''));
  }, []);

  const loadLocations = useCallback(async (type: LocationType, parentId?: number) => {
    const params = new URLSearchParams({ type });
    if (parentId) params.set('parent_id', String(parentId));
    const data = await readResponse<{ data: LocationOption[] }>(await fetch(`/api/locations?${params}`));
    return data.data;
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadSummary(), loadLocations('province')])
      .then(([, provinces]) => {
        if (active) setLevels({ ...EMPTY_LEVELS, province: provinces });
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load delivery locations.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadLocations, loadSummary]);

  const selectLocation = async (type: LocationType, rawId: string) => {
    const levelIndex = LOCATION_LEVELS.findIndex(level => level.type === type);
    const chosen = levels[type].find(location => String(location.id) === rawId) || null;
    const nextLevels = { ...levels };
    LOCATION_LEVELS.slice(levelIndex + 1).forEach(level => {
      nextLevels[level.type] = [];
    });
    setSelectedIds(current => {
      const next = { ...current, [type]: rawId };
      LOCATION_LEVELS.slice(levelIndex + 1).forEach(level => {
        next[level.type] = '';
      });
      return next;
    });
    setLevels(nextLevels);
    setSelectedLocation(chosen);
    setFee(chosen ? String(chosen.delivery_fee || 0) : '');
    setError('');
    if (!chosen || levelIndex >= LOCATION_LEVELS.length - 1) return;

    const childType = LOCATION_LEVELS[levelIndex + 1].type;
    try {
      const children = await loadLocations(childType, chosen.id);
      setLevels(current => ({ ...current, [childType]: children }));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load child locations.');
    }
  };

  const refreshSummary = async () => {
    try {
      await loadSummary();
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to refresh delivery fee totals.');
    }
  };

  const saveFee = async (action: 'save_location_fee' | 'save_all_destinations_fee') => {
    const numericFee = Number(action === 'save_location_fee' ? fee : flatFee);
    if (!Number.isFinite(numericFee) || numericFee < 0) {
      setError('Enter a valid non-negative delivery fee.');
      return;
    }
    if (action === 'save_location_fee' && !selectedLocation) {
      setError('Select a destination before saving its fee.');
      return;
    }

    if (action === 'save_all_destinations_fee') {
      const confirmation = await Swal.fire({
        title: 'Apply rate everywhere?',
        text: `This will replace delivery fees for all ${summary?.total_locations || 0} destinations.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Apply to all',
        confirmButtonColor: '#2563eb',
      });
      if (!confirmation.isConfirmed) return;
    } else if (cascade) {
      const confirmation = await Swal.fire({
        title: 'Update sub-locations too?',
        text: `This fee will be applied to ${selectedLocation?.name} and all locations beneath it.`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Save fee',
        confirmButtonColor: '#2563eb',
      });
      if (!confirmation.isConfirmed) return;
    }

    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/admin/shipping', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          delivery_fee: numericFee,
          location_id: selectedLocation?.id,
          cascade_sub: action === 'save_location_fee' && cascade,
        }),
      });
      const data = await readResponse<{ message: string }>(response);
      if (action === 'save_location_fee' && selectedLocation) {
        setSelectedLocation({ ...selectedLocation, delivery_fee: numericFee });
        setLevels(current => ({
          ...current,
          [selectedLocation.type || 'province']: current[selectedLocation.type || 'province'].map(location =>
            location.id === selectedLocation.id ? { ...location, delivery_fee: numericFee } : location
          ),
        }));
      }
      await refreshSummary();
      await Swal.fire({ icon: 'success', title: 'Delivery fees updated', text: data.message, timer: 1800, showConfirmButton: false });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save delivery fees.');
    } finally {
      setSaving(false);
    }
  };

  const searchLocations = async () => {
    if (search.trim().length < 2) {
      setError('Enter at least two characters to search destinations.');
      setResults([]);
      return;
    }
    setSearching(true);
    setError('');
    try {
      const params = new URLSearchParams({ q: search.trim() });
      const data = await readResponse<{ locations: LocationOption[] }>(
        await fetch(`/api/admin/shipping/search?${params}`)
      );
      setResults(data.locations);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'Unable to search destinations.');
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const chooseSearchResult = (location: LocationOption) => {
    setSelectedIds({ province: '', district: '', sector: '', cell: '', village: '' });
    setSelectedLocation(location);
    setFee(String(location.delivery_fee || 0));
  };

  if (loading) {
    return <div className="text-center py-5"><div className="spinner-border text-primary" role="status" /></div>;
  }

  return (
    <div className="admin-page-container">
      <div className="admin-card p-3 shadow-sm border-0 mb-3" style={{ borderLeft: '4px solid var(--accent, #3b82f6)' }}>
        <div className="row align-items-center g-3">
          <div className="col-lg-6">
            <div className="d-flex align-items-center gap-2 mb-1">
              <span className="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary"><i className="fas fa-globe-africa" /></span>
              <div>
                <h5 className="fw-bold mb-0">Universal Shipping Fee (All Destinations)</h5>
                <span className="text-muted small">Set the same delivery price across Rwanda.</span>
              </div>
            </div>
            <p className="text-muted small mb-0">
              Apply a single delivery fee across all {summary?.total_locations || 0} destinations, then override individual locations if needed.
            </p>
          </div>
          <div className="col-lg-6">
            <label className="form-label fw-bold small mb-1">Flat Delivery Fee for All Destinations</label>
            <div className="input-group input-group-sm mb-2">
              <span className="input-group-text border fw-bold text-muted" style={{ background: 'var(--bg3)', fontSize: '0.76rem' }}>RWF</span>
              <input
                type="number"
                min="0"
                step="50"
                className="form-control fw-bold"
                style={{ fontSize: '0.8rem', height: '36px' }}
                value={flatFee}
                onChange={event => setFlatFee(event.target.value)}
                placeholder="e.g. 2000"
              />
              <button type="button" className="btn btn-primary px-3 fw-bold" style={{ fontSize: '0.78rem' }} disabled={saving} onClick={() => saveFee('save_all_destinations_fee')}>
                <i className="fas fa-check-double me-1" /> Apply
              </button>
            </div>
            {summary?.is_uniform ? (
              <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">
                <i className="fas fa-check-circle me-1" /> Uniform Rate Active: {summary.common_fee.toLocaleString()} RWF everywhere
              </span>
            ) : (
              <span className="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25">
                <i className="fas fa-info-circle me-1" /> Most common rate: {summary?.common_fee.toLocaleString() || 0} RWF
              </span>
            )}
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="admin-card p-4 mb-4">
            <h4 className="fw-bold mb-2">Location-Based Delivery Fees</h4>
            <p className="text-muted small mb-4">
              Choose a location level to set its delivery fee. Sub-locations inherit their parent fee unless a specific fee is set.
            </p>
            <div className="row g-3 mb-4">
              {LOCATION_LEVELS.map((level, index) => (
                <div className="col-md-6" key={level.type}>
                  <label className="form-label text-muted small fw-bold">{level.label}</label>
                  <select
                    className="form-select form-select-lg"
                    disabled={index > 0 && levels[level.type].length === 0}
                    value={selectedIds[level.type]}
                    onChange={event => selectLocation(level.type, event.target.value)}
                  >
                    <option value="">Select {level.label}</option>
                    {levels[level.type].map(location => (
                      <option key={location.id} value={location.id}>{location.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {selectedLocation && (
              <div className="p-3 bg-light rounded-3 border mb-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
                  <div>
                    <span className="text-muted small fw-bold text-uppercase d-block">Selected Location</span>
                    <span className="fs-5 fw-bold">{selectedLocation.name}</span>
                    <span className="badge bg-primary bg-opacity-10 text-primary ms-2">{(selectedLocation.type || '').toUpperCase()}</span>
                  </div>
                  <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-3 py-2">
                    Current: {selectedLocation.delivery_fee.toLocaleString()} RWF
                  </span>
                </div>
                <div className="row g-3 align-items-end">
                  <div className="col-md-6">
                    <label className="form-label fw-bold mb-1" style={{ fontSize: '0.74rem' }}>New Delivery Fee (RWF)</label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text border fw-bold text-muted" style={{ background: 'var(--bg3)', fontSize: '0.74rem' }}>RWF</span>
                      <input type="number" min="0" step="100" className="form-control fw-bold" style={{ height: '36px', fontSize: '0.82rem' }} value={fee} onChange={event => setFee(event.target.value)} required />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <button type="button" className="btn btn-primary btn-sm w-100 fw-bold" style={{ height: '36px', fontSize: '0.78rem' }} disabled={saving} onClick={() => saveFee('save_location_fee')}>
                      <i className="fas fa-save me-2" /> Save Delivery Fee
                    </button>
                  </div>
                  <div className="col-12">
                    <div className="form-check">
                      <input className="form-check-input" type="checkbox" id="cascadeFees" checked={cascade} onChange={event => setCascade(event.target.checked)} />
                      <label className="form-check-label small fw-semibold" htmlFor="cascadeFees">
                        <i className="fas fa-sitemap text-primary me-1" /> Apply this fee to all sub-locations under this destination
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <hr className="my-3" />
            <div className="p-3 rounded-3 border" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
              <div className="fw-bold mb-2" style={{ fontSize: '0.86rem', color: 'var(--text)' }}>Search Destination</div>
              <label className="form-label text-muted fw-semibold mb-1" style={{ fontSize: '0.72rem' }}>Destination Name</label>
              <div className="d-flex align-items-stretch mb-2">
                <div className="position-relative flex-grow-1">
                  <i
                    className="fas fa-search position-absolute text-muted"
                    style={{ left: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.75rem', pointerEvents: 'none' }}
                  />
                  <input
                    className="form-control"
                    style={{
                      height: '34px',
                      minHeight: '34px',
                      fontSize: '0.78rem',
                      paddingLeft: '2rem',
                      borderTopRightRadius: 0,
                      borderBottomRightRadius: 0,
                      background: 'var(--card)',
                    }}
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void searchLocations(); } }}
                    placeholder="Search (e.g. Kigali)..."
                    autoComplete="off"
                  />
                </div>
                <button
                  className="btn btn-primary btn-sm px-3 fw-bold text-nowrap"
                  style={{
                    height: '34px',
                    fontSize: '0.76rem',
                    borderTopLeftRadius: 0,
                    borderBottomLeftRadius: 0,
                  }}
                  type="button"
                  onClick={searchLocations}
                  disabled={searching}
                >
                  {searching ? <span className="spinner-border spinner-border-sm me-1" /> : <i className="fas fa-search me-1" />} Search
                </button>
              </div>
              {results.length > 0 && (
                <div className="list-group overflow-auto" style={{ maxHeight: 320 }}>
                  {results.map(location => (
                    <div key={location.id} className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <div>
                        <strong>{location.name}</strong>
                        <span className="badge bg-light text-muted border ms-2">{location.type?.toUpperCase()}</span>
                        {location.hierarchy && <div className="small text-muted">{location.hierarchy}</div>}
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-primary bg-opacity-10 text-primary">{location.delivery_fee.toLocaleString()} RWF</span>
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => chooseSearchResult(location)}>
                          <i className="fas fa-edit me-1" /> Edit Fee
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {!searching && search.trim().length >= 2 && results.length === 0 && !error && (
                <div className="alert alert-secondary py-2 mb-0 small">No matching destinations found.</div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="p-4 rounded-4" style={{ background: 'var(--bg3)', border: '1.5px dashed #3b82f6' }}>
            <h6 className="fw-bold text-primary mb-2"><i className="fas fa-info-circle me-2" />How it works</h6>
            <p className="small text-muted mb-0">
              Checkout combines the base location fee with any extra cost from the chosen delivery method.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
