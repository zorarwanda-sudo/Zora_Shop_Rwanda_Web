<?php
require_once 'includes/header.php';
date_default_timezone_set('Africa/Kigali');

$product_code = $_GET['code'] ?? '';
$product_id = is_string($product_code) ? decode_id($product_code) : null;
if ($product_id === null && isset($_GET['id'])) {
    $legacy_product_id = (int) $_GET['id'];
    if ($legacy_product_id > 0) {
        header('Location: edit_product.php?code=' . urlencode(encode_id($legacy_product_id)), true, 302);
        exit;
    }
}
$product_id = (int) $product_id;
$product_query = mysqli_query($conn, "SELECT * FROM products WHERE id = $product_id");

if (!$product_query || mysqli_num_rows($product_query) == 0) {
    echo "<div class='container py-5 text-center'><h3>Product not found.</h3><a href='products.php' class='btn btn-primary mt-3'>Back to Products</a></div>";
    require_once 'includes/footer.php';
    exit;
}

$product = mysqli_fetch_assoc($product_query);

$cats_query = mysqli_query($conn, "SELECT * FROM categories ORDER BY name ASC");
$categories = [];
while ($c = mysqli_fetch_assoc($cats_query)) {
    $categories[] = $c;
}
$selected_category_names = [];
$selected_subcategory_names = [];
$selected_categories_q = mysqli_query($conn, "SELECT c.name, c.parent_id FROM product_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.product_id = $product_id ORDER BY c.parent_id IS NOT NULL, c.name");
if ($selected_categories_q) {
    while ($selected_category = mysqli_fetch_assoc($selected_categories_q)) {
        if (!empty($selected_category['parent_id'])) {
            $selected_subcategory_names[] = $selected_category['name'];
        } else {
            $selected_category_names[] = $selected_category['name'];
        }
    }
}
if (empty($selected_category_names) && !empty($product['category_id'])) {
    foreach ($categories as $category) {
        if ((int)$category['id'] === (int)$product['category_id']) {
            $selected_category_names[] = $category['name'];
            break;
        }
    }
}

// Fetch all product images and categorize base gallery vs variation photos
$all_images_q = mysqli_query($conn, "SELECT * FROM product_images WHERE product_id = $product_id ORDER BY id ASC");
$gallery_photos = [];
$existing_variants = [];
$variant_extra_photos = [];

if ($all_images_q) {
    $raw_images = [];
    while ($img_row = mysqli_fetch_assoc($all_images_q)) {
        $raw_images[] = $img_row;
    }

    // 1. Separate variations (primary records: is_gallery = 0 and color_name != 'Gallery')
    foreach ($raw_images as $r) {
        $c = strtolower(trim($r['color_name'] ?? ''));
        $is_gal = ((int)($r['is_gallery'] ?? 0) === 1) || ($c === 'gallery');
        if (!$is_gal) {
            $existing_variants[] = $r;
        }
    }

    // 2. Separate base gallery photos vs variation extra photos
    foreach ($raw_images as $r) {
        $c = strtolower(trim($r['color_name'] ?? ''));
        $is_gal = ((int)($r['is_gallery'] ?? 0) === 1) || ($c === 'gallery');
        if (!$is_gal) continue; // Already an existing_variant

        $r_vname = trim($r['variant_name'] ?? '');
        $r_cname = trim($r['color_name'] ?? '');
        $matched_var_id = null;

        // Match every stored variation attribute so shared titles or colors do not
        // attach this photo to an earlier variation.
        if ($c !== 'gallery' && (!empty($r_vname) || !empty($r_cname))) {
            foreach ($existing_variants as $ev) {
                $ev_vname = trim($ev['variant_name'] ?? '');
                $ev_cname = trim($ev['color_name'] ?? '');
                $ev_sizes = trim($ev['sizes'] ?? '');
                $r_sizes = trim($r['sizes'] ?? '');
                $title_matches = $r_vname === '' || ($ev_vname !== '' && strcasecmp($r_vname, $ev_vname) === 0);
                $color_matches = $r_cname === '' || ($ev_cname !== '' && strcasecmp($r_cname, $ev_cname) === 0);
                $sizes_match = $r_sizes === '' || ($ev_sizes !== '' && strcasecmp($r_sizes, $ev_sizes) === 0);
                if ($title_matches && $color_matches && $sizes_match) {
                    $matched_var_id = $ev['id'];
                    break;
                }
            }
        }

        if ($matched_var_id !== null) {
            if (!isset($variant_extra_photos[$matched_var_id])) {
                $variant_extra_photos[$matched_var_id] = [];
            }
            $variant_extra_photos[$matched_var_id][] = $r;
        } else {
            $gallery_photos[] = $r;
        }
    }
}

// Group existing variants by color into color cards for the Variations Builder
$pv_initial_groups = [];
$pv_group_map = [];
$pv_g_idx = 0;
foreach ($existing_variants as $ev) {
    $raw_color = trim((string)($ev['color_name'] ?? ''));
    $g_map_key = $raw_color !== '' ? strtolower($raw_color) : ('__nocolor_' . (int)$ev['id']);
    if (!isset($pv_group_map[$g_map_key])) {
        $cKey = 'ex_' . ($pv_g_idx++);
        $pv_group_map[$g_map_key] = count($pv_initial_groups);
        $is_base_img = empty($ev['image_path']) || $ev['image_path'] === ($product['image'] ?? '');
        $pv_initial_groups[] = [
            'key' => $cKey,
            'color' => $raw_color,
            'main_image' => $is_base_img ? '' : (string)$ev['image_path'],
            'extra_images' => [],
            'rows' => []
        ];
    }
    $gi = $pv_group_map[$g_map_key];
    // Clean size display (strip Tagify JSON if stored as JSON)
    $raw_sz = trim((string)($ev['sizes'] ?? ''));
    $sz_disp = $raw_sz;
    if ($raw_sz !== '' && $raw_sz[0] === '[') {
        $decoded_sz = json_decode(html_entity_decode($raw_sz), true);
        if (is_array($decoded_sz)) {
            $parts = [];
            foreach ($decoded_sz as $item) {
                $v_s = trim(is_array($item) ? ($item['value'] ?? '') : (string)$item);
                if ($v_s !== '') $parts[] = $v_s;
            }
            $sz_disp = implode(', ', $parts);
        }
    }
    $pv_initial_groups[$gi]['rows'][] = [
        'id' => (int)$ev['id'],
        'size' => $sz_disp,
        'stock' => (int)($ev['stock'] ?? 0),
        'price' => isset($ev['price']) && (float)$ev['price'] > 0 && (float)$ev['price'] != (float)($product['price'] ?? 0) ? $ev['price'] : ''
    ];
    if (!empty($variant_extra_photos[$ev['id']])) {
        foreach ($variant_extra_photos[$ev['id']] as $ex_p) {
            $already = false;
            foreach ($pv_initial_groups[$gi]['extra_images'] as $existing_ex) {
                if ((int)$existing_ex['id'] === (int)$ex_p['id']) { $already = true; break; }
            }
            if (!$already) {
                $pv_initial_groups[$gi]['extra_images'][] = [
                    'id' => (int)$ex_p['id'],
                    'image_path' => (string)$ex_p['image_path']
                ];
            }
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
    padding: 24px;
    text-align: center;
    background: var(--bg2);
    cursor: pointer;
    transition: all 0.3s ease;
    position: relative;
    min-height: 200px;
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
    font-size: 0.95rem;
    color: var(--text);
    margin-top: 8px;
}
.drop-zone-icon {
    font-size: 2.3rem;
    color: var(--accent);
}

.gallery-drop-zone {
    border: 2px dashed var(--border);
    border-radius: 10px;
    padding: 16px;
    text-align: center;
    background: var(--bg1);
    cursor: pointer;
    transition: 0.2s;
}
.gallery-drop-zone:hover {
    border-color: var(--accent);
}

/* Image Preview */
.preview-container {
    width: 100%;
    height: 100%;
    position: absolute;
    top: 0;
    left: 0;
    background: var(--bg1);
    border-radius: 10px;
    overflow: hidden;
}
.preview-image {
    width: 100%;
    height: 100%;
    object-fit: contain;
    padding: 8px;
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
.gallery-photo-card {
    position: relative;
    width: 76px;
    height: 76px;
    border-radius: 8px;
    overflow: hidden;
    border: 2px solid var(--border);
    transition: all 0.2s ease;
    background: var(--bg2);
    flex-shrink: 0;
}
.gallery-photo-card:hover {
    transform: translateY(-2px);
    border-color: var(--accent);
    box-shadow: 0 4px 10px rgba(0,0,0,0.12);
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
    padding: 14px 16px;
    margin-bottom: 14px;
    position: relative;
    transition: all 0.25s ease;
}
.variant-card:hover {
    border-color: rgba(251, 124, 0, 0.5);
    box-shadow: 0 4px 18px rgba(0,0,0,0.06);
}
.variant-card.marked-delete {
    opacity: 0.4;
    border-color: #ef4444 !important;
    background: rgba(239, 68, 68, 0.05) !important;
    pointer-events: none;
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
    border-radius: 6px;
    display: block;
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
.edit-product-layout > .edit-media-column,
.edit-product-layout > .edit-details-column {
    min-width: 0;
}
.edit-product-layout .admin-card {
    box-shadow: 0 6px 22px rgba(15, 23, 42, 0.06);
}
.edit-product-layout .form-label {
    color: var(--text);
    font-weight: 700;
}
.edit-product-layout .drop-zone {
    min-height: 360px;
}
.edit-product-layout .preview-image {
    padding: 16px;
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

<div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
    <div class="small fw-semibold" style="color: var(--text2);"><i class="fas fa-tag me-1 text-accent"></i> <?= htmlspecialchars($product['name']) ?></div>
    <div class="d-flex gap-2 align-items-center">
        <a href="<?= htmlspecialchars(product_url((int) $product_id), ENT_QUOTES, 'UTF-8') ?>" target="_blank" class="btn btn-sm btn-outline-primary"><i class="fas fa-external-link-alt me-1"></i> View Live</a>
        <a href="products.php" class="btn btn-sm btn-secondary"><i class="fas fa-arrow-left me-1"></i> Back to Products</a>
    </div>
</div>

<?php if (isset($_GET['msg'])): ?>
    <div class="alert alert-success alert-dismissible fade show mb-4" role="alert">
        <i class="fas fa-check-circle me-1"></i> <?= htmlspecialchars($_GET['msg']) ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>
<?php endif; ?>
<?php if (isset($_GET['error'])): ?>
    <div class="alert alert-danger alert-dismissible fade show mb-4" role="alert">
        <i class="fas fa-exclamation-triangle me-1"></i> <?= htmlspecialchars($_GET['error']) ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>
<?php endif; ?>

<form action="actions.php" method="POST" enctype="multipart/form-data" id="editProductForm">
    <input type="hidden" name="action" value="update_product_advanced">
    <input type="hidden" name="product_id" value="<?= $product_id ?>">
    <input type="hidden" name="primary_source" id="primarySource" value="existing_main">
    <input type="hidden" name="primary_image_index" id="primaryImageIndex" value="0">
    <input type="hidden" name="selected_gallery_id" id="selectedGalleryId" value="0">
    
    <div class="row g-4 edit-product-layout">
        <!-- Left Column: Primary & Gallery Images -->
        <div class="col-lg-7 edit-media-column">
            <!-- Primary Image -->
            <div class="admin-card p-4 mb-4">
                <h5 class="mb-2"><i class="fas fa-image me-2 text-accent"></i>Primary Product Image</h5>
                <p class="text-muted small mb-3">Main photo displayed on catalog and product screen. You can select <strong>one or more new images</strong> or click <strong class="text-warning"><i class="fas fa-star"></i> Set 1st</strong> on any gallery photo below to make it the <strong>First on Screen</strong>.</p>
                
                <div class="drop-zone" id="dropZone">
                    <div id="dropPrompt" style="<?= !empty($product['image']) ? 'display:none;' : '' ?>">
                        <i class="fas fa-cloud-upload-alt drop-zone-icon"></i>
                        <div class="drop-zone-prompt">Click or drag new image(s) here</div>
                        <small class="text-muted d-block mt-1">JPG, PNG, WEBP (Multiple allowed for Gallery)</small>
                        <button type="button" class="btn btn-sm btn-primary mt-3" onclick="triggerAddMorePrimary(event)"><i class="fas fa-folder-open me-1"></i> Choose Photos</button>
                    </div>
                    
                    <div class="preview-container" id="previewContainer" style="<?= !empty($product['image']) ? 'display:block;' : 'display:none;' ?>">
                        <span class="badge bg-warning text-dark position-absolute shadow-sm" id="primarySignBadge" style="top: 10px; left: 10px; font-size: 0.78rem; padding: 6px 11px; border-radius: 6px; z-index: 20; font-weight: 700;"><i class="fas fa-star text-dark me-1"></i> First on Screen (Main Photo)</span>
                        <img src="<?= !empty($product['image']) ? '../uploads/' . htmlspecialchars($product['image']) : '' ?>" id="previewImage" class="preview-image" alt="Preview">
                        <button type="button" class="main-preview-remove-btn" id="removePrimaryMainBtn" title="Remove this photo" onclick="removePrimaryFile(0, event); return false;" style="display:none;">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    
                    <input type="file" name="primary_images[]" id="fileInput" accept="image/*" multiple style="display: none;">
                </div>
                
                <div class="mt-2 d-flex justify-content-center gap-2 align-items-center flex-wrap" id="primaryActionsBar" style="<?= !empty($product['image']) ? 'display:flex;' : 'display:none !important;' ?>">
                    <button type="button" class="btn btn-sm btn-primary" id="addMorePrimaryBtn" onclick="triggerAddMorePrimary(event)"><i class="fas fa-plus me-1"></i> Add More Photos</button>
                    <button type="button" class="btn btn-sm btn-outline-danger" id="clearImagesBtn" onclick="clearPrimarySelection(event)"><i class="fas fa-undo me-1"></i> Reset Selection</button>
                </div>

                <div id="primaryExtraPreviews" class="mt-3" style="display:none;"></div>
                
                <div class="mt-3">
                    <label class="form-label text-muted small text-uppercase fw-bold">Or Provide New Image URL</label>
                    <input type="url" name="image_url" id="imageUrlInput" class="form-control" placeholder="https://example.com/image.jpg">
                </div>

                <div class="mt-4 pt-3 border-top" id="currentGallerySection" style="<?= empty($gallery_photos) ? 'display:none;' : '' ?>">
                    <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-1">
                        <label class="form-label text-muted small text-uppercase fw-bold mb-0">Current Gallery Photos (<span id="galleryCountText"><?= count($gallery_photos) ?></span>)</label>
                        <span class="text-muted small" style="font-size:0.75rem;">Click <strong class="text-warning"><i class="fas fa-star"></i> Set 1st</strong> on any photo to make it the first photo on screen</span>
                    </div>
                    <div class="d-flex gap-2 flex-wrap" id="currentGalleryList">
                        <?php foreach ($gallery_photos as $gp): ?>
                            <div class="position-relative gallery-photo-card" id="gal_item_<?= $gp['id'] ?>" title="Gallery Photo">
                                <img src="../uploads/<?= htmlspecialchars($gp['image_path']) ?>" style="width:100%; height:100%; object-fit:cover;" alt="Gallery Photo">
                                <button type="button" class="thumb-remove-btn" onclick="deleteGalleryPhoto(<?= $gp['id'] ?>, <?= $product_id ?>, this); return false;" title="Delete photo"><i class="fas fa-times"></i></button>
                                <button type="button" class="set-primary-badge-btn" onclick="makeGalleryPhotoPrimary(<?= $gp['id'] ?>, <?= $product_id ?>, '<?= htmlspecialchars($gp['image_path']) ?>', event); return false;" title="Make this the first photo shown on screen">
                                    <i class="fas fa-star text-warning me-1"></i> Set 1st
                                </button>
                            </div>
                        <?php endforeach; ?>
                    </div>
                </div>
            </div>

            <div class="admin-card p-4">
                <label class="form-label fw-bold">Product Description</label>
                <textarea name="description" id="product_description" class="form-control" rows="8" placeholder="Write detailed product description, specifications, and features..."><?= htmlspecialchars($product['description'] ?? '') ?></textarea>
                <small class="text-muted d-block mt-1">Rich formatting, bullet points, and product details are preserved.</small>
            </div>
        </div>
        
        <!-- Right Column: Basic Information -->
        <div class="col-lg-5 edit-details-column">
            <div class="admin-card p-4 h-100">
                <h5 class="mb-4"><i class="fas fa-info-circle me-2 text-accent"></i>Basic Information</h5>
                
                <div class="row g-3">
                    <div class="col-md-12">
                        <label class="form-label">Product Name <span class="text-danger">*</span></label>
                        <input type="text" name="name" class="form-control" value="<?= htmlspecialchars($product['name']) ?>" required>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Brand <span class="text-muted">(Optional)</span></label>
                        <input type="text" name="brand" class="form-control" maxlength="150" value="<?= htmlspecialchars($product['brand'] ?? '') ?>" placeholder="e.g. Nike">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">SKU <span class="text-muted">(Optional)</span></label>
                        <input type="text" name="sku" class="form-control" maxlength="100" value="<?= htmlspecialchars($product['sku'] ?? '') ?>" placeholder="e.g. NK-AIR-001">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Base Price (RFW) <span class="text-danger">*</span></label>
                        <input type="number" step="0.01" name="price" id="basePriceInput" class="form-control" value="<?= htmlspecialchars($product['price']) ?>" placeholder="Required when no variations are added">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Base Stock <span class="text-danger">*</span></label>
                        <input type="number" name="stock" id="baseStockInput" class="form-control" value="<?= htmlspecialchars(isset($product['base_stock']) && $product['base_stock'] !== null ? $product['base_stock'] : $product['stock']) ?>" placeholder="Required when no variations are added" min="0">
                        <div class="mt-2 d-flex align-items-center gap-2">
                            <span class="badge py-1 px-2 text-dark" style="background: var(--bg3); border: 1px solid var(--border); font-size: 0.8rem;">
                                <i class="fas fa-calculator text-accent me-1"></i> Total Inventory: <strong id="liveTotalStockText" class="text-primary ms-1"><?= (int)$product['stock'] ?></strong> units
                            </span>
                        </div>
                        <small class="text-muted">Main stock quantity for the base product.</small>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Discount Price (RFW) <span class="text-muted">(Optional)</span></label>
                        <input type="number" step="0.01" name="discount_price" class="form-control" value="<?= !empty($product['discount_price']) ? htmlspecialchars($product['discount_price']) : '' ?>" placeholder="0.00">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Discount Expiry <span class="text-muted">(Optional)</span></label>
                        <input type="datetime-local" name="discount_expiry" class="form-control" min="<?= date('Y-m-d\TH:i') ?>" value="<?= (!empty($product['discount_expiry']) && $product['discount_expiry'] !== '0000-00-00 00:00:00') ? date('Y-m-d\TH:i', strtotime($product['discount_expiry'])) : '' ?>">
                        <small class="text-muted d-block mt-1"><i class="far fa-clock me-1"></i> Kigali time (EAT): <strong class="zora-kigali-clock"><?= date('M d, Y H:i:s') ?></strong> — discount is removed automatically at this time.</small>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Status <span class="text-danger">*</span></label>
                        <select name="status" class="form-select" required>
                            <option value="draft" <?= (($product['status'] ?? '') === 'draft') ? 'selected' : '' ?>>Draft</option>
                            <option value="active" <?= (($product['status'] ?? 'draft') === 'active') ? 'selected' : '' ?>>Active</option>
                        </select>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label">Categories <span class="text-danger">*</span></label>
                        <input name="category_ids" id="product_categories" class="form-control" value="<?= htmlspecialchars(implode(', ', $selected_category_names)) ?>" placeholder="Search and add one or more categories">
                    </div>
                    <div class="col-md-12">
                        <label class="form-label">Subcategory</label>
                        <input name="subcategory_ids" id="product_subcategories" class="form-control" value="<?= htmlspecialchars(implode(', ', $selected_subcategory_names)) ?>" placeholder="Select subcategories (optional)">
                    </div>
                    
                    <div class="col-12 mt-3">
                        <label class="form-label">Search Tags</label>
                        <input name="tags" class="form-control" id="product_tags" value="<?= htmlspecialchars($product['tags'] ?? '') ?>" placeholder="e.g. electronics, modern, fast">
                        <small class="text-muted">Paste any keywords separated by commas or newlines. Products are matched directly by these tags.</small>
                    </div>
                </div>
            </div>

        </div>
    </div>

    <div class="admin-card p-4 mt-4">
        <label class="form-label fw-bold">Short Description</label>
        <input type="text" name="short_description" class="form-control" maxlength="500" value="<?= htmlspecialchars($product['short_description'] ?? '') ?>" placeholder="A short summary shown below the product name">
        <small class="text-muted d-block mt-1">Keep this brief so customers can scan it quickly.</small>
    </div>

    <?php require __DIR__ . '/includes/product_seo_preview.php'; ?>
    
    <!-- Color-Grouped Variations Builder -->
    <?php
    $pv_mode = 'edit';
    $pv_product_id = $product_id;
    require __DIR__ . '/includes/product_variations_builder.php';
    ?>

    <div class="mt-4 mb-5 d-flex justify-content-end align-items-center flex-wrap gap-2 text-end" id="productFormActions">
        <a href="products.php" class="btn btn-outline-secondary btn-sm" onclick="return customConfirm(event, 'Cancel and leave without saving these changes?')"><i class="fas fa-times me-1"></i> Cancel</a>
        <button type="submit" id="submitEditProductBtn" class="btn btn-primary px-3 py-2 shadow-sm"><i class="fas fa-save me-1"></i> Save Product</button>
    </div>

    <script>
    (() => {
        const form = document.querySelector('#editProductForm');
        const details = form?.querySelector('.edit-details-column');
        const media = form?.querySelector('.edit-media-column');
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

        const actions = form.querySelector('#productFormActions') || form.querySelector('#submitEditProductBtn')?.closest('.text-end');
        if (actions) {
            actions.classList.remove('mt-4', 'mb-5');
            actions.classList.add('product-side-actions');
            visibility.after(actions);
        }
    })();
    </script>
</form>

<!-- Form for deleting individual gallery photo -->
<form id="deleteGalleryForm" action="actions.php" method="POST" style="display:none;">
    <input type="hidden" name="action" value="delete_gallery_image">
    <input type="hidden" name="image_id" id="deleteGalleryImageId">
    <input type="hidden" name="product_id" value="<?= $product_id ?>">
</form>

<script>
const baseProductImage = "<?= htmlspecialchars($product['image'] ?? '') ?>";

// Tagify with paste and multi-delimiter support safely
try {
    const tagsInputEl = document.getElementById('product_tags');
    if (tagsInputEl && typeof Tagify !== 'undefined') {
        new Tagify(tagsInputEl, {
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
    const categoryTagify = new Tagify(categoryInput, { whitelist: categories, enforceWhitelist: true, duplicates: false, dropdown: { enabled: 0, closeOnSelect: false } });
    const subcategoryTagify = new Tagify(subcategoryInput, { whitelist: subcategories, tagTextProp: 'name', enforceWhitelist: true, duplicates: false, dropdown: { enabled: 0, closeOnSelect: false } });
    const updateSubcategories = () => {
        const parentNames = new Set(categoryTagify.value.map(item => String(item.value).toLowerCase()));
        const parentIds = new Set(categories.filter(item => parentNames.has(String(item.value).toLowerCase())).map(item => item.id));
        subcategoryTagify.settings.whitelist = subcategories.filter(item => parentIds.has(item.parent));
        const retainedSubcategories = subcategoryTagify.value.filter(item => parentIds.has(String(item.parent)));
        if (retainedSubcategories.length !== subcategoryTagify.value.length) {
            subcategoryTagify.removeAllTags();
            if (retainedSubcategories.length > 0) subcategoryTagify.addTags(retainedSubcategories, true, true);
        }
    };
    categoryTagify.on('change', updateSubcategories);
    updateSubcategories();
}
initializeCategoryPicker();

// Initialize Tagify on existing variation Size input fields only
try {
    document.querySelectorAll('input[name^="existing_variant_size"]').forEach(inp => {
        if (typeof Tagify !== 'undefined') {
            const sizeTagify = new Tagify(inp, {
                delimiters: ",|\n|\r|;",
                trim: true,
                pasteAsTags: true,
                duplicates: false,
                addTagOnBlur: true,
                placeholder: "e.g. 42, XL"
            });
            sizeTagify.on('change', () => {
                if (typeof scheduleDuplicateCheck === 'function') scheduleDuplicateCheck();
            });
        }
    });
} catch (e) {
    console.warn('Existing size Tagify init error:', e);
}

// --- Primary Image Drag & Drop (Supports multiple photos, appending, and (x) deletion) ---
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const previewContainer = document.getElementById('previewContainer');
const previewImage = document.getElementById('previewImage');
const dropPrompt = document.getElementById('dropPrompt');
const primaryActionsBar = document.getElementById('primaryActionsBar');
const clearImagesBtn = document.getElementById('clearImagesBtn');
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
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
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
    
    const primarySrcInp = document.getElementById('primarySource');
    if (primarySrcInp) primarySrcInp.value = 'new_upload';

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
    const primarySrcInp = document.getElementById('primarySource');
    if (primarySrcInp) primarySrcInp.value = 'existing_main';

    const primaryIndexInp = document.getElementById('primaryImageIndex');
    if (primaryIndexInp) primaryIndexInp.value = 0;

    primaryDT = new DataTransfer();
    fileInput.files = primaryDT.files;
    fileInput.value = '';
    const imgUrlInp = document.getElementById('imageUrlInput');
    if (imgUrlInp) imgUrlInp.value = '';
    const origSrc = "<?= !empty($product['image']) ? '../uploads/' . htmlspecialchars($product['image']) : '' ?>";
    const badge = document.getElementById('primarySignBadge');
    if (origSrc) {
        previewImage.src = origSrc;
        previewContainer.style.display = 'block';
        dropPrompt.style.display = 'none';
        if (primaryActionsBar) primaryActionsBar.style.setProperty('display', 'flex', 'important');
        const removeMainBtn = document.getElementById('removePrimaryMainBtn');
        if (removeMainBtn) removeMainBtn.style.display = 'none';
        if (badge) badge.innerHTML = '<i class="fas fa-star text-dark me-1"></i> First on Screen (Main Photo)';
    } else {
        previewImage.src = '';
        previewContainer.style.display = 'none';
        dropPrompt.style.display = 'block';
        if (primaryActionsBar) primaryActionsBar.style.setProperty('display', 'none', 'important');
    }
    if (primaryExtraPreviews) {
        primaryExtraPreviews.innerHTML = '';
        primaryExtraPreviews.style.display = 'none';
    }
};

function renderPrimaryPreviews() {
    const files = primaryDT.files;
    if (!files || files.length === 0) {
        clearPrimarySelection();
        return;
    }
    if (primarySelectedIndex >= files.length) {
        primarySelectedIndex = 0;
    }

    const primarySrcInp = document.getElementById('primarySource');
    if (primarySrcInp) primarySrcInp.value = 'new_upload';

    const primaryIndexInp = document.getElementById('primaryImageIndex');
    if (primaryIndexInp) primaryIndexInp.value = primarySelectedIndex;

    const chosenFile = files[primarySelectedIndex];
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        dropPrompt.style.display = 'none';
        previewContainer.style.display = 'block';
        if (primaryActionsBar) primaryActionsBar.style.setProperty('display', 'flex', 'important');
        const removeMainBtn = document.getElementById('removePrimaryMainBtn');
        if (removeMainBtn) {
            removeMainBtn.style.display = 'flex';
            removeMainBtn.onclick = function(ev) {
                removePrimaryFile(primarySelectedIndex, ev);
                return false;
            };
        }
        const imgUrlInp = document.getElementById('imageUrlInput');
        if (imgUrlInp) imgUrlInp.value = '';
        const badge = document.getElementById('primarySignBadge');
        if (badge) badge.innerHTML = '<i class="fas fa-star text-dark me-1"></i> New: First on Screen (Main Photo)';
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
            
            const listDiv = document.createElement('div');
            listDiv.className = 'd-flex gap-2 flex-wrap align-items-center';
            for (let i = 0; i < files.length; i++) {
                const extraFile = files[i];
                const extraReader = new FileReader();
                const fileIdx = i;
                extraReader.onload = (ev) => {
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
                    listDiv.appendChild(thumb);
                };
                extraReader.readAsDataURL(extraFile);
            }
            primaryExtraPreviews.appendChild(listDiv);
        } else {
            primaryExtraPreviews.style.display = 'none';
        }
    }
}

window.makeGalleryPhotoPrimary = function(imageId, prodId, imagePath, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    showConfirmModal('Set this photo as the first image on the screen (main product picture)?').then((result) => {
        if (!result.isConfirmed) return;
        const card = document.getElementById('gal_item_' + imageId);
        if (card) card.style.opacity = '0.4';

        const fd = new FormData();
        fd.append('action', 'set_primary_image');
        fd.append('image_id', imageId);
        fd.append('product_id', prodId);

        fetch('actions.php', {
            method: 'POST',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            body: fd
        })
        .then(r => r.json())
        .then(data => {
            if (data.status === 'success') {
                const prevImg = document.getElementById('previewImage');
                if (prevImg) prevImg.src = '../uploads/' + encodeURIComponent(data.new_primary);

                const badge = document.getElementById('primarySignBadge');
                if (badge) badge.innerHTML = '<i class="fas fa-star text-dark me-1"></i> First on Screen (Main Photo)';

                if (card) card.remove();

                if (data.old_primary && data.old_img_id) {
                    const galList = document.getElementById('currentGalleryList');
                    const galSection = document.getElementById('currentGallerySection');
                    if (galSection) galSection.style.display = 'block';
                    if (galList) {
                        const newCard = document.createElement('div');
                        newCard.className = 'position-relative gallery-photo-card';
                        newCard.id = 'gal_item_' + data.old_img_id;
                        newCard.title = 'Gallery Photo';
                        newCard.innerHTML = `
                            <img src="../uploads/${encodeURIComponent(data.old_primary)}" style="width:100%; height:100%; object-fit:cover;" alt="Gallery Photo">
                            <button type="button" class="thumb-remove-btn" onclick="deleteGalleryPhoto(${data.old_img_id}, ${prodId}, this); return false;" title="Delete photo"><i class="fas fa-times"></i></button>
                            <button type="button" class="set-primary-badge-btn" onclick="makeGalleryPhotoPrimary(${data.old_img_id}, ${prodId}, '${encodeURIComponent(data.old_primary)}', event); return false;" title="Make this photo first on screen">
                                <i class="fas fa-star text-warning me-1"></i> Set 1st
                            </button>
                        `;
                        galList.appendChild(newCard);
                    }
                }

                const countText = document.getElementById('galleryCountText');
                if (countText) {
                    const currentCount = document.querySelectorAll('#currentGalleryList .gallery-photo-card').length;
                    countText.textContent = currentCount;
                }

                if (typeof customAlert === 'function') {
                    customAlert('Photo set as the first image on screen successfully!', 'Updated', 'success');
                }
            } else {
                if (card) card.style.opacity = '1';
                if (typeof customAlert === 'function') {
                    customAlert(data.message || 'Error updating primary image', 'Update Failed', 'error');
                } else {
                    alert(data.message || 'Error updating primary image');
                }
            }
        })
        .catch(err => {
            console.error(err);
            if (card) card.style.opacity = '1';
        });
    });
};

document.getElementById('imageUrlInput')?.addEventListener('input', (e) => {
    const url = e.target.value.trim();
    if (url !== '') {
        previewImage.src = url;
        dropPrompt.style.display = 'none';
        previewContainer.style.display = 'block';
        if (primaryActionsBar) primaryActionsBar.style.setProperty('display', 'flex', 'important');
        if (primaryExtraPreviews) primaryExtraPreviews.style.display = 'none';
        const badge = document.getElementById('primarySignBadge');
        if (badge) badge.innerHTML = '<i class="fas fa-star text-dark me-1"></i> URL: First on Screen';
    }
});

window.deleteGalleryPhoto = function(imageId, prodId, btn) {
    showConfirmModal('Delete this gallery photo permanently?').then((result) => {
        if (!result.isConfirmed) return;
        const item = document.getElementById('gal_item_' + imageId);
        if (item) item.style.opacity = '0.3';
        
        const fd = new FormData();
        fd.append('action', 'delete_gallery_image');
        fd.append('image_id', imageId);
        fd.append('product_id', prodId);
        
        fetch('actions.php', {
            method: 'POST',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            body: fd
        })
        .then(r => r.json())
        .then(data => {
            if (data.status === 'success') {
                if (item) {
                    item.style.transition = 'all 0.25s ease';
                    item.style.transform = 'scale(0)';
                    setTimeout(() => item.remove(), 250);
                }
            } else {
                customAlert(data.message || 'Error removing photo', 'Delete Failed', 'error');
                if (item) item.style.opacity = '1';
            }
        })
        .catch(err => {
            console.error(err);
            if (item) item.remove();
        });
    });
};

const editProductForm = document.getElementById('editProductForm');
if (editProductForm) {
    editProductForm.addEventListener('submit', async function(e) {
        const groups = typeof window.collectColorVariationGroups === 'function' ? window.collectColorVariationGroups() : [];
        let firstInvalid = null;
        if (groups.length > 0) {
            groups.forEach((g) => {
                if (!g.color && g.colorEl) {
                    if (!firstInvalid) firstInvalid = g.colorEl;
                    g.colorEl.classList.add('is-invalid', 'border-danger');
                }
                g.rows.forEach((r) => {
                    if ((r.stock === '' || parseInt(r.stock, 10) < 0) && r.stockEl) {
                        if (!firstInvalid) firstInvalid = r.stockEl;
                        r.stockEl.classList.add('is-invalid', 'border-danger');
                    }
                });
            });
        }
        if (firstInvalid || !editProductForm.checkValidity()) {
            e.preventDefault();
            e.stopPropagation();
            if (firstInvalid) {
                firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
                firstInvalid.focus();
            } else {
                editProductForm.reportValidity();
            }
            return false;
        }

        // Run final duplicate validation
        const dupCheck = await performDuplicateCheck();
        if (dupCheck && dupCheck.duplicate) {
            e.preventDefault();
            e.stopPropagation();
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

        if (typeof jQuery !== 'undefined' && $('#product_description').length > 0 && typeof $('#product_description').summernote === 'function') {
            $('#product_description').val($('#product_description').summernote('code'));
        }

        // Disable file inputs without files attached so they don't count towards PHP max_file_uploads (limit 20)
        editProductForm.querySelectorAll('input[type="file"]').forEach(inp => {
            if (!inp.files || inp.files.length === 0) {
                inp.disabled = true;
            }
        });

        const submitBtn = document.getElementById('submitEditProductBtn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i> Saving Changes...';
        }
    });
}
</script>

<?php require_once 'includes/footer.php'; ?>
