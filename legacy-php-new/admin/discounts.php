<?php
require_once 'includes/header.php';

$query = mysqli_query($conn, "SELECT c.*, p.name as product_name, p.image as product_image, p.price as product_price, p.stock as product_stock 
    FROM coupons c 
    LEFT JOIN products p ON c.product_id = p.id 
    ORDER BY c.created_at DESC");

$coupons = [];
while ($row = mysqli_fetch_assoc($query)) {
    $coupons[] = $row;
}

$products_query = mysqli_query($conn, "SELECT p.id, p.name, p.price, p.stock, p.image, c.name as cat_name 
    FROM products p 
    LEFT JOIN categories c ON p.category_id = c.id 
    ORDER BY p.name ASC");

$products = [];
while ($p = mysqli_fetch_assoc($products_query)) {
    $products[] = [
        'id' => (int)$p['id'],
        'name' => $p['name'],
        'price' => (float)$p['price'],
        'stock' => (int)$p['stock'],
        'image' => !empty($p['image']) ? $p['image'] : '',
        'cat_name' => !empty($p['cat_name']) ? $p['cat_name'] : ''
    ];
}

$existing_coupons_data = array_map(function($c) {
    return [
        'id' => (int)$c['id'],
        'code' => strtoupper(trim($c['code']))
    ];
}, $coupons);
?>

<style>
.product-search-box {
    position: relative;
}
.product-results-list {
    max-height: 240px;
    overflow-y: auto;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--card);
}
.product-item-row {
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    cursor: pointer;
    transition: background 0.15s ease;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}
.product-item-row:last-child {
    border-bottom: none;
}
.product-item-row:hover {
    background: var(--bg3);
}
.product-item-row.active {
    background: var(--bg3);
    border-left: 3px solid var(--primary, #2563eb);
}
.product-thumb-sm {
    width: 40px;
    height: 40px;
    object-fit: cover;
    border-radius: 6px;
    background: #fff;
    flex-shrink: 0;
}
.product-thumb-placeholder {
    width: 40px;
    height: 40px;
    border-radius: 6px;
    background: var(--bg3);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text3);
    flex-shrink: 0;
}
.selected-product-card {
    background: var(--bg3);
    border: 1.5px solid var(--accent, #2563eb);
    border-radius: 10px;
}
</style>

<div class="d-flex justify-content-end align-items-center mb-2">
    <button class="btn btn-sm btn-primary" data-bs-toggle="modal" data-bs-target="#addCouponModal"><i class="fas fa-plus me-1"></i> New Coupon</button>
</div>

<!-- Add Coupon Modal -->
<div class="modal fade" id="addCouponModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content border-0 shadow" style="border-radius: 12px; background: var(--card);">
      <div class="modal-header border-bottom-0 pb-0">
        <h5 class="modal-title fw-bold" style="color: var(--text);"><i class="fas fa-ticket-alt me-2 text-primary"></i> New Coupon</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <form action="actions.php" method="POST" id="addCouponForm">
            <input type="hidden" name="action" value="add_coupon">
            
            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Coupon Code / Name <span class="text-danger">*</span></label>
                <div class="input-group">
                    <span class="input-group-text" style="background: var(--bg3); border-color: var(--border); color: var(--text3);"><i class="fas fa-tag"></i></span>
                    <input type="text" name="code" id="add_coupon_code" class="form-control" placeholder="e.g. SUMMER2026" required autocomplete="off" style="text-transform: uppercase;">
                </div>
                <div id="add_code_error" class="text-danger small mt-1 fw-semibold" style="display: none;"></div>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold d-block" style="color: var(--text);">Applies To <span class="text-danger">*</span></label>
                <div class="row g-2">
                    <div class="col-6">
                        <input type="radio" class="btn-check" name="applies_to" id="add_applies_all" value="all" checked autocomplete="off" onchange="toggleCouponScope('add')">
                        <label class="btn btn-outline-primary w-100 py-2 d-flex flex-column align-items-center gap-1" for="add_applies_all" style="border-radius: 8px;">
                            <i class="fas fa-boxes fs-5"></i>
                            <span class="fw-bold" style="font-size: 0.85rem;">All Products</span>
                        </label>
                    </div>
                    <div class="col-6">
                        <input type="radio" class="btn-check" name="applies_to" id="add_applies_product" value="product" autocomplete="off" onchange="toggleCouponScope('add')">
                        <label class="btn btn-outline-primary w-100 py-2 d-flex flex-column align-items-center gap-1" for="add_applies_product" style="border-radius: 8px;">
                            <i class="fas fa-box fs-5"></i>
                            <span class="fw-bold" style="font-size: 0.85rem;">Selected Product</span>
                        </label>
                    </div>
                </div>
            </div>

            <!-- Searchable Product Selection Component -->
            <div class="mb-3" id="add_product_wrapper" style="display: none;">
                <label class="form-label fw-semibold d-flex justify-content-between align-items-center" style="color: var(--text);">
                    <span>Select Applicable Product <span class="text-danger">*</span></span>
                    <span class="text-muted small fw-normal"><?= count($products) ?> available</span>
                </label>
                
                <input type="hidden" name="product_id" id="add_product_id" value="">

                <!-- Selected Product Card (shown once chosen) -->
                <div id="add_selected_product_card" class="selected-product-card p-2 px-3 mb-2" style="display: none;">
                    <div class="d-flex align-items-center justify-content-between gap-3">
                        <div class="d-flex align-items-center gap-3 overflow-hidden">
                            <img id="add_card_img" src="" class="product-thumb-sm border" alt="">
                            <div class="product-thumb-placeholder" id="add_card_img_placeholder" style="display: none;">
                                <i class="fas fa-box"></i>
                            </div>
                            <div class="text-truncate">
                                <div id="add_card_name" class="fw-bold text-truncate" style="color: var(--text);"></div>
                                <div class="d-flex align-items-center gap-2 mt-1">
                                    <span id="add_card_price" class="badge bg-primary-subtle text-primary fw-bold"></span>
                                    <span id="add_card_stock" class="badge"></span>
                                </div>
                            </div>
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" onclick="changeSelectedProduct('add')" title="Change selected product">
                            <i class="fas fa-sync-alt me-1"></i> Change
                        </button>
                    </div>
                </div>

                <!-- Search Input & Live Results Container -->
                <div id="add_search_container">
                    <div class="product-search-box mb-2">
                        <span class="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style="pointer-events: none;">
                            <i class="fas fa-search"></i>
                        </span>
                        <input type="text" id="add_product_search" class="form-control ps-5" placeholder="Search product by name, category, or price..." autocomplete="off">
                    </div>
                    <div id="add_product_results" class="product-results-list shadow-sm">
                        <!-- Filled by JavaScript -->
                    </div>
                </div>
                <div class="form-text text-muted mt-1"><i class="fas fa-info-circle me-1"></i> Discount will apply exclusively when this product is purchased.</div>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Discount Type</label>
                <select name="discount_type" id="add_discount_type" class="form-select" required>
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (RWF)</option>
                </select>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Discount Value <span class="text-danger">*</span></label>
                <input type="number" name="discount_value" id="add_discount_value" class="form-control" placeholder="10" min="1" step="any" required>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Expiry Date &amp; Time (Optional)</label>
                <input type="datetime-local" name="expiry_date" id="add_expiry_date" class="form-control" min="<?= date('Y-m-d\TH:i') ?>">
                <small class="text-muted d-block mt-1"><i class="far fa-clock me-1"></i> Kigali time (EAT): <strong class="zora-kigali-clock"><?= date('M d, Y H:i:s') ?></strong></small>
            </div>

            <button type="submit" id="add_submit_btn" class="btn btn-success w-100 fw-bold py-2"><i class="fas fa-save me-1"></i> Save Coupon</button>
        </form>
      </div>
    </div>
  </div>
</div>

<!-- Edit Coupon Modal -->
<div class="modal fade" id="editCouponModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content border-0 shadow" style="border-radius: 12px; background: var(--card);">
      <div class="modal-header border-bottom-0 pb-0">
        <h5 class="modal-title fw-bold" style="color: var(--text);"><i class="fas fa-edit me-2 text-primary"></i> Edit Coupon</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <form action="actions.php" method="POST" id="editCouponForm">
            <input type="hidden" name="action" value="edit_coupon">
            <input type="hidden" name="id" id="edit_coupon_id" value="">
            
            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Coupon Code / Name <span class="text-danger">*</span></label>
                <div class="input-group">
                    <span class="input-group-text" style="background: var(--bg3); border-color: var(--border); color: var(--text3);"><i class="fas fa-tag"></i></span>
                    <input type="text" name="code" id="edit_coupon_code" class="form-control" placeholder="e.g. SUMMER2026" required autocomplete="off" style="text-transform: uppercase;">
                </div>
                <div id="edit_code_error" class="text-danger small mt-1 fw-semibold" style="display: none;"></div>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold d-block" style="color: var(--text);">Applies To <span class="text-danger">*</span></label>
                <div class="row g-2">
                    <div class="col-6">
                        <input type="radio" class="btn-check" name="applies_to" id="edit_applies_all" value="all" autocomplete="off" onchange="toggleCouponScope('edit')">
                        <label class="btn btn-outline-primary w-100 py-2 d-flex flex-column align-items-center gap-1" for="edit_applies_all" style="border-radius: 8px;">
                            <i class="fas fa-boxes fs-5"></i>
                            <span class="fw-bold" style="font-size: 0.85rem;">All Products</span>
                        </label>
                    </div>
                    <div class="col-6">
                        <input type="radio" class="btn-check" name="applies_to" id="edit_applies_product" value="product" autocomplete="off" onchange="toggleCouponScope('edit')">
                        <label class="btn btn-outline-primary w-100 py-2 d-flex flex-column align-items-center gap-1" for="edit_applies_product" style="border-radius: 8px;">
                            <i class="fas fa-box fs-5"></i>
                            <span class="fw-bold" style="font-size: 0.85rem;">Selected Product</span>
                        </label>
                    </div>
                </div>
            </div>

            <!-- Searchable Product Selection Component (Edit Modal) -->
            <div class="mb-3" id="edit_product_wrapper" style="display: none;">
                <label class="form-label fw-semibold d-flex justify-content-between align-items-center" style="color: var(--text);">
                    <span>Select Applicable Product <span class="text-danger">*</span></span>
                    <span class="text-muted small fw-normal"><?= count($products) ?> available</span>
                </label>
                
                <input type="hidden" name="product_id" id="edit_product_id" value="">

                <!-- Selected Product Card -->
                <div id="edit_selected_product_card" class="selected-product-card p-2 px-3 mb-2" style="display: none;">
                    <div class="d-flex align-items-center justify-content-between gap-3">
                        <div class="d-flex align-items-center gap-3 overflow-hidden">
                            <img id="edit_card_img" src="" class="product-thumb-sm border" alt="">
                            <div class="product-thumb-placeholder" id="edit_card_img_placeholder" style="display: none;">
                                <i class="fas fa-box"></i>
                            </div>
                            <div class="text-truncate">
                                <div id="edit_card_name" class="fw-bold text-truncate" style="color: var(--text);"></div>
                                <div class="d-flex align-items-center gap-2 mt-1">
                                    <span id="edit_card_price" class="badge bg-primary-subtle text-primary fw-bold"></span>
                                    <span id="edit_card_stock" class="badge"></span>
                                </div>
                            </div>
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" onclick="changeSelectedProduct('edit')" title="Change selected product">
                            <i class="fas fa-sync-alt me-1"></i> Change
                        </button>
                    </div>
                </div>

                <!-- Search Input & Live Results Container -->
                <div id="edit_search_container">
                    <div class="product-search-box mb-2">
                        <span class="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style="pointer-events: none;">
                            <i class="fas fa-search"></i>
                        </span>
                        <input type="text" id="edit_product_search" class="form-control ps-5" placeholder="Search product by name, category, or price..." autocomplete="off">
                    </div>
                    <div id="edit_product_results" class="product-results-list shadow-sm">
                        <!-- Filled by JavaScript -->
                    </div>
                </div>
                <div class="form-text text-muted mt-1"><i class="fas fa-info-circle me-1"></i> Discount will apply exclusively when this product is purchased.</div>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Discount Type</label>
                <select name="discount_type" id="edit_discount_type" class="form-select" required>
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (RWF)</option>
                </select>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Discount Value <span class="text-danger">*</span></label>
                <input type="number" name="discount_value" id="edit_discount_value" class="form-control" placeholder="10" min="1" step="any" required>
            </div>

            <div class="mb-3">
                <label class="form-label fw-semibold" style="color: var(--text);">Expiry Date &amp; Time (Optional)</label>
                <input type="datetime-local" name="expiry_date" id="edit_expiry_date" class="form-control" min="<?= date('Y-m-d\TH:i') ?>">
                <small class="text-muted d-block mt-1"><i class="far fa-clock me-1"></i> Kigali time (EAT): <strong class="zora-kigali-clock"><?= date('M d, Y H:i:s') ?></strong></small>
            </div>

            <button type="submit" id="edit_submit_btn" class="btn btn-primary w-100 fw-bold py-2"><i class="fas fa-save me-1"></i> Update Coupon</button>
        </form>
      </div>
    </div>
  </div>
</div>

<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_coupons', 'Move selected coupons to Trash?')">
            <i class="fas fa-trash-alt me-1"></i> Delete Selected
        </button>
    </div>
</div>

<div class="admin-card p-4">
    <div class="table-responsive">
        <table class="table admin-table align-middle">
            <thead>
                <tr>
                    <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
                    <th style="width:50px;">No</th>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Applies To</th>
                    <th>Expiry</th>
                    <th>Status</th>
                    <th style="width:70px;">Action</th>
                </tr>
            </thead>
            <tbody>
                <?php if(empty($coupons)): ?>
                <tr><td colspan="8" class="text-center text-muted py-4">No coupons created yet.</td></tr>
                <?php else: $row_count = 1; foreach($coupons as $row): ?>
                <tr>
                    <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= $row['id'] ?>"></td>
                    <td class="text-muted fw-bold"><?= $row_count++ ?></td>
                    <td class="fw-bold"><span class="badge bg-dark px-3 py-2 fs-6"><?= htmlspecialchars($row['code']) ?></span></td>
                    <td class="text-success fw-bold">
                        <?= $row['discount_type'] == 'percentage' ? $row['discount_value'] . '%' : number_format($row['discount_value'], 0) . ' RWF' ?>
                    </td>
                    <td>
                        <?php if(!empty($row['product_id']) && !empty($row['product_name'])): ?>
                            <div class="d-flex align-items-center gap-2">
                                <?php if(!empty($row['product_image']) && file_exists(__DIR__ . '/../uploads/' . $row['product_image'])): ?>
                                    <img src="../uploads/<?= htmlspecialchars($row['product_image']) ?>" class="product-thumb-sm border" alt="">
                                <?php else: ?>
                                    <div class="product-thumb-placeholder">
                                        <i class="fas fa-box"></i>
                                    </div>
                                <?php endif; ?>
                                <div class="text-truncate" style="max-width: 180px;">
                                    <div class="fw-semibold text-truncate" style="font-size: 0.88rem;" title="<?= htmlspecialchars($row['product_name']) ?>">
                                        <?= htmlspecialchars($row['product_name']) ?>
                                    </div>
                                    <?php if(isset($row['product_price'])): ?>
                                        <small class="text-muted" style="font-size: 0.75rem;"><?= number_format($row['product_price'], 0) ?> RWF</small>
                                    <?php endif; ?>
                                </div>
                            </div>
                        <?php elseif(!empty($row['product_id'])): ?>
                            <span class="badge bg-info-subtle text-info border border-info-subtle px-2 py-1">
                                <i class="fas fa-box me-1"></i> Product #<?= (int)$row['product_id'] ?>
                            </span>
                        <?php else: ?>
                            <span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1">
                                <i class="fas fa-boxes me-1"></i> All Products
                            </span>
                        <?php endif; ?>
                    </td>
                    <td class="text-muted"><?= (!empty($row['expiry_date']) && $row['expiry_date'] !== '0000-00-00 00:00:00') ? date('M d, Y H:i', strtotime($row['expiry_date'])) : 'Never' ?></td>
                    <td>
                        <?php 
                        $is_expired = false;
                        if (!empty($row['expiry_date']) && $row['expiry_date'] !== '0000-00-00 00:00:00' && strtotime($row['expiry_date']) <= time()) {
                            $is_expired = true;
                        }
                        ?>
                        <?php if($is_expired): ?>
                            <span class="badge bg-secondary">Expired</span>
                        <?php elseif($row['is_active']): ?>
                            <span class="badge bg-success">Active</span>
                        <?php else: ?>
                            <span class="badge bg-danger">Disabled</span>
                        <?php endif; ?>
                    </td>
                    <td>
                        <?php 
                        $coupon_json = htmlspecialchars(json_encode([
                            'id' => (int)$row['id'],
                            'code' => $row['code'],
                            'discount_type' => $row['discount_type'],
                            'discount_value' => (float)$row['discount_value'],
                            'expiry_date' => (!empty($row['expiry_date']) && $row['expiry_date'] !== '0000-00-00 00:00:00') ? date('Y-m-d\TH:i', strtotime($row['expiry_date'])) : '',
                            'product_id' => $row['product_id'] ? (int)$row['product_id'] : null,
                            'product_name' => $row['product_name'] ?? null
                        ], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP), ENT_QUOTES, 'UTF-8');
                        ?>
                        <div class="dropdown">
                            <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                                <i class="fas fa-ellipsis-v"></i>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                <li>
                                    <button type="button" class="dropdown-item" onclick="navigator.clipboard.writeText('<?= htmlspecialchars($row['code']) ?>'); customAlert('Coupon code <?= htmlspecialchars($row['code']) ?> copied to clipboard!');">
                                        <i class="fas fa-copy me-2 text-info" style="width: 16px;"></i> Copy Code
                                    </button>
                                </li>
                                <li>
                                    <button type="button" class="dropdown-item text-primary" onclick='openEditCouponModal(<?= $coupon_json ?>)'>
                                        <i class="fas fa-edit me-2" style="width: 16px;"></i> Edit Coupon
                                    </button>
                                </li>
                                <li>
                                    <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Toggle status for this coupon?')">
                                        <input type="hidden" name="action" value="toggle_coupon">
                                        <input type="hidden" name="id" value="<?= $row['id'] ?>">
                                        <input type="hidden" name="status" value="<?= $row['is_active'] ? 0 : 1 ?>">
                                        <?php if($row['is_active']): ?>
                                            <button type="submit" class="dropdown-item text-warning" <?= $is_expired ? 'disabled' : '' ?>>
                                                <i class="fas fa-pause-circle me-2" style="width: 16px;"></i> Disable Coupon
                                            </button>
                                        <?php else: ?>
                                            <button type="submit" class="dropdown-item text-success" <?= $is_expired ? 'disabled' : '' ?>>
                                                <i class="fas fa-play-circle me-2" style="width: 16px;"></i> Enable Coupon
                                            </button>
                                        <?php endif; ?>
                                    </form>
                                </li>
                                <li><hr class="dropdown-divider"></li>
                                <li>
                                    <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Move this coupon to Trash?')">
                                        <input type="hidden" name="action" value="delete_coupon">
                                        <input type="hidden" name="id" value="<?= $row['id'] ?>">
                                        <button type="submit" class="dropdown-item text-danger">
                                            <i class="fas fa-trash me-2" style="width: 16px;"></i> Delete Coupon
                                        </button>
                                    </form>
                                </li>
                            </ul>
                        </div>
                    </td>
                </tr>
                <?php endforeach; endif; ?>
            </tbody>
        </table>
    </div>
</div>

<script>
const existingCoupons = <?= json_encode($existing_coupons_data) ?>;
const storeProducts = <?= json_encode($products) ?>;

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatPrice(num) {
    return new Intl.NumberFormat().format(num) + ' RWF';
}

// Render searchable product items in results list
function renderProductList(prefix, filterText = '') {
    const container = document.getElementById(prefix + '_product_results');
    const selectedId = parseInt(document.getElementById(prefix + '_product_id').value) || 0;
    const query = filterText.trim().toLowerCase();
    
    const filtered = storeProducts.filter(p => {
        if (!query) return true;
        const nameMatch = p.name.toLowerCase().includes(query);
        const catMatch = p.cat_name && p.cat_name.toLowerCase().includes(query);
        const priceMatch = p.price.toString().includes(query);
        return nameMatch || catMatch || priceMatch;
    });

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="p-4 text-center text-muted">
                <i class="fas fa-box-open fa-2x mb-2 opacity-50"></i>
                <div class="fw-semibold">No products found</div>
                <div class="small">No products match "${escapeHtml(filterText)}"</div>
            </div>`;
        return;
    }

    let html = '';
    filtered.forEach(p => {
        const isSelected = p.id === selectedId;
        const stockBadge = p.stock > 0 
            ? `<span class="badge bg-success-subtle text-success" style="font-size: 0.72rem;">${p.stock} in stock</span>`
            : `<span class="badge bg-danger-subtle text-danger" style="font-size: 0.72rem;">Out of stock</span>`;
        
        const catBadge = p.cat_name 
            ? `<span class="badge bg-secondary-subtle text-secondary" style="font-size: 0.72rem;">${escapeHtml(p.cat_name)}</span>`
            : '';

        const imgEl = p.image 
            ? `<img src="../uploads/${escapeHtml(p.image)}" class="product-thumb-sm border" alt="">`
            : `<div class="product-thumb-placeholder"><i class="fas fa-box"></i></div>`;

        html += `
            <div class="product-item-row ${isSelected ? 'active' : ''}" onclick="selectProduct('${prefix}', ${p.id})">
                <div class="d-flex align-items-center gap-3 overflow-hidden">
                    ${imgEl}
                    <div class="text-truncate">
                        <div class="fw-bold text-truncate" style="font-size: 0.9rem; color: var(--text);">${escapeHtml(p.name)}</div>
                        <div class="d-flex align-items-center gap-2 mt-1">
                            ${catBadge}
                            ${stockBadge}
                        </div>
                    </div>
                </div>
                <div class="text-end flex-shrink-0">
                    <div class="fw-bold text-primary" style="font-size: 0.88rem;">${formatPrice(p.price)}</div>
                    <small class="text-muted" style="font-size: 0.75rem;">Click to select</small>
                </div>
            </div>`;
    });
    container.innerHTML = html;
}

// Select a product and display the card
function selectProduct(prefix, productId) {
    const product = storeProducts.find(p => p.id === parseInt(productId));
    if (!product) return;

    document.getElementById(prefix + '_product_id').value = product.id;
    
    // Populate card details
    document.getElementById(prefix + '_card_name').innerText = product.name;
    document.getElementById(prefix + '_card_price').innerText = formatPrice(product.price);
    
    const stockEl = document.getElementById(prefix + '_card_stock');
    if (product.stock > 0) {
        stockEl.className = 'badge bg-success-subtle text-success';
        stockEl.innerText = product.stock + ' in stock';
    } else {
        stockEl.className = 'badge bg-danger-subtle text-danger';
        stockEl.innerText = 'Out of stock';
    }

    const imgEl = document.getElementById(prefix + '_card_img');
    const imgPlaceholder = document.getElementById(prefix + '_card_img_placeholder');
    if (product.image) {
        imgEl.src = '../uploads/' + product.image;
        imgEl.style.display = 'block';
        imgPlaceholder.style.display = 'none';
    } else {
        imgEl.style.display = 'none';
        imgPlaceholder.style.display = 'flex';
    }

    // Toggle card vs search UI
    document.getElementById(prefix + '_selected_product_card').style.display = 'block';
    document.getElementById(prefix + '_search_container').style.display = 'none';
}

// Allow changing the product selection
function changeSelectedProduct(prefix) {
    document.getElementById(prefix + '_selected_product_card').style.display = 'none';
    const searchContainer = document.getElementById(prefix + '_search_container');
    searchContainer.style.display = 'block';
    
    const searchInput = document.getElementById(prefix + '_product_search');
    searchInput.value = '';
    renderProductList(prefix, '');
    searchInput.focus();
}

// Attach live search event listeners
['add', 'edit'].forEach(prefix => {
    const searchInput = document.getElementById(prefix + '_product_search');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            renderProductList(prefix, this.value);
        });
    }
});

function toggleCouponScope(prefix) {
    const isProduct = document.getElementById(prefix + '_applies_product').checked;
    const wrapper = document.getElementById(prefix + '_product_wrapper');
    const hiddenIdInput = document.getElementById(prefix + '_product_id');
    
    if (isProduct) {
        wrapper.style.display = 'block';
        if (!hiddenIdInput.value) {
            changeSelectedProduct(prefix);
        }
    } else {
        wrapper.style.display = 'none';
        hiddenIdInput.value = '';
        document.getElementById(prefix + '_selected_product_card').style.display = 'none';
        document.getElementById(prefix + '_search_container').style.display = 'block';
    }
}

function validateAddCouponCode() {
    const input = document.getElementById('add_coupon_code');
    const errorEl = document.getElementById('add_code_error');
    const submitBtn = document.getElementById('add_submit_btn');
    
    input.value = input.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const code = input.value.trim();
    
    if (!code) {
        input.classList.remove('is-invalid');
        errorEl.style.display = 'none';
        submitBtn.disabled = false;
        return true;
    }
    
    const exists = existingCoupons.some(c => c.code.toLowerCase() === code.toLowerCase());
    if (exists) {
        input.classList.add('is-invalid');
        errorEl.innerHTML = '<i class="fas fa-exclamation-triangle me-1"></i> A coupon with the name <strong>' + escapeHtml(code) + '</strong> already exists! Duplicates are not allowed.';
        errorEl.style.display = 'block';
        submitBtn.disabled = true;
        return false;
    } else {
        input.classList.remove('is-invalid');
        errorEl.style.display = 'none';
        submitBtn.disabled = false;
        return true;
    }
}

function validateEditCouponCode() {
    const input = document.getElementById('edit_coupon_code');
    const errorEl = document.getElementById('edit_code_error');
    const submitBtn = document.getElementById('edit_submit_btn');
    const currentId = parseInt(document.getElementById('edit_coupon_id').value) || 0;
    
    input.value = input.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const code = input.value.trim();
    
    if (!code) {
        input.classList.remove('is-invalid');
        errorEl.style.display = 'none';
        submitBtn.disabled = false;
        return true;
    }
    
    const exists = existingCoupons.some(c => c.id !== currentId && c.code.toLowerCase() === code.toLowerCase());
    if (exists) {
        input.classList.add('is-invalid');
        errorEl.innerHTML = '<i class="fas fa-exclamation-triangle me-1"></i> Another coupon with the name <strong>' + escapeHtml(code) + '</strong> already exists! Duplicates are not allowed.';
        errorEl.style.display = 'block';
        submitBtn.disabled = true;
        return false;
    } else {
        input.classList.remove('is-invalid');
        errorEl.style.display = 'none';
        submitBtn.disabled = false;
        return true;
    }
}

document.getElementById('add_coupon_code').addEventListener('input', validateAddCouponCode);
document.getElementById('edit_coupon_code').addEventListener('input', validateEditCouponCode);

document.getElementById('addCouponForm').addEventListener('submit', function(e) {
    if (!validateAddCouponCode()) {
        e.preventDefault();
        return false;
    }
    const isProduct = document.getElementById('add_applies_product').checked;
    if (isProduct) {
        const prodId = document.getElementById('add_product_id').value;
        if (!prodId) {
            e.preventDefault();
            const searchInput = document.getElementById('add_product_search');
            if (window.ZoraValidator) {
                window.ZoraValidator.showFieldError(searchInput, 'Please search and select a product for this coupon.');
            }
            searchInput.focus();
            return false;
        }
    }
});

document.getElementById('editCouponForm').addEventListener('submit', function(e) {
    if (!validateEditCouponCode()) {
        e.preventDefault();
        return false;
    }
    const isProduct = document.getElementById('edit_applies_product').checked;
    if (isProduct) {
        const prodId = document.getElementById('edit_product_id').value;
        if (!prodId) {
            e.preventDefault();
            const searchInput = document.getElementById('edit_product_search');
            if (window.ZoraValidator) {
                window.ZoraValidator.showFieldError(searchInput, 'Please search and select a product for this coupon.');
            }
            searchInput.focus();
            return false;
        }
    }
});

function openEditCouponModal(coupon) {
    document.getElementById('edit_coupon_id').value = coupon.id;
    document.getElementById('edit_coupon_code').value = coupon.code;
    document.getElementById('edit_discount_type').value = coupon.discount_type;
    document.getElementById('edit_discount_value').value = coupon.discount_value;
    document.getElementById('edit_expiry_date').value = coupon.expiry_date || '';
    
    if (coupon.product_id && parseInt(coupon.product_id) > 0) {
        document.getElementById('edit_applies_product').checked = true;
        document.getElementById('edit_applies_all').checked = false;
        document.getElementById('edit_product_wrapper').style.display = 'block';
        selectProduct('edit', coupon.product_id);
    } else {
        document.getElementById('edit_applies_all').checked = true;
        document.getElementById('edit_applies_product').checked = false;
        document.getElementById('edit_product_wrapper').style.display = 'none';
        document.getElementById('edit_product_id').value = '';
        document.getElementById('edit_selected_product_card').style.display = 'none';
        document.getElementById('edit_search_container').style.display = 'block';
    }
    
    validateEditCouponCode();
    
    const modalEl = document.getElementById('editCouponModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
}

// Initial product render on modal open
document.getElementById('addCouponModal').addEventListener('show.bs.modal', function() {
    renderProductList('add', '');
});
document.getElementById('editCouponModal').addEventListener('show.bs.modal', function() {
    renderProductList('edit', '');
});
</script>
<?php require_once 'includes/footer.php'; ?>
