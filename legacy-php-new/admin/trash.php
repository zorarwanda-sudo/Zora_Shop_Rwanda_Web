<?php
require_once 'includes/header.php';

ensure_trash_schema($conn);
$sections_meta = trash_section_definitions();
$section_counts = trash_get_counts($conn);

$active_section = isset($_GET['section']) ? trim((string)$_GET['section']) : 'all';
if ($active_section !== 'all' && !isset($sections_meta[$active_section])) {
    $active_section = 'all';
}

// Fetch soft-deleted orders keyed by order_id + trash row id
$trashed_orders = [];
$order_items_map = [];
$orders_q = mysqli_query($conn, "SELECT o.*, u.first_name, u.last_name, u.email AS user_email,
    (SELECT t.id FROM trash t WHERE t.item_type = 'order' AND t.item_id = o.id ORDER BY t.id DESC LIMIT 1) AS trash_id,
    (SELECT t.deleted_by_name FROM trash t WHERE t.item_type = 'order' AND t.item_id = o.id ORDER BY t.id DESC LIMIT 1) AS deleted_by_name
    FROM orders o
    LEFT JOIN users u ON o.user_id = u.id
    WHERE o.deleted_at IS NOT NULL
    ORDER BY o.deleted_at DESC");
if ($orders_q) {
    $oid_list = [];
    while ($o = mysqli_fetch_assoc($orders_q)) {
        $trashed_orders[] = $o;
        $oid_list[] = (int)$o['id'];
    }
    if (!empty($oid_list)) {
        $oid_sql = implode(',', $oid_list);
        $items_q = mysqli_query($conn, "SELECT oi.*, p.name AS product_name, p.image FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id IN ($oid_sql)");
        if ($items_q) {
            while ($it = mysqli_fetch_assoc($items_q)) {
                $order_items_map[(int)$it['order_id']][] = $it;
            }
        }
    }
}

// Fetch all non-order trashed items grouped by item_type
$trashed_by_type = [];
foreach (array_keys($sections_meta) as $tkey) {
    if ($tkey !== 'order') {
        $trashed_by_type[$tkey] = [];
    }
}
$trash_q = mysqli_query($conn, "SELECT * FROM trash WHERE item_type <> 'order' ORDER BY deleted_at DESC, id DESC");
if ($trash_q) {
    while ($tr = mysqli_fetch_assoc($trash_q)) {
        $t = (string)$tr['item_type'];
        if (!isset($trashed_by_type[$t])) {
            $trashed_by_type[$t] = [];
        }
        $payload = !empty($tr['payload']) ? json_decode($tr['payload'], true) : [];
        $tr['_payload'] = is_array($payload) ? $payload : [];
        $trashed_by_type[$t][] = $tr;
    }
}

$sections_to_render = [];
if ($active_section === 'all') {
    foreach ($sections_meta as $key => $meta) {
        if (($section_counts[$key] ?? 0) > 0) {
            $sections_to_render[] = $key;
        }
    }
} else {
    $sections_to_render[] = $active_section;
}
?>
<style>
.trash-hero {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
}
.trash-subtitle {
    color: var(--text3);
    font-size: 0.82rem;
    margin-top: 2px;
}
.trash-nav-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    padding: 0.75rem 0.9rem;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    margin-bottom: 1rem;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
}
.trash-tab-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
    padding: 0.38rem 0.72rem;
    border-radius: 999px;
    font-size: 0.76rem;
    font-weight: 600;
    text-decoration: none;
    color: var(--text2);
    background: var(--bg3);
    border: 1px solid var(--border);
    transition: all 0.16s ease;
}
.trash-tab-pill:hover {
    color: var(--text);
    border-color: rgba(37, 99, 235, 0.35);
    transform: translateY(-1px);
}
.trash-tab-pill.active {
    background: #0f172a;
    color: #fff;
    border-color: #0f172a;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.18);
}
[data-theme="dark"] .trash-tab-pill.active {
    background: var(--primary);
    border-color: var(--primary);
}
.trash-tab-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    font-size: 0.68rem;
    font-weight: 700;
    background: rgba(15, 23, 42, 0.08);
    color: inherit;
}
.trash-tab-pill.active .trash-tab-count {
    background: rgba(255, 255, 255, 0.22);
    color: #fff;
}
.trash-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 1rem;
}
.trash-search-box {
    position: relative;
    flex: 1;
    min-width: 220px;
    max-width: 360px;
}
.trash-search-box i {
    position: absolute;
    left: 0.85rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text3);
    font-size: 0.82rem;
    pointer-events: none;
}
.trash-search-box input {
    width: 100%;
    height: 36px;
    padding: 0.35rem 0.85rem 0.35rem 2.2rem;
    font-size: 0.82rem;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--text);
}
.trash-search-box input:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}
.trash-section-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    margin-bottom: 1.15rem;
    box-shadow: 0 4px 16px rgba(15, 23, 42, 0.03);
    overflow: hidden;
}
.trash-section-card:has(.dropdown-menu.show) {
    overflow: visible !important;
}
.trash-section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.85rem 1.15rem;
    border-bottom: 1px solid var(--border);
    background: var(--bg2);
}
.trash-section-icon {
    width: 34px;
    height: 34px;
    border-radius: 9px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.95rem;
    flex-shrink: 0;
}
.trash-section-title {
    font-weight: 700;
    font-size: 0.95rem;
    color: var(--text);
    margin: 0;
}
.trash-table {
    width: 100%;
    margin: 0;
    border-collapse: collapse;
}
.trash-table thead th {
    background: var(--bg3);
    color: var(--text3);
    font-size: 0.66rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    padding: 0.58rem 0.75rem !important;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
}
.trash-table tbody td {
    padding: 0.6rem 0.75rem !important;
    font-size: 0.8rem;
    color: var(--text2);
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
}
.trash-table tbody tr:last-child td {
    border-bottom: none;
}
.trash-table tbody tr:hover {
    background: rgba(15, 23, 42, 0.025);
}
[data-theme="dark"] .trash-table tbody tr:hover {
    background: rgba(255, 255, 255, 0.03);
}
.trash-no-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 24px;
    height: 22px;
    padding: 0 0.4rem;
    border-radius: 6px;
    background: var(--bg3);
    color: var(--text3);
    font-size: 0.72rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}
.trash-thumb {
    width: 40px;
    height: 40px;
    border-radius: 8px;
    object-fit: cover;
    border: 1px solid var(--border);
    background: var(--bg3);
}
.trash-thumb-placeholder {
    width: 40px;
    height: 40px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--bg3);
    color: var(--text3);
    display: inline-flex;
    align-items: center;
    justify-content: center;
}
.trash-id-chip {
    display: inline-flex;
    align-items: center;
    padding: 0.18rem 0.5rem;
    border-radius: 6px;
    background: var(--bg3);
    border: 1px solid var(--border);
    color: var(--text);
    font-size: 0.74rem;
    font-weight: 700;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.trash-empty-state {
    background: var(--card);
    border: 1px dashed var(--border);
    border-radius: 14px;
    padding: 3rem 1.5rem;
    text-align: center;
}
</style>

<div class="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
    <a href="orders.php" class="btn btn-sm btn-outline-primary rounded-3 d-inline-flex align-items-center gap-2">
        <i class="fas fa-shopping-cart"></i>
        <span>Active Orders</span>
        <span class="badge bg-primary text-white rounded-pill"><?= number_format($active_orders_count) ?></span>
    </a>
    <?php if ($section_counts['total'] > 0): ?>
        <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Permanently empty ALL sections in Trash? This cannot be undone!')">
            <input type="hidden" name="action" value="empty_trash_section">
            <input type="hidden" name="section_type" value="all">
            <input type="hidden" name="section" value="<?= htmlspecialchars($active_section) ?>">
            <button type="submit" class="btn btn-sm btn-danger rounded-3 fw-semibold">
                <i class="fas fa-broom me-1"></i> Empty All Trash (<?= number_format($section_counts['total']) ?>)
            </button>
        </form>
    <?php endif; ?>
</div>

<?php if (isset($_GET['msg'])): ?>
    <div class="alert alert-success border-0 shadow-sm rounded-3 py-2 px-3 small"><i class="fas fa-check-circle me-2"></i><?= htmlspecialchars($_GET['msg']) ?></div>
<?php endif; ?>
<?php if (isset($_GET['error'])): ?>
    <div class="alert alert-danger border-0 shadow-sm rounded-3 py-2 px-3 small"><i class="fas fa-exclamation-circle me-2"></i><?= htmlspecialchars($_GET['error']) ?></div>
<?php endif; ?>

<!-- Section Navigation Pills -->
<div class="trash-nav-strip">
    <a href="trash.php?section=all" class="trash-tab-pill <?= $active_section === 'all' ? 'active' : '' ?>">
        <i class="fas fa-layer-group"></i>
        <span>All Sections</span>
        <span class="trash-tab-count"><?= number_format($section_counts['total']) ?></span>
    </a>
    <?php foreach ($sections_meta as $key => $meta): $cnt = (int)($section_counts[$key] ?? 0); ?>
        <a href="trash.php?section=<?= urlencode($key) ?>" class="trash-tab-pill <?= $active_section === $key ? 'active' : '' ?>">
            <i class="<?= htmlspecialchars($meta['icon']) ?>" style="<?= $active_section === $key ? '' : ('color:' . $meta['accent'] . ';') ?>"></i>
            <span><?= htmlspecialchars($meta['label']) ?></span>
            <span class="trash-tab-count"><?= number_format($cnt) ?></span>
        </a>
    <?php endforeach; ?>
</div>

<?php if ($section_counts['total'] > 0): ?>
<div class="trash-toolbar">
    <div class="trash-search-box">
        <i class="fas fa-search"></i>
        <input type="search" id="trashSearchInput" placeholder="Search deleted products, categories, orders, coupons..." autocomplete="off">
    </div>
    <div class="text-muted small">
        Showing <strong><?= $active_section === 'all' ? 'all non-empty sections' : htmlspecialchars($sections_meta[$active_section]['label']) ?></strong>
    </div>
</div>
<?php endif; ?>

<?php if (empty($sections_to_render)): ?>
    <div class="trash-empty-state">
        <div class="mb-2 text-muted opacity-50"><i class="fas fa-trash-restore fa-3x"></i></div>
        <h5 class="fw-bold mb-1" style="color: var(--text);">Trash is Empty</h5>
        <p class="text-muted small mb-0">Deleted products, categories, orders, coupons, tickets, pages, delivery methods, riders, and staff will appear here organized by section.</p>
    </div>
<?php else: ?>
    <?php foreach ($sections_to_render as $sec_key):
        $meta = $sections_meta[$sec_key];
        $sec_count = (int)($section_counts[$sec_key] ?? 0);
        $bulk_bar_id = 'bulkBar_' . $sec_key;
        $table_id = 'trashTable_' . $sec_key;
    ?>
    <div class="trash-section-card" data-trash-section="<?= htmlspecialchars($sec_key) ?>">
        <div class="trash-section-head">
            <div class="d-flex align-items-center gap-2">
                <span class="trash-section-icon" style="background: <?= htmlspecialchars($meta['bg']) ?>; color: <?= htmlspecialchars($meta['accent']) ?>;">
                    <i class="<?= htmlspecialchars($meta['icon']) ?>"></i>
                </span>
                <div>
                    <div class="d-flex align-items-center gap-2">
                        <h5 class="trash-section-title"><?= htmlspecialchars($meta['label']) ?></h5>
                        <span class="badge rounded-pill" style="background: <?= htmlspecialchars($meta['bg']) ?>; color: <?= htmlspecialchars($meta['accent']) ?>; font-size: 0.7rem;">
                            <?= number_format($sec_count) ?> <?= $sec_count === 1 ? 'item' : 'items' ?>
                        </span>
                    </div>
                    <div class="text-muted" style="font-size: 0.73rem;">Deleted <?= htmlspecialchars(strtolower($meta['label'])) ?></div>
                </div>
            </div>
            <?php if ($sec_count > 0): ?>
                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Permanently delete all <?= number_format($sec_count) ?> items in <?= htmlspecialchars($meta['label'], ENT_QUOTES) ?>? This cannot be undone.')">
                    <input type="hidden" name="action" value="empty_trash_section">
                    <input type="hidden" name="section_type" value="<?= htmlspecialchars($sec_key) ?>">
                    <input type="hidden" name="section" value="<?= htmlspecialchars($active_section) ?>">
                    <button type="submit" class="btn btn-sm btn-outline-danger rounded-pill px-3" style="font-size: 0.74rem;">
                        <i class="fas fa-trash-alt me-1"></i> Empty <?= htmlspecialchars($meta['label']) ?>
                    </button>
                </form>
            <?php endif; ?>
        </div>

        <!-- Per-Section Bulk Action Bar -->
        <div id="<?= htmlspecialchars($bulk_bar_id) ?>" class="d-none align-items-center justify-content-between p-2 px-3 border-bottom" style="background: var(--bg3);">
            <div class="d-flex align-items-center gap-2 small">
                <i class="fas fa-check-square text-primary"></i>
                <span class="fw-bold count-selected">0 selected</span>
            </div>
            <div class="d-flex gap-2">
                <?php if ($sec_key === 'order'): ?>
                    <button type="button" class="btn btn-sm btn-success rounded-pill px-3" onclick="submitTrashSectionBulk('<?= htmlspecialchars($sec_key) ?>', 'bulk_restore_orders', 'Restore selected orders?')">
                        <i class="fas fa-undo-alt me-1"></i> Restore Selected
                    </button>
                    <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitTrashSectionBulk('<?= htmlspecialchars($sec_key) ?>', 'bulk_permanent_delete_orders', 'Permanently delete selected orders? This cannot be undone!')">
                        <i class="fas fa-trash-alt me-1"></i> Delete Permanently
                    </button>
                <?php else: ?>
                    <button type="button" class="btn btn-sm btn-success rounded-pill px-3" onclick="submitTrashSectionBulk('<?= htmlspecialchars($sec_key) ?>', 'bulk_restore_trash_items', 'Restore selected <?= htmlspecialchars(strtolower($meta['label'])) ?>?')">
                        <i class="fas fa-undo-alt me-1"></i> Restore Selected
                    </button>
                    <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitTrashSectionBulk('<?= htmlspecialchars($sec_key) ?>', 'bulk_permanent_delete_trash_items', 'Permanently delete selected <?= htmlspecialchars(strtolower($meta['label'])) ?>? This cannot be undone!')">
                        <i class="fas fa-trash-alt me-1"></i> Delete Permanently
                    </button>
                <?php endif; ?>
            </div>
        </div>

        <div class="table-responsive border-0">
            <?php if ($sec_key === 'order'): ?>
                <table class="table trash-table admin-table align-middle mb-0" id="<?= htmlspecialchars($table_id) ?>" data-bulk-bar="#<?= htmlspecialchars($bulk_bar_id) ?>">
                    <thead>
                        <tr>
                            <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All Orders"></th>
                            <th style="width:52px;">No</th>
                            <th>Order ID</th>
                            <th>Customer</th>
                            <th class="text-end">Total</th>
                            <th>Status</th>
                            <th>Deleted At</th>
                            <th class="text-end">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($trashed_orders)): ?>
                            <tr><td colspan="8" class="text-center text-muted py-4">No deleted orders in Trash.</td></tr>
                        <?php else: $n = 1; foreach ($trashed_orders as $o):
                            $c_name = $o['user_id'] ? trim(($o['first_name'] ?? '') . ' ' . ($o['last_name'] ?? '')) : trim((string)($o['shipping_name'] ?? 'Guest'));
                            $ord_code = $o['order_number'] ?: ('#' . $o['id']);
                            $search_blob = strtolower($ord_code . ' ' . $c_name . ' ' . ($o['status'] ?? '') . ' order');
                        ?>
                            <tr class="trash-row" data-search="<?= htmlspecialchars($search_blob, ENT_QUOTES, 'UTF-8') ?>">
                                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= (int)$o['id'] ?>"></td>
                                <td><span class="trash-no-pill"><?= str_pad($n++, 2, '0', STR_PAD_LEFT) ?></span></td>
                                <td><span class="trash-id-chip"><?= htmlspecialchars($ord_code) ?></span></td>
                                <td>
                                    <div class="fw-semibold" style="color: var(--text);"><?= htmlspecialchars($c_name ?: 'Guest') ?></div>
                                    <?php if (!empty($o['deleted_by_name'])): ?>
                                        <div class="text-muted" style="font-size: 0.72rem;">By <?= htmlspecialchars($o['deleted_by_name']) ?></div>
                                    <?php endif; ?>
                                </td>
                                <td class="text-end fw-bold text-primary text-nowrap"><?= number_format((float)$o['total_amount'], 0) ?> <span class="text-muted fw-normal" style="font-size:0.7rem;">RFW</span></td>
                                <td><span class="badge bg-secondary bg-opacity-15 text-body border px-2 py-1"><?= htmlspecialchars($o['status']) ?></span></td>
                                <td class="text-muted text-nowrap" style="font-size: 0.76rem;"><?= date('M d, Y H:i', strtotime($o['deleted_at'])) ?></td>
                                <td class="text-end">
                                    <div class="dropdown d-inline-block">
                                        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                                            <i class="fas fa-ellipsis-v"></i>
                                        </button>
                                        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                            <li>
                                                <button type="button" class="dropdown-item" onclick='viewOrder(<?= htmlspecialchars(json_encode($order_items_map[(int)$o['id']] ?? []), ENT_QUOTES, "UTF-8") ?>, <?= htmlspecialchars(json_encode($o), ENT_QUOTES, "UTF-8") ?>)'>
                                                    <i class="fas fa-eye me-2 text-primary"></i> View Order Details
                                                </button>
                                            </li>
                                            <li>
                                                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Restore this order to active orders?')">
                                                    <input type="hidden" name="action" value="restore_order">
                                                    <input type="hidden" name="order_id" value="<?= (int)$o['id'] ?>">
                                                    <input type="hidden" name="section" value="<?= htmlspecialchars($active_section) ?>">
                                                    <button type="submit" class="dropdown-item text-success">
                                                        <i class="fas fa-undo-alt me-2"></i> Restore Order
                                                    </button>
                                                </form>
                                            </li>
                                            <li><hr class="dropdown-divider"></li>
                                            <li>
                                                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Delete this order permanently? This cannot be undone.')">
                                                    <input type="hidden" name="action" value="permanent_delete_order">
                                                    <input type="hidden" name="order_id" value="<?= (int)$o['id'] ?>">
                                                    <input type="hidden" name="section" value="<?= htmlspecialchars($active_section) ?>">
                                                    <button type="submit" class="dropdown-item text-danger">
                                                        <i class="fas fa-trash-alt me-2"></i> Delete Permanently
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

            <?php elseif ($sec_key === 'product'): $rows = $trashed_by_type['product'] ?? []; ?>
                <table class="table trash-table admin-table align-middle mb-0" id="<?= htmlspecialchars($table_id) ?>" data-bulk-bar="#<?= htmlspecialchars($bulk_bar_id) ?>">
                    <thead>
                        <tr>
                            <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All Products"></th>
                            <th style="width:52px;">No</th>
                            <th style="width:60px;">Image</th>
                            <th>Product</th>
                            <th>Category</th>
                            <th class="text-end">Price</th>
                            <th>Stock</th>
                            <th>Deleted At</th>
                            <th class="text-end">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($rows)): ?>
                            <tr><td colspan="9" class="text-center text-muted py-4">No deleted products in Trash.</td></tr>
                        <?php else: $n = 1; foreach ($rows as $tr):
                            $p = $tr['_payload']['product'] ?? [];
                            $cat_name = $tr['_payload']['category_name'] ?? 'Uncategorized';
                            $img = $p['image'] ?? '';
                            $search_blob = strtolower(($tr['item_title'] ?? '') . ' ' . ($tr['item_identifier'] ?? '') . ' ' . $cat_name . ' product');
                        ?>
                            <tr class="trash-row" data-search="<?= htmlspecialchars($search_blob, ENT_QUOTES, 'UTF-8') ?>">
                                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= (int)$tr['id'] ?>"></td>
                                <td><span class="trash-no-pill"><?= str_pad($n++, 2, '0', STR_PAD_LEFT) ?></span></td>
                                <td>
                                    <?php if (!empty($img) && file_exists(__DIR__ . '/../uploads/' . $img)): ?>
                                        <img src="../uploads/<?= htmlspecialchars($img) ?>" class="trash-thumb" alt="">
                                    <?php else: ?>
                                        <div class="trash-thumb-placeholder"><i class="fas fa-box"></i></div>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <div class="fw-semibold" style="color: var(--text);"><?= htmlspecialchars($tr['item_title'] ?: 'Unnamed Product') ?></div>
                                    <div class="text-muted" style="font-size: 0.72rem;">Ref: <?= htmlspecialchars($tr['item_identifier']) ?><?= !empty($tr['deleted_by_name']) ? (' • By ' . htmlspecialchars($tr['deleted_by_name'])) : '' ?></div>
                                </td>
                                <td><span class="badge bg-light text-dark border"><?= htmlspecialchars($cat_name ?: 'Uncategorized') ?></span></td>
                                <td class="text-end fw-bold text-primary text-nowrap"><?= number_format((float)($p['price'] ?? 0), 0) ?> <span class="text-muted fw-normal" style="font-size:0.7rem;">RFW</span></td>
                                <td><span class="badge bg-secondary bg-opacity-15 text-body border"><?= (int)($p['stock'] ?? 0) ?> units</span></td>
                                <td class="text-muted text-nowrap" style="font-size: 0.76rem;"><?= date('M d, Y H:i', strtotime($tr['deleted_at'])) ?></td>
                                <td class="text-end">
                                    <?= render_trash_item_actions((int)$tr['id'], $active_section, 'Product') ?>
                                </td>
                            </tr>
                        <?php endforeach; endif; ?>
                    </tbody>
                </table>

            <?php elseif ($sec_key === 'category'): $rows = $trashed_by_type['category'] ?? []; ?>
                <table class="table trash-table admin-table align-middle mb-0" id="<?= htmlspecialchars($table_id) ?>" data-bulk-bar="#<?= htmlspecialchars($bulk_bar_id) ?>">
                    <thead>
                        <tr>
                            <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All Categories"></th>
                            <th style="width:52px;">No</th>
                            <th style="width:60px;">Icon</th>
                            <th>Category Name</th>
                            <th>Details</th>
                            <th>Deleted At</th>
                            <th class="text-end">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($rows)): ?>
                            <tr><td colspan="7" class="text-center text-muted py-4">No deleted categories in Trash.</td></tr>
                        <?php else: $n = 1; foreach ($rows as $tr):
                            $cats = $tr['_payload']['categories'] ?? [];
                            $root_cat = $cats[0] ?? [];
                            $img = $root_cat['image'] ?? '';
                            $icon = $root_cat['icon'] ?? 'fas fa-tags';
                            $search_blob = strtolower(($tr['item_title'] ?? '') . ' ' . ($tr['item_summary'] ?? '') . ' category');
                        ?>
                            <tr class="trash-row" data-search="<?= htmlspecialchars($search_blob, ENT_QUOTES, 'UTF-8') ?>">
                                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= (int)$tr['id'] ?>"></td>
                                <td><span class="trash-no-pill"><?= str_pad($n++, 2, '0', STR_PAD_LEFT) ?></span></td>
                                <td>
                                    <?php if (!empty($img) && file_exists(__DIR__ . '/../uploads/' . $img)): ?>
                                        <img src="../uploads/<?= htmlspecialchars($img) ?>" class="trash-thumb" alt="">
                                    <?php else: ?>
                                        <div class="trash-thumb-placeholder"><i class="<?= htmlspecialchars($icon) ?>"></i></div>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <div class="fw-semibold" style="color: var(--text);"><?= htmlspecialchars($tr['item_title'] ?: 'Category') ?></div>
                                    <?php if (!empty($tr['deleted_by_name'])): ?>
                                        <div class="text-muted" style="font-size: 0.72rem;">By <?= htmlspecialchars($tr['deleted_by_name']) ?></div>
                                    <?php endif; ?>
                                </td>
                                <td class="text-muted"><?= htmlspecialchars($tr['item_summary'] ?: '-') ?></td>
                                <td class="text-muted text-nowrap" style="font-size: 0.76rem;"><?= date('M d, Y H:i', strtotime($tr['deleted_at'])) ?></td>
                                <td class="text-end">
                                    <?= render_trash_item_actions((int)$tr['id'], $active_section, 'Category') ?>
                                </td>
                            </tr>
                        <?php endforeach; endif; ?>
                    </tbody>
                </table>

            <?php else: $rows = $trashed_by_type[$sec_key] ?? []; ?>
                <table class="table trash-table admin-table align-middle mb-0" id="<?= htmlspecialchars($table_id) ?>" data-bulk-bar="#<?= htmlspecialchars($bulk_bar_id) ?>">
                    <thead>
                        <tr>
                            <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
                            <th style="width:52px;">No</th>
                            <th>Ref</th>
                            <th>Name / Title</th>
                            <th>Details</th>
                            <th>Deleted By</th>
                            <th>Deleted At</th>
                            <th class="text-end">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($rows)): ?>
                            <tr><td colspan="8" class="text-center text-muted py-4">No deleted <?= htmlspecialchars(strtolower($meta['label'])) ?> in Trash.</td></tr>
                        <?php else: $n = 1; foreach ($rows as $tr):
                            $search_blob = strtolower(($tr['item_identifier'] ?? '') . ' ' . ($tr['item_title'] ?? '') . ' ' . ($tr['item_summary'] ?? '') . ' ' . $meta['label']);
                        ?>
                            <tr class="trash-row" data-search="<?= htmlspecialchars($search_blob, ENT_QUOTES, 'UTF-8') ?>">
                                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= (int)$tr['id'] ?>"></td>
                                <td><span class="trash-no-pill"><?= str_pad($n++, 2, '0', STR_PAD_LEFT) ?></span></td>
                                <td><span class="trash-id-chip"><?= htmlspecialchars($tr['item_identifier'] ?: ('#' . $tr['item_id'])) ?></span></td>
                                <td class="fw-semibold" style="color: var(--text);"><?= htmlspecialchars($tr['item_title'] ?: '-') ?></td>
                                <td class="text-muted"><?= htmlspecialchars($tr['item_summary'] ?: '-') ?></td>
                                <td class="text-muted" style="font-size: 0.76rem;"><?= htmlspecialchars($tr['deleted_by_name'] ?: 'Admin') ?></td>
                                <td class="text-muted text-nowrap" style="font-size: 0.76rem;"><?= date('M d, Y H:i', strtotime($tr['deleted_at'])) ?></td>
                                <td class="text-end">
                                    <?= render_trash_item_actions((int)$tr['id'], $active_section, $meta['singular']) ?>
                                </td>
                            </tr>
                        <?php endforeach; endif; ?>
                    </tbody>
                </table>
            <?php endif; ?>
        </div>
    </div>
    <?php endforeach; ?>
<?php endif; ?>

<?php
function render_trash_item_actions($trash_id, $active_section, $label) {
    $trash_id = (int)$trash_id;
    $sec = htmlspecialchars($active_section, ENT_QUOTES, 'UTF-8');
    $lbl = htmlspecialchars($label, ENT_QUOTES, 'UTF-8');
    ob_start(); ?>
    <div class="dropdown d-inline-block">
        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
            <i class="fas fa-ellipsis-v"></i>
        </button>
        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
            <li>
                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Restore this <?= $lbl ?>?')">
                    <input type="hidden" name="action" value="restore_trash_item">
                    <input type="hidden" name="trash_id" value="<?= $trash_id ?>">
                    <input type="hidden" name="section" value="<?= $sec ?>">
                    <button type="submit" class="dropdown-item text-success">
                        <i class="fas fa-undo-alt me-2"></i> Restore <?= $lbl ?>
                    </button>
                </form>
            </li>
            <li><hr class="dropdown-divider"></li>
            <li>
                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Permanently delete this <?= $lbl ?>? This cannot be undone.')">
                    <input type="hidden" name="action" value="permanent_delete_trash_item">
                    <input type="hidden" name="trash_id" value="<?= $trash_id ?>">
                    <input type="hidden" name="section" value="<?= $sec ?>">
                    <button type="submit" class="dropdown-item text-danger">
                        <i class="fas fa-trash-alt me-2"></i> Delete Permanently
                    </button>
                </form>
            </li>
        </ul>
    </div>
    <?php
    return ob_get_clean();
}
?>

<!-- View Order Modal -->
<div class="modal fade" id="viewOrderModal" tabindex="-1">
  <div class="modal-dialog modal-lg modal-dialog-centered">
    <div class="modal-content border-0 shadow-lg" style="background:var(--bg2); color:var(--text); border-radius: 12px;">
        <div class="modal-header border-0 pb-0" style="padding: 1.5rem;">
          <h5 class="modal-title fw-bold fs-4"><i class="fas fa-file-invoice me-2 text-primary"></i> Order <span id="vo_id" class="text-primary"></span></h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" style="filter: var(--close-filter);"></button>
        </div>
        <div class="modal-body" style="padding: 1.5rem;">
            <div class="row mb-4 bg-light rounded p-3 mx-0" style="background: var(--bg3) !important;">
                <div class="col-md-6 mb-3 mb-md-0">
                    <h6 class="text-uppercase text-muted fw-bold mb-2" style="font-size: 0.75rem; letter-spacing: 1px;">Customer Information</h6>
                    <div class="d-flex align-items-center mb-1">
                        <i class="fas fa-user text-primary me-2" style="width:16px;"></i> <strong id="vo_customer"></strong>
                    </div>
                    <div class="d-flex align-items-center mb-1 text-muted">
                        <i class="fas fa-envelope me-2" style="width:16px;"></i> <span id="vo_email"></span>
                    </div>
                    <div class="d-flex align-items-center text-muted">
                        <i class="fas fa-phone me-2" style="width:16px;"></i> <span id="vo_phone"></span>
                    </div>
                </div>
                <div class="col-md-6 text-md-end border-start-md" style="border-color: var(--border) !important;">
                    <h6 class="text-uppercase text-muted fw-bold mb-2" style="font-size: 0.75rem; letter-spacing: 1px;">Order Summary</h6>
                    <div class="fs-5 fw-bold text-primary mb-1"><span id="vo_total"></span> RFW</div>
                    <div class="mb-1"><span class="badge bg-secondary" id="vo_status"></span></div>
                    <div class="text-muted" style="font-size: 0.9rem;"><i class="far fa-calendar-alt me-1"></i> <span id="vo_date"></span></div>
                </div>
            </div>
            
            <div class="card border-0 mb-4 shadow-sm" style="background: var(--bg3);">
                <div class="card-body p-3">
                    <h6 class="card-title text-uppercase text-primary fw-bold mb-3" style="font-size: 0.8rem; letter-spacing: 1px;"><i class="fas fa-shipping-fast me-2"></i>Shipping Details</h6>
                    <div id="vo_shipping" style="font-size: 0.95rem; line-height: 1.6; color: var(--text);"></div>
                </div>
            </div>
            
            <h6 class="text-uppercase text-primary fw-bold mb-3" style="font-size: 0.8rem; letter-spacing: 1px;"><i class="fas fa-box-open me-2"></i>Ordered Items</h6>
            <div class="table-responsive">
                <table class="table admin-table align-middle">
                    <thead style="background: var(--bg3);">
                        <tr><th>No</th><th>Product</th><th>Price</th><th>Qty</th><th class="text-end">Subtotal</th></tr>
                    </thead>
                    <tbody id="vo_items"></tbody>
                </table>
            </div>
        </div>
        <div class="modal-footer border-0" style="padding: 1.5rem;">
          <button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Close</button>
        </div>
    </div>
  </div>
</div>

<script>
function submitTrashSectionBulk(sectionKey, actionName, confirmMsg) {
    const table = document.getElementById('trashTable_' + sectionKey);
    if (!table) return;
    const checked = table.querySelectorAll('tbody input.row-checkbox:checked');
    if (checked.length === 0) {
        Swal.fire({ icon: 'info', title: 'No items selected', text: 'Please select at least one row in this section.' });
        return;
    }
    Swal.fire({
        title: 'Are you sure?',
        text: confirmMsg || ('Perform this action on ' + checked.length + ' selected item(s)?'),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: actionName.includes('restore') ? '#16a34a' : '#dc2626',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Yes, proceed',
        cancelButtonText: 'Cancel'
    }).then((result) => {
        if (!result.isConfirmed) return;
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = 'actions.php';

        const addField = (n, v) => {
            const inp = document.createElement('input');
            inp.type = 'hidden';
            inp.name = n;
            inp.value = v;
            form.appendChild(inp);
        };
        addField('action', actionName);
        addField('section', <?= json_encode($active_section) ?>);
        checked.forEach(cb => addField('selected_ids[]', cb.value));

        document.body.appendChild(form);
        form.submit();
    });
}

(function() {
    const searchEl = document.getElementById('trashSearchInput');
    if (!searchEl) return;
    searchEl.addEventListener('input', function() {
        const q = this.value.trim().toLowerCase();
        document.querySelectorAll('.trash-section-card').forEach(card => {
            const rows = card.querySelectorAll('tbody tr.trash-row');
            if (!rows.length) return;
            let visible = 0;
            rows.forEach(row => {
                const hay = (row.getAttribute('data-search') || '').toLowerCase();
                const match = !q || hay.includes(q);
                row.style.display = match ? '' : 'none';
                if (match) visible++;
            });
            card.style.display = (q && visible === 0) ? 'none' : '';
        });
    });
})();

function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return String(unsafe)
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function viewOrder(items, order) {
    document.getElementById('vo_id').innerText = order.order_number ? order.order_number : ('#' + order.id);
    let c_name = order.user_id ? ((order.first_name || '') + ' ' + (order.last_name || '')).trim() : (order.shipping_name || 'Guest');
    let c_email = order.user_id ? order.user_email : order.guest_email;
    document.getElementById('vo_customer').innerText = c_name;
    document.getElementById('vo_email').innerText = c_email || 'N/A';
    document.getElementById('vo_phone').innerText = order.shipping_phone || 'N/A';
    document.getElementById('vo_date').innerText = order.created_at;
    document.getElementById('vo_total').innerText = parseFloat(order.total_amount).toLocaleString();
    document.getElementById('vo_status').innerText = order.status;

    let gateStr = order.shipping_gate ? escapeHtml(order.shipping_gate) + '<br>' : '';
    let addr = '<div class="d-flex align-items-start mb-2"><i class="fas fa-user text-muted mt-1 me-2" style="width:16px;"></i> <span><strong>' + escapeHtml(order.shipping_name) + '</strong></span></div>' +
               '<div class="d-flex align-items-start mb-2"><i class="fas fa-map-marker-alt text-muted mt-1 me-2" style="width:16px;"></i> <span>' + escapeHtml(order.shipping_address) + '<br>' +
               gateStr +
               escapeHtml(order.shipping_city) + ', ' + escapeHtml(order.shipping_state) + ' ' + escapeHtml(order.shipping_zip) + '<br>' +
               escapeHtml(order.shipping_country) + '</span></div>' +
               '<div class="d-flex align-items-start"><i class="fas fa-truck text-muted mt-1 me-2" style="width:16px;"></i> <span>Method: <strong>' + escapeHtml(order.shipping_method) + '</strong></span></div>';
    document.getElementById('vo_shipping').innerHTML = addr;

    let html = '';
    let itemsSubtotal = 0;
    (items || []).forEach((item, index) => {
        let sub = parseFloat(item.price) * parseInt(item.quantity);
        itemsSubtotal += sub;
        let name = escapeHtml(item.product_name) || 'Unknown Product';
        let img = item.image ? '../uploads/' + item.image : '../uploads/default_product.jpg';
        let options = [];
        if (item.color) options.push('Color: <strong>' + escapeHtml(item.color) + '</strong>');
        if (item.size) options.push('Size: <strong>' + escapeHtml(item.size) + '</strong>');
        let optionsHtml = options.length > 0 ? `<br><small class="text-muted">${options.join(' &bull; ')}</small>` : '';

        html += `<tr>
            <td class="text-muted fw-bold">${index + 1}</td>
            <td>
                <div class="d-flex align-items-center">
                    <img src="${escapeHtml(img)}" class="rounded me-2" style="width:40px;height:40px;object-fit:cover;">
                    <div><strong>${name}</strong>${optionsHtml}</div>
                </div>
            </td>
            <td>${parseFloat(item.price).toLocaleString()} RFW</td>
            <td><span class="badge bg-secondary">${item.quantity}</span></td>
            <td class="text-end fw-bold">${sub.toLocaleString()} RFW</td>
        </tr>`;
    });

    if (items && items.length > 0) {
        let shippingFee = parseFloat(order.total_amount) - itemsSubtotal;
        html += `<tr class="table-light">
            <td colspan="4" class="text-end fw-bold">Items Subtotal:</td>
            <td class="text-end fw-bold">${itemsSubtotal.toLocaleString()} RFW</td>
        </tr>`;
        if (shippingFee > 0) {
            html += `<tr class="table-light">
                <td colspan="4" class="text-end fw-bold">Shipping Fee:</td>
                <td class="text-end fw-bold">${shippingFee.toLocaleString()} RFW</td>
            </tr>`;
        }
    } else {
        html = '<tr><td colspan="5" class="text-center text-muted py-3">No items found for this order.</td></tr>';
    }

    document.getElementById('vo_items').innerHTML = html;
    new bootstrap.Modal(document.getElementById('viewOrderModal')).show();
}
</script>

<style>
.trash-hero { margin-bottom: .65rem; }
.trash-nav-strip { padding: .6rem .75rem; gap: .35rem; border-radius: 12px; margin-bottom: .7rem; }
.trash-tab-pill { padding: .34rem .62rem; font-size: .72rem; }
.trash-toolbar { margin-bottom: .7rem; }
.trash-section-card { border-radius: 12px; box-shadow: 0 3px 14px rgba(15,23,42,.05); overflow: hidden; }
.trash-section-head { padding: .75rem .9rem; }
.trash-section-title { font-size: .9rem; }
.trash-section-subtitle { font-size: .68rem; }
.trash-table thead th { padding: .55rem .55rem !important; font-size: .62rem; background: #f8fafc; }
.trash-table tbody td { padding: .55rem .55rem !important; font-size: .78rem; }
.trash-table tbody tr:hover { background: rgba(37,99,235,.035); }
.trash-id-chip { padding: .28rem .5rem; font-size: .72rem; border-radius: 7px; }
.trash-section-head .btn { font-size: .7rem; padding: .35rem .65rem; }
</style>
<?php require_once 'includes/footer.php'; ?>
