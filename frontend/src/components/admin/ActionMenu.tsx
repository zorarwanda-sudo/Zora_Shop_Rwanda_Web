'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export interface ActionMenuItem {
  label?: string;
  icon?: string;
  iconClass?: string;
  href?: string;
  target?: string;
  className?: string;
  external?: boolean;
  danger?: boolean;
  divider?: boolean;
  dividerBefore?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export function ActionMenu({ items, title = 'Actions' }: { items: ActionMenuItem[]; title?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="position-relative d-inline-block" ref={ref}>
      <button
        type="button"
        className="btn-action-dots"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen(o => !o)}
      >
        <i className="fas fa-ellipsis-v"></i>
      </button>
      {open && (
        <div className="admin-action-menu">
          {items.map((item, idx) => {
            if (item.divider) {
              return <hr key={`div-${idx}`} className="dropdown-divider my-1" />;
            }
            const content = (
              <>
                {item.icon && <i className={`${item.icon} ${item.iconClass || ''}`} style={{ width: '16px', textAlign: 'center' }} />}
                <span>{item.label}</span>
              </>
            );
            if (item.href) {
              return (
                <Link
                  key={idx}
                  href={item.href}
                  target={item.external ? '_blank' : item.target}
                  rel={item.external || item.target === '_blank' ? 'noopener noreferrer' : undefined}
                  className={`dropdown-item${item.danger ? ' text-danger' : ''}${item.className ? ` ${item.className}` : ''}`}
                  onClick={() => setOpen(false)}
                  aria-disabled={item.disabled}
                >
                  {content}
                </Link>
              );
            }
            return (
              <button
                key={idx}
                type="button"
                className={`dropdown-item${item.danger ? ' text-danger' : ''}${item.className ? ` ${item.className}` : ''}`}
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return;
                  setOpen(false);
                  item.onClick?.();
                }}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ActionMenu;
