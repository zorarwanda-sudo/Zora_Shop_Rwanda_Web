'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

export interface ActionMenuItem {
  label?: string;
  icon?: string;
  iconClass?: string;
  href?: string;
  target?: string;
  external?: boolean;
  className?: string;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
  dividerBefore?: boolean;
  onClick?: () => void;
}

export function ActionMenu({ items, title = 'Actions' }: { items: ActionMenuItem[]; title?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({ top: 0, left: 0, ready: false });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = () => {
    const btn = btnRef.current;
    const menu = menuRef.current;
    if (!btn || !menu) return;
    const rect = btn.getBoundingClientRect();
    const menuW = menu.offsetWidth || 180;
    const menuH = menu.offsetHeight || 120;
    const pad = 8;

    let left = rect.right - menuW;
    if (left < pad) left = Math.max(pad, rect.left);
    if (left + menuW > window.innerWidth - pad) left = window.innerWidth - menuW - pad;

    let top = rect.bottom + 4;
    if (top + menuH > window.innerHeight - pad && rect.top - menuH - 4 >= pad) {
      top = rect.top - menuH - 4;
    } else if (top + menuH > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - menuH - pad);
    }

    setPos({ top, left, ready: true });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = () => setOpen(false);

    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  return (
    <div className="position-relative d-inline-block">
      <button
        ref={btnRef}
        type="button"
        className="btn-action-dots"
        aria-expanded={open}
        title={title}
        onClick={() => {
          setPos(prev => ({ ...prev, ready: false }));
          setOpen(o => !o);
        }}
      >
        <i className="fas fa-ellipsis-v"></i>
      </button>
      {open && mounted && createPortal(
        <div
          ref={menuRef}
          className="admin-action-menu"
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            right: 'auto',
            zIndex: 100040,
            visibility: pos.ready ? 'visible' : 'hidden',
          }}
        >
          {items.map((item, idx) => {
            if (item.divider) {
              return <hr key={`div-${idx}`} className="dropdown-divider my-1" />;
            }
            const dividerEl = item.dividerBefore ? (
              <hr key={`divb-${idx}`} className="dropdown-divider my-1" />
            ) : null;
            const classes = [
              'dropdown-item',
              item.danger ? 'text-danger' : '',
              item.className || '',
              item.disabled ? 'disabled' : '',
            ]
              .filter(Boolean)
              .join(' ');
            const content = (
              <>
                {item.icon && (
                  <i
                    className={`${item.icon} ${item.iconClass || ''}`}
                    style={{ width: '16px', textAlign: 'center' }}
                  />
                )}
                <span>{item.label}</span>
              </>
            );
            const target = item.target || (item.external ? '_blank' : undefined);
            const isSpecialScheme =
              item.href &&
              (item.href.startsWith('http://') ||
                item.href.startsWith('https://') ||
                item.href.startsWith('tel:') ||
                item.href.startsWith('mailto:'));

            let itemEl: React.ReactNode;
            if (item.href && isSpecialScheme) {
              itemEl = (
                <a
                  key={idx}
                  href={item.href}
                  target={target}
                  rel={target === '_blank' ? 'noopener noreferrer' : undefined}
                  className={classes}
                  onClick={() => setOpen(false)}
                >
                  {content}
                </a>
              );
            } else if (item.href) {
              itemEl = (
                <Link
                  key={idx}
                  href={item.href}
                  target={target}
                  rel={target === '_blank' ? 'noopener noreferrer' : undefined}
                  className={classes}
                  onClick={() => setOpen(false)}
                >
                  {content}
                </Link>
              );
            } else {
              itemEl = (
                <button
                  key={idx}
                  type="button"
                  disabled={item.disabled}
                  className={classes}
                  onClick={() => {
                    if (item.disabled) return;
                    setOpen(false);
                    item.onClick?.();
                  }}
                >
                  {content}
                </button>
              );
            }

            if (dividerEl) {
              return (
                <React.Fragment key={`frag-${idx}`}>
                  {dividerEl}
                  {itemEl}
                </React.Fragment>
              );
            }
            return itemEl;
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

export default ActionMenu;
