<?php
require_once 'includes/header.php';

if (function_exists('sync_all_out_of_stock_product_statuses')) {
    sync_all_out_of_stock_product_statuses($conn);
}

// Filter parameter
$filter = isset($_GET['filter']) ? clean_input($conn, $_GET['filter']) : 'all';
$search = isset($_GET['search']) ? clean_input($conn, $_GET['search']) : '';

// Stock counts for KPI summary
$cnt_total = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) as c FROM products"))['c'] ?? 0;
$cnt_out = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) as c FROM products WHERE stock <= 0"))['c'] ?? 0;
$cnt_low = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) as c FROM products WHERE stock > 0 AND stock <= 10"))['c'] ?? 0;
$cnt_ok = mysqli_fetch_assoc(mysqli_query($conn, "SELECT COUNT(*) as c FROM products WHERE stock > 10"))['c'] ?? 0;

// Build query conditions
$where = [];
if (!empty($search)) {
    $where[] = "(
        p.name LIKE '%$search%' 
        OR c.name LIKE '%$search%' 
        OR c.name_en LIKE '%$search%' 
        OR c.name_rw LIKE '%$search%'
        OR EXISTS (
            SELECT 1 FROM categories parent_cat 
            WHERE parent_cat.id = c.parent_id 
            AND (parent_cat.name LIKE '%$search%' OR parent_cat.name_en LIKE '%$search%' OR parent_cat.name_rw LIKE '%$search%')
        )
        OR EXISTS (
            SELECT 1 FROM categories child_cat 
            WHERE child_cat.parent_id = c.id 
            AND (child_cat.name LIKE '%$search%' OR child_cat.name_en LIKE '%$search%' OR child_cat.name_rw LIKE '%$search%')
        )
    )";
}
if ($filter === 'out') {
    $where[] = "p.stock <= 0";
} elseif ($filter === 'low') {
    $where[] = "p.stock > 0 AND p.stock <= 10";
} elseif ($filter === 'ok') {
    $where[] = "p.stock > 10";
}
$where_sql = !empty($where) ? "WHERE " . implode(' AND ', $where) : "";

// Always prioritize low stock first: Out of stock (0) first, then lowest stock (1-10), then ascending
$sql = "SELECT p.id, p.name, p.image, p.stock, p.base_stock, p.price, c.name as cat_name, 
        (SELECT SUM(oi.quantity) FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE oi.product_id = p.id AND o.status = 'delivered') as delivered_qty,
        (SELECT SUM(COALESCE(pi.stock, 0)) FROM product_images pi WHERE pi.product_id = p.id AND pi.is_gallery = 0) as var_stock 
        FROM products p 
        LEFT JOIN categories c ON p.category_id = c.id 
        $where_sql 
        ORDER BY (p.stock = 0) DESC, (p.stock <= 10) DESC, p.stock ASC, p.id DESC";

$query = mysqli_query($conn, $sql);
?>

<!-- Executive Inventory KPI Cards -->
<div class="row g-2 mb-3">
    <div class="col-md-3 col-sm-6">
        <a href="inventory.php?filter=all" class="text-decoration-none d-block">
            <div class="admin-card d-flex align-items-center justify-content-between border mb-0 <?= $filter === 'all' ? 'border-primary' : '' ?>">
                <div class="lh-sm">
                    <div class="text-muted text-uppercase" style="font-size: 0.58rem; font-weight: 700; letter-spacing: 0.4px;">All Tracked</div>
                    <div class="d-flex align-items-baseline gap-2 mt-1">
                        <span class="fw-bold" style="font-size: 0.98rem; color: var(--text);"><?= number_format($cnt_total) ?></span>
                        <small class="text-muted" style="font-size: 0.64rem;">Total</small>
                    </div>
                </div>
                <div class="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
                    <i class="fas fa-boxes"></i>
                </div>
            </div>
        </a>
    </div>
    <div class="col-md-3 col-sm-6">
        <a href="inventory.php?filter=out" class="text-decoration-none d-block">
            <div class="admin-card d-flex align-items-center justify-content-between border mb-0 <?= $filter === 'out' ? 'border-danger' : '' ?>" style="<?= $cnt_out > 0 ? 'background: rgba(239, 68, 68, 0.04);' : '' ?>">
                <div class="lh-sm">
                    <div class="text-danger text-uppercase" style="font-size: 0.58rem; font-weight: 700; letter-spacing: 0.4px;">Out of Stock</div>
                    <div class="d-flex align-items-baseline gap-2 mt-1">
                        <span class="fw-bold text-danger" style="font-size: 0.98rem;"><?= number_format($cnt_out) ?></span>
                        <small class="text-danger" style="font-size: 0.64rem;">Restock</small>
                    </div>
                </div>
                <div class="admin-kpi-icon-sm bg-danger bg-opacity-10 text-danger">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
            </div>
        </a>
    </div>
    <div class="col-md-3 col-sm-6">
        <a href="inventory.php?filter=low" class="text-decoration-none d-block">
            <div class="admin-card d-flex align-items-center justify-content-between border mb-0 <?= $filter === 'low' ? 'border-warning' : '' ?>" style="<?= $cnt_low > 0 ? 'background: rgba(245, 158, 11, 0.04);' : '' ?>">
                <div class="lh-sm">
                    <div class="text-warning text-uppercase" style="font-size: 0.58rem; font-weight: 700; letter-spacing: 0.4px;">Low Stock (≤10)</div>
                    <div class="d-flex align-items-baseline gap-2 mt-1">
                        <span class="fw-bold text-warning" style="font-size: 0.98rem;"><?= number_format($cnt_low) ?></span>
                        <small class="text-muted" style="font-size: 0.64rem;">Low</small>
                    </div>
                </div>
                <div class="admin-kpi-icon-sm bg-warning bg-opacity-10 text-warning">
                    <i class="fas fa-exclamation-triangle"></i>
                </div>
            </div>
        </a>
    </div>
    <div class="col-md-3 col-sm-6">
        <a href="inventory.php?filter=ok" class="text-decoration-none d-block">
            <div class="admin-card d-flex align-items-center justify-content-between border mb-0 <?= $filter === 'ok' ? 'border-success' : '' ?>">
                <div class="lh-sm">
                    <div class="text-success text-uppercase" style="font-size: 0.58rem; font-weight: 700; letter-spacing: 0.4px;">Healthy Stock</div>
                    <div class="d-flex align-items-baseline gap-2 mt-1">
                        <span class="fw-bold text-success" style="font-size: 0.98rem;"><?= number_format($cnt_ok) ?></span>
                        <small class="text-muted" style="font-size: 0.64rem;">&gt;10 Units</small>
                    </div>
                </div>
                <div class="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
                    <i class="fas fa-check-circle"></i>
                </div>
            </div>
        </a>
    </div>
</div>

<!-- Search & Filter Controls -->
<div class="admin-card p-2 px-3 mb-3">
    <form method="GET" action="inventory.php" class="row g-2 align-items-center">
        <input type="hidden" name="filter" value="<?= htmlspecialchars($filter) ?>">
        <div class="col-md-6 col-lg-5">
            <div class="input-group">
                <span class="input-group-text bg-transparent border-end-0"><i class="fas fa-search text-muted"></i></span>
                <input type="text" name="search" class="form-control border-start-0" placeholder="Search product or category..." value="<?= htmlspecialchars($search) ?>">
                <?php if(!empty($search)): ?>
                    <a href="inventory.php?filter=<?= htmlspecialchars($filter) ?>" class="btn btn-outline-secondary"><i class="fas fa-times"></i></a>
                <?php endif; ?>
            </div>
        </div>
        <div class="col-md-6 col-lg-7 d-flex justify-content-md-end gap-2 flex-wrap">
            <div class="btn-group" role="group">
                <a href="inventory.php?filter=all<?= $search ? '&search='.urlencode($search) : '' ?>" class="btn btn-sm <?= $filter === 'all' ? 'btn-primary' : 'btn-outline-secondary' ?>">All</a>
                <a href="inventory.php?filter=out<?= $search ? '&search='.urlencode($search) : '' ?>" class="btn btn-sm <?= $filter === 'out' ? 'btn-danger' : 'btn-outline-danger' ?>">Out of Stock (<?= $cnt_out ?>)</a>
                <a href="inventory.php?filter=low<?= $search ? '&search='.urlencode($search) : '' ?>" class="btn btn-sm <?= $filter === 'low' ? 'btn-warning' : 'btn-outline-warning' ?>">Low Stock (<?= $cnt_low ?>)</a>
                <a href="inventory.php?filter=ok<?= $search ? '&search='.urlencode($search) : '' ?>" class="btn btn-sm <?= $filter === 'ok' ? 'btn-success' : 'btn-outline-success' ?>">In Stock (<?= $cnt_ok ?>)</a>
            </div>
        </div>
    </form>
</div>

<!-- Bulk Action Bar -->
<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_products', 'Delete all selected products from inventory and database?')">
            <i class="fas fa-trash-alt me-1"></i> Delete Selected
        </button>
    </div>
</div>

<!-- Inventory Table -->
<div class="admin-card overflow-hidden">
    <div class="table-responsive border-0">
        <table class="table admin-table inventory-table align-middle mb-0">
            <thead>
                <tr>
                    <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
                    <th style="width:50px;">No</th>
                    <th>Image</th>
                    <th>Product Details</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th style="width: 140px;">Current Stock</th>
                    <th>Inventory Status</th>
                    <th style="width: 110px;">Action</th>
                </tr>
            </thead>
            <tbody>
                <?php if ($query && mysqli_num_rows($query) > 0): ?>
                    <?php $row_count = 1; while($row = mysqli_fetch_assoc($query)): 
                        $stock = (int)$row['stock'];
                        $delivered = (int)($row['delivered_qty'] ?? 0);
                        
                        if ($stock <= 0) {
                            $status_class = 'bg-danger';
                            $status_icon = 'fa-times-circle';
                            $status_text = 'Out of Stock (0)';
                            $row_highlight = 'style="background: rgba(239, 68, 68, 0.04);"';
                        } elseif ($stock <= 10) {
                            $status_class = 'bg-warning text-dark';
                            $status_icon = 'fa-exclamation-triangle';
                            $status_text = 'Low Stock (' . $stock . ' left)';
                            $row_highlight = 'style="background: rgba(245, 158, 11, 0.04);"';
                        } else {
                            $status_class = 'bg-success';
                            $status_icon = 'fa-check-circle';
                            $status_text = 'In Stock (' . $stock . ')';
                            $row_highlight = '';
                        }
                    ?>
                    <tr <?= $row_highlight ?>>
                        <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= $row['id'] ?>"></td>
                        <td class="text-muted"><?= $row_count++ ?></td>
                        <td>
                            <?php $inv_edit_link = 'edit_product.php?code=' . urlencode(encode_id((int)$row['id'])); ?>
                            <a href="<?= $inv_edit_link ?>" class="d-inline-block text-decoration-none">
                                <?php if (!empty($row['image']) && file_exists('../uploads/' . $row['image'])): ?>
                                    <img src="../uploads/<?= htmlspecialchars($row['image']) ?>" alt="Product" style="width: 44px; height: 44px; object-fit: cover; border-radius: 8px; border: 1px solid var(--border);">
                                <?php else: ?>
                                    <div class="bg-light d-flex align-items-center justify-content-center text-muted" style="width: 44px; height: 44px; border-radius: 8px; border: 1px solid var(--border);"><i class="fas fa-box"></i></div>
                                <?php endif; ?>
                            </a>
                        </td>
                        <td>
                            <div><a href="<?= $inv_edit_link ?>" class="fw-bold text-reset text-decoration-none"><?= htmlspecialchars($row['name']) ?></a></div>
                            <small class="text-muted"><?= $delivered > 0 ? "Delivered: $delivered" : "" ?></small>
                        </td>
                        <td><span class="badge bg-secondary"><?= htmlspecialchars($row['cat_name'] ?? 'Uncategorized') ?></span></td>
                        <td class="fw-bold text-primary"><?= number_format($row['price'] ?? 0) ?> RFW</td>
                        <td>
                            <?php
                            $var_stock = (int)($row['var_stock'] ?? 0);
                            $base_stock = isset($row['base_stock']) && $row['base_stock'] !== null ? (int)$row['base_stock'] : max(0, $stock - $var_stock);
                            ?>
                            <span class="fw-bold fs-6 <?= $stock <= 0 ? 'text-danger' : ($stock <= 10 ? 'text-warning' : 'text-success') ?>">
                                <?= $stock ?> units
                            </span>
                            <?php if ($var_stock > 0): ?>
                                <div class="text-muted" style="font-size: 0.75rem; margin-top: 2px;" title="Base: <?= $base_stock ?> | Variations: <?= $var_stock ?>">
                                    Base: <strong><?= $base_stock ?></strong> &bull; Var: <strong><?= $var_stock ?></strong>
                                </div>
                            <?php endif; ?>
                        </td>
                        <td>
                            <span class="badge <?= $status_class ?> px-2 py-1">
                                <i class="fas <?= $status_icon ?> me-1"></i><?= $status_text ?>
                            </span>
                        </td>
                        <td>
                            <div class="dropdown">
                                <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                                    <i class="fas fa-ellipsis-v"></i>
                                </button>
                                <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                    <li>
                                        <a class="dropdown-item" href="edit_product.php?code=<?= urlencode(encode_id((int) $row['id'])) ?>">
                                            <i class="fas fa-edit me-2 text-primary" style="width: 16px;"></i> Edit / Restock
                                        </a>
                                    </li>
                                    <li>
                                        <a class="dropdown-item" href="<?= htmlspecialchars(product_url((int) $row['id']), ENT_QUOTES, 'UTF-8') ?>" target="_blank">
                                            <i class="fas fa-external-link-alt me-2 text-success" style="width: 16px;"></i> View on Store
                                        </a>
                                    </li>
                                    <li>
                                        <a class="dropdown-item" href="products.php?search=<?= urlencode($row['name']) ?>">
                                            <i class="fas fa-boxes me-2 text-info" style="width: 16px;"></i> Product Catalog
                                        </a>
                                    </li>
                                </ul>
                            </div>
                        </td>
                    </tr>
                    <?php endwhile; ?>
                <?php else: ?>
                    <tr>
                        <td colspan="9" class="text-center text-muted py-4">No products found matching the criteria.</td>
                    </tr>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require_once 'includes/footer.php'; ?>
