<?php
/**
 * Shared Color-Grouped Product Variations Builder (used by add_product.php and edit_product.php)
 *
 * Expected variables before including:
 * - $pv_mode ('add' | 'edit')
 * - $pv_product_id (int)
 * - $pv_initial_groups (array of ['key' => string, 'color' => string, 'main_image' => string, 'extra_images' => array, 'rows' => array])
 */
$pv_mode = $pv_mode ?? 'add';
$pv_product_id = (int)($pv_product_id ?? 0);
$pv_initial_groups = is_array($pv_initial_groups ?? null) ? $pv_initial_groups : [];
?>
<div class="admin-card p-4 mt-4">
    <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
            <h4 class="mb-1"><i class="fas fa-layer-group me-2 text-accent"></i>Product Variations</h4>
            <p class="text-muted small mb-0">Set a color, size, stock, price, and image for every option. Color is required. Recommended option photo size: 600 &times; 600 px square.</p>
        </div>
    </div>

    <!-- Duplicate Warning Alert Box -->
    <div id="duplicateWarningBox" class="alert alert-danger align-items-center gap-2 mb-3" style="display: none; border-radius: 8px;">
        <i class="fas fa-exclamation-triangle fs-5 text-danger flex-shrink-0"></i>
        <div>
            <strong id="duplicateWarningTitle">Duplicate Detected: </strong>
            <span id="duplicateWarningText"></span>
        </div>
    </div>

    <div id="variantsContainer"></div>

    <div id="noVariantsNotice" class="text-center py-4 text-muted border rounded" style="background: var(--bg1); border-style: dashed !important; <?= !empty($pv_initial_groups) ? 'display:none;' : '' ?>">
        <i class="fas fa-box-open fs-2 mb-2 d-block text-muted"></i>
        No variations added. This product will be sold as a single standard item.
    </div>

    <hr class="color-variant-divider">
    <div class="d-flex justify-content-end">
        <button type="button" class="btn btn-add-color" id="addVariantBtn">
            <i class="fas fa-plus me-1"></i> Add color
        </button>
    </div>
</div>

<div id="deletedVariantsContainer"></div>

<script>
(function() {
    const PV_MODE = <?= json_encode($pv_mode) ?>;
    const PV_PRODUCT_ID = <?= (int)$pv_product_id ?>;
    const PV_INITIAL_GROUPS = <?= json_encode($pv_initial_groups, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;

    const variantsContainer = document.getElementById('variantsContainer');
    const noVariantsNotice = document.getElementById('noVariantsNotice');
    const addColorBtn = document.getElementById('addVariantBtn');
    const deletedContainer = document.getElementById('deletedVariantsContainer');

    let colorGroupCounter = 0;
    const colorFileTransfers = {};

    function esc(text) {
        if (text === null || text === undefined) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function renumberVariationCards() {
        if (!variantsContainer) return;
        const cards = variantsContainer.querySelectorAll('.color-variant-card');
        cards.forEach((card, i) => {
            const badge = card.querySelector('.color-variant-badge');
            if (badge) badge.textContent = 'VARIATION ' + (i + 1);
        });
        if (noVariantsNotice) {
            noVariantsNotice.style.display = cards.length === 0 ? 'block' : 'none';
        }
    }

    window.updateLiveTotalStock = function() {
        const baseInput = document.getElementById('baseStockInput');
        let total = parseInt(baseInput ? baseInput.value : 0, 10) || 0;
        document.querySelectorAll('#variantsContainer input[name^="color_row_stock["]').forEach(inp => {
            total += parseInt(inp.value, 10) || 0;
        });
        const badge = document.getElementById('liveTotalStockText');
        if (badge) badge.textContent = total;
    };

    window.updateBaseRequirements = function() {
        const hasCards = variantsContainer ? variantsContainer.querySelectorAll('.color-variant-card').length > 0 : false;
        const priceInput = document.getElementById('basePriceInput');
        const stockInput = document.getElementById('baseStockInput');
        if (priceInput) priceInput.required = !hasCards;
        if (stockInput) {
            stockInput.required = !hasCards;
            stockInput.disabled = hasCards;
            stockInput.title = hasCards ? 'Base stock is disabled while product variations exist.' : '';
            stockInput.closest('.form-group, .mb-3, .col, [class*="col-"]')?.classList.toggle('base-stock-disabled', hasCards);
        }
    };

    function markRowDeleted(rowId) {
        rowId = parseInt(rowId, 10) || 0;
        if (rowId <= 0 || !deletedContainer) return;
        const inp = document.createElement('input');
        inp.type = 'hidden';
        inp.name = 'delete_variants[]';
        inp.value = String(rowId);
        deletedContainer.appendChild(inp);
    }

    function markExtraPhotosDeleted(extraImgs) {
        if (!Array.isArray(extraImgs) || !deletedContainer) return;
        extraImgs.forEach(img => {
            const eid = parseInt(img.id || 0, 10);
            if (eid > 0) {
                const inp = document.createElement('input');
                inp.type = 'hidden';
                inp.name = 'delete_color_gallery_ids[]';
                inp.value = String(eid);
                deletedContainer.appendChild(inp);
            }
        });
    }

    function renderColorDropzoneThumbs(card, cKey, existingMain, existingExtras) {
        const thumbsEl = card.querySelector('.color-images-thumbs');
        const placeholderEl = card.querySelector('.color-images-placeholder');
        const titleEl = card.querySelector('.color-images-title');
        if (!thumbsEl) return;
        thumbsEl.innerHTML = '';

        let totalRendered = 0;

        // 1. Existing saved main photo (in edit mode)
        if (existingMain) {
            totalRendered++;
            const wrap = document.createElement('div');
            wrap.className = 'color-thumb-item';
            wrap.title = 'Current main photo for this color';
            wrap.innerHTML = `
                <img src="../uploads/${esc(existingMain)}" alt="Color photo">
                <span class="badge bg-primary position-absolute" style="bottom:-4px; left:2px; font-size:0.55rem; padding:1px 4px;">Main</span>
            `;
            thumbsEl.appendChild(wrap);
        }

        // 2. Existing extra photos (in edit mode)
        if (Array.isArray(existingExtras)) {
            existingExtras.forEach(ex => {
                if (!ex || !ex.image_path) return;
                totalRendered++;
                const wrap = document.createElement('div');
                wrap.className = 'color-thumb-item';
                wrap.id = 'gal_item_' + (ex.id || '');
                wrap.innerHTML = `
                    <img src="../uploads/${esc(ex.image_path)}" alt="Extra photo">
                    <button type="button" class="thumb-remove-btn" title="Delete this photo"><i class="fas fa-times"></i></button>
                `;
                const btn = wrap.querySelector('.thumb-remove-btn');
                btn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    ev.preventDefault();
                    if (typeof window.deleteGalleryPhoto === 'function' && ex.id) {
                        window.deleteGalleryPhoto(ex.id, PV_PRODUCT_ID, btn);
                    } else {
                        wrap.remove();
                    }
                    const idxInList = existingExtras.indexOf(ex);
                    if (idxInList !== -1) existingExtras.splice(idxInList, 1);
                });
                thumbsEl.appendChild(wrap);
            });
        }

        // 3. Newly uploaded files in DataTransfer
        const dt = colorFileTransfers[cKey];
        const files = dt ? Array.from(dt.files) : [];
        files.forEach((f, fIdx) => {
            totalRendered++;
            const wrap = document.createElement('div');
            wrap.className = 'color-thumb-item';
            const img = document.createElement('img');
            img.alt = f.name;
            const rmBtn = document.createElement('button');
            rmBtn.type = 'button';
            rmBtn.className = 'thumb-remove-btn';
            rmBtn.title = 'Remove selected image';
            rmBtn.innerHTML = '<i class="fas fa-times"></i>';
            rmBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                ev.preventDefault();
                const current = Array.from(colorFileTransfers[cKey].files);
                const nextDT = new DataTransfer();
                current.forEach((cf, ci) => {
                    if (ci !== fIdx) nextDT.items.add(cf);
                });
                colorFileTransfers[cKey] = nextDT;
                const fileInp = card.querySelector('.color-group-file-input');
                if (fileInp) fileInp.files = nextDT.files;
                renderColorDropzoneThumbs(card, cKey, existingMain, existingExtras);
                if (typeof window.saveProductDraft === 'function') window.saveProductDraft();
            });
            wrap.appendChild(img);
            wrap.appendChild(rmBtn);
            thumbsEl.appendChild(wrap);

            const reader = new FileReader();
            reader.onload = (e) => { img.src = e.target.result; };
            reader.readAsDataURL(f);
        });

        if (placeholderEl) {
            placeholderEl.style.display = totalRendered > 0 ? 'none' : 'inline-flex';
        }
        if (titleEl) {
            titleEl.textContent = files.length > 0
                ? `${files.length} new image${files.length === 1 ? '' : 's'} selected (click to add more)`
                : 'Add color images';
        }
    }

    function createSizeRow(card, cKey, rowData) {
        const listEl = card.querySelector('.color-sizes-list');
        if (!listEl) return;

        const rData = rowData || {};
        const rowId = parseInt(rData.id || 0, 10) || 0;
        const sizeVal = rData.size !== undefined ? rData.size : (rData.sizes || '');
        const stockVal = rData.stock !== undefined && rData.stock !== null ? rData.stock : '';
        const priceVal = rData.price !== undefined && rData.price !== null ? rData.price : '';

        const rowEl = document.createElement('div');
        rowEl.className = 'color-size-row';
        rowEl.dataset.rowId = String(rowId);

        rowEl.innerHTML = `
            <input type="hidden" name="color_row_id[${esc(cKey)}][]" value="${rowId}">
            <div>
                <label class="form-label mb-1">Size</label>
                <input type="text" name="color_row_size[${esc(cKey)}][]" class="form-control" value="${esc(sizeVal)}" placeholder="e.g. Small, 38">
            </div>
            <div>
                <label class="form-label mb-1">Quantity <span class="text-danger">*</span></label>
                <input type="number" name="color_row_stock[${esc(cKey)}][]" class="form-control" value="${esc(stockVal)}" placeholder="e.g. 10" min="0" required>
            </div>
            <div>
                <label class="form-label mb-1">Price (RWF) Optional</label>
                <input type="number" step="0.01" min="0" name="color_row_price[${esc(cKey)}][]" class="form-control" value="${esc(priceVal)}" placeholder="Uses product price if blank">
            </div>
            <div class="d-flex justify-content-end">
                <button type="button" class="color-size-remove-btn" title="Remove this size row">&times;</button>
            </div>
        `;

        const sizeInp = rowEl.querySelector(`input[name^="color_row_size"]`);
        const stockInp = rowEl.querySelector(`input[name^="color_row_stock"]`);
        const removeBtn = rowEl.querySelector('.color-size-remove-btn');

        if (sizeInp) {
            sizeInp.addEventListener('input', () => {
                sizeInp.classList.remove('border-danger', 'is-invalid', 'variant-input-duplicate');
                scheduleDuplicateCheck();
            });
        }
        if (stockInp) {
            stockInp.addEventListener('input', () => {
                stockInp.classList.remove('border-danger', 'is-invalid');
                updateLiveTotalStock();
                updateBaseRequirements();
            });
        }

        removeBtn.addEventListener('click', () => {
            const totalRows = listEl.querySelectorAll('.color-size-row').length;
            if (totalRows <= 1) {
                // Keep at least one size row in the card; clear its size/price if user clears it
                if (sizeInp) sizeInp.value = '';
                const priceInp = rowEl.querySelector(`input[name^="color_row_price"]`);
                if (priceInp) priceInp.value = '';
                if (stockInp) stockInp.focus();
                scheduleDuplicateCheck();
                if (typeof window.saveProductDraft === 'function') window.saveProductDraft();
                return;
            }
            const doRemove = () => {
                if (rowId > 0) markRowDeleted(rowId);
                rowEl.remove();
                updateLiveTotalStock();
                scheduleDuplicateCheck();
                updateBaseRequirements();
                if (typeof window.saveProductDraft === 'function') window.saveProductDraft();
            };
            if (rowId > 0 && typeof window.showConfirmModal === 'function') {
                window.showConfirmModal('Remove this size option? Changes apply when you save the product.').then(res => {
                    if (res.isConfirmed) doRemove();
                });
            } else {
                doRemove();
            }
        });

        listEl.appendChild(rowEl);
        updateLiveTotalStock();
        updateBaseRequirements();
    }

    window.addColorVariationCard = function(groupData) {
        if (!variantsContainer) return null;
        const gData = groupData || {};
        const cKey = gData.key || ((PV_MODE === 'edit' ? 'new_' : 'c_') + (colorGroupCounter++));
        colorFileTransfers[cKey] = new DataTransfer();

        const existingMain = gData.main_image || '';
        const existingExtras = Array.isArray(gData.extra_images) ? gData.extra_images.slice() : [];
        const rows = Array.isArray(gData.rows) && gData.rows.length > 0 ? gData.rows : [{ id: 0, size: '', stock: '', price: '' }];

        const card = document.createElement('div');
        card.className = 'color-variant-card';
        card.dataset.colorKey = cKey;

        card.innerHTML = `
            <input type="hidden" name="color_group_key[]" value="${esc(cKey)}">
            <div class="color-variant-card-header">
                <span class="color-variant-badge">VARIATION</span>
                <button type="button" class="color-variant-trash-btn" title="Remove this color variation">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
            <div>
                <label class="form-label mb-1">Color <span class="text-danger">*</span></label>
                <input type="text" name="color_group_name[${esc(cKey)}]" class="form-control" value="${esc(gData.color || '')}" placeholder="e.g. Navy" required>
            </div>
            <hr class="color-variant-divider">
            <div class="color-sizes-list"></div>
            <div class="admin-add-size-row">
                <button type="button" class="admin-add-size-btn">
                    <span class="admin-add-size-icon">+</span>
                    <span>Add size</span>
                </button>
            </div>
            <div class="color-images-dropzone" title="Click or drop images shared by all sizes in this color">
                <div class="color-images-left">
                    <div class="color-images-placeholder"><i class="far fa-image"></i></div>
                    <div class="color-images-thumbs"></div>
                    <div class="min-w-0">
                        <div class="fw-semibold color-images-title" style="font-size: 0.78rem; color: var(--text);">Add color images</div>
                        <div class="text-muted" style="font-size: 0.69rem;">One image set shared by all sizes in this color</div>
                    </div>
                </div>
                <span class="color-images-upload-icon"><i class="fas fa-upload"></i></span>
                <input type="file" name="color_group_images[${esc(cKey)}][]" class="color-group-file-input" accept="image/*" multiple style="display:none;">
            </div>
        `;

        variantsContainer.appendChild(card);

        rows.forEach(r => createSizeRow(card, cKey, r));
        renderColorDropzoneThumbs(card, cKey, existingMain, existingExtras);
        renumberVariationCards();
        updateLiveTotalStock();
        updateBaseRequirements();

        const colorInp = card.querySelector(`input[name^="color_group_name["]`);
        if (colorInp) {
            colorInp.addEventListener('input', () => {
                colorInp.classList.remove('border-danger', 'is-invalid', 'variant-input-duplicate');
                scheduleDuplicateCheck();
            });
        }

        // Add size button
        card.querySelector('.admin-add-size-btn').addEventListener('click', () => {
            createSizeRow(card, cKey, { id: 0, size: '', stock: '', price: '' });
            const allSizeInputs = card.querySelectorAll('.color-size-row input[name^="color_row_size"]');
            if (allSizeInputs.length > 0) allSizeInputs[allSizeInputs.length - 1].focus();
            if (typeof window.saveProductDraft === 'function') window.saveProductDraft();
        });

        // Remove whole color card
        card.querySelector('.color-variant-trash-btn').addEventListener('click', () => {
            const existingRowIds = Array.from(card.querySelectorAll('.color-size-row'))
                .map(r => parseInt(r.dataset.rowId || '0', 10))
                .filter(id => id > 0);
            const executeDeleteCard = () => {
                existingRowIds.forEach(markRowDeleted);
                markExtraPhotosDeleted(existingExtras);
                delete colorFileTransfers[cKey];
                card.remove();
                renumberVariationCards();
                updateLiveTotalStock();
                scheduleDuplicateCheck();
                updateBaseRequirements();
                if (typeof window.saveProductDraft === 'function') window.saveProductDraft();
            };
            if (existingRowIds.length > 0 && typeof window.showConfirmModal === 'function') {
                window.showConfirmModal('Remove this entire color variation and its sizes? Changes save when you update the product.').then(res => {
                    if (res.isConfirmed) executeDeleteCard();
                });
            } else {
                executeDeleteCard();
            }
        });

        // Color images dropzone (multi-file append + drag/drop)
        const dropEl = card.querySelector('.color-images-dropzone');
        const fileInp = card.querySelector('.color-group-file-input');

        function appendFiles(fileList) {
            const valid = Array.from(fileList || []).filter(f => f.type && f.type.startsWith('image/'));
            if (valid.length === 0) return;
            valid.forEach(f => colorFileTransfers[cKey].items.add(f));
            if (fileInp) fileInp.files = colorFileTransfers[cKey].files;
            renderColorDropzoneThumbs(card, cKey, existingMain, existingExtras);
        }

        dropEl.addEventListener('click', (e) => {
            if (e.target.closest('.thumb-remove-btn')) return;
            const picker = document.createElement('input');
            picker.type = 'file';
            picker.accept = 'image/*';
            picker.multiple = true;
            picker.style.display = 'none';
            document.body.appendChild(picker);
            picker.onchange = () => {
                if (picker.files && picker.files.length > 0) appendFiles(picker.files);
                setTimeout(() => picker.remove(), 800);
            };
            picker.click();
        });
        dropEl.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropEl.classList.add('dragover');
        });
        dropEl.addEventListener('dragleave', () => dropEl.classList.remove('dragover'));
        dropEl.addEventListener('drop', (e) => {
            e.preventDefault();
            dropEl.classList.remove('dragover');
            if (e.dataTransfer && e.dataTransfer.files) appendFiles(e.dataTransfer.files);
        });

        return card;
    };

    window.collectColorVariationGroups = function() {
        const groups = [];
        if (!variantsContainer) return groups;
        variantsContainer.querySelectorAll('.color-variant-card').forEach(card => {
            const cKey = card.dataset.colorKey;
            const colorInp = card.querySelector(`input[name^="color_group_name["]`);
            const colorVal = colorInp ? colorInp.value.trim() : '';
            const rows = [];
            card.querySelectorAll('.color-size-row').forEach(rowEl => {
                const rowId = parseInt(rowEl.dataset.rowId || '0', 10) || 0;
                const sizeInp = rowEl.querySelector(`input[name^="color_row_size["]`);
                const stockInp = rowEl.querySelector(`input[name^="color_row_stock["]`);
                const priceInp = rowEl.querySelector(`input[name^="color_row_price["]`);
                rows.push({
                    id: rowId,
                    size: sizeInp ? sizeInp.value.trim() : '',
                    stock: stockInp ? stockInp.value.trim() : '',
                    price: priceInp ? priceInp.value.trim() : '',
                    sizeEl: sizeInp,
                    stockEl: stockInp
                });
            });
            groups.push({
                key: cKey,
                color: colorVal,
                colorEl: colorInp,
                cardEl: card,
                rows: rows
            });
        });
        return groups;
    };

    window.restoreColorVariationGroups = function(groupsArr) {
        if (!variantsContainer || !Array.isArray(groupsArr)) return;
        variantsContainer.innerHTML = '';
        colorGroupCounter = 0;
        groupsArr.forEach(g => window.addColorVariationCard(g));
        renumberVariationCards();
        updateLiveTotalStock();
        updateBaseRequirements();
    };

    // Duplicate checker compatible with both color-level uniqueness and (color + size) uniqueness
    let duplicateCheckTimeout = null;
    window.performDuplicateCheck = async function() {
        const box = document.getElementById('duplicateWarningBox');
        const textEl = document.getElementById('duplicateWarningText');
        const submitBtn = document.getElementById(PV_MODE === 'edit' ? 'submitEditProductBtn' : 'submitProductBtn');

        const clearWarn = () => {
            if (box) box.style.display = 'none';
            document.querySelectorAll('.variant-input-duplicate').forEach(el => el.classList.remove('variant-input-duplicate', 'border-danger'));
            if (submitBtn) {
                submitBtn.classList.remove('btn-secondary');
                submitBtn.classList.add('btn-success');
                submitBtn.title = '';
            }
        };
        const showWarn = (msg) => {
            if (box && textEl) {
                textEl.textContent = msg;
                box.style.display = 'flex';
            }
            if (submitBtn) {
                submitBtn.classList.remove('btn-success');
                submitBtn.classList.add('btn-secondary');
                submitBtn.title = msg;
            }
        };

        clearWarn();

        const prodName = (document.querySelector('input[name="name"]')?.value || '').trim();
        const groups = window.collectColorVariationGroups();
        const seenColors = new Map();
        const flatVariations = [];

        for (const g of groups) {
            const cLower = g.color.toLowerCase();
            if (cLower !== '') {
                if (seenColors.has(cLower)) {
                    if (g.colorEl) g.colorEl.classList.add('variant-input-duplicate', 'border-danger');
                    const firstEl = seenColors.get(cLower);
                    if (firstEl) firstEl.classList.add('variant-input-duplicate', 'border-danger');
                    const msg = `Duplicate color '${g.color}' is added in two cards. Use '+ Add size' inside the same color card instead.`;
                    showWarn(msg);
                    return { duplicate: true, message: msg };
                }
                seenColors.set(cLower, g.colorEl);
            }

            const seenSizesInColor = new Set();
            for (const r of g.rows) {
                const sLower = r.size.toLowerCase();
                if (seenSizesInColor.has(sLower)) {
                    if (r.sizeEl) r.sizeEl.classList.add('variant-input-duplicate', 'border-danger');
                    const msg = sLower
                        ? `Duplicate size '${r.size}' under color '${g.color || 'Selected Color'}'. Each size in a color must be unique.`
                        : `Multiple blank size rows exist under color '${g.color || 'Selected Color'}'. Specify distinct sizes or remove the extra row.`;
                    showWarn(msg);
                    return { duplicate: true, message: msg };
                }
                seenSizesInColor.add(sLower);

                if (g.color !== '' || r.size !== '') {
                    flatVariations.push({
                        color: g.color,
                        size: r.size,
                        variant_title: '',
                        is_existing: r.id > 0,
                        variant_id: r.id
                    });
                }
            }
        }

        if (!prodName && flatVariations.length === 0) {
            return { duplicate: false };
        }

        try {
            const response = await fetch('check_duplicate_product.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: prodName,
                    product_id: PV_PRODUCT_ID,
                    variations: flatVariations
                })
            });
            if (response.ok) {
                const result = await response.json();
                if (result && result.duplicate) {
                    showWarn(result.message);
                    return result;
                }
            }
        } catch (err) {
            console.warn('Duplicate check error:', err);
        }

        return { duplicate: false };
    };

    window.scheduleDuplicateCheck = function() {
        clearTimeout(duplicateCheckTimeout);
        duplicateCheckTimeout = setTimeout(() => window.performDuplicateCheck(), 350);
    };

    if (addColorBtn) {
        addColorBtn.addEventListener('click', () => {
            const card = window.addColorVariationCard();
            const colorInp = card ? card.querySelector('input[name^="color_group_name["]') : null;
            if (colorInp) colorInp.focus();
            if (typeof window.saveProductDraft === 'function') window.saveProductDraft();
        });
    }

    document.querySelector('input[name="name"]')?.addEventListener('input', window.scheduleDuplicateCheck);
    document.getElementById('baseStockInput')?.addEventListener('input', window.updateLiveTotalStock);

    // Populate initial color groups (on edit_product.php)
    if (Array.isArray(PV_INITIAL_GROUPS) && PV_INITIAL_GROUPS.length > 0) {
        window.restoreColorVariationGroups(PV_INITIAL_GROUPS);
    } else {
        renumberVariationCards();
        updateLiveTotalStock();
        updateBaseRequirements();
    }
})();
</script>
