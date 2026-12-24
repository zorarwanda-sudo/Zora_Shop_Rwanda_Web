/**
 * Zora Universal Form Validation Engine
 * Replaces native browser validation tooltips with clean, inline error messages
 * placed directly at the bottom of the field.
 * Works seamlessly across customer frontend and admin dashboard.
 */
(function() {
    'use strict';

    // Helper: clean and extract human-friendly label for any input
    function getFieldLabel(input) {
        if (!input) return 'this field';

        // 1. Explicit data-label attribute
        if (input.dataset && input.dataset.label) {
            return input.dataset.label.trim();
        }

        // 2. Associated <label for="id">
        if (input.id) {
            try {
                const labelEl = document.querySelector('label[for="' + CSS.escape(input.id) + '"]');
                if (labelEl) {
                    const text = cleanLabelText(labelEl);
                    if (text) return text;
                }
            } catch(e) {}
        }

        // 3. Parent / preceding label in form-group or row
        const parentContainer = input.closest('.mb-3, .mb-2, .mb-4, .form-group, .col-12, .col-md-6, .col-md-4, .col-md-3, .col-6, .col, .form-floating');
        if (parentContainer) {
            const labelEl = parentContainer.querySelector('label');
            if (labelEl) {
                const text = cleanLabelText(labelEl);
                if (text) return text;
            }
        }

        // 4. Placeholder attribute
        if (input.placeholder && input.placeholder.trim().length > 1 && !/^[•\s.]+$/.test(input.placeholder)) {
            return input.placeholder.replace(/^e\.g\.?\s*/i, '').replace(/\.{3,}$/, '').trim();
        }

        // 5. Name attribute cleaned up
        if (input.name) {
            let clean = input.name.replace(/\[.*?\]/g, '').replace(/_/g, ' ').trim();
            if (clean) {
                return clean.charAt(0).toUpperCase() + clean.slice(1);
            }
        }

        return 'this field';
    }

    function cleanLabelText(labelEl) {
        if (!labelEl) return '';
        const clone = labelEl.cloneNode(true);
        clone.querySelectorAll('span, small, i, .text-danger, .badge').forEach(n => n.remove());
        return clone.textContent.replace(/[*:]/g, '').trim();
    }

    // Determine error message for a specific invalid state
    function getValidationErrorMessage(input) {
        const label = getFieldLabel(input);
        const type = (input.getAttribute('type') || input.tagName.toLowerCase()).toLowerCase();
        const validity = input.validity || {};
        const val = input.value !== undefined ? input.value.trim() : '';

        // Custom check: Confirm Password match
        if (input.name === 'confirm_password' || input.id === 'confirm_password' || input.dataset.matchPassword) {
            const form = input.form || input.closest('form');
            if (form) {
                const passField = form.querySelector('input[name="password"], input[id="password"]');
                if (passField && passField.value !== input.value) {
                    return 'Passwords do not match.';
                }
            }
        }

        // Custom check for product description summernote
        if (input.id === 'product_description' && typeof $ !== 'undefined' && $('#product_description').summernote) {
            if ($('#product_description').summernote('isEmpty')) {
                return 'Please enter the product description.';
            }
        }

        // Check if value is missing (required field left empty)
        if (validity.valueMissing || (input.required && val === '')) {
            if (input.tagName.toLowerCase() === 'select') {
                return 'Please choose ' + (label !== 'this field' ? label : 'an option') + '.';
            }
            if (type === 'file') {
                return 'Please select a file for ' + label + '.';
            }
            if (type === 'checkbox') {
                return 'Please check this box to continue.';
            }
            if (type === 'radio') {
                return 'Please select an option for ' + label + '.';
            }
            return 'Please enter ' + (label !== 'this field' ? label : 'this field') + '.';
        }

        // Type mismatch (email / url)
        if (validity.typeMismatch || (type === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val))) {
            if (type === 'email') {
                return 'Please enter a valid email address (e.g. name@example.com).';
            }
            if (type === 'url') {
                return 'Please enter a valid web URL (e.g. https://example.com).';
            }
            return 'Please enter a valid ' + label + '.';
        }

        // Phone validation (if type="tel" or name contains phone)
        if ((type === 'tel' || /phone/i.test(input.name)) && val) {
            const digitsOnly = val.replace(/\D/g, '');
            if (digitsOnly.length < 8 || digitsOnly.length > 15) {
                return 'Please enter a valid phone number (8 to 15 digits).';
            }
        }

        // Too short (minlength)
        if (validity.tooShort || (input.getAttribute('minlength') && val.length < parseInt(input.getAttribute('minlength')))) {
            const min = input.getAttribute('minlength');
            return 'Must be at least ' + min + ' characters long (currently ' + val.length + ').';
        }

        // Number min/max
        if (validity.rangeUnderflow || (input.hasAttribute('min') && parseFloat(val) < parseFloat(input.getAttribute('min')))) {
            return 'Value must be at least ' + input.getAttribute('min') + '.';
        }
        if (validity.rangeOverflow || (input.hasAttribute('max') && parseFloat(val) > parseFloat(input.getAttribute('max')))) {
            return 'Value must not exceed ' + input.getAttribute('max') + '.';
        }
        if (validity.stepMismatch) {
            return 'Please enter a valid number increment.';
        }

        // Pattern mismatch
        if (validity.patternMismatch) {
            return input.getAttribute('title') || 'Please match the requested format.';
        }

        // Fallback browser validation message if available
        if (input.validationMessage) {
            return input.validationMessage;
        }

        return 'Please enter a valid ' + label + '.';
    }

    // Attach or update the error message directly below the input element
    function showFieldError(input, message) {
        if (!input) return;

        input.classList.add('zora-field-invalid');

        // Locate where the error message should be placed
        let targetParent = input;

        // 1. If inside an input group or password toggle wrapper
        const inputGroup = input.closest('.input-group');
        const pwWrap = !inputGroup ? input.closest('.password-field-wrap') : null;
        if (inputGroup) {
            targetParent = inputGroup;
            inputGroup.classList.add('zora-group-invalid');
        } else if (pwWrap) {
            targetParent = pwWrap;
        }

        // 2. If inside Bootstrap form-floating (so message sits outside floating label)
        const floating = input.closest('.form-floating');
        if (floating && !inputGroup) {
            targetParent = floating;
        }

        // 3. If Summernote WYSIWYG editor is present
        const parentContainer = input.closest('.mb-3, .mb-2, .mb-4, .form-group, .col-12, form');
        const summernoteEditor = parentContainer ? parentContainer.querySelector('.note-editor') : null;
        if (summernoteEditor && (input.id === 'product_description' || input.classList.contains('summernote'))) {
            targetParent = summernoteEditor;
            summernoteEditor.classList.add('zora-field-invalid');
        }

        // 4. If Tagify wrapper is present
        if (input.classList.contains('tagify') || (input.nextElementSibling && input.nextElementSibling.classList.contains('tagify'))) {
            const tagifyEl = input.classList.contains('tagify') ? input : input.nextElementSibling;
            if (tagifyEl && tagifyEl.classList.contains('tagify')) {
                targetParent = tagifyEl;
                tagifyEl.classList.add('zora-field-invalid');
            }
        }

        // 5. If inside a custom search wrapper or similar
        const searchWrap = input.closest('.product-search-box, .order-search-box');
        if (searchWrap) {
            targetParent = searchWrap;
        }

        // Find existing error message
        let errorEl = null;
        let sibling = targetParent.nextElementSibling;
        if (sibling && sibling.classList.contains('zora-field-error')) {
            errorEl = sibling;
        }

        if (!errorEl) {
            errorEl = document.createElement('div');
            errorEl.className = 'zora-field-error';
            targetParent.insertAdjacentElement('afterend', errorEl);
        }

        errorEl.innerHTML = '<i class="fas fa-exclamation-circle flex-shrink-0"></i> <span>' + escapeHtml(message) + '</span>';
        errorEl.style.display = 'flex';
    }

    // Clear error message from an input
    function clearFieldError(input) {
        if (!input) return;

        input.classList.remove('zora-field-invalid');

        const inputGroup = input.closest('.input-group');
        const pwWrap = !inputGroup ? input.closest('.password-field-wrap') : null;
        if (inputGroup) {
            inputGroup.classList.remove('zora-group-invalid');
        }

        let targetParent = inputGroup || pwWrap || input;

        const floating = input.closest('.form-floating');
        if (floating && !inputGroup) targetParent = floating;

        const parentContainer = input.closest('.mb-3, .mb-2, .mb-4, .form-group, .col-12, form');
        const summernoteEditor = parentContainer ? parentContainer.querySelector('.note-editor') : null;
        if (summernoteEditor) {
            summernoteEditor.classList.remove('zora-field-invalid');
            if (input.id === 'product_description' || input.classList.contains('summernote')) {
                targetParent = summernoteEditor;
            }
        }

        const tagifyEl = input.classList.contains('tagify') ? input : (input.nextElementSibling && input.nextElementSibling.classList.contains('tagify') ? input.nextElementSibling : null);
        if (tagifyEl) {
            tagifyEl.classList.remove('zora-field-invalid');
            targetParent = tagifyEl;
        }

        const searchWrap = input.closest('.product-search-box, .order-search-box');
        if (searchWrap) targetParent = searchWrap;

        let sibling = targetParent.nextElementSibling;
        if (sibling && sibling.classList.contains('zora-field-error')) {
            sibling.remove();
        }
    }

    function escapeHtml(str) {
        if (!str) return '';
        const d = document.createElement('div');
        d.textContent = str;
        return d.innerHTML;
    }

    // Validate a single input field
    function validateInput(input, showMessage = true) {
        if (!input || input.disabled || input.type === 'hidden' || input.dataset.noValidate !== undefined) {
            return true;
        }

        // Radio group validation
        if (input.type === 'radio' && input.name) {
            const form = input.form || input.closest('form') || document;
            const radios = form.querySelectorAll('input[type="radio"][name="' + CSS.escape(input.name) + '"]');
            const hasChecked = Array.from(radios).some(r => r.checked);
            if (input.required && !hasChecked) {
                if (showMessage) {
                    const lastRadio = radios[radios.length - 1];
                    showFieldError(lastRadio.closest('.form-check') || lastRadio, 'Please select one of the options.');
                }
                return false;
            } else {
                radios.forEach(r => clearFieldError(r.closest('.form-check') || r));
                return true;
            }
        }

        // Check validity
        let isValid = input.checkValidity ? input.checkValidity() : true;

        // Custom check: Confirm password match
        if (input.name === 'confirm_password' || input.id === 'confirm_password') {
            const form = input.form || input.closest('form');
            if (form) {
                const pass = form.querySelector('input[name="password"], input[id="password"]');
                if (pass && pass.value !== input.value) {
                    isValid = false;
                }
            }
        }

        // Custom check: Phone digits
        if ((input.type === 'tel' || /phone/i.test(input.name)) && input.value.trim()) {
            const digits = input.value.replace(/\D/g, '');
            if (digits.length < 8 || digits.length > 15) {
                isValid = false;
            }
        }

        if (!isValid) {
            if (showMessage) {
                const msg = getValidationErrorMessage(input);
                showFieldError(input, msg);
            }
            return false;
        } else {
            clearFieldError(input);
            return true;
        }
    }

    // Validate entire form
    function validateForm(form) {
        if (!form) return true;

        const inputs = form.querySelectorAll('input, select, textarea');
        let isFormValid = true;
        let firstInvalidInput = null;

        inputs.forEach(input => {
            const valid = validateInput(input, true);
            if (!valid) {
                isFormValid = false;
                if (!firstInvalidInput) {
                    firstInvalidInput = input;
                }
            }
        });

        if (!isFormValid && firstInvalidInput) {
            // If field is in an inactive tab/panel, switch to it
            const tabPane = firstInvalidInput.closest('.tab-pane, .modal-tab-panel');
            if (tabPane && !tabPane.classList.contains('active')) {
                const tabId = tabPane.id;
                const tabBtn = document.querySelector('[data-bs-target="#' + tabId + '"], [href="#' + tabId + '"], button[onclick*="' + tabId + '"]');
                if (tabBtn) tabBtn.click();
            }

            // Scroll into view & focus
            setTimeout(() => {
                try {
                    firstInvalidInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    firstInvalidInput.focus({ preventScroll: true });
                } catch(e) {
                    firstInvalidInput.focus();
                }
            }, 80);
        }

        return isFormValid;
    }

    // Real-time listeners for instant error resolution as the user types
    document.addEventListener('input', function(e) {
        const target = e.target;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
            if (target.classList.contains('zora-field-invalid')) {
                validateInput(target, true);
            }
        }
    }, true);

    document.addEventListener('change', function(e) {
        const target = e.target;
        if (target && (target.tagName === 'SELECT' || target.type === 'checkbox' || target.type === 'radio' || target.type === 'file')) {
            validateInput(target, true);
        }
    }, true);

    // Suppress browser default native validation tooltips everywhere
    document.addEventListener('invalid', function(e) {
        e.preventDefault();
        validateInput(e.target, true);
    }, true);

    // Global form submission interceptor
    document.addEventListener('submit', function(e) {
        const form = e.target;
        if (!form || form.tagName !== 'FORM') return;

        // Skip search-only forms or forms explicitly asking to skip
        if (form.dataset.noValidate !== undefined || form.classList.contains('no-validate') || form.id === 'orderSearchForm') {
            return;
        }

        const isValid = validateForm(form);
        if (!isValid) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);

    // Disable browser native bubble on all forms
    function initForms() {
        document.querySelectorAll('form').forEach(form => {
            if (!form.hasAttribute('data-native-validate')) {
                form.setAttribute('novalidate', 'novalidate');
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initForms);
    } else {
        initForms();
    }

    // Dynamic observer for forms loaded via AJAX or modals
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(m) {
            m.addedNodes.forEach(function(node) {
                if (node.nodeType === 1) {
                    if (node.tagName === 'FORM') {
                        node.setAttribute('novalidate', 'novalidate');
                    } else if (node.querySelectorAll) {
                        node.querySelectorAll('form').forEach(f => f.setAttribute('novalidate', 'novalidate'));
                    }
                }
            });
        });
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });

    // Expose global API
    window.ZoraValidator = {
        validateForm: validateForm,
        validateInput: validateInput,
        showFieldError: showFieldError,
        clearFieldError: clearFieldError,
        getFieldLabel: getFieldLabel
    };
})();
