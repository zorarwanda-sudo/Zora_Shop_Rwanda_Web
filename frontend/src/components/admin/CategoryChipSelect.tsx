'use client';

import React, { useMemo, useRef, useState } from 'react';
import type { Category } from '@/types';

interface CategoryChipSelectProps {
  label: string;
  required?: boolean;
  categories: Category[];
  allCategories?: Category[];
  selectedIds: number[];
  preferredParentIds?: number[];
  onChange: (nextIds: number[]) => void;
  placeholder?: string;
  helperText?: string;
  chipVariant?: 'primary' | 'neutral';
  emptyText?: string;
  onCreateNew?: (name: string) => Promise<Category | null>;
  createLabel?: string;
}

export function CategoryChipSelect({
  label,
  required = false,
  categories,
  allCategories = [],
  selectedIds,
  preferredParentIds = [],
  onChange,
  placeholder = 'Search and select...',
  helperText,
  chipVariant = 'primary',
  emptyText = 'No matching options found.',
  onCreateNew,
  createLabel,
}: CategoryChipSelectProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const parentMap = useMemo(() => {
    const map = new Map<number, Category>();
    const source = allCategories.length > 0 ? allCategories : categories;
    source.forEach(c => map.set(c.id, c));
    return map;
  }, [allCategories, categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = categories.filter(c => {
      if (selectedIds.includes(c.id)) return false;
      if (!q) return true;
      const parent = c.parent_id ? parentMap.get(c.parent_id) : undefined;
      const hay = [
        c.name,
        c.name_en,
        c.name_rw,
        parent?.name,
        parent?.name_en,
        parent?.name_rw,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    if (preferredParentIds.length > 0) {
      return [...list].sort((a, b) => {
        const aPref = a.parent_id && preferredParentIds.includes(a.parent_id) ? 0 : 1;
        const bPref = b.parent_id && preferredParentIds.includes(b.parent_id) ? 0 : 1;
        if (aPref !== bPref) return aPref - bPref;
        return a.name.localeCompare(b.name);
      });
    }
    return list;
  }, [categories, selectedIds, query, parentMap, preferredParentIds]);

  const selectCategory = (cat: Category) => {
    if (!selectedIds.includes(cat.id)) {
      onChange([...selectedIds, cat.id]);
    }
    setQuery('');
    setHighlightedIdx(0);
    setOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const removeCategory = (id: number) => {
    onChange(selectedIds.filter(x => x !== id));
    inputRef.current?.focus();
  };

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const lower = trimmedQuery.toLowerCase();
    return categories.some(c =>
      [c.name, c.name_en, c.name_rw].some(n => (n || '').trim().toLowerCase() === lower)
    );
  }, [categories, trimmedQuery]);

  const handleCreate = async (nameToCreate: string) => {
    if (!onCreateNew || creating) return;
    const cleaned = nameToCreate.trim();
    if (!cleaned) return;
    setCreating(true);
    try {
      const created = await onCreateNew(cleaned);
      if (created && created.id) {
        if (!selectedIds.includes(created.id)) {
          onChange([...selectedIds, created.id]);
        }
        setQuery('');
        setHighlightedIdx(0);
        window.setTimeout(() => inputRef.current?.focus(), 0);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIdx(0);
      } else if (filtered.length > 0) {
        setHighlightedIdx(i => (i + 1) % filtered.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filtered.length > 0) {
        setHighlightedIdx(i => (i - 1 + filtered.length) % filtered.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      if (open && filtered.length > 0) {
        e.preventDefault();
        const pick = filtered[Math.min(highlightedIdx, filtered.length - 1)];
        if (pick) selectCategory(pick);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'Backspace' && !query && selectedIds.length > 0) {
      onChange(selectedIds.slice(0, -1));
    }
  };

  const safeHighlight = filtered.length > 0 ? Math.min(highlightedIdx, filtered.length - 1) : -1;

  return (
    <div className="mb-3 position-relative">
      <div className="d-flex justify-content-between align-items-center mb-1">
        <label className="form-label small fw-bold mb-0">
          {label} {required && <span className="text-danger">*</span>}
        </label>
        <div className="d-flex align-items-center gap-2">
          {onCreateNew && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-primary text-decoration-none fw-semibold"
              style={{ fontSize: '0.68rem' }}
              disabled={creating}
              onClick={() => {
                if (trimmedQuery) {
                  void handleCreate(trimmedQuery);
                } else {
                  setOpen(true);
                  inputRef.current?.focus();
                }
              }}
            >
              <i className="fas fa-plus me-1"></i>
              {createLabel || `Add ${label}`}
            </button>
          )}
          {selectedIds.length > 1 && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-danger text-decoration-none fw-semibold"
              style={{ fontSize: '0.68rem' }}
              onClick={() => onChange([])}
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      <div
        className={`form-control d-flex flex-wrap align-items-center gap-1 p-2 ${open ? 'border-primary shadow-sm' : ''}`}
        style={{
          minHeight: '42px',
          background: 'var(--bg2)',
          cursor: 'text',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
      >
        {selectedIds.map(cid => {
          const cat = parentMap.get(cid) || categories.find(c => c.id === cid);
          if (!cat) return null;
          const parent = cat.parent_id ? parentMap.get(cat.parent_id) : undefined;
          return (
            <span
              key={cid}
              className={`badge d-inline-flex align-items-center gap-1 px-2 py-1 ${
                chipVariant === 'primary'
                  ? 'bg-primary-subtle text-primary border border-primary-subtle'
                  : 'border'
              }`}
              style={{
                fontSize: '0.73rem',
                fontWeight: 600,
                ...(chipVariant === 'neutral'
                  ? { background: 'var(--bg3)', color: 'var(--text)', borderColor: 'var(--border)' }
                  : {}),
              }}
              title={parent ? `${parent.name} › ${cat.name}` : cat.name}
            >
              {parent && (
                <span className="opacity-75 fw-normal" style={{ fontSize: '0.66rem' }}>
                  {parent.name} ›
                </span>
              )}
              <span>{cat.name}</span>
              <button
                type="button"
                className="btn-close"
                style={{ fontSize: '0.5rem' }}
                aria-label={`Remove ${cat.name}`}
                onClick={e => {
                  e.stopPropagation();
                  removeCategory(cid);
                }}
              />
            </span>
          );
        })}

        <div className="d-flex align-items-center flex-grow-1" style={{ minWidth: '120px' }}>
          <input
            ref={inputRef}
            type="text"
            className="border-0 bg-transparent flex-grow-1"
            style={{ outline: 'none', fontSize: '0.82rem', color: 'var(--text)', width: '100%' }}
            placeholder={selectedIds.length === 0 ? placeholder : 'Search to add more...'}
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={e => {
              setQuery(e.target.value);
              setHighlightedIdx(0);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="btn btn-sm p-0 border-0 text-muted ms-1"
              style={{ lineHeight: 1, fontSize: '0.75rem' }}
              title="Clear search"
              aria-label="Clear search"
              onMouseDown={e => {
                e.preventDefault();
                setQuery('');
                setHighlightedIdx(0);
                inputRef.current?.focus();
              }}
            >
              <i className="fas fa-times-circle"></i>
            </button>
          )}
        </div>
      </div>

      {open && (
        <div
          className="position-absolute start-0 end-0 mt-1 border rounded-3 shadow overflow-auto"
          style={{
            maxHeight: '220px',
            background: 'var(--card)',
            zIndex: 35,
            borderColor: 'var(--border)',
          }}
        >
          {filtered.length === 0 ? (
            <div className="py-3 px-3 text-center text-muted small">
              <i className="fas fa-search me-1 opacity-50"></i>
              {trimmedQuery ? `No match for "${trimmedQuery}"` : emptyText}
            </div>
          ) : (
            filtered.map((c, idx) => {
              const parent = c.parent_id ? parentMap.get(c.parent_id) : undefined;
              const isPreferred = Boolean(parent && preferredParentIds.includes(parent.id));
              const isHighlighted = idx === safeHighlight;
              const secondaryName =
                c.name_en && c.name_en.toLowerCase() !== c.name.toLowerCase()
                  ? c.name_en
                  : c.name_rw && c.name_rw.toLowerCase() !== c.name.toLowerCase()
                    ? c.name_rw
                    : '';

              return (
                <button
                  key={c.id}
                  type="button"
                  className="dropdown-item py-2 px-3 small text-start w-100 d-flex align-items-center justify-content-between gap-2"
                  style={{
                    background: isHighlighted ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
                    color: isHighlighted ? '#1d4ed8' : 'var(--text)',
                    borderBottom: idx < filtered.length - 1 ? '1px solid var(--border)' : 'none',
                  }}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onMouseDown={e => {
                    e.preventDefault();
                    selectCategory(c);
                  }}
                >
                  <div className="min-w-0">
                    <div className="fw-semibold text-truncate">{c.name}</div>
                    {(parent || secondaryName) && (
                      <div className="text-muted text-truncate" style={{ fontSize: '0.68rem' }}>
                        {parent ? `${parent.name}` : ''}
                        {parent && secondaryName ? ' · ' : ''}
                        {secondaryName}
                      </div>
                    )}
                  </div>
                  {isPreferred ? (
                    <span className="badge bg-primary-subtle text-primary border border-primary-subtle flex-shrink-0" style={{ fontSize: '0.62rem' }}>
                      Suggested
                    </span>
                  ) : isHighlighted ? (
                    <i className="fas fa-plus text-primary flex-shrink-0" style={{ fontSize: '0.7rem' }}></i>
                  ) : null}
                </button>
              );
            })
          )}
          {onCreateNew && trimmedQuery && !hasExactMatch && (
            <button
              type="button"
              className="dropdown-item py-2 px-3 small text-start w-100 d-flex align-items-center gap-2 fw-semibold text-primary border-top"
              style={{
                background: 'rgba(37, 99, 235, 0.06)',
                borderColor: 'var(--border)',
              }}
              disabled={creating}
              onMouseDown={e => {
                e.preventDefault();
                void handleCreate(trimmedQuery);
              }}
            >
              <i className={`fas ${creating ? 'fa-spinner fa-spin' : 'fa-plus-circle'}`}></i>
              <span className="text-truncate">
                {creating ? 'Creating...' : `Add "${trimmedQuery}" as new ${label.toLowerCase()}`}
              </span>
            </button>
          )}
        </div>
      )}

      {helperText && (
        <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
          {helperText}
        </small>
      )}
    </div>
  );
}
