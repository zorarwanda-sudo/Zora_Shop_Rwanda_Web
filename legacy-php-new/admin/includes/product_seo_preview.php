<?php
// Shared Live Google Search & Image SEO Preview Card for Add / Edit Product
$seo_site_base = defined('BASE_URL') && !empty(BASE_URL) ? rtrim(BASE_URL, '/') : 'https://zorarwanda.com';
$seo_favicon_rel = function_exists('is_christmas_hat_active') && is_christmas_hat_active() && file_exists(__DIR__ . '/../../uploads/favicon-hat-48.png')
    ? '../uploads/favicon-hat-48.png'
    : '../uploads/icon.png';
$seo_initial_code = (!empty($product_id) && function_exists('encode_id')) ? encode_id((int)$product_id) : 'new-product-uuid';
?>
<div class="admin-card p-3 mb-3 product-side-card product-seo-preview-card" id="productSeoPreviewCard">
    <h5 class="mb-2 d-flex align-items-center gap-2" style="font-size: 0.92rem;">
        <i class="fab fa-google text-primary"></i>
        <span>Live Search &amp; Image SEO Preview</span>
    </h5>
    <p class="text-muted mb-2" style="font-size: 0.74rem; line-height: 1.35;">
        See how customers find this product on Google Search and Google Images from the name, photo, price, and description you enter.
    </p>

    <ul class="nav nav-pills gap-1 mb-2" id="seoPreviewTabs" role="tablist" style="font-size: 0.75rem;">
        <li class="nav-item" role="presentation">
            <button type="button" class="nav-link active py-1 px-2" data-seo-tab="search" style="font-size: 0.74rem; border-radius: 7px;">
                <i class="fas fa-search me-1"></i> Google Search
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button type="button" class="nav-link py-1 px-2" data-seo-tab="images" style="font-size: 0.74rem; border-radius: 7px;">
                <i class="far fa-image me-1"></i> Google Images
            </button>
        </li>
    </ul>

    <!-- Google Search Result Simulation -->
    <div id="seoTabSearch" class="p-3 rounded-3 border" style="background: #ffffff; border-color: #e2e8f0 !important; color: #1f2937;">
        <div class="d-flex align-items-center gap-2 mb-1">
            <img src="<?= htmlspecialchars($seo_favicon_rel, ENT_QUOTES, 'UTF-8') ?>" alt="Zora" style="width: 18px; height: 18px; border-radius: 50%; object-fit: contain; border: 1px solid #e2e8f0; background: #fff;">
            <div class="lh-1" style="min-width: 0;">
                <div style="font-size: 0.74rem; font-weight: 600; color: #202124;">Zora Shop Rwanda</div>
                <div id="seoSerpUrl" class="text-truncate" style="font-size: 0.68rem; color: #4d5156;">
                    <?= htmlspecialchars($seo_site_base) ?> › products › <span id="seoSlugPreview"><?= htmlspecialchars($seo_initial_code) ?></span>
                </div>
            </div>
        </div>
        <div class="d-flex align-items-start justify-content-between gap-2 mt-1">
            <div style="flex: 1; min-width: 0;">
                <div id="seoSerpTitle" style="font-size: 0.96rem; line-height: 1.3; font-weight: 600; color: #1a0dab; word-break: break-word;">
                    Product Name | Zora Shop Rwanda
                </div>
                <div id="seoSerpRichMeta" class="d-flex flex-wrap align-items-center gap-2 mt-1" style="font-size: 0.72rem; color: #4d5156;">
                    <span id="seoSerpPrice" class="fw-semibold" style="color: #15803d;">RWF 0</span>
                    <span>•</span>
                    <span id="seoSerpStock">In stock</span>
                    <span id="seoSerpBrandWrap" style="display:none;">• <span id="seoSerpBrand"></span></span>
                </div>
                <div id="seoSerpDesc" class="mt-1" style="font-size: 0.76rem; line-height: 1.42; color: #4d5156; word-break: break-word;">
                    Add a description or short summary so shoppers searching Google see why this product stands out.
                </div>
            </div>
            <div id="seoSerpThumbBox" class="flex-shrink-0 rounded-2 overflow-hidden border d-flex align-items-center justify-content-center" style="width: 72px; height: 72px; background: #f8fafc; border-color: #e2e8f0 !important;">
                <img id="seoSerpThumb" src="" alt="Preview" style="width: 100%; height: 100%; object-fit: cover; display: none;">
                <i id="seoSerpThumbPlaceholder" class="fas fa-image text-muted" style="font-size: 1.3rem;"></i>
            </div>
        </div>
    </div>

    <!-- Google Images Simulation -->
    <div id="seoTabImages" class="p-3 rounded-3 border" style="display: none; background: #ffffff; border-color: #e2e8f0 !important; color: #1f2937;">
        <div class="d-flex align-items-start gap-3 flex-wrap flex-sm-nowrap">
            <div class="flex-shrink-0 rounded-3 overflow-hidden border position-relative d-flex align-items-center justify-content-center" style="width: 130px; height: 130px; background: #f8fafc; border-color: #e2e8f0 !important;">
                <img id="seoImgSearchPreview" src="" alt="Product Image SEO Preview" style="width: 100%; height: 100%; object-fit: cover; display: none;">
                <div id="seoImgSearchPlaceholder" class="text-center text-muted p-2">
                    <i class="fas fa-cloud-upload-alt d-block mb-1" style="font-size: 1.4rem;"></i>
                    <span style="font-size: 0.68rem;">Upload photo to preview</span>
                </div>
                <span id="seoImgPriceTag" class="badge bg-dark bg-opacity-75 position-absolute" style="bottom: 6px; left: 6px; font-size: 0.65rem;">RWF 0</span>
            </div>
            <div class="flex-grow-1" style="min-width: 0;">
                <div class="d-flex align-items-center gap-1 mb-1">
                    <img src="<?= htmlspecialchars($seo_favicon_rel, ENT_QUOTES, 'UTF-8') ?>" alt="" style="width: 14px; height: 14px; border-radius: 50%; object-fit: contain;">
                    <span style="font-size: 0.68rem; color: #4d5156;">zorarwanda.com</span>
                </div>
                <div id="seoImgCardTitle" class="fw-semibold mb-1" style="font-size: 0.86rem; color: #1f2937; line-height: 1.3;">Product Name — Zora Shop Rwanda</div>
                <div class="mb-1" style="font-size: 0.7rem; color: #475569;">
                    <strong>SEO File:</strong> <code id="seoImgFilename" style="font-size: 0.68rem; color: #0b3d6e; background: #eff6ff; padding: 1px 5px; border-radius: 4px;">uploads/product.webp</code>
                </div>
                <div style="font-size: 0.7rem; color: #475569;">
                    <strong>Image Alt:</strong> <span id="seoImgAltPreview" class="text-muted">Product name + category</span>
                </div>
            </div>
        </div>
    </div>
</div>

<script>
(function() {
    function initProductSeoPreview() {
        const card = document.getElementById('productSeoPreviewCard');
        const form = card?.closest('form');
        if (!card || !form) return;

        // Tab switcher
        card.querySelectorAll('[data-seo-tab]').forEach(function(btn) {
            btn.addEventListener('click', function() {
                const target = btn.getAttribute('data-seo-tab');
                card.querySelectorAll('[data-seo-tab]').forEach(b => b.classList.toggle('active', b === btn));
                const sEl = document.getElementById('seoTabSearch');
                const iEl = document.getElementById('seoTabImages');
                if (sEl) sEl.style.display = (target === 'search') ? '' : 'none';
                if (iEl) iEl.style.display = (target === 'images') ? '' : 'none';
            });
        });

        function slugify(str) {
            return String(str || '')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '') || 'product';
        }

        function stripHtml(html) {
            const tmp = document.createElement('div');
            tmp.innerHTML = String(html || '');
            return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
        }

        function parseTagifyValue(raw) {
            if (!raw) return '';
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed.map(x => (typeof x === 'object' && x !== null ? (x.value || x.name || '') : x)).filter(Boolean).join(', ');
                }
            } catch (e) {}
            return String(raw).trim();
        }

        function getActiveImageSrc() {
            const previewImg = document.getElementById('previewImage');
            const previewContainer = document.getElementById('previewContainer');
            const urlInp = document.getElementById('imageUrlInput');
            if (previewImg && previewContainer && previewContainer.style.display !== 'none') {
                const src = previewImg.getAttribute('src') || '';
                if (src !== '' && !src.endsWith('/')) return src;
            }
            if (urlInp && urlInp.value.trim() !== '') {
                return urlInp.value.trim();
            }
            return '';
        }

        function updateSeoPreview() {
            const nameVal = (form.querySelector('input[name="name"]')?.value || '').trim();
            const brandVal = (form.querySelector('input[name="brand"]')?.value || '').trim();
            const basePrice = parseFloat(form.querySelector('input[name="price"]')?.value || '0') || 0;
            const discPrice = parseFloat(form.querySelector('input[name="discount_price"]')?.value || '0') || 0;
            const totalStockEl = document.getElementById('liveTotalStockText');
            const stockVal = totalStockEl
                ? (parseInt((totalStockEl.textContent || '0').replace(/[^0-9]/g, ''), 10) || 0)
                : (parseInt(form.querySelector('input[name="stock"]')?.value || '0', 10) || 0);
            const statusVal = form.querySelector('select[name="status"]')?.value || 'draft';

            const catText = parseTagifyValue(form.querySelector('input[name="category_ids"]')?.value || '');
            const tagsText = parseTagifyValue(form.querySelector('input[name="tags"]')?.value || '');
            const shortDesc = (form.querySelector('input[name="short_description"]')?.value || '').trim();
            const longDesc = stripHtml(form.querySelector('#product_description')?.value || '');

            const displayName = nameVal !== '' ? nameVal : 'Your Product Name';
            const fullTitle = displayName + ' | Zora Shop Rwanda';
            const slug = slugify(nameVal);

            // Title & Slug
            const titleEl = document.getElementById('seoSerpTitle');
            const imgTitleEl = document.getElementById('seoImgCardTitle');
            const fileNameEl = document.getElementById('seoImgFilename');
            const altPreviewEl = document.getElementById('seoImgAltPreview');
            if (titleEl) titleEl.textContent = fullTitle;
            if (imgTitleEl) imgTitleEl.textContent = displayName + ' — Zora Shop Rwanda';
            if (fileNameEl) fileNameEl.textContent = 'uploads/' + slug + '.webp';
            if (altPreviewEl) altPreviewEl.textContent = displayName + (catText ? (' — ' + catText + ' in Rwanda') : ' — Buy online at Zora Rwanda');

            // Price & Rich Snippet
            const effectivePrice = (discPrice > 0 && (basePrice <= 0 || discPrice < basePrice)) ? discPrice : basePrice;
            const priceText = effectivePrice > 0 ? ('RWF ' + effectivePrice.toLocaleString('en-US')) : 'RWF 0';
            const serpPriceEl = document.getElementById('seoSerpPrice');
            const imgPriceEl = document.getElementById('seoImgPriceTag');
            const serpStockEl = document.getElementById('seoSerpStock');
            const serpBrandWrap = document.getElementById('seoSerpBrandWrap');
            const serpBrandEl = document.getElementById('seoSerpBrand');
            if (serpPriceEl) {
                serpPriceEl.textContent = (discPrice > 0 && basePrice > discPrice)
                    ? ('RWF ' + discPrice.toLocaleString('en-US') + ' (was RWF ' + basePrice.toLocaleString('en-US') + ')')
                    : priceText;
            }
            if (imgPriceEl) imgPriceEl.textContent = priceText;
            if (serpStockEl) {
                if (statusVal !== 'active') {
                    serpStockEl.textContent = 'Draft (hidden from Google)';
                    serpStockEl.style.color = '#d97706';
                } else if (stockVal > 0) {
                    serpStockEl.textContent = 'In stock';
                    serpStockEl.style.color = '#15803d';
                } else {
                    serpStockEl.textContent = 'Out of stock';
                    serpStockEl.style.color = '#dc2626';
                }
            }
            if (serpBrandWrap && serpBrandEl) {
                serpBrandWrap.style.display = brandVal !== '' ? '' : 'none';
                serpBrandEl.textContent = brandVal;
            }

            // Description snippet
            const rawDesc = shortDesc || longDesc;
            let snippet = rawDesc;
            if (snippet === '') {
                snippet = 'Buy ' + displayName + (catText ? (' in ' + catText) : '') + ' at Zora Online Shopping Rwanda' + (effectivePrice > 0 ? (' for ' + priceText) : '') + '. Fast delivery in Kigali.';
            } else if (snippet.length > 158) {
                snippet = snippet.slice(0, 155).trim() + '...';
            }
            const descEl = document.getElementById('seoSerpDesc');
            if (descEl) descEl.textContent = snippet;

            // Image previews
            const imgSrc = getActiveImageSrc();
            const serpThumb = document.getElementById('seoSerpThumb');
            const serpPh = document.getElementById('seoSerpThumbPlaceholder');
            const imgPrev = document.getElementById('seoImgSearchPreview');
            const imgPh = document.getElementById('seoImgSearchPlaceholder');
            if (imgSrc !== '') {
                if (serpThumb) { serpThumb.src = imgSrc; serpThumb.style.display = ''; }
                if (serpPh) serpPh.style.display = 'none';
                if (imgPrev) { imgPrev.src = imgSrc; imgPrev.style.display = ''; }
                if (imgPh) imgPh.style.display = 'none';
            } else {
                if (serpThumb) { serpThumb.src = ''; serpThumb.style.display = 'none'; }
                if (serpPh) serpPh.style.display = '';
                if (imgPrev) { imgPrev.src = ''; imgPrev.style.display = 'none'; }
                if (imgPh) imgPh.style.display = '';
            }
        }

        // Bind input & change listeners on form + Tagify hooks
        form.addEventListener('input', updateSeoPreview);
        form.addEventListener('change', updateSeoPreview);
        if (window.categoryTagify && typeof window.categoryTagify.on === 'function') {
            window.categoryTagify.on('change', updateSeoPreview);
        }
        if (window.tagsTagify && typeof window.tagsTagify.on === 'function') {
            window.tagsTagify.on('change', updateSeoPreview);
        }
        card.addEventListener('click', function() {
            setTimeout(updateSeoPreview, 50);
        });

        // Observe image & inventory text changes triggered programmatically
        const previewImgEl = document.getElementById('previewImage');
        const previewContainerEl = document.getElementById('previewContainer');
        const stockTextEl = document.getElementById('liveTotalStockText');
        if (typeof MutationObserver !== 'undefined') {
            const obs = new MutationObserver(updateSeoPreview);
            if (previewImgEl) obs.observe(previewImgEl, { attributes: true, attributeFilter: ['src'] });
            if (previewContainerEl) obs.observe(previewContainerEl, { attributes: true, attributeFilter: ['style'] });
            if (stockTextEl) obs.observe(stockTextEl, { childList: true, characterData: true, subtree: true });
        }

        setTimeout(updateSeoPreview, 120);
        setTimeout(updateSeoPreview, 600);
        updateSeoPreview();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initProductSeoPreview);
    } else {
        initProductSeoPreview();
    }
})();
</script>
