'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

type ValidatableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const MSG_ATTR = 'data-zora-validation-msg';
const SKIP_TYPES = new Set(['hidden', 'submit', 'reset', 'button', 'image', 'checkbox', 'radio', 'file']);

function isValidatable(el: EventTarget | null): el is ValidatableElement {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) {
    return false;
  }
  if (el.disabled) return false;
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.readOnly) return false;
  if (el instanceof HTMLInputElement && SKIP_TYPES.has(el.type)) return false;
  if (el.hasAttribute('data-skip-global-validation')) return false;
  return true;
}

function getAnchorElement(el: ValidatableElement): HTMLElement {
  const wrap = el.closest('.input-group, .auth-password-wrap');
  if (wrap instanceof HTMLElement) return wrap;
  return el;
}

function getFieldLabel(el: ValidatableElement): string {
  const id = el.id;
  if (id) {
    const lbl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (lbl?.textContent) {
      const cleaned = lbl.textContent.replace(/\*/g, '').trim();
      if (cleaned) return cleaned;
    }
  }
  const anchor = getAnchorElement(el);
  const prev = anchor.previousElementSibling;
  if (prev) {
    const prevLabel = prev.tagName === 'LABEL' ? prev : prev.querySelector('label');
    if (prevLabel?.textContent) {
      const cleaned = prevLabel.textContent.replace(/\*/g, '').trim();
      if (cleaned && cleaned.length <= 42) return cleaned;
    }
  }
  const closestLabel = el.closest('.form-group, .mb-2, .mb-3, div')?.querySelector('label');
  if (closestLabel?.textContent) {
    const cleaned = closestLabel.textContent.replace(/\*/g, '').trim();
    if (cleaned && cleaned.length <= 42) return cleaned;
  }
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label')!.trim();
  if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.placeholder) {
    const cleanPh = el.placeholder.replace(/^e\.g\.\s*/i, '').replace(/\.{3}$/, '').trim();
    if (cleanPh && cleanPh.length <= 36 && /[a-zA-Z0-9]/.test(cleanPh)) return cleanPh;
  }
  if (el instanceof HTMLInputElement && el.type === 'password') {
    return 'Password';
  }
  if (el instanceof HTMLInputElement && el.type === 'email') {
    return 'Email address';
  }
  if (el.name) {
    return el.name
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, ch => ch.toUpperCase());
  }
  return 'This field';
}

function buildFriendlyMessage(el: ValidatableElement): string {
  const v = el.validity;
  const label = getFieldLabel(el);

  if (v.customError && el.validationMessage) {
    return el.validationMessage;
  }
  if (v.valueMissing) {
    if (el instanceof HTMLSelectElement) {
      return `Please select ${label.toLowerCase().startsWith('this ') ? 'an option' : label.toLowerCase()}.`;
    }
    return `${label} is required.`;
  }
  if (v.typeMismatch) {
    if (el instanceof HTMLInputElement) {
      if (el.type === 'email') return 'Please enter a valid email address (e.g. name@example.com).';
      if (el.type === 'url') return 'Please enter a valid URL starting with https:// or http://.';
      if (el.type === 'tel') return 'Please enter a valid phone number.';
    }
    return `Please enter a valid ${label.toLowerCase()}.`;
  }
  if ((v.tooShort) && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
    const min = el.minLength;
    if (min > 0) return `${label} must be at least ${min} characters.`;
  }
  if (v.tooLong && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
    const max = el.maxLength;
    if (max > 0) return `${label} cannot exceed ${max} characters.`;
  }
  if (v.rangeUnderflow && el instanceof HTMLInputElement) {
    return `${label} must be at least ${el.min}.`;
  }
  if (v.rangeOverflow && el instanceof HTMLInputElement) {
    return `${label} must be at most ${el.max}.`;
  }
  if (v.stepMismatch && el instanceof HTMLInputElement) {
    return `Please enter a valid step value for ${label.toLowerCase()}.`;
  }
  if (v.patternMismatch) {
    if (el.title) return el.title;
    return `Please match the requested format for ${label.toLowerCase()}.`;
  }
  return el.validationMessage || `Please check ${label.toLowerCase()}.`;
}

function clearValidationMessage(el: ValidatableElement) {
  el.classList.remove('zora-invalid', 'is-invalid');
  el.removeAttribute('aria-invalid');
  const anchor = getAnchorElement(el);
  const next = anchor.nextElementSibling;
  if (next && next.hasAttribute(MSG_ATTR)) {
    next.remove();
  }
}

function hasExistingCustomFeedback(el: ValidatableElement): boolean {
  const anchor = getAnchorElement(el);
  const next = anchor.nextElementSibling;
  if (!next) return false;
  if (next.hasAttribute(MSG_ATTR)) return false;
  return next.classList.contains('invalid-feedback') || next.classList.contains('field-error-msg');
}

function renderValidationMessage(el: ValidatableElement, message: string) {
  if (hasExistingCustomFeedback(el)) {
    el.classList.add('is-invalid');
    el.setAttribute('aria-invalid', 'true');
    return;
  }

  el.classList.remove('zora-valid', 'is-valid');
  el.classList.add('zora-invalid', 'is-invalid');
  el.setAttribute('aria-invalid', 'true');

  // Re-trigger shake animation cleanly
  el.classList.remove('zora-shake');
  void el.offsetWidth;
  el.classList.add('zora-shake');

  const anchor = getAnchorElement(el);
  let msgEl = anchor.nextElementSibling as HTMLElement | null;
  if (!msgEl || !msgEl.hasAttribute(MSG_ATTR)) {
    msgEl = document.createElement('div');
    msgEl.setAttribute(MSG_ATTR, 'true');
    msgEl.className = 'zora-validation-msg';
    msgEl.setAttribute('role', 'alert');
    anchor.insertAdjacentElement('afterend', msgEl);
  }
  msgEl.innerHTML = `<i class="fas fa-exclamation-circle" aria-hidden="true"></i><span></span>`;
  const textSpan = msgEl.querySelector('span');
  if (textSpan) textSpan.textContent = message;
}

export function GlobalValidationEnhancer() {
  const pathname = usePathname();

  useEffect(() => {
    // Clear stale DOM error nodes on route change
    document.querySelectorAll(`[${MSG_ATTR}]`).forEach(node => node.remove());
  }, [pathname]);

  useEffect(() => {
    let focusedFirstInvalid = false;
    let resetTimer: number | null = null;

    const onInvalid = (event: Event) => {
      if (!isValidatable(event.target)) return;
      event.preventDefault();
      const el = event.target;
      const msg = buildFriendlyMessage(el);
      renderValidationMessage(el, msg);

      if (!focusedFirstInvalid) {
        focusedFirstInvalid = true;
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.setTimeout(() => {
            try { el.focus({ preventScroll: true }); } catch { el.focus(); }
          }, 120);
        } catch {
          // ignore scroll failures
        }
        if (resetTimer) window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          focusedFirstInvalid = false;
        }, 300);
      }
    };

    const onInputOrChange = (event: Event) => {
      if (!isValidatable(event.target)) return;
      const el = event.target;
      if (el.classList.contains('zora-invalid')) {
        if (el.checkValidity()) {
          clearValidationMessage(el);
          if (el.value.trim() !== '') {
            el.classList.add('zora-valid');
          }
        } else {
          renderValidationMessage(el, buildFriendlyMessage(el));
        }
      } else if (el.classList.contains('zora-valid') && el.value.trim() === '') {
        el.classList.remove('zora-valid');
      }
    };

    const onBlur = (event: Event) => {
      if (!isValidatable(event.target)) return;
      const el = event.target;
      if (el.value.trim() === '' && !el.required) {
        clearValidationMessage(el);
        el.classList.remove('zora-valid');
        return;
      }
      if (el.value.trim() !== '' && !el.checkValidity()) {
        renderValidationMessage(el, buildFriendlyMessage(el));
      } else if (el.value.trim() !== '' && el.checkValidity() && el.required) {
        clearValidationMessage(el);
        el.classList.add('zora-valid');
      }
    };

    document.addEventListener('invalid', onInvalid, true);
    document.addEventListener('input', onInputOrChange, true);
    document.addEventListener('change', onInputOrChange, true);
    document.addEventListener('blur', onBlur, true);

    return () => {
      if (resetTimer) window.clearTimeout(resetTimer);
      document.removeEventListener('invalid', onInvalid, true);
      document.removeEventListener('input', onInputOrChange, true);
      document.removeEventListener('change', onInputOrChange, true);
      document.removeEventListener('blur', onBlur, true);
    };
  }, []);

  return null;
}
