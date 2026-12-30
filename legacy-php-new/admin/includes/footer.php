    </div> <!-- .admin-main -->
</div> <!-- .admin-layout -->

<script>
(function () {
    document.querySelectorAll('.admin-feedback').forEach(function (feedback) {
        const success = feedback.dataset.feedbackType === 'success';
        Swal.fire({
            icon: success ? 'success' : 'error',
            title: success ? 'Completed' : 'Action could not be completed',
            text: feedback.dataset.feedbackMessage || (success ? 'The action was completed successfully.' : 'Please review the information and try again.'),
            timer: success ? 3200 : undefined,
            timerProgressBar: success,
            showConfirmButton: !success,
            confirmButtonText: 'Got it',
            customClass: { popup: 'zora-swal-popup', title: 'zora-swal-title', htmlContainer: 'zora-swal-html', confirmButton: 'zora-swal-confirm-btn' }
        });
    });
})();
</script>
<script>
document.addEventListener("DOMContentLoaded", function() {
    document.querySelectorAll('.edit-media-column, #addProductForm > .row > .col-lg-7').forEach(function(column) {
        const status = column.querySelector('.product-side-card:last-child');
        if (!status || !/Visibility & Status/i.test(status.textContent)) return;
        const imageCards = Array.from(column.querySelectorAll(':scope > .admin-card:not(.product-side-card)'));
        const lastImage = imageCards[imageCards.length - 1];
        if (lastImage) lastImage.after(status);
    });
    document.querySelectorAll('#addProductForm, #editProductForm').forEach(function(form) {
        const details = form.querySelector('.col-lg-5, .edit-details-column');
        const variationTitle = Array.from(form.querySelectorAll('h4')).find(function(title) {
            return /Product Variations/i.test(title.textContent);
        });
        const variationCard = variationTitle ? variationTitle.closest('.admin-card') : null;
        if (details && variationCard) details.append(variationCard);
    });
    document.querySelectorAll('#addProductForm .variant-card, #editProductForm .variant-card').forEach(function(card) {
        const row = card.querySelector('.variant-row');
        if (!row || card.querySelector('.admin-add-size-row')) return;
        const addSizeWrap = document.createElement('div');
        addSizeWrap.className = 'admin-add-size-row';
        addSizeWrap.innerHTML = '<button type="button" class="admin-add-size-btn"><span class="admin-add-size-icon">+</span><strong>Add size</strong></button>';
        row.after(addSizeWrap);
        const imageArea = row.querySelector(':scope > div:first-child');
        if (imageArea) {
            imageArea.classList.add('variant-color-image-area');
            imageArea.remove();
            addSizeWrap.after(imageArea);
        }
        addSizeWrap.querySelector('button').addEventListener('click', function() {
            const clone = row.cloneNode(true);
            const inputs = clone.querySelectorAll('input');
            let maxIndex = -1;
            card.querySelectorAll('input[name]').forEach(function(input) {
                const match = input.name.match(/\[(\d+)\]/);
                if (match) maxIndex = Math.max(maxIndex, Number(match[1]));
            });
            const nextIndex = maxIndex + 1;
            inputs.forEach(function(input) {
                input.name = input.name.replace(/\[\d+\]/, '[' + nextIndex + ']');
                if (input.type === 'file') input.value = '';
                if (input.name.includes('variant_color')) {
                    const original = row.querySelector('input[name*="variant_color"]');
                    input.value = original ? original.value : '';
                    input.type = 'hidden';
                }
            });
            const picture = clone.querySelector(':scope > div:first-child');
            if (picture) picture.style.display = 'none';
            clone.querySelectorAll('input:not([type="hidden"])').forEach(function(input) { input.value = ''; });
            row.parentNode.insertBefore(clone, addSizeWrap);
        });
    });
    document.querySelectorAll('.edit-product-layout .drop-zone, #addProductForm .drop-zone').forEach(function(zone) {
        zone.style.minHeight = '145px';
        zone.style.height = '145px';
    });
    document.querySelectorAll('.admin-table').forEach(function(table) {
        if (!table.parentElement.classList.contains('table-responsive') && !table.parentElement.classList.contains('table-page-flow')) {
            var needCard = !table.closest('.admin-card');
            var wrapper = document.createElement('div');
            wrapper.className = 'table-responsive border-0';
            
            if (needCard) {
                var card = document.createElement('div');
                card.className = 'admin-card mb-4';
                table.parentNode.insertBefore(card, table);
                card.appendChild(wrapper);
            } else {
                table.parentNode.insertBefore(wrapper, table);
            }
            wrapper.appendChild(table);
            table.classList.add('mb-0'); // Remove bottom margin when in a card
        }
    });
});
</script>
<script>
function toggleDarkMode() {
    const html = document.documentElement;
    const isDark = html.getAttribute('data-theme') === 'dark';
    const newTheme = isDark ? 'light' : 'dark';
    
    html.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // Update icons
    const icons = document.querySelectorAll('.darkModeIcon');
    icons.forEach(icon => {
        icon.className = newTheme === 'dark' ? 'fas fa-sun darkModeIcon' : 'fas fa-moon darkModeIcon';
    });
}

// Set initial icon state
document.addEventListener('DOMContentLoaded', () => {
    // Check local storage first
    if (localStorage.getItem('theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const icons = document.querySelectorAll('.darkModeIcon');
    icons.forEach(icon => {
        icon.className = isDark ? 'fas fa-sun darkModeIcon' : 'fas fa-moon darkModeIcon';
    });
});
</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/js/bootstrap.bundle.min.js"></script>
<script src="../assets/validation.js?v=<?= time() ?>"></script>

<script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
<link href="https://cdn.jsdelivr.net/npm/summernote@0.8.18/dist/summernote-lite.min.css" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/summernote@0.8.18/dist/summernote-lite.min.js"></script>
<script>
$(document).ready(function() {
    if ($('#product_description').length > 0) {
        $('#product_description').summernote({
            height: 200,
            toolbar: [
                ['style', ['bold', 'italic', 'underline', 'clear']],
                ['font', ['strikethrough', 'superscript', 'subscript']],
                ['para', ['ul', 'ol', 'paragraph']],
                ['view', ['codeview', 'help']]
            ]
        });
    }
});
</script>
<script>
// Bulk Selection & Action Handler
document.addEventListener("DOMContentLoaded", function() {
    document.querySelectorAll('.select-all-checkbox').forEach(function(selectAll) {
        const table = selectAll.closest('table');
        if (!table) return;

        const getRowCheckboxes = () => Array.from(table.querySelectorAll('tbody input.row-checkbox:not(:disabled)')).filter(cb => {
            const row = cb.closest('tr');
            return row && row.style.display !== 'none';
        });

        selectAll.addEventListener('change', function() {
            const checked = this.checked;
            getRowCheckboxes().forEach(function(cb) {
                cb.checked = checked;
                const tr = cb.closest('tr');
                if (tr) tr.classList.toggle('table-active', checked);
            });
            updateBulkBar(table);
        });

        table.addEventListener('change', function(e) {
            if (e.target && e.target.classList.contains('row-checkbox')) {
                const tr = e.target.closest('tr');
                if (tr) tr.classList.toggle('table-active', e.target.checked);

                const cbs = getRowCheckboxes();
                const checkedCount = Array.from(cbs).filter(cb => cb.checked).length;
                selectAll.checked = (cbs.length > 0 && checkedCount === cbs.length);
                selectAll.indeterminate = (checkedCount > 0 && checkedCount < cbs.length);
                updateBulkBar(table);
            }
        });
    });
});

function updateBulkBar(table) {
    const selector = table.getAttribute('data-bulk-bar') || '.bulk-action-bar';
    const bulkBar = document.querySelector(selector);
    if (!bulkBar) return;

    const checked = Array.from(table.querySelectorAll('tbody input.row-checkbox:checked')).filter(cb => {
        const row = cb.closest('tr');
        return row && row.style.display !== 'none';
    });
    const count = checked.length;

    const countSpans = bulkBar.querySelectorAll('.count-selected');
    countSpans.forEach(span => {
        span.textContent = count + (count === 1 ? ' item selected' : ' items selected');
    });

    if (count > 0) {
        bulkBar.classList.remove('d-none');
        bulkBar.classList.add('d-flex');
    } else {
        bulkBar.classList.add('d-none');
        bulkBar.classList.remove('d-flex');
    }
}

function submitBulkAction(actionName, confirmMsg, formAction = 'actions.php') {
    const checked = Array.from(document.querySelectorAll('input.row-checkbox:checked')).filter(cb => {
        const row = cb.closest('tr');
        return row && row.style.display !== 'none';
    });
    if (checked.length === 0) {
        Swal.fire({
            icon: 'info',
            title: 'No items selected',
            text: 'Please select at least one row using the checkboxes.'
        });
        return;
    }

    Swal.fire({
        title: 'Are you sure?',
        text: confirmMsg || `Are you sure you want to perform this action on ${checked.length} selected item(s)?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Yes, proceed',
        cancelButtonText: 'Cancel'
    }).then((result) => {
        if (result.isConfirmed) {
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = formAction;

            const actionInput = document.createElement('input');
            actionInput.type = 'hidden';
            actionInput.name = 'action';
            actionInput.value = actionName;
            form.appendChild(actionInput);

            checked.forEach(cb => {
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = 'selected_ids[]';
                input.value = cb.value;
                form.appendChild(input);
            });

            document.body.appendChild(form);
            form.submit();
        }
    });
}
</script>
<script>
// Keep admin Kigali clock badges ticking in sync with server time
(function() {
    const serverInitMs = <?= time() * 1000 ?>;
    const clientInitMs = Date.now();
    function updateKigaliClocks() {
        const els = document.querySelectorAll('.zora-kigali-clock');
        if (!els.length) return;
        const now = new Date(serverInitMs + (Date.now() - clientInitMs));
        const formatted = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Africa/Kigali',
            month: 'short',
            day: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }).format(now);
        els.forEach(function(el) { el.textContent = formatted; });
    }
    document.addEventListener('DOMContentLoaded', function() {
        if (document.querySelector('.zora-kigali-clock')) {
            updateKigaliClocks();
            setInterval(updateKigaliClocks, 1000);
        }
    });
})();
</script>
<script>
// Position admin table action dropdowns on the left side of the button with viewport-safe fixed placement
(function() {
    function setupTableDropdown(toggle) {
        if (!toggle || typeof bootstrap === 'undefined' || !bootstrap.Dropdown) return;
        const parent = toggle.closest('.dropdown');
        if (parent) {
            parent.classList.add('dropstart');
        }
        if (toggle.getAttribute('data-bs-boundary') === 'viewport') {
            toggle.removeAttribute('data-bs-boundary');
        }
        if (toggle.dataset.zoraFixedDropdown === '1') return;

        toggle.dataset.zoraFixedDropdown = '1';
        const existing = bootstrap.Dropdown.getInstance(toggle);
        if (existing) existing.dispose();

        new bootstrap.Dropdown(toggle, {
            boundary: 'clippingParents',
            popperConfig: function(defaultBsPopperConfig) {
                const modifiers = (defaultBsPopperConfig.modifiers || []).map(function(mod) {
                    if (mod && mod.name === 'preventOverflow') {
                        return Object.assign({}, mod, {
                            options: Object.assign({}, mod.options || {}, {
                                boundary: 'clippingParents',
                                rootBoundary: 'viewport',
                                padding: 8
                            })
                        });
                    }
                    return mod;
                });
                return Object.assign({}, defaultBsPopperConfig, {
                    placement: 'left-start',
                    strategy: 'fixed',
                    modifiers: modifiers
                });
            }
        });
    }

    function positionMenuLeft(toggle) {
        const parent = toggle.closest('.dropdown');
        if (!parent) return;
        const menu = parent.querySelector('.dropdown-menu');
        if (!menu || !menu.classList.contains('show')) return;

        const card = toggle.closest('.admin-card, .trash-section-card');
        const resp = toggle.closest('.table-responsive');
        if (card) card.classList.add('zora-dropdown-open');
        if (resp) resp.classList.add('zora-dropdown-open');

        const btnRect = toggle.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const left = Math.max(8, btnRect.left - menuRect.width - 6);
        const top = Math.max(8, Math.min(btnRect.top, window.innerHeight - menuRect.height - 8));

        menu.style.position = 'fixed';
        menu.style.top = top + 'px';
        menu.style.left = left + 'px';
        menu.style.right = 'auto';
        menu.style.bottom = 'auto';
        menu.style.transform = 'none';
        menu.style.margin = '0';
        menu.style.zIndex = '1090';
    }

    function handleInteraction(e) {
        const toggle = e.target && e.target.closest ? e.target.closest('.admin-table [data-bs-toggle="dropdown"], .zora-payments-table [data-bs-toggle="dropdown"], .zora-report-table [data-bs-toggle="dropdown"], .trash-table [data-bs-toggle="dropdown"]') : null;
        if (!toggle) return;
        setupTableDropdown(toggle);
    }

    document.addEventListener('pointerdown', handleInteraction, true);
    document.addEventListener('click', handleInteraction, true);
    document.addEventListener('keydown', handleInteraction, true);

    document.addEventListener('shown.bs.dropdown', function(e) {
        const toggle = e.target && e.target.matches && e.target.matches('.admin-table [data-bs-toggle="dropdown"], .zora-payments-table [data-bs-toggle="dropdown"], .zora-report-table [data-bs-toggle="dropdown"], .trash-table [data-bs-toggle="dropdown"]')
            ? e.target
            : (e.target && e.target.querySelector ? e.target.querySelector('.btn-action-dots[data-bs-toggle="dropdown"]') : null);
        if (!toggle || !toggle.closest('.admin-table, .zora-payments-table, .zora-report-table, .trash-table')) return;
        positionMenuLeft(toggle);
        requestAnimationFrame(function() { positionMenuLeft(toggle); });
    });

    document.addEventListener('hidden.bs.dropdown', function(e) {
        const toggle = e.target;
        const card = toggle && toggle.closest ? toggle.closest('.admin-card, .trash-section-card') : null;
        const resp = toggle && toggle.closest ? toggle.closest('.table-responsive') : null;
        if (card) card.classList.remove('zora-dropdown-open');
        if (resp) resp.classList.remove('zora-dropdown-open');
    });
})();
</script>
<script>
(function () {
    function enhanceSelect(select) {
        if (!select || select.multiple || select.classList.contains('admin-custom-native') || select.closest('.admin-custom-select') || select.closest('.product-custom-select')) return;
        const wrapper = document.createElement('div');
        wrapper.className = 'admin-custom-select';
        wrapper.dataset.zoraSelectOwner = 'select-' + Math.random().toString(36).slice(2);
        select.parentNode.insertBefore(wrapper, select);
        wrapper.appendChild(select);
        select.classList.add('admin-custom-native');
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'admin-custom-select-button';
        const menu = document.createElement('div'); menu.className = 'admin-custom-select-menu';
        menu.dataset.zoraSelectOwner = wrapper.dataset.zoraSelectOwner;
        wrapper.append(button, menu);

        const closeMenu = function () {
            wrapper.classList.remove('is-open');
            menu.style.display = '';
            menu.style.position = '';
            menu.style.left = '';
            menu.style.top = '';
            menu.style.bottom = '';
            menu.style.right = '';
            menu.style.width = '';
            menu.style.maxHeight = '';
            if (menu.parentNode === document.body) wrapper.appendChild(menu);
        };
        const positionMenu = function () {
            const rect = button.getBoundingClientRect();
            if (!rect) return;
            document.body.appendChild(menu);
            menu.style.display = 'block';
            menu.style.position = 'fixed';
            menu.style.left = '0';
            menu.style.top = '0';
            menu.style.bottom = 'auto';
            menu.style.right = 'auto';
            menu.style.width = rect.width + 'px';
            menu.style.maxHeight = '260px';

            const estimatedHeight = Math.min(menu.scrollHeight || 260, 260);
            const viewportWidth = window.innerWidth;
            let left = rect.left;
            if (left + rect.width > viewportWidth - 8) left = viewportWidth - rect.width - 8;
            if (left < 8) left = 8;

            let top = rect.top - estimatedHeight - 5;
            if (top < 8) top = rect.bottom + 5;
            if (top + estimatedHeight > window.innerHeight - 8) {
                top = Math.max(8, window.innerHeight - estimatedHeight - 8);
            }
            menu.style.left = left + 'px';
            menu.style.top = top + 'px';
            menu.style.zIndex = '100000';
        };
        const sync = function () {
            button.textContent = select.options[select.selectedIndex]?.textContent.trim() || 'Select an option';
            menu.querySelectorAll('.admin-custom-select-option').forEach(item => item.classList.toggle('is-selected', item.dataset.value === select.value));
        };
        Array.from(select.options).forEach(option => {
            const item = document.createElement('button'); item.type = 'button'; item.className = 'admin-custom-select-option'; item.dataset.value = option.value; item.textContent = option.textContent.trim();
            item.addEventListener('click', function () { select.value = option.value; select.dispatchEvent(new Event('change', { bubbles: true })); sync(); closeMenu(); });
            menu.appendChild(item);
        });
        button.addEventListener('click', function () {
            document.querySelectorAll('.admin-custom-select.is-open').forEach(function (item) {
                if (item !== wrapper) item.classList.remove('is-open');
            });
            document.querySelectorAll('body > .admin-custom-select-menu').forEach(function (openMenu) {
                if (openMenu === menu) return;
                const owner = openMenu.dataset.zoraSelectOwner;
                const openWrapper = owner ? document.querySelector('[data-zora-select-owner="' + owner + '"]') : null;
                openMenu.style.display = '';
                openMenu.style.position = '';
                openMenu.style.left = '';
                openMenu.style.top = '';
                openMenu.style.bottom = '';
                openMenu.style.right = '';
                openMenu.style.width = '';
                openMenu.style.maxHeight = '';
                if (openWrapper) openWrapper.appendChild(openMenu);
            });
            if (wrapper.classList.toggle('is-open')) positionMenu();
            else closeMenu();
        });
        select.addEventListener('change', sync); sync();
    }
    document.querySelectorAll('.admin-main select').forEach(enhanceSelect);
    const selectObserver = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) { mutation.addedNodes.forEach(function (node) { if (node.nodeType === 1) { if (node.matches && node.matches('select')) enhanceSelect(node); node.querySelectorAll?.('select').forEach(enhanceSelect); } }); });
    });
    selectObserver.observe(document.querySelector('.admin-main') || document.body, { childList: true, subtree: true });
    document.addEventListener('click', function (event) {
        if (event.target.closest('.admin-custom-select')) return;
        document.querySelectorAll('.admin-custom-select.is-open').forEach(function (item) { item.classList.remove('is-open'); });
        document.querySelectorAll('body > .admin-custom-select-menu').forEach(function (menu) {
            const owner = menu.dataset.zoraSelectOwner;
            const wrapper = owner ? document.querySelector('[data-zora-select-owner="' + owner + '"]') : null;
            menu.style.display = '';
            menu.style.position = '';
            menu.style.left = '';
            menu.style.top = '';
            menu.style.bottom = '';
            menu.style.right = '';
            menu.style.width = '';
            menu.style.maxHeight = '';
            if (wrapper) wrapper.appendChild(menu);
        });
    });
})();
</script>
<script>
(function () {
    function setupTablePagination(table) {
        if (table.dataset.paginationReady === '1') return;
        const body = table.tBodies[0];
        if (!body) return;
        const rows = Array.from(body.rows).filter(row => !row.querySelector('[colspan]'));
        if (rows.length <= 12) return;
        table.dataset.paginationReady = '1';
        let page = 1;
        let perPage = 12;
        const controls = document.createElement('div');
        controls.className = 'admin-table-pagination d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-2';
        controls.innerHTML = '<div class="small text-muted pagination-summary"></div><div class="d-flex align-items-center gap-2 flex-wrap"><label class="small text-muted mb-0">Rows per page</label><select class="pagination-size form-select form-select-sm"><option value="12">12</option><option value="24">24</option><option value="50">50</option><option value="100">100</option></select><div class="pagination-pages d-flex gap-1"></div><label class="pagination-go-label small text-muted mb-0">Go to</label><input class="pagination-go-input form-control form-control-sm" type="number" min="1"><button type="button" class="pagination-go-button btn btn-sm">Go</button></div>';
        table.parentNode.parentNode.appendChild(controls);
        const summary = controls.querySelector('.pagination-summary');
        const size = controls.querySelector('.pagination-size');
        const pages = controls.querySelector('.pagination-pages');
        const goInput = controls.querySelector('.pagination-go-input');
        const goButton = controls.querySelector('.pagination-go-button');
        function render() {
            const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
            page = Math.min(page, totalPages);
            rows.forEach((row, index) => { row.style.display = index >= (page - 1) * perPage && index < page * perPage ? '' : 'none'; });
            const from = (page - 1) * perPage + 1;
            const to = Math.min(page * perPage, rows.length);
            summary.textContent = `Showing ${from}-${to} of ${rows.length}`;
            pages.innerHTML = '';
            const firstButton = document.createElement('button');
            firstButton.type = 'button'; firstButton.className = 'btn btn-sm pagination-arrow'; firstButton.textContent = '«';
            firstButton.setAttribute('aria-label', 'First page'); firstButton.disabled = page === 1;
            firstButton.addEventListener('click', () => { page = 1; render(); }); pages.appendChild(firstButton);
            const previousButton = document.createElement('button');
            previousButton.type = 'button';
            previousButton.className = 'btn btn-sm pagination-arrow';
            previousButton.textContent = '<';
            previousButton.setAttribute('aria-label', 'Previous page');
            previousButton.disabled = page === 1;
            previousButton.addEventListener('click', () => { if (page > 1) { page--; render(); } });
            pages.appendChild(previousButton);
            const visiblePages = new Set([1, totalPages, page - 1, page, page + 1].filter(index => index > 0 && index <= totalPages));
            let previous = 0;
            Array.from(visiblePages).sort((a, b) => a - b).forEach(function (index) {
                if (previous && index - previous > 1) { const dots = document.createElement('span'); dots.className = 'pagination-dots'; dots.textContent = '…'; pages.appendChild(dots); }
                const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn-sm ' + (index === page ? 'btn-primary' : 'btn-light'); button.textContent = index;
                button.addEventListener('click', () => { page = index; render(); }); pages.appendChild(button); previous = index;
            });
            const nextButton = document.createElement('button');
            nextButton.type = 'button';
            nextButton.className = 'btn btn-sm pagination-arrow';
            nextButton.textContent = '>';
            nextButton.setAttribute('aria-label', 'Next page');
            nextButton.disabled = page === totalPages;
            nextButton.addEventListener('click', () => { if (page < totalPages) { page++; render(); } });
            pages.appendChild(nextButton);
            const lastButton = document.createElement('button');
            lastButton.type = 'button'; lastButton.className = 'btn btn-sm pagination-arrow'; lastButton.textContent = '»';
            lastButton.setAttribute('aria-label', 'Last page'); lastButton.disabled = page === totalPages;
            lastButton.addEventListener('click', () => { page = totalPages; render(); }); pages.appendChild(lastButton);
            goInput.max = totalPages; goInput.value = page;
        }
        size.addEventListener('change', () => { perPage = Number(size.value); page = 1; render(); });
        goButton.addEventListener('click', () => { const target = Number(goInput.value); if (target >= 1) { page = target; render(); } });
        goInput.addEventListener('keydown', event => { if (event.key === 'Enter') goButton.click(); });
        render();
    }
    document.querySelectorAll('.admin-table').forEach(setupTablePagination);
})();
</script>
<script>
// Password visibility eye toggle for all admin password fields
(function() {
    function attachPasswordToggle(input) {
        if (!input || input.dataset.pwToggleReady === '1') return;
        if (input.closest('.password-field-wrap') || input.closest('.input-group')) return;
        input.dataset.pwToggleReady = '1';

        const wrap = document.createElement('div');
        wrap.className = 'password-field-wrap';
        Array.from(input.classList).forEach(function(cls) {
            if (/^(m|mb|mt|my)-[0-5]$/.test(cls)) {
                wrap.classList.add(cls);
                input.classList.remove(cls);
            }
        });

        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'password-toggle-btn';
        btn.setAttribute('aria-label', 'Show password');
        btn.setAttribute('aria-pressed', 'false');
        btn.title = 'Show password';
        btn.innerHTML = '<i class="fas fa-eye" aria-hidden="true"></i>';

        btn.addEventListener('click', function() {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.setAttribute('aria-pressed', show ? 'true' : 'false');
            btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            btn.title = show ? 'Hide password' : 'Show password';
            btn.innerHTML = show
                ? '<i class="fas fa-eye-slash" aria-hidden="true"></i>'
                : '<i class="fas fa-eye" aria-hidden="true"></i>';
            input.focus({ preventScroll: true });
        });

        wrap.appendChild(btn);
    }

    function initPasswordToggles() {
        document.querySelectorAll('input[type="password"]').forEach(attachPasswordToggle);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPasswordToggles);
    } else {
        initPasswordToggles();
    }
})();
</script>
<script>
// Live Christmas hat auto-off watcher on Admin pages
(function() {
    const serverNowOffsetMs = (<?= time() * 1000 ?>) - Date.now();
    let dbSynced = false;

    function checkChristmasHatExpiryAdmin() {
        const hatEls = document.querySelectorAll('[data-christmas-hat-expiry-ms]');
        const holHeroEls = document.querySelectorAll('[data-holiday-hero-expiry-ms]');
        const holFooterEls = document.querySelectorAll('[data-holiday-footer-expiry-ms]');
        if (!hatEls.length && !holHeroEls.length && !holFooterEls.length) return false;

        const nowMs = Date.now() + serverNowOffsetMs;
        let expiredNow = false;

        hatEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-christmas-hat-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                if (el.tagName === 'LINK' && el.hasAttribute('data-normal-href')) {
                    el.setAttribute('href', el.getAttribute('data-normal-href'));
                    el.removeAttribute('data-christmas-hat-expiry-ms');
                } else if (el.id === 'adminLogoHatPreview') {
                    el.style.display = 'none';
                    el.removeAttribute('data-christmas-hat-expiry-ms');
                } else {
                    el.remove();
                }
                expiredNow = true;
            }
        });

        holHeroEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-holiday-hero-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.removeAttribute('data-holiday-hero-expiry-ms');
                expiredNow = true;
            }
        });

        holFooterEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-holiday-footer-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.removeAttribute('data-holiday-footer-expiry-ms');
                expiredNow = true;
            }
        });

        if (expiredNow) {
            if (typeof window.zoraSetChristmasHatState === 'function') {
                window.zoraSetChristmasHatState('0', true);
            }
            if (typeof window.zoraSetHolidayHeaderState === 'function') {
                window.zoraSetHolidayHeaderState('0', true);
            }
            if (typeof window.zoraSetHolidayHeroState === 'function') {
                window.zoraSetHolidayHeroState('0', true);
            }
            if (typeof window.zoraSetHolidayFooterState === 'function') {
                window.zoraSetHolidayFooterState('0', true);
            }
            if (!dbSynced) {
                dbSynced = true;
                fetch(window.location.href, { cache: 'no-store' }).catch(function() {});
            }
        }
        return true;
    }

    document.addEventListener('DOMContentLoaded', function() {
        if (checkChristmasHatExpiryAdmin()) {
            setInterval(checkChristmasHatExpiryAdmin, 1000);
        }
    });
})();
</script>
</body>
</html>
