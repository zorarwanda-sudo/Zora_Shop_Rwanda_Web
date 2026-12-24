<?php
require_once 'includes/header.php';
date_default_timezone_set('Africa/Kigali');

$cats_query = mysqli_query($conn, "SELECT * FROM categories ORDER BY name ASC");
$categories = [];
while ($c = mysqli_fetch_assoc($cats_query)) {
    $categories[] = $c;
}

$old_data = $_SESSION['add_product_old'] ?? null;
unset($_SESSION['add_product_old']);

$normalized_old_data = null;
if (!empty($old_data) && is_array($old_data)) {
    $normalized_old_data = [
        'name' => $old_data['name'] ?? '',
        'brand' => $old_data['brand'] ?? '',
        'sku' => $old_data['sku'] ?? '',
        'price' => $old_data['price'] ?? '',
        'stock' => $old_data['stock'] ?? '',
        'discount_price' => $old_data['discount_price'] ?? '',
        'discount_expiry' => $old_data['discount_expiry'] ?? '',
        'status' => $old_data['status'] ?? 'draft',
        'short_description' => $old_data['short_description'] ?? '',
        'description' => $old_data['description'] ?? '',
        'image_url' => $old_data['image_url'] ?? '',
        'category_ids' => $old_data['category_ids'] ?? '',
        'subcategory_ids' => $old_data['subcategory_ids'] ?? '',
        'tags' => $old_data['tags'] ?? '',
        'color_groups' => []
    ];
    if (!empty($old_data['color_group_key']) && is_array($old_data['color_group_key'])) {
        foreach ($old_data['color_group_key'] as $cKey) {
            $cName = $old_data['color_group_name'][$cKey] ?? '';
            $rSizes = $old_data['color_row_size'][$cKey] ?? [];
            $rStocks = $old_data['color_row_stock'][$cKey] ?? [];
            $rPrices = $old_data['color_row_price'][$cKey] ?? [];
            $rows = [];
            $max_r = max(is_array($rSizes) ? count($rSizes) : 0, is_array($rStocks) ? count($rStocks) : 0, is_array($rPrices) ? count($rPrices) : 0);
            for ($ri = 0; $ri < $max_r; $ri++) {
                $rows[] = [
                    'id' => 0,
                    'size' => $rSizes[$ri] ?? '',
                    'stock' => $rStocks[$ri] ?? '',
                    'price' => $rPrices[$ri] ?? ''
                ];
            }
            if (empty($rows)) {
                $rows[] = ['id' => 0, 'size' => '', 'stock' => '', 'price' => ''];
            }
            $normalized_old_data['color_groups'][] = [
                'key' => $cKey,
                'color' => $cName,
                'rows' => $rows
            ];
        }
    }
}
?>
<!-- Include Tagify -->
<link href="https://cdn.jsdelivr.net/npm/@yaireo/tagify/dist/tagify.css" rel="stylesheet" type="text/css" />
<script src="https://cdn.jsdelivr.net/npm/@yaireo/tagify"></script>
<style>
/* Custom Tagify & Search Tags Small Font-Size Styling */
.tagify {
    --tags-border-color: var(--border);
    --tags-hover-border-color: var(--accent);
    --tags-focus-border-color: var(--accent);
    --tag-bg: var(--bg3);
    --tag-hover: var(--bg1);
    --tag-text-color: var(--text);
    --tag-text-color--edit: var(--text);
    --tag-pad: 0.15rem 0.4rem;
    --tag-inset-shadow-size: 1.1em;
    --tag-invalid-color: #ff3e1d;
    --tag-invalid-bg: rgba(255, 62, 29, 0.5);
    background: var(--bg2);
    border-radius: 6px;
    padding: 2px 6px;
    font-size: 0.75rem !important;
}
.tagify__tag {
    font-size: 0.73rem !important;
    margin: 2px 3px 2px 0 !important;
}
.tagify__tag > div {
    padding: 1px 5px !important;
    font-size: 0.73rem !important;
    line-height: 1.3 !important;
    border-radius: 4px !important;
}
.tagify__tag-text {
    font-size: 0.73rem !important;
}
.tagify__input {
    font-size: 0.75rem !important;
    line-height: 1.35 !important;
    color: var(--text);
}
.tagify__tag > div::before {
    box-shadow: 0 0 0 var(--tag-inset-shadow-size) var(--tag-bg) inset;
}

/* Explicit Small Sizing for Search Tags & Categories */
#product_tags, #product_categories, #product_subcategories,
.tagify#product_tags, .tagify#product_categories, .tagify#product_subcategories,
#product_tags + .tagify, #product_categories + .tagify, #product_subcategories + .tagify {
    font-size: 0.75rem !important;
    min-height: 32px !important;
}
#product_tags + .tagify .tagify__tag,
#product_categories + .tagify .tagify__tag,
#product_subcategories + .tagify .tagify__tag {
    font-size: 0.72rem !important;
    margin: 1px 2px !important;
}
#product_tags + .tagify .tagify__tag > div,
#product_categories + .tagify .tagify__tag > div,
#product_subcategories + .tagify .tagify__tag > div {
    font-size: 0.72rem !important;
    padding: 1px 5px !important;
    line-height: 1.25 !important;
}
#product_tags + .tagify .tagify__tag-text,
#product_categories + .tagify .tagify__tag-text,
#product_subcategories + .tagify .tagify__tag-text {
    font-size: 0.72rem !important;
}
#product_tags + .tagify .tagify__input,
#product_categories + .tagify .tagify__input,
#product_subcategories + .tagify .tagify__input {
    font-size: 0.75rem !important;
}

/* Variation Size Tagify Component Styling */
.variant-row .tagify {
    min-height: 38px;
    height: auto !important;
    padding: 2px 6px;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 6px;
}
.variant-row .tagify__tag {
    margin: 2px 3px 2px 0;
}
.variant-row .tagify__tag > div {
    padding: 1px 6px;
    font-size: 0.78rem;
    line-height: 1.35;
    border-radius: 4px;
}
.variant-row .tagify__input {
    font-size: 0.84rem;
    margin: 2px 0;
    line-height: 1.4;
}
.variant-row .tagify.border-danger,
.variant-row .tagify.variant-input-duplicate {
    border-color: #ff3e1d !important;
}

/* Drag and Drop Zone */
.drop-zone {
    border: 2px dashed var(--accent);
    border-radius: 12px;
    padding: 30px;
    text-align: center;
    background: var(--bg2);
    cursor: pointer;
    transition: all 0.3s ease;
    position: relative;
    min-height: 240px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}
.drop-zone.dragover {
    background: rgba(251, 124, 0, 0.1);
    border-color: #fb7c00;
}
.drop-zone-prompt {
    font-size: 1rem;
    color: var(--text);
    margin-top: 10px;
}
.drop-zone-icon {
    font-size: 2.5rem;
    color: var(--accent);
}

/* Image Preview */
.preview-container {
    width: 100%;
    height: 100%;
    position: absolute;
    top: 0;
    left: 0;
    display: none;
    background: var(--bg1);
    border-radius: 10px;
    overflow: hidden;
}
.preview-image {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: var(--bg2);
}

.main-preview-remove-btn {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 28px;
    height: 28px;
    background: #dc3545;
    color: #fff;
    border: 2px solid #fff;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    cursor: pointer;
    z-index: 20;
    box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    transition: transform 0.15s ease, background 0.15s ease;
}
.main-preview-remove-btn:hover {
    background: #bb2d3b;
    transform: scale(1.15);
}

.thumb-remove-btn {
    position: absolute;
    top: -6px;
    right: -6px;
    width: 20px;
    height: 20px;
    background: #dc3545;
    color: #fff;
    border: 1.5px solid #fff;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    cursor: pointer;
    z-index: 15;
    box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    transition: transform 0.15s ease, background 0.15s ease;
    line-height: 1;
}
.thumb-remove-btn:hover {
    background: #bb2d3b;
    transform: scale(1.15);
}

/* First / Primary Image Badge & Card Styles */
.primary-img-thumb-card {
    position: relative;
    width: 76px;
    height: 76px;
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    border: 2px solid var(--border);
    transition: all 0.2s ease;
    background: var(--bg2);
    flex-shrink: 0;
}
.primary-img-thumb-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 10px rgba(0,0,0,0.15);
    border-color: var(--accent);
}
.primary-img-thumb-card.is-primary {
    border: 2.5px solid #fb7c00 !important;
    box-shadow: 0 0 0 3px rgba(251, 124, 0, 0.35), 0 4px 12px rgba(251, 124, 0, 0.2) !important;
}
.primary-sign-badge {
    position: absolute;
    bottom: 3px;
    left: 3px;
    right: 3px;
    background: #ffc107;
    color: #111;
    font-size: 0.65rem;
    font-weight: 700;
    padding: 2px 4px;
    border-radius: 4px;
    text-align: center;
    box-shadow: 0 1px 4px rgba(0,0,0,0.4);
    z-index: 10;
    pointer-events: none;
    line-height: 1.2;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
}
.set-primary-badge-btn {
    position: absolute;
    bottom: 3px;
    left: 3px;
    right: 3px;
    background: rgba(15, 23, 42, 0.85);
    color: #fff;
    font-size: 0.63rem;
    font-weight: 600;
    padding: 2px 4px;
    border-radius: 4px;
    border: 1px solid rgba(255,255,255,0.25);
    text-align: center;
    box-shadow: 0 1px 3px rgba(0,0,0,0.3);
    z-index: 10;
    cursor: pointer;
    line-height: 1.2;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    transition: all 0.15s ease;
}
.set-primary-badge-btn:hover {
    background: #fb7c00;
    color: #fff;
    border-color: #fb7c00;
}

/* Variant Card & Grid Row (Fits All Fields Across Width) */
.variant-card {
    background: var(--bg1);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 16px 18px;
    margin-bottom: 14px;
    position: relative;
    transition: all 0.25s ease;
}
.variant-card:hover {
    border-color: rgba(251, 124, 0, 0.5);
    box-shadow: 0 4px 18px rgba(0,0,0,0.06);
}
.variant-row {
    display: grid;
    grid-template-columns: 78px minmax(150px, 1.6fr) minmax(120px, 1fr) minmax(120px, 1fr) minmax(120px, 1fr) 40px;
    gap: 12px;
    align-items: end;
}
.variant-img-box {
    width: 74px;
    height: 74px;
    border: 2px dashed var(--border);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    position: relative;
    overflow: visible;
    background: var(--bg2);
    flex-shrink: 0;
    transition: all 0.2s ease;
}
.variant-img-box img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: none;
    border-radius: 6px;
}
.variant-img-box:hover {
    border-color: var(--accent);
    background: rgba(251, 124, 0, 0.05);
}
.variant-field-label {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: var(--text2);
    margin-bottom: 5px;
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.variant-input {
    font-size: 0.86rem;
    padding: 7px 10px;
    height: 38px;
    border-radius: 6px;
}
.variant-del-btn {
    width: 38px;
    height: 38px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    padding: 0;
    margin-bottom: 1px;
}
@media (max-width: 1200px) {
    .variant-row {
        grid-template-columns: 60px minmax(130px, 1.4fr) minmax(100px, 1fr) minmax(100px, 1fr) minmax(100px, 1fr) 36px;
        gap: 8px;
    }
}
@media (max-width: 992px) {
    .variant-row {
        grid-template-columns: 60px 1fr 1fr;
        gap: 12px;
    }
    .variant-del-btn {
        margin-bottom: 0;
    }
}
@media (max-width: 576px) {
    .variant-row {
        grid-template-columns: 1fr;
    }
}
</style>

<div class="d-flex justify-content-end align-items-center mb-2 flex-wrap gap-2">
    <button type="button" class="btn btn-outline-danger btn-sm" id="discardDraftBtn" onclick="discardDraft()" title="Clear form and start completely fresh">
        <i class="fas fa-trash-alt me-1"></i> Clear Form
    </button>
    <a href="products.php" class="btn btn-secondary btn-sm">Cancel</a>
</div>

<?php if (isset($_GET['error'])): ?>
    <div class="alert alert-danger mb-4 shadow-sm border-0 d-flex align-items-center gap-2">
        <i class="fas fa-exclamation-circle fs-5 flex-shrink-0"></i>
        <div>
            <strong>Validation Error:</strong> <?= htmlspecialchars($_GET['error']) ?>
            <div class="small mt-1 text-dark opacity-75">Your entered product details have been preserved below so you can correct the missing field without retyping.</div>
        </div>
    </div>
<?php endif; ?>
<?php if (isset($_GET['msg'])): ?>
    <div class="alert alert-success mb-4"><i class="fas fa-check-circle me-2"></i><?= htmlspecialchars($_GET['msg']) ?></div>
<?php endif; ?>

<div id="draftRestoredBanner" class="alert alert-info alert-dismissible fade show mb-4 shadow-sm" style="display: none;" role="alert">
    <i class="fas fa-history me-2"></i><strong>Draft Restored:</strong> Your previously entered product records were automatically restored.
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
</div>

<form action="actions.php" method="POST" enctype="multipart/form-data" id="addProductForm" novalidate>
    <input type="hidden" name="action" value="add_product_advanced">
    <input type="hidden" name="primary_image_index" id="primaryImageIndex" value="<?= htmlspecialchars($old_data['primary_image_index'] ?? '0') ?>">
    
    <div class="row g-4">
        <!-- Left Column: Primary Product Image -->
        <div class="col-lg-7">
            <div class="admin-card p-4 mb-4">
                <h5 class="mb-2"><i class="fas fa-image me-2 text-accent"></i>Primary Product Image</h5>
                <p class="text-muted small mb-3">Main photo displayed on catalog and product screen. You can select <strong>one or more images</strong>: pick which photo is the <strong class="text-warning"><i class="fas fa-star"></i> First on Screen</strong>. Remaining photos are automatically saved into the gallery.</p>
                
                <div class="drop-zone" id="dropZone">
                    <div id="dropPrompt">
                        <i class="fas fa-cloud-upload-alt drop-zone-icon"></i>
                        <div class="drop-zone-prompt">Click or drag image(s) here</div>
                        <small class="text-muted d-block mt-1">JPG, PNG, WEBP (Multiple allowed for Gallery)</small>
                        <button type="button" class="btn btn-sm btn-primary mt-3" onclick="triggerAddMorePrimary(event)"><i class="fas fa-folder-open me-1"></i> Choose Photos</button>
                    </div>
                    
                    <div class="preview-container" id="previewContainer">
                        <span class="badge bg-warning text-dark position-absolute shadow-sm" id="primarySignBadge" style="top: 10px; left: 10px; font-size: 0.78rem; padding: 6px 11px; border-radius: 6px; z-index: 20; font-weight: 700;"><i class="fas fa-star text-dark me-1"></i> First on Screen (Main Photo)</span>
                        <img src="" id="previewImage" class="preview-image" alt="Preview">
                        <button type="button" class="main-preview-remove-btn" id="removePrimaryMainBtn" title="Remove this photo" onclick="removePrimaryFile(0, event); return false;">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    
                    <input type="file" name="primary_images[]" id="fileInput" accept="image/*" multiple style="display: none;">
                </div>
                
                <div class="mt-2 d-flex justify-content-center gap-2 align-items-center flex-wrap" id="primaryActionsBar" style="display:none !important;">
                    <button type="button" class="btn btn-sm btn-primary" id="addMorePrimaryBtn" onclick="triggerAddMorePrimary(event)"><i class="fas fa-plus me-1"></i> Add More Photos</button>
                    <button type="button" class="btn btn-sm btn-outline-danger" id="clearImagesBtn" onclick="clearPrimarySelection(event)"><i class="fas fa-trash-alt me-1"></i> Clear All</button>
                </div>

                <div id="primaryExtraPreviews" class="mt-3" style="display:none;"></div>
                
                <div class="mt-3">
                    <label class="form-label text-muted small text-uppercase fw-bold">Or Provide Image URL</label>
                    <input type="url" name="image_url" id="imageUrlInput" class="form-control" placeholder="https://example.com/product.jpg" value="<?= htmlspecialchars($old_data['image_url'] ?? '') ?>">
                </div>
            </div>
            <div class="admin-card p-4 mt-4">
                <label class="form-label fw-bold">Product Description</label>
                <textarea name="description" id="product_description" class="form-control" placeholder="Write detailed product description, specifications, and features..." rows="6"><?= htmlspecialchars($old_data['description'] ?? '') ?></textarea>
                <small class="text-muted d-block mt-1">Rich formatting, bullet points, and exact original styling are preserved.</small>
            </div>
        </div>
        
        <!-- Right Column: Details -->
        <div class="col-lg-5">
            <div class="admin-card p-4 h-100">
                <h5 class="mb-4"><i class="fas fa-info-circle me-2 text-accent"></i>Basic Information</h5>
                
                <div class="row g-3">
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Product Name <span class="text-danger">*</span></label>
                        <input type="text" name="name" class="form-control" placeholder="e.g. Nike Air Max Sneakers" value="<?= htmlspecialchars($old_data['name'] ?? '') ?>" required>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Brand <span class="text-muted fw-normal">(Optional)</span></label>
                        <input type="text" name="brand" class="form-control" maxlength="150" placeholder="e.g. Nike" value="<?= htmlspecialchars($old_data['brand'] ?? '') ?>">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">SKU <span class="text-muted fw-normal">(Optional)</span></label>
                        <input type="text" name="sku" class="form-control" maxlength="100" placeholder="e.g. NK-AIR-001" value="<?= htmlspecialchars($old_data['sku'] ?? '') ?>">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Base Price (RFW) <span class="text-danger">*</span></label>
                        <input type="number" step="0.01" name="price" id="basePriceInput" class="form-control" placeholder="Required when no variations are added" value="<?= htmlspecialchars($old_data['price'] ?? '') ?>">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Base Stock <span class="text-danger">*</span></label>
                        <input type="number" name="stock" id="baseStockInput" class="form-control" placeholder="Required when no variations are added" min="0" value="<?= htmlspecialchars($old_data['stock'] ?? '') ?>">
                        <div class="mt-2 d-flex align-items-center gap-2">
                            <span class="badge py-1 px-2 text-dark" style="background: var(--bg3); border: 1px solid var(--border); font-size: 0.8rem;">
                                <i class="fas fa-calculator text-accent me-1"></i> Total Inventory: <strong id="liveTotalStockText" class="text-primary ms-1">0</strong> units
                            </span>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Discount Price (RFW) <span class="text-muted fw-normal">(Optional)</span></label>
                        <input type="number" step="0.01" name="discount_price" class="form-control" placeholder="e.g. 20000" value="<?= htmlspecialchars($old_data['discount_price'] ?? '') ?>">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Discount Expiry <span class="text-muted fw-normal">(Optional)</span></label>
                        <input type="datetime-local" name="discount_expiry" class="form-control" min="<?= date('Y-m-d\TH:i') ?>" value="<?= htmlspecialchars($old_data['discount_expiry'] ?? '') ?>">
                        <small class="text-muted d-block mt-1"><i class="far fa-clock me-1"></i> Kigali time (EAT): <strong class="zora-kigali-clock"><?= date('M d, Y H:i:s') ?></strong> — discount is removed automatically at this time.</small>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Status <span class="text-danger">*</span></label>
                        <select name="status" class="form-select" required>
                            <option value="draft" <?= ($old_data['status'] ?? 'draft') === 'draft' ? 'selected' : '' ?>>Draft</option>
                            <option value="active" <?= ($old_data['status'] ?? '') === 'active' ? 'selected' : '' ?>>Active</option>
                        </select>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Categories <span class="text-danger">*</span></label>
                        <input name="category_ids" id="product_categories" class="form-control" placeholder="Search and add one or more categories" value="<?= htmlspecialchars($old_data['category_ids'] ?? '') ?>">
                        <small class="text-muted d-block mt-1">Add all categories that apply to this product.</small>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Subcategory</label>
                        <input name="subcategory_ids" id="product_subcategories" class="form-control" placeholder="Select subcategories (optional)" value="<?= htmlspecialchars($old_data['subcategory_ids'] ?? '') ?>">
                    </div>
                    
                    <div class="col-12 mt-3">
                        <label class="form-label fw-bold">Search Tags</label>
                        <input name="tags" class="form-control" id="product_tags" placeholder="Type a tag and press comma or Enter (e.g. shoes, fashion, sports)" value="<?= htmlspecialchars($old_data['tags'] ?? '') ?>">
                        <small class="text-muted d-block mt-1">Enter keywords separated by commas or newlines. The exact original tags are saved to optimize storefront searches.</small>
                    </div>
                </div>
            </div>
        </div>

        <div class="admin-card p-4 mt-4">
            <label class="form-label fw-bold">Short Description</label>
            <input type="text" name="short_description" class="form-control" maxlength="500" placeholder="A short summary shown below the product name" value="<?= htmlspecialchars($old_data['short_description'] ?? '') ?>">
            <small class="text-muted d-block mt-1">Keep this brief so customers can scan it quickly.</small>
        </div>
    </div>

    <?php require __DIR__ . '/includes/product_seo_preview.php'; ?>
    
    <!-- Color-Grouped Variations Builder -->
    <?php
    $pv_mode = 'add';
    $pv_product_id = 0;
    $pv_initial_groups = [];
    require __DIR__ . '/includes/product_variations_builder.php';
    ?>
    
    <div class="mt-4 mb-5 d-flex justify-content-end align-items-center flex-wrap gap-2 text-end" id="productFormActions">
        <button type="button" class="btn btn-outline-danger btn-sm" onclick="discardDraft()"><i class="fas fa-trash-alt me-1"></i> Discard</button>
        <a href="products.php" class="btn btn-outline-secondary btn-sm" onclick="return customConfirm(event, 'Cancel and leave this product form?')"><i class="fas fa-times me-1"></i> Cancel</a>
        <button type="submit" id="submitProductBtn" class="btn btn-success px-3 py-2"><i class="fas fa-save me-1"></i> Save Product</button>
    </div>

    <script>
    (() => {
        const form = document.querySelector('#addProductForm');
        const details = form?.querySelector('.col-lg-5');
        const media = form?.querySelector('.col-lg-7');
        const shortCard = form?.querySelector('input[name="short_description"]')?.closest('.admin-card');
        const longCard = form?.querySelector('#product_description')?.closest('.admin-card');
        if (!details || !media) return;
        if (shortCard && longCard) details.append(shortCard, longCard);

        const basic = details.querySelector('.admin-card');
        const row = basic?.querySelector('.row.g-3');
        if (!row) return;

        const primaryMediaCard = media.querySelector('#dropZone')?.closest('.admin-card');
        if (primaryMediaCard) primaryMediaCard.classList.add('product-media-main-card');

        const discovery = document.createElement('div');
        discovery.className = 'admin-card p-3 mb-3 product-side-card product-discovery-card';
        discovery.innerHTML = '<h5><i class="fas fa-layer-group me-2"></i>Category & Discovery</h5>';
        ['category_ids', 'subcategory_ids', 'tags'].forEach(n => {
            const el = row.querySelector('[name="' + n + '"]');
            const box = el?.closest('[class*="col-"]');
            if (box) discovery.append(box);
        });

        const status = row.querySelector('[name="status"]')?.closest('[class*="col-"]');
        const visibility = document.createElement('div');
        visibility.className = 'admin-card p-3 mb-3 product-side-card product-visibility-card';
        visibility.innerHTML = '<h5><i class="fas fa-eye me-2"></i>Visibility & Status</h5>';
        if (status) visibility.append(status);

        const seoCard = form.querySelector('#productSeoPreviewCard');

        media.prepend(discovery);
        if (primaryMediaCard) {
            if (seoCard) {
                primaryMediaCard.after(seoCard);
                seoCard.after(visibility);
            } else {
                primaryMediaCard.after(visibility);
            }
        } else {
            if (seoCard) media.append(seoCard);
            media.append(visibility);
        }

        const actions = form.querySelector('#productFormActions') || form.querySelector('#submitProductBtn')?.closest('.text-end');
        if (actions) {
            actions.classList.remove('mt-4', 'mb-5');
            actions.classList.add('product-side-actions');
            visibility.after(actions);
        }
    })();
    </script>
</form>

<script>
window.serverOldFormData = <?= json_encode($normalized_old_data) ?>;

// Initialize Tagify with paste and multi-delimiter support safely
try {
    const tagsInputEl = document.getElementById('product_tags');
    if (tagsInputEl && typeof Tagify !== 'undefined') {
        window.tagsTagify = new Tagify(tagsInputEl, {
            delimiters: ",|\n|\r|;",
            trim: true,
            pasteAsTags: true
        });
    }
} catch (e) {
    console.warn('Tagify init error:', e);
}

function initializeCategoryPicker() {
    if (typeof Tagify === 'undefined') return;
    const categoryInput = document.getElementById('product_categories');
    const subcategoryInput = document.getElementById('product_subcategories');
    if (!categoryInput || !subcategoryInput) return;
    const categories = <?= json_encode(array_values(array_map(function($c) { return ['value' => $c['name'], 'id' => (string)$c['id']]; }, array_filter($categories, function($c) { return empty($c['parent_id']); })))) ?>;
    const subcategories = <?= json_encode(array_values(array_map(function($c) { return ['value' => $c['name'], 'name' => $c['name'], 'id' => (string)$c['id'], 'parent' => (string)$c['parent_id']]; }, array_filter($categories, function($c) { return !empty($c['parent_id']); })))) ?>;
    window.categoryTagify = new Tagify(categoryInput, { whitelist: categories, enforceWhitelist: true, duplicates: false, dropdown: { enabled: 0, closeOnSelect: false } });
    window.subcategoryTagify = new Tagify(subcategoryInput, { whitelist: subcategories, tagTextProp: 'name', enforceWhitelist: true, duplicates: false, dropdown: { enabled: 0, closeOnSelect: false } });
    const updateSubcategories = () => {
        const parentNames = new Set(window.categoryTagify.value.map(item => String(item.value).toLowerCase()));
        const parentIds = new Set(categories.filter(item => parentNames.has(String(item.value).toLowerCase())).map(item => item.id));
        window.subcategoryTagify.settings.whitelist = subcategories.filter(item => parentIds.has(item.parent));
        const retainedSubcategories = window.subcategoryTagify.value.filter(item => parentIds.has(String(item.parent)));
        if (retainedSubcategories.length !== window.subcategoryTagify.value.length) {
            window.subcategoryTagify.removeAllTags();
            if (retainedSubcategories.length > 0) window.subcategoryTagify.addTags(retainedSubcategories, true, true);
        }
    };
    window.categoryTagify.on('change', () => {
        categoryInput.closest('.tagify')?.classList.remove('border-danger', 'is-invalid');
        updateSubcategories();
    });
    updateSubcategories();
}
initializeCategoryPicker();

// --- Primary Image Drag & Drop (Supports multiple photos, appending, and (x) deletion) ---
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const previewContainer = document.getElementById('previewContainer');
const previewImage = document.getElementById('previewImage');
const dropPrompt = document.getElementById('dropPrompt');
const primaryActionsBar = document.getElementById('primaryActionsBar');
const clearImagesBtn = document.getElementById('clearImagesBtn');
const imageUrlInput = document.getElementById('imageUrlInput');
const primaryExtraPreviews = document.getElementById('primaryExtraPreviews');

let primaryDT = new DataTransfer();

function appendPrimaryFiles(newFiles) {
    const valid = Array.from(newFiles).filter(f => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    
    valid.forEach(f => primaryDT.items.add(f));
    fileInput.files = primaryDT.files;
    renderPrimaryPreviews();
}

window.triggerAddMorePrimary = function(event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const tempInp = document.createElement('input');
    tempInp.type = 'file';
    tempInp.accept = 'image/*';
    tempInp.multiple = true;
    tempInp.style.display = 'none';
    document.body.appendChild(tempInp);
    
    tempInp.onchange = function() {
        if (tempInp.files && tempInp.files.length > 0) {
            appendPrimaryFiles(tempInp.files);
        }
        setTimeout(() => {
            if (tempInp.parentNode) tempInp.parentNode.removeChild(tempInp);
        }, 1000);
    };
    tempInp.click();
};

if (dropZone && fileInput) {
    dropZone.addEventListener('click', (e) => {
        if (e.target.closest('#removePrimaryMainBtn') || e.target.closest('button')) return;
        triggerAddMorePrimary(e);
    });
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
            appendPrimaryFiles(e.dataTransfer.files);
        }
    });
    fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length) {
            appendPrimaryFiles(fileInput.files);
        }
    });
}

let primarySelectedIndex = 0;

window.selectPrimaryIndex = function(idx, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const files = primaryDT.files;
    if (!files || idx < 0 || idx >= files.length) return;
    primarySelectedIndex = idx;
    const primaryIndexInp = document.getElementById('primaryImageIndex');
    if (primaryIndexInp) primaryIndexInp.value = primarySelectedIndex;
    renderPrimaryPreviews();
};

window.removePrimaryFile = function(removeIdx, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const currentFiles = Array.from(primaryDT.files);
    if (removeIdx < 0 || removeIdx >= currentFiles.length) return;
    
    const newDT = new DataTransfer();
    currentFiles.forEach((f, idx) => {
        if (idx !== removeIdx) {
            newDT.items.add(f);
        }
    });
    primaryDT = newDT;
    fileInput.files = primaryDT.files;
    
    if (primarySelectedIndex === removeIdx) {
        primarySelectedIndex = 0;
    } else if (primarySelectedIndex > removeIdx) {
        primarySelectedIndex--;
    }
    const primaryIndexInp = document.getElementById('primaryImageIndex');
    if (primaryIndexInp) primaryIndexInp.value = primarySelectedIndex;

    renderPrimaryPreviews();
};

window.clearPrimarySelection = function(event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    primarySelectedIndex = 0;
    const primaryIndexInp = document.getElementById('primaryImageIndex');
    if (primaryIndexInp) primaryIndexInp.value = 0;
    primaryDT = new DataTransfer();
    fileInput.files = primaryDT.files;
    fileInput.value = '';
    if (imageUrlInput) imageUrlInput.value = '';
    previewImage.src = '';
    previewContainer.style.display = 'none';
    dropPrompt.style.display = 'block';
    if (primaryActionsBar) primaryActionsBar.style.setProperty('display', 'none', 'important');
    if (primaryExtraPreviews) {
        primaryExtraPreviews.innerHTML = '';
        primaryExtraPreviews.style.display = 'none';
    }
    syncVariationsWithBasePhoto();
};

function syncVariationsWithBasePhoto() {
    // Keep variation photo boxes as optional placeholders without displaying the base image
}

function renderPrimaryPreviews() {
    const files = primaryDT.files;
    if (!files || files.length === 0) {
        clearPrimarySelection();
        return;
    }
    if (primarySelectedIndex >= files.length) {
        primarySelectedIndex = 0;
    }
    const primaryIndexInp = document.getElementById('primaryImageIndex');
    if (primaryIndexInp) primaryIndexInp.value = primarySelectedIndex;

    const chosenFile = files[primarySelectedIndex];
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        dropPrompt.style.display = 'none';
        previewContainer.style.display = 'block';
        if (primaryActionsBar) primaryActionsBar.style.setProperty('display', 'flex', 'important');
        if (imageUrlInput) imageUrlInput.value = '';
        const removeMainBtn = document.getElementById('removePrimaryMainBtn');
        if (removeMainBtn) {
            removeMainBtn.onclick = function(ev) {
                removePrimaryFile(primarySelectedIndex, ev);
                return false;
            };
        }
        syncVariationsWithBasePhoto();
    };
    reader.readAsDataURL(chosenFile);
    
    if (primaryExtraPreviews) {
        primaryExtraPreviews.innerHTML = '';
        if (files.length > 1) {
            primaryExtraPreviews.style.display = 'block';
            const header = document.createElement('div');
            header.className = 'd-flex justify-content-between align-items-center mb-2 flex-wrap gap-2';
            header.innerHTML = `
                <span class="small fw-bold text-success"><i class="fas fa-images me-1"></i> Added Photos (${files.length}): Click any photo to mark as First on Screen</span>
                <span class="badge bg-warning text-dark"><i class="fas fa-star me-1"></i> Photo #${primarySelectedIndex + 1} is First</span>
            `;
            primaryExtraPreviews.appendChild(header);
            
            const tray = document.createElement('div');
            tray.className = 'd-flex gap-2 flex-wrap align-items-center';
            for (let i = 0; i < files.length; i++) {
                const f = files[i];
                const r = new FileReader();
                const fileIdx = i;
                r.onload = (ev) => {
                    const thumb = document.createElement('div');
                    const isSelected = (fileIdx === primarySelectedIndex);
                    thumb.className = `primary-img-thumb-card ${isSelected ? 'is-primary' : ''}`;
                    thumb.title = isSelected ? 'Currently first photo shown on screen' : 'Click to make this photo first on screen';
                    thumb.onclick = (e) => {
                        if (e.target.closest('.thumb-remove-btn')) return;
                        selectPrimaryIndex(fileIdx, e);
                    };

                    let badgeHtml = '';
                    if (isSelected) {
                        badgeHtml = `<span class="primary-sign-badge"><i class="fas fa-check-circle me-1"></i> 1st on Screen</span>`;
                    } else {
                        badgeHtml = `<button type="button" class="set-primary-badge-btn" onclick="selectPrimaryIndex(${fileIdx}, event);" title="Click to make this the first photo shown"><i class="far fa-star text-warning me-1"></i> Set 1st</button>`;
                    }

                    thumb.innerHTML = `
                        <img src="${ev.target.result}" style="width:100%;height:100%;object-fit:cover;" alt="Photo #${fileIdx + 1}">
                        <button type="button" class="thumb-remove-btn" title="Remove this photo" onclick="removePrimaryFile(${fileIdx}, event); return false;">
                            <i class="fas fa-times"></i>
                        </button>
                        ${badgeHtml}
                    `;
                    tray.appendChild(thumb);
                };
                r.readAsDataURL(f);
            }
            primaryExtraPreviews.appendChild(tray);
        } else {
            primaryExtraPreviews.style.display = 'none';
        }
    }
}

if (imageUrlInput) {
    imageUrlInput.addEventListener('input', (e) => {
        const url = e.target.value.trim();
        if (url !== '') {
            previewImage.src = url;
            dropPrompt.style.display = 'none';
            previewContainer.style.display = 'block';
            clearImagesBtn.style.display = 'inline-block';
        } else if (fileInput.files.length === 0) {
            previewContainer.style.display = 'none';
            dropPrompt.style.display = 'block';
            clearImagesBtn.style.display = 'none';
        }
    });
}

// --- Product Variations (Optional: Fits all fields across full width) ---
const variantsContainer = document.getElementById('variantsContainer');
const addVariantBtn = document.getElementById('addVariantBtn');
const noVariantsNotice = document.getElementById('noVariantsNotice');
let variantCounter = 0;

function updateVariantsVisibility() {
    if (!variantsContainer || !noVariantsNotice) return;
    const count = variantsContainer.children.length;
    noVariantsNotice.style.display = count === 0 ? 'block' : 'none';
}

function escapeHtml(text) {
    if (!text) return '';
    return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#039;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

window.addNewVariationRow = function() {
    const variantsContainer = document.getElementById('variantsContainer');
    if (!variantsContainer) return;
    
    const idx = variantCounter++;
    const currentProdName = (document.querySelector('input[name="name"]')?.value || '').trim();
    const card = document.createElement('div');
    card.className = 'variant-card';

    const imgDisplay = 'none';
    const iconDisplay = 'block';
    const badgeDisplay = 'none';

    card.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge bg-light text-dark border"><i class="fas fa-tag me-1 text-accent"></i>Option #${idx + 1}</span>
            <span class="text-muted small" style="font-size:0.75rem;">Uses base product photo automatically if custom picture is not added</span>
        </div>
        <div class="variant-row">
            <div>
                <label class="variant-field-label">Picture <span class="text-muted fw-normal" style="font-size:0.75rem;">(Optional)</span></label>
                <div class="d-flex flex-column align-items-center">
                    <div class="variant-img-box position-relative" id="varBox_${idx}" onclick="triggerAddVariantPhoto(${idx}, event)" title="Click to upload custom variation picture (optional)">
                        <i class="fas fa-camera text-muted fs-5 placeholder-icon" style="display:${iconDisplay};"></i>
                        <img id="varImgPreview_${idx}" src="" alt="Preview" style="display:${imgDisplay}; width:100%; height:100%; object-fit:cover; border-radius:6px;">
                        <span id="varImgBadge_${idx}" class="badge bg-secondary position-absolute" style="display:${badgeDisplay}; bottom:2px; right:2px; font-size:0.65rem; padding:2px 4px; border-radius:4px;"></span>
                        <button type="button" id="varImgRemove_${idx}" class="thumb-remove-btn" style="display:none; top:-5px; right:-5px;" title="Remove photo" onclick="removeVariantFile(${idx}, 0, event); return false;"><i class="fas fa-times"></i></button>
                        <input type="file" name="variant_images[${idx}][]" id="varFileInput_${idx}" accept="image/*" multiple style="display:none;">
                    </div>
                    <button type="button" class="btn btn-xs btn-outline-primary mt-1 w-100 py-1" style="font-size:0.68rem; padding: 2px 4px; border-radius: 4px;" onclick="triggerAddVariantPhoto(${idx}, event)" title="Add custom photo to this variation">
                        <i class="fas fa-camera me-1"></i> Add Custom Photo
                    </button>
                </div>
            </div>
            <div>
                <label class="variant-field-label">Color <span class="text-muted fw-normal">(Optional)</span></label>
                <input type="text" name="variant_color[${idx}]" class="form-control variant-input" placeholder="e.g. Red, Blue, Black (optional)">
            </div>
            <div>
                <label class="variant-field-label">Size <span class="text-muted fw-normal">(Optional)</span></label>
                <input type="text" name="variant_size[${idx}]" class="form-control variant-input" placeholder="e.g. 42, XL">
            </div>
            <div>
                <label class="variant-field-label">Price (RFW) <span class="text-muted fw-normal">(Optional)</span></label>
                <input type="number" step="0.01" name="variant_price[${idx}]" class="form-control variant-input" placeholder="Uses base price if empty">
            </div>
            <div>
                <label class="variant-field-label">Available Qty <span class="text-danger">*</span></label>
                <input type="number" name="variant_stock[${idx}]" class="form-control variant-input" placeholder="e.g. 5" min="0" oninput="updateLiveTotalStock()" required>
            </div>
            <div>
                <button type="button" class="btn btn-outline-danger variant-del-btn btn-remove-variant" title="Remove this variation">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
        </div>
        <div id="varExtraPreviews_${idx}" class="d-flex gap-1 flex-wrap mt-2 align-items-center" style="display:none;"></div>
    `;
    
    variantsContainer.appendChild(card);
    updateVariantsVisibility();
    
    // Initialize Tagify on the Size input field only
    const sizeInp = card.querySelector('input[name^="variant_size"]');
    if (sizeInp && typeof Tagify !== 'undefined') {
        const sizeTagify = new Tagify(sizeInp, {
            delimiters: ",|\n|\r|;",
            trim: true,
            pasteAsTags: true,
            duplicates: false,
            addTagOnBlur: true,
            placeholder: "e.g. 42, XL"
        });
        sizeInp.__tagify = sizeTagify;
        sizeTagify.on('change', () => {
            scheduleDuplicateCheck();
        });
    }

    const stockInp = card.querySelector('input[name^="variant_stock"]');
    if (stockInp) {
        stockInp.addEventListener('input', () => {
            stockInp.classList.remove('border-danger', 'is-invalid');
        });
    }

    // Wire remove button
    card.querySelector('.btn-remove-variant').addEventListener('click', () => {
        card.remove();
        delete variantDataTransfers[idx];
        updateVariantsVisibility();
        updateLiveTotalStock();
        scheduleDuplicateCheck();
        updateBaseRequirements();
    });
    updateBaseRequirements();
    updateLiveTotalStock();
};

if (addVariantBtn) {
    addVariantBtn.addEventListener('click', window.addNewVariationRow);
}

const variantDataTransfers = {};

window.triggerAddVariantPhoto = function(vIdx, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const tempInp = document.createElement('input');
    tempInp.type = 'file';
    tempInp.accept = 'image/*';
    tempInp.multiple = true;
    tempInp.style.display = 'none';
    document.body.appendChild(tempInp);
    
    tempInp.onchange = function() {
        if (tempInp.files && tempInp.files.length > 0) {
            appendVariantFiles(vIdx, tempInp.files);
        }
        setTimeout(() => {
            if (tempInp.parentNode) tempInp.parentNode.removeChild(tempInp);
        }, 1000);
    };
    tempInp.click();
};

function appendVariantFiles(vIdx, fileList) {
    const valid = Array.from(fileList).filter(f => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    
    if (!variantDataTransfers[vIdx]) {
        variantDataTransfers[vIdx] = new DataTransfer();
    }
    valid.forEach(f => variantDataTransfers[vIdx].items.add(f));
    
    const fileInp = document.getElementById(`varFileInput_${vIdx}`);
    if (fileInp) {
        fileInp.files = variantDataTransfers[vIdx].files;
    }
    renderVariantPreviews(vIdx);
}


window.removeVariantFile = function(vIdx, removeIdx, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    if (!variantDataTransfers[vIdx]) return;
    
    const currentFiles = Array.from(variantDataTransfers[vIdx].files);
    if (removeIdx < 0 || removeIdx >= currentFiles.length) return;
    
    const newDT = new DataTransfer();
    currentFiles.forEach((f, i) => {
        if (i !== removeIdx) {
            newDT.items.add(f);
        }
    });
    variantDataTransfers[vIdx] = newDT;
    
    const fileInp = document.getElementById(`varFileInput_${vIdx}`);
    if (fileInp) {
        fileInp.files = variantDataTransfers[vIdx].files;
    }
    renderVariantPreviews(vIdx);
};

window.renderVariantPreviews = function(vIdx) {
    const card = document.getElementById(`varBox_${vIdx}`)?.closest('.variant-card');
    if (!card) return;
    const fileInp = card.querySelector(`#varFileInput_${vIdx}`);
    const imgPreview = card.querySelector(`#varImgPreview_${vIdx}`);
    const icon = card.querySelector('.placeholder-icon');
    const badge = card.querySelector(`#varImgBadge_${vIdx}`);
    const removeMainBtn = card.querySelector(`#varImgRemove_${vIdx}`);
    const extraTray = card.querySelector(`#varExtraPreviews_${vIdx}`);
    
    if (extraTray) extraTray.innerHTML = '';
    
    const dt = variantDataTransfers[vIdx];
    const files = dt ? dt.files : (fileInp ? fileInp.files : []);
    
    if (files && files.length > 0) {
        const count = files.length;
        const reader0 = new FileReader();
        reader0.onload = (e) => {
            imgPreview.src = e.target.result;
            imgPreview.style.display = 'block';
            if (icon) icon.style.display = 'none';
            if (removeMainBtn) removeMainBtn.style.display = 'flex';
        };
        reader0.readAsDataURL(files[0]);

        if (count > 1) {
            badge.textContent = count + ' imgs';
            badge.style.display = 'inline-block';
            extraTray.style.display = 'flex';
            
            for (let m = 1; m < count; m++) {
                const readerM = new FileReader();
                const fileM = files[m];
                const fileIdx = m;
                readerM.onload = (e) => {
                    const thumb = document.createElement('div');
                    thumb.className = 'position-relative';
                    thumb.style = 'width: 38px; height: 38px;';
                    thumb.innerHTML = `
                        <img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover;border-radius:4px;border:1px solid var(--border);" title="Photo ${fileIdx+1}">
                        <button type="button" class="thumb-remove-btn" title="Remove this photo" onclick="removeVariantFile(${vIdx}, ${fileIdx}, event); return false;">
                            <i class="fas fa-times"></i>
                        </button>
                    `;
                    extraTray.appendChild(thumb);
                };
                readerM.readAsDataURL(fileM);
            }
            const addTile = document.createElement('div');
            addTile.className = 'd-flex align-items-center justify-content-center border rounded';
            addTile.style = 'width: 38px; height: 38px; cursor: pointer; background: var(--bg2);';
            addTile.title = 'Add another photo';
            addTile.innerHTML = '<i class="fas fa-plus text-primary small"></i>';
            addTile.onclick = (ev) => triggerAddVariantPhoto(vIdx, ev);
            extraTray.appendChild(addTile);
        } else {
            badge.style.display = 'none';
            extraTray.style.display = 'none';
        }
    } else {
        imgPreview.src = '';
        imgPreview.style.display = 'none';
        if (icon) icon.style.display = 'block';
        if (badge) badge.style.display = 'none';
        if (removeMainBtn) removeMainBtn.style.display = 'none';
        extraTray.style.display = 'none';
        if (fileInp) fileInp.value = '';
    }
};

function updateLiveTotalStock() {
    const baseInput = document.getElementById('baseStockInput');
    let total = parseInt(baseInput ? baseInput.value : 0) || 0;
    document.querySelectorAll('input[name^="variant_stock"]').forEach(inp => {
        total += parseInt(inp.value) || 0;
    });
    const badge = document.getElementById('liveTotalStockText');
    if (badge) {
        badge.textContent = total;
    }
}

function updateBaseRequirements() {
    const hasVariants = document.querySelectorAll('#variantsContainer .variant-card').length > 0;
    const priceInput = document.getElementById('basePriceInput');
    const stockInput = document.getElementById('baseStockInput');
    if (priceInput) priceInput.required = !hasVariants;
    if (stockInput) stockInput.required = !hasVariants;
}

document.getElementById('baseStockInput')?.addEventListener('input', updateLiveTotalStock);
document.addEventListener('input', (e) => {
    if (e.target && e.target.name && e.target.name.includes('variant_stock')) {
        updateLiveTotalStock();
        updateBaseRequirements();
    }
});
updateLiveTotalStock();

// --- Duplicate Product, Size & Color Validation ---
let duplicateCheckTimeout = null;
let isDuplicateDetected = false;
let duplicateErrorMessage = '';

function parseSizesList(rawSizes) {
    if (!rawSizes) return [''];
    let arr = [];
    try {
        const decoded = JSON.parse(rawSizes);
        if (Array.isArray(decoded)) {
            decoded.forEach(item => {
                const val = (typeof item === 'object' && item.value) ? item.value.trim() : String(item).trim();
                if (val) arr.push(val.toLowerCase());
            });
        }
    } catch(e) {
        arr = rawSizes.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    }
    return arr.length > 0 ? Array.from(new Set(arr)) : [''];
}

function showDuplicateAlert(message) {
    isDuplicateDetected = true;
    duplicateErrorMessage = message;
    const box = document.getElementById('duplicateWarningBox');
    const textEl = document.getElementById('duplicateWarningText');
    if (box && textEl) {
        textEl.textContent = message;
        box.style.display = 'flex';
    }
    const saveBtn = document.getElementById('submitProductBtn');
    if (saveBtn) {
        saveBtn.classList.remove('btn-success');
        saveBtn.classList.add('btn-secondary');
        saveBtn.title = message;
    }
}

function clearDuplicateAlert() {
    isDuplicateDetected = false;
    duplicateErrorMessage = '';
    const box = document.getElementById('duplicateWarningBox');
    if (box) {
        box.style.display = 'none';
    }
    document.querySelectorAll('.variant-input-duplicate, .border-danger').forEach(el => {
        el.classList.remove('variant-input-duplicate', 'border-danger');
    });
    const saveBtn = document.getElementById('submitProductBtn');
    if (saveBtn) {
        saveBtn.classList.remove('btn-secondary');
        saveBtn.classList.add('btn-success');
        saveBtn.title = '';
    }
}

async function performDuplicateCheck() {
    const prodNameInput = document.querySelector('input[name="name"]');
    const prodName = prodNameInput ? prodNameInput.value.trim() : '';
    
    // Collect all variation cards
    const cards = document.querySelectorAll('#variantsContainer .variant-card');
    const variations = [];
    
    cards.forEach((card, idx) => {
        const titleInp = card.querySelector('input[name^="variant_title"]');
        const colorInp = card.querySelector('input[name^="variant_color"]');
        const sizeInp = card.querySelector('input[name^="variant_size"]');
        
        const title = titleInp ? titleInp.value.trim() : '';
        const color = colorInp ? colorInp.value.trim() : '';
        const size = sizeInp ? sizeInp.value.trim() : '';
        
        if (title !== '' || color !== '' || size !== '') {
            variations.push({
                color: color,
                size: size,
                variant_title: title,
                card_el: card,
                color_el: colorInp,
                size_el: sizeInp
            });
        }
    });

    // 1. Client-side intra-form check
    const seenCombos = new Map();
    const prodNameLower = prodName.toLowerCase().trim();

    for (let i = 0; i < variations.length; i++) {
        const v = variations[i];
        const vTitle = v.variant_title.trim();
        const vTitleLower = vTitle.toLowerCase();
        const cLower = v.color.toLowerCase().trim();
        const rawSize = v.size.trim();

        // Skip cards where color, size, and custom title are all empty
        if (cLower === '' && rawSize === '' && !vTitle) {
            continue;
        }

        const sizes = parseSizesList(rawSize);

        // Variant title key: empty is '', custom title is vTitleLower
        const titleKey = vTitleLower;

        for (const sz of sizes) {
            // Uniqueness is strictly (Variation Name + Color + Size)
            const key = titleKey + '|||' + cLower + '|||' + sz;

            if (seenCombos.has(key)) {
                const nameDisp = vTitle ? vTitle : (prodName || 'Base Product');
                const cDisp = v.color.trim();
                const szDisp = sz ? sz.trim() : '';

                let comboDesc = '';
                if (cDisp && szDisp) {
                    comboDesc = `with Color '${cDisp}' and Size '${szDisp}'`;
                } else if (cDisp) {
                    comboDesc = `with Color '${cDisp}'`;
                } else if (szDisp) {
                    comboDesc = `with Size '${szDisp}'`;
                }

                if (v.size_el && szDisp) {
                    v.size_el.classList.add('variant-input-duplicate', 'border-danger');
                    const tagifyBox = v.size_el.closest('.tagify');
                    if (tagifyBox) tagifyBox.classList.add('variant-input-duplicate', 'border-danger');
                }
                if (v.color_el && cDisp) {
                    v.color_el.classList.add('variant-input-duplicate', 'border-danger');
                }
                if (vTitle) {
                    const titleInp = v.card_el.querySelector('input[name^="variant_title"]');
                    if (titleInp) titleInp.classList.add('variant-input-duplicate', 'border-danger');
                }

                const descPart = comboDesc ? ` ${comboDesc}` : '';
                const errMsg = `Duplicate variation in form: Variation '${nameDisp}'${descPart} has been added more than once. Different variation names can have the same color/size, but exact duplicate combinations are not allowed.`;
                showDuplicateAlert(errMsg);
                return { duplicate: true, message: errMsg };
            }
            seenCombos.set(key, true);
        }
    }

    if (!prodName && variations.length === 0) {
        clearDuplicateAlert();
        return { duplicate: false };
    }

    // 2. Server-side database check
    try {
        const payloadVariations = variations.map(v => ({
            color: v.color,
            size: v.size,
            variant_title: v.variant_title
        }));
        
        const response = await fetch('check_duplicate_product.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: prodName,
                product_id: 0,
                variations: payloadVariations
            })
        });

        if (response.ok) {
            const result = await response.json();
            if (result && result.duplicate) {
                showDuplicateAlert(result.message);
                return result;
            } else {
                clearDuplicateAlert();
                return { duplicate: false };
            }
        }
    } catch (err) {
        console.warn('Duplicate check request error:', err);
    }

    clearDuplicateAlert();
    return { duplicate: false };
}

function scheduleDuplicateCheck() {
    clearTimeout(duplicateCheckTimeout);
    duplicateCheckTimeout = setTimeout(performDuplicateCheck, 350);
}

// Attach live listeners
document.querySelector('input[name="name"]')?.addEventListener('input', scheduleDuplicateCheck);
const variantsContainerEl = document.getElementById('variantsContainer');
if (variantsContainerEl) {
    variantsContainerEl.addEventListener('input', (e) => {
        if (e.target && e.target.name && (e.target.name.includes('variant_color') || e.target.name.includes('variant_size') || e.target.name.includes('variant_title'))) {
            scheduleDuplicateCheck();
        }
    });
    variantsContainerEl.addEventListener('change', (e) => {
        if (e.target && e.target.name && (e.target.name.includes('variant_color') || e.target.name.includes('variant_size') || e.target.name.includes('variant_title'))) {
            scheduleDuplicateCheck();
        }
    });
}

const addProductForm = document.getElementById('addProductForm');
if (addProductForm) {
    const productDraftKey = 'zora-admin-add-product-draft';

    const resetSubmitBtn = () => {
        const submitBtn = document.getElementById('submitProductBtn');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-save me-2"></i> Save Product';
        }
    };

    window.saveProductDraft = function() {
        if (!addProductForm) return;
        if (typeof jQuery !== 'undefined' && $('#product_description').length > 0 && typeof $('#product_description').summernote === 'function') {
            try {
                $('#product_description').val($('#product_description').summernote('code'));
            } catch (e) {}
        }

        const data = {
            name: addProductForm.querySelector('input[name="name"]')?.value || '',
            brand: addProductForm.querySelector('input[name="brand"]')?.value || '',
            sku: addProductForm.querySelector('input[name="sku"]')?.value || '',
            price: addProductForm.querySelector('input[name="price"]')?.value || '',
            stock: addProductForm.querySelector('input[name="stock"]')?.value || '',
            discount_price: addProductForm.querySelector('input[name="discount_price"]')?.value || '',
            discount_expiry: addProductForm.querySelector('input[name="discount_expiry"]')?.value || '',
            status: addProductForm.querySelector('select[name="status"]')?.value || 'draft',
            short_description: addProductForm.querySelector('input[name="short_description"]')?.value || '',
            description: addProductForm.querySelector('textarea[name="description"]')?.value || '',
            image_url: addProductForm.querySelector('input[name="image_url"]')?.value || '',
            category_ids: document.getElementById('product_categories')?.value || '',
            subcategory_ids: document.getElementById('product_subcategories')?.value || '',
            tags: document.getElementById('product_tags')?.value || '',
            variations: []
        };

        const cards = document.querySelectorAll('#variantsContainer .variant-card');
        cards.forEach((card) => {
            const titleInp = card.querySelector('input[name^="variant_title"]');
            const colorInp = card.querySelector('input[name^="variant_color"]');
            const sizeInp = card.querySelector('input[name^="variant_size"]');
            const priceInp = card.querySelector('input[name^="variant_price"]');
            const stockInp = card.querySelector('input[name^="variant_stock"]');

            data.variations.push({
                title: titleInp ? titleInp.value : '',
                color: colorInp ? colorInp.value : '',
                size: sizeInp ? sizeInp.value : '',
                price: priceInp ? priceInp.value : '',
                stock: stockInp ? stockInp.value : ''
            });
        });

        try {
            const payload = JSON.stringify(data);
            sessionStorage.setItem(productDraftKey, payload);
            localStorage.setItem(productDraftKey, payload);
        } catch (e) {
            console.warn('Draft save error:', e);
        }
    };

    window.restoreProductDraft = function(sourceData) {
        let data = sourceData;
        if (!data) {
            try {
                const raw = sessionStorage.getItem(productDraftKey) || localStorage.getItem(productDraftKey);
                if (raw) data = JSON.parse(raw);
            } catch (e) {
                console.warn('Draft restore parse error:', e);
            }
        }
        if (!data || typeof data !== 'object') return false;

        const hasContent = (data.name || data.brand || data.sku || data.price || data.stock || data.description || data.short_description || data.image_url || data.category_ids || (data.variations && data.variations.length > 0));
        if (!hasContent) return false;

        const setVal = (selector, val) => {
            if (val !== undefined && val !== null && val !== '') {
                const el = addProductForm.querySelector(selector);
                if (el) el.value = val;
            }
        };

        setVal('input[name="name"]', data.name);
        setVal('input[name="brand"]', data.brand);
        setVal('input[name="sku"]', data.sku);
        setVal('input[name="price"]', data.price);
        setVal('input[name="stock"]', data.stock);
        setVal('input[name="discount_price"]', data.discount_price);
        setVal('input[name="discount_expiry"]', data.discount_expiry);
        setVal('input[name="short_description"]', data.short_description);
        setVal('input[name="image_url"]', data.image_url);

        if (data.status) {
            const st = addProductForm.querySelector('select[name="status"]');
            if (st) st.value = data.status;
        }

        if (data.description) {
            const descEl = addProductForm.querySelector('textarea[name="description"]');
            if (descEl) descEl.value = data.description;
            if (typeof jQuery !== 'undefined' && $('#product_description').length > 0 && typeof $('#product_description').summernote === 'function') {
                try {
                    $('#product_description').summernote('code', data.description);
                } catch (e) {}
            }
        }

        // Restore Tagify search tags
        if (data.tags && window.tagsTagify) {
            try {
                window.tagsTagify.removeAllTags();
                window.tagsTagify.addTags(data.tags);
            } catch (e) {}
        }

        // Restore Tagify categories
        if (data.category_ids && window.categoryTagify) {
            try {
                let catTags = data.category_ids;
                try { if (typeof catTags === 'string') catTags = JSON.parse(catTags); } catch (e) {}
                window.categoryTagify.removeAllTags();
                window.categoryTagify.addTags(catTags);
            } catch (e) {}
        }

        // Restore Tagify subcategories
        if (data.subcategory_ids && window.subcategoryTagify) {
            try {
                let subTags = data.subcategory_ids;
                try { if (typeof subTags === 'string') subTags = JSON.parse(subTags); } catch (e) {}
                window.subcategoryTagify.removeAllTags();
                window.subcategoryTagify.addTags(subTags);
            } catch (e) {}
        }

        // Restore Variations
        if (Array.isArray(data.variations) && data.variations.length > 0) {
            const variantsContainer = document.getElementById('variantsContainer');
            if (variantsContainer) {
                variantsContainer.innerHTML = '';
                variantCounter = 0;
                data.variations.forEach((v, i) => {
                    addNewVariationRow();
                    const card = variantsContainer.children[i];
                    if (card) {
                        const colorInp = card.querySelector('input[name^="variant_color"]');
                        const sizeInp = card.querySelector('input[name^="variant_size"]');
                        const priceInp = card.querySelector('input[name^="variant_price"]');
                        const stockInp = card.querySelector('input[name^="variant_stock"]');
                        const titleInp = card.querySelector('input[name^="variant_title"]');

                        if (colorInp && v.color !== undefined) colorInp.value = v.color;
                        if (priceInp && v.price !== undefined) priceInp.value = v.price;
                        if (stockInp && v.stock !== undefined) stockInp.value = v.stock;
                        if (titleInp && v.title !== undefined) titleInp.value = v.title;

                        if (sizeInp && v.size !== undefined && v.size !== '') {
                            if (sizeInp.__tagify) {
                                try {
                                    let szVal = v.size;
                                    try { if (typeof szVal === 'string') szVal = JSON.parse(szVal); } catch (e) {}
                                    sizeInp.__tagify.removeAllTags();
                                    sizeInp.__tagify.addTags(szVal);
                                } catch (e) {
                                    sizeInp.value = v.size;
                                }
                            } else {
                                sizeInp.value = v.size;
                            }
                        }
                    }
                });
            }
        }

        if (data.image_url) {
            const urlInp = document.getElementById('imageUrlInput');
            if (urlInp) {
                urlInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }

        updateLiveTotalStock();
        updateBaseRequirements();
        return true;
    };

    window.discardDraft = function() {
        if (confirm('Are you sure you want to clear the form? All entered details will be reset.')) {
            try {
                sessionStorage.removeItem(productDraftKey);
                localStorage.removeItem(productDraftKey);
            } catch (e) {}
            window.location.href = 'add_product.php';
        }
    };

    function validateProductForm() {
        let isValid = true;
        let firstInvalidEl = null;

        // Clear previous validation styling
        addProductForm.querySelectorAll('.is-invalid, .border-danger, .zora-field-invalid').forEach(el => {
            el.classList.remove('is-invalid', 'border-danger');
            if (window.ZoraValidator) window.ZoraValidator.clearFieldError(el);
        });

        // 1. Validate Product Name
        const nameInput = addProductForm.querySelector('input[name="name"]');
        const nameVal = nameInput ? nameInput.value.trim() : '';
        if (!nameVal) {
            isValid = false;
            if (window.ZoraValidator && nameInput) {
                window.ZoraValidator.showFieldError(nameInput, 'Product Name is required. Please enter a product name.');
            }
            if (!firstInvalidEl) firstInvalidEl = nameInput;
        }

        // 2. Validate Categories
        const categoryInput = document.getElementById('product_categories');
        let hasCategory = false;
        if (window.categoryTagify && Array.isArray(window.categoryTagify.value) && window.categoryTagify.value.length > 0) {
            hasCategory = true;
        } else if (categoryInput && categoryInput.value.trim() && categoryInput.value.trim() !== '[]') {
            hasCategory = true;
        }

        if (!hasCategory) {
            const catContainer = categoryInput ? categoryInput.closest('.tagify') || categoryInput : null;
            isValid = false;
            if (window.ZoraValidator && catContainer) {
                window.ZoraValidator.showFieldError(catContainer, 'At least one category is required. Please choose a category.');
            }
            if (!firstInvalidEl) firstInvalidEl = catContainer || categoryInput;
        }

        // 3. Validate Price & Stock vs Variations
        const variantCards = document.querySelectorAll('#variantsContainer .variant-card');
        if (variantCards.length === 0) {
            // Single standard item without variations
            const priceInput = document.getElementById('basePriceInput');
            const stockInput = document.getElementById('baseStockInput');

            const priceVal = priceInput ? priceInput.value.trim() : '';
            if (priceVal === '' || parseFloat(priceVal) <= 0) {
                isValid = false;
                if (window.ZoraValidator && priceInput) {
                    window.ZoraValidator.showFieldError(priceInput, 'Base price is required and must be greater than 0.');
                }
                if (!firstInvalidEl) firstInvalidEl = priceInput;
            }

            const stockVal = stockInput ? stockInput.value.trim() : '';
            if (stockVal === '' || parseInt(stockVal) < 0) {
                isValid = false;
                if (window.ZoraValidator && stockInput) {
                    window.ZoraValidator.showFieldError(stockInput, 'Base stock quantity is required. Please enter available quantity.');
                }
                if (!firstInvalidEl) firstInvalidEl = stockInput;
            }
        } else {
            // Variations are present: Every variation must have an available quantity
            variantCards.forEach((card, idx) => {
                const stockInp = card.querySelector('input[name^="variant_stock"]');
                const stockVal = stockInp ? stockInp.value.trim() : '';
                if (stockVal === '' || parseInt(stockVal) < 0) {
                    isValid = false;
                    if (window.ZoraValidator && stockInp) {
                        window.ZoraValidator.showFieldError(stockInp, `Available quantity is required for Option #${idx + 1}.`);
                    }
                    if (!firstInvalidEl) firstInvalidEl = stockInp;
                }
            });
        }

        if (!isValid) {
            resetSubmitBtn();
            if (firstInvalidEl) {
                firstInvalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                if (typeof firstInvalidEl.focus === 'function') {
                    firstInvalidEl.focus();
                }
            }
            return false;
        }

        return true;
    }

    // Attach real-time validation clearing
    addProductForm.querySelector('input[name="name"]')?.addEventListener('input', function() {
        this.classList.remove('is-invalid', 'border-danger');
    });
    document.getElementById('basePriceInput')?.addEventListener('input', function() {
        this.classList.remove('is-invalid', 'border-danger');
    });
    document.getElementById('baseStockInput')?.addEventListener('input', function() {
        this.classList.remove('is-invalid', 'border-danger');
    });

    // Auto-save draft on any user input
    addProductForm.addEventListener('input', saveProductDraft);
    addProductForm.addEventListener('change', saveProductDraft);

    // Form submission with validation
    addProductForm.addEventListener('submit', async function(e) {
        // 1. Immediately save current state to draft
        saveProductDraft();

        // 2. Validate all required fields
        if (!validateProductForm()) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }

        // 3. Run duplicate check
        const dupCheck = await performDuplicateCheck();
        if (dupCheck && dupCheck.duplicate) {
            e.preventDefault();
            e.stopPropagation();
            resetSubmitBtn();
            if (typeof customAlert === 'function') {
                customAlert(dupCheck.message, "Duplicate Product Detected", "warning");
            } else if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Duplicate Product Detected',
                    text: dupCheck.message,
                    customClass: { popup: 'zora-swal-popup' }
                });
            }
            const warnBox = document.getElementById('duplicateWarningBox');
            if (warnBox) warnBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return false;
        }

        // 4. Sync Summernote code to description textarea
        if (typeof jQuery !== 'undefined' && $('#product_description').length > 0 && typeof $('#product_description').summernote === 'function') {
            $('#product_description').val($('#product_description').summernote('code'));
        }

        // 5. Disable file inputs without files attached to avoid PHP max_file_uploads limits
        addProductForm.querySelectorAll('input[type="file"]').forEach(inp => {
            if (!inp.files || inp.files.length === 0) {
                inp.disabled = true;
            }
        });

        // 6. Set loading state on submit button
        const submitBtn = document.getElementById('submitProductBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i> Saving Product...';
        }

        // NOTE: We do NOT remove the draft here!
        // The draft is safely kept so if the server returns any error, all data is retained.
    });

    // Restore draft on load
    document.addEventListener('DOMContentLoaded', function() {
        const hasMsg = <?= isset($_GET['msg']) ? 'true' : 'false' ?>;
        if (hasMsg) {
            try {
                sessionStorage.removeItem(productDraftKey);
                localStorage.removeItem(productDraftKey);
            } catch (e) {}
            return;
        }

        if (window.serverOldFormData) {
            restoreProductDraft(window.serverOldFormData);
            const banner = document.getElementById('draftRestoredBanner');
            if (banner) banner.style.display = 'block';
        } else {
            const restored = restoreProductDraft();
            if (restored) {
                const banner = document.getElementById('draftRestoredBanner');
                if (banner) banner.style.display = 'block';
            }
        }
    });

    if (typeof jQuery !== 'undefined') {
        $(document).ready(function() {
            if ($('#product_description').length > 0 && typeof $('#product_description').summernote === 'function') {
                const descVal = $('#product_description').val();
                if (descVal) {
                    $('#product_description').summernote('code', descVal);
                }
            }
        });
    }
}
</script>

<?php require_once 'includes/footer.php'; ?>
