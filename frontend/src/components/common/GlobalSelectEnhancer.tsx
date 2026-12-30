'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';

interface SelectItemOption {
  kind: 'option';
  value: string;
  label: string;
  disabled: boolean;
  selected: boolean;
  index: number;
}

interface SelectItemGroup {
  kind: 'group';
  label: string;
}

type SelectItem = SelectItemOption | SelectItemGroup;

interface OpenState {
  select: HTMLSelectElement;
  items: SelectItem[];
  highlightedIndex: number;
  rect: { top: number; left: number; width: number; maxHeight: number; placement: 'bottom' | 'top' };
}

function isEligibleSelect(el: EventTarget | null): el is HTMLSelectElement {
  if (!(el instanceof HTMLSelectElement)) return false;
  if (el.disabled) return false;
  if (el.multiple) return false;
  if (el.size > 1) return false;
  if (el.hasAttribute('data-native-select')) return false;
  return true;
}

function extractItems(select: HTMLSelectElement): SelectItem[] {
  const items: SelectItem[] = [];
  let optIndex = 0;

  const walk = (parent: Element) => {
    Array.from(parent.children).forEach((child) => {
      if (child instanceof HTMLOptGroupElement) {
        if (child.label) {
          items.push({ kind: 'group', label: child.label });
        }
        walk(child);
      } else if (child instanceof HTMLOptionElement) {
        items.push({
          kind: 'option',
          value: child.value,
          label: (child.textContent ?? child.label ?? '').trim(),
          disabled: child.disabled || (child.parentElement instanceof HTMLOptGroupElement && child.parentElement.disabled),
          selected: child.selected || child.value === select.value,
          index: optIndex++,
        });
      }
    });
  };

  walk(select);
  return items;
}

function computePosition(select: HTMLSelectElement, optionCount: number) {
  const rect = select.getBoundingClientRect();
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const margin = 8;
  const gap = 6;
  const maxMenuCap = 276;
  const estimatedHeight = Math.min(Math.max(optionCount * 38 + 14, 48), maxMenuCap);

  const spaceBelow = viewportH - rect.bottom - gap - margin;
  const spaceAbove = rect.top - gap - margin;

  let placement: 'bottom' | 'top' = 'bottom';
  let maxHeight = maxMenuCap;
  let top = rect.bottom + gap;

  if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
    placement = 'top';
    maxHeight = Math.min(maxMenuCap, Math.max(120, spaceAbove));
    const renderH = Math.min(estimatedHeight, maxHeight);
    top = Math.max(margin, rect.top - gap - renderH);
  } else {
    placement = 'bottom';
    maxHeight = Math.min(maxMenuCap, Math.max(120, spaceBelow));
    top = rect.bottom + gap;
  }

  const width = Math.max(rect.width, 108);
  let left = rect.left;
  if (left + width > viewportW - margin) {
    left = viewportW - width - margin;
  }
  if (left < margin) {
    left = margin;
  }

  return { top, left, width, maxHeight, placement };
}

function commitSelectValue(select: HTMLSelectElement, nextValue: string) {
  if (!document.body.contains(select)) return;
  const prevValue = select.value;
  if (prevValue === nextValue) return;

  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(select, nextValue);
  } else {
    select.value = nextValue;
  }

  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function GlobalSelectEnhancer() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<OpenState | null>(null);

  const stateRef = useRef<OpenState | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const typeaheadRef = useRef<{ query: string; timer: ReturnType<typeof setTimeout> | null }>({
    query: '',
    timer: null,
  });

  stateRef.current = state;

  useEffect(() => {
    setMounted(true);
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    const current = stateRef.current;
    if (current?.select) {
      current.select.classList.remove('zora-select-open');
      current.select.removeAttribute('aria-expanded');
      if (restoreFocus && document.body.contains(current.select)) {
        current.select.focus({ preventScroll: true });
      }
    }
    setState(null);
  }, []);

  const openMenu = useCallback((select: HTMLSelectElement) => {
    const prev = stateRef.current;
    if (prev?.select && prev.select !== select) {
      prev.select.classList.remove('zora-select-open');
      prev.select.removeAttribute('aria-expanded');
    }

    const items = extractItems(select);
    const options = items.filter((i): i is SelectItemOption => i.kind === 'option');
    if (options.length === 0) return;

    const selectedOpt = options.find((o) => o.selected && !o.disabled) || options.find((o) => !o.disabled);
    const rect = computePosition(select, items.length);

    select.classList.add('zora-select-open');
    select.setAttribute('aria-expanded', 'true');

    setState({
      select,
      items,
      highlightedIndex: selectedOpt ? selectedOpt.index : -1,
      rect,
    });
  }, []);

  // Re-measure accurately after menu mounts so top-placed dropdowns sit flush above trigger
  useEffect(() => {
    if (!state || !menuRef.current) return;
    const menuEl = menuRef.current;

    if (state.rect.placement === 'top') {
      const actualH = menuEl.offsetHeight;
      const triggerRect = state.select.getBoundingClientRect();
      const flushTop = Math.max(8, triggerRect.top - 6 - actualH);
      if (Math.abs(flushTop - state.rect.top) > 1) {
        menuEl.style.top = `${flushTop}px`;
      }
    }

    // Scroll highlighted/selected option into view cleanly inside menu
    const activeBtn = menuEl.querySelector<HTMLButtonElement>(`[data-opt-index="${state.highlightedIndex}"]`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: 'nearest' });
    }
  }, [state?.select]);

  // Close when route changes
  useEffect(() => {
    closeMenu(false);
  }, [pathname, closeMenu]);

  useEffect(() => {
    if (!mounted) return;

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      const current = stateRef.current;

      // Clicks inside our floating menu are handled by menu option buttons
      if (target && menuRef.current?.contains(target)) {
        return;
      }

      if (isEligibleSelect(target)) {
        if (e.button !== 0) return;
        e.preventDefault();
        if (current?.select === target) {
          closeMenu(true);
        } else {
          target.focus({ preventScroll: true });
          openMenu(target);
        }
        return;
      }

      if (current) {
        closeMenu(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const current = stateRef.current;

      if (!current) {
        if (isEligibleSelect(e.target)) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openMenu(e.target);
          }
        }
        return;
      }

      const enabledOptions = current.items.filter((i): i is SelectItemOption => i.kind === 'option' && !i.disabled);
      if (enabledOptions.length === 0) return;

      const moveHighlight = (nextIndex: number) => {
        setState((prev) => (prev ? { ...prev, highlightedIndex: nextIndex } : null));
        requestAnimationFrame(() => {
          const btn = menuRef.current?.querySelector<HTMLButtonElement>(`[data-opt-index="${nextIndex}"]`);
          btn?.scrollIntoView({ block: 'nearest' });
        });
      };

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        return;
      }

      if (e.key === 'Tab') {
        closeMenu(false);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const curPos = enabledOptions.findIndex((o) => o.index === current.highlightedIndex);
        const nextOpt = enabledOptions[(curPos + 1) % enabledOptions.length];
        moveHighlight(nextOpt.index);
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const curPos = enabledOptions.findIndex((o) => o.index === current.highlightedIndex);
        const prevOpt = enabledOptions[(curPos - 1 + enabledOptions.length) % enabledOptions.length];
        moveHighlight(prevOpt.index);
        return;
      }

      if (e.key === 'Home') {
        e.preventDefault();
        moveHighlight(enabledOptions[0].index);
        return;
      }

      if (e.key === 'End') {
        e.preventDefault();
        moveHighlight(enabledOptions[enabledOptions.length - 1].index);
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const chosen = enabledOptions.find((o) => o.index === current.highlightedIndex);
        if (chosen) {
          commitSelectValue(current.select, chosen.value);
        }
        closeMenu(true);
        return;
      }

      // Single-character type-ahead search
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (typeaheadRef.current.timer) clearTimeout(typeaheadRef.current.timer);
        typeaheadRef.current.query += e.key.toLowerCase();
        typeaheadRef.current.timer = setTimeout(() => {
          typeaheadRef.current.query = '';
        }, 600);

        const q = typeaheadRef.current.query;
        const match = enabledOptions.find((o) => o.label.toLowerCase().startsWith(q));
        if (match) moveHighlight(match.index);
      }
    };

    const onScroll = (e: Event) => {
      const current = stateRef.current;
      if (!current) return;
      // Allow scrolling inside the dropdown menu itself
      if (e.target instanceof Node && menuRef.current?.contains(e.target)) return;
      closeMenu(false);
    };

    const onResize = () => {
      if (stateRef.current) closeMenu(false);
    };

    const onPopState = () => {
      if (stateRef.current) closeMenu(false);
    };

    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('popstate', onPopState);

    return () => {
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('popstate', onPopState);
      if (stateRef.current?.select) {
        stateRef.current.select.classList.remove('zora-select-open');
        stateRef.current.select.removeAttribute('aria-expanded');
      }
    };
  }, [mounted, openMenu, closeMenu]);

  if (!mounted || !state) return null;

  return createPortal(
    <div
      ref={menuRef}
      role="listbox"
      className={`zora-custom-select-menu ${state.rect.placement === 'top' ? 'is-top' : 'is-bottom'}`}
      style={{
        position: 'fixed',
        top: `${state.rect.top}px`,
        left: `${state.rect.left}px`,
        width: `${state.rect.width}px`,
        maxHeight: `${state.rect.maxHeight}px`,
        zIndex: 100050,
      }}
    >
      {state.items.map((item, idx) => {
        if (item.kind === 'group') {
          return (
            <div key={`grp-${idx}`} className="zora-custom-select-group" role="presentation">
              {item.label}
            </div>
          );
        }

        const isHighlighted = item.index === state.highlightedIndex;
        return (
          <button
            key={`opt-${item.index}-${item.value}`}
            type="button"
            role="option"
            aria-selected={item.selected}
            disabled={item.disabled}
            data-opt-index={item.index}
            className={`zora-custom-select-option${item.selected ? ' is-selected' : ''}${isHighlighted && !item.selected ? ' is-highlighted' : ''}`}
            onMouseEnter={() => {
              if (!item.disabled) {
                setState((prev) => (prev ? { ...prev, highlightedIndex: item.index } : null));
              }
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (item.disabled) return;
              commitSelectValue(state.select, item.value);
              closeMenu(true);
            }}
          >
            {item.label || '\u00A0'}
          </button>
        );
      })}
    </div>,
    document.body
  );
}
