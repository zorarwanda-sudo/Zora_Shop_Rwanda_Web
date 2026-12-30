<?php
require_once 'includes/header.php';

$current_status = clean_input($conn, $_GET['status'] ?? 'all');
$focus_order_id = isset($_GET['order_id']) ? (int)$_GET['order_id'] : 0;
$search_param = trim((string)($_GET['search'] ?? ''));

$where_status = "";
if ($focus_order_id > 0) {
    $where_status .= " AND o.id = $focus_order_id";
} else {
    if ($current_status !== 'all' && $current_status !== '') {
        if ($current_status === 'Cancelled') {
            $where_status .= " AND o.status IN ('Cancelled', 'Auto-Cancelled')";
        } else {
            $where_status .= " AND o.status = '" . mysqli_real_escape_string($conn, $current_status) . "'";
        }
    }
    if ($search_param !== '') {
        $sp_esc = mysqli_real_escape_string($conn, $search_param);
        $sp_digits = ctype_digit($search_param) ? (int)$search_param : 0;
        $sp_id_sql = $sp_digits > 0 ? "o.id = $sp_digits OR " : "";
        $where_status .= " AND ({$sp_id_sql}o.order_number LIKE '%$sp_esc%' OR o.shipping_name LIKE '%$sp_esc%' OR o.guest_email LIKE '%$sp_esc%' OR u.email LIKE '%$sp_esc%' OR CONCAT(COALESCE(u.first_name,''), ' ', COALESCE(u.last_name,'')) LIKE '%$sp_esc%')";
    }
}

$orders_query = mysqli_query($conn, "SELECT o.*, u.first_name, u.last_name, u.email as user_email, d.first_name as del_fname, d.last_name as del_lname, cb.first_name as cancel_fname, cb.last_name as cancel_lname, cb.role as cancel_user_role FROM orders o LEFT JOIN users u ON o.user_id = u.id LEFT JOIN users d ON o.delivered_by = d.id LEFT JOIN users cb ON o.cancelled_by = cb.id WHERE o.deleted_at IS NULL $where_status ORDER BY o.created_at DESC");

// Status counts for top filter tabs
$status_counts = [];
$sc_q = mysqli_query($conn, "SELECT status, COUNT(*) as cnt FROM orders WHERE deleted_at IS NULL GROUP BY status");
while ($sc = mysqli_fetch_assoc($sc_q)) {
    $status_counts[$sc['status']] = (int)$sc['cnt'];
}

// Fetch Riders
$riders_query = mysqli_query($conn, "SELECT id, first_name, last_name FROM users WHERE role = 'rider'");
$riders = [];
while($r = mysqli_fetch_assoc($riders_query)) {
    $riders[] = $r;
}

// Fetch order items to embed
$order_items = [];
$items_query = mysqli_query($conn, "SELECT oi.*, p.name as product_name, p.image FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id");
while($item = mysqli_fetch_assoc($items_query)) {
    $order_items[$item['order_id']][] = $item;
}
if (!function_exists('get_setting')) {
    function get_setting($key, $default = '') {
        global $settings;
        return htmlspecialchars($settings[$key] ?? $default);
    }
}

// Dashboard Metrics
$total_orders_q = mysqli_query($conn, "SELECT COUNT(*) as cnt FROM orders WHERE deleted_at IS NULL");
$total_orders = mysqli_fetch_assoc($total_orders_q)['cnt'] ?? 0;

$total_revenue_q = mysqli_query($conn, "SELECT SUM(total_amount) as rev FROM orders WHERE status != 'Cancelled' AND deleted_at IS NULL");
$total_revenue = mysqli_fetch_assoc($total_revenue_q)['rev'] ?? 0;

// Economical Analysis (Monthly Growth)
$this_month_q = mysqli_query($conn, "SELECT SUM(total_amount) as rev FROM orders WHERE status != 'Cancelled' AND deleted_at IS NULL AND MONTH(created_at) = MONTH(CURRENT_DATE()) AND YEAR(created_at) = YEAR(CURRENT_DATE())");
$this_month_rev = mysqli_fetch_assoc($this_month_q)['rev'] ?? 0;

$last_month_q = mysqli_query($conn, "SELECT SUM(total_amount) as rev FROM orders WHERE status != 'Cancelled' AND deleted_at IS NULL AND MONTH(created_at) = MONTH(CURRENT_DATE() - INTERVAL 1 MONTH) AND YEAR(created_at) = YEAR(CURRENT_DATE() - INTERVAL 1 MONTH)");
$last_month_rev = mysqli_fetch_assoc($last_month_q)['rev'] ?? 0;

$growth_percent = 0;
if ($last_month_rev > 0) {
    $growth_percent = (($this_month_rev - $last_month_rev) / $last_month_rev) * 100;
} else if ($this_month_rev > 0) {
    $growth_percent = 100;
}

$show_deadline = (get_setting('store_order_status') === 'schedule');

$all_statuses = [
    'all' => [
        'label' => 'All Orders',
        'icon' => 'fas fa-layer-group',
        'count' => $total_orders,
        'color' => '#4f46e5',
        'gradient' => 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
        'shadow' => 'rgba(79, 70, 229, 0.35)',
        'tint_bg' => 'rgba(79, 70, 229, 0.12)',
        'tint_text' => '#4338ca'
    ],
    'Pending' => [
        'label' => 'Pending',
        'icon' => 'fas fa-clock',
        'count' => $status_counts['Pending'] ?? 0,
        'color' => '#f59e0b',
        'gradient' => 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
        'shadow' => 'rgba(245, 158, 11, 0.35)',
        'tint_bg' => 'rgba(245, 158, 11, 0.14)',
        'tint_text' => '#b45309'
    ],
    'Processing' => [
        'label' => 'Processing',
        'icon' => 'fas fa-sync-alt',
        'count' => $status_counts['Processing'] ?? 0,
        'color' => '#0284c7',
        'gradient' => 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
        'shadow' => 'rgba(14, 165, 233, 0.35)',
        'tint_bg' => 'rgba(14, 165, 233, 0.14)',
        'tint_text' => '#0369a1'
    ],
    'Shipped' => [
        'label' => 'Shipped',
        'icon' => 'fas fa-shipping-fast',
        'count' => $status_counts['Shipped'] ?? 0,
        'color' => '#8b5cf6',
        'gradient' => 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
        'shadow' => 'rgba(139, 92, 246, 0.35)',
        'tint_bg' => 'rgba(139, 92, 246, 0.14)',
        'tint_text' => '#6d28d9'
    ],
    'Delivery Requested' => [
        'label' => 'Delivery Req.',
        'icon' => 'fas fa-motorcycle',
        'count' => $status_counts['Delivery Requested'] ?? 0,
        'color' => '#06b6d4',
        'gradient' => 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
        'shadow' => 'rgba(6, 182, 212, 0.35)',
        'tint_bg' => 'rgba(6, 182, 212, 0.14)',
        'tint_text' => '#0e7490'
    ],
    'Delivered' => [
        'label' => 'Delivered',
        'icon' => 'fas fa-check-circle',
        'count' => $status_counts['Delivered'] ?? 0,
        'color' => '#10b981',
        'gradient' => 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        'shadow' => 'rgba(16, 185, 129, 0.35)',
        'tint_bg' => 'rgba(16, 185, 129, 0.14)',
        'tint_text' => '#047857'
    ],
    'Cancelled' => [
        'label' => 'Cancelled',
        'icon' => 'fas fa-times-circle',
        'count' => ($status_counts['Cancelled'] ?? 0) + ($status_counts['Auto-Cancelled'] ?? 0),
        'color' => '#ef4444',
        'gradient' => 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
        'shadow' => 'rgba(239, 68, 68, 0.35)',
        'tint_bg' => 'rgba(239, 68, 68, 0.14)',
        'tint_text' => '#b91c1c'
    ],
    'Declined' => [
        'label' => 'Declined',
        'icon' => 'fas fa-ban',
        'count' => $status_counts['Declined'] ?? 0,
        'color' => '#64748b',
        'gradient' => 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
        'shadow' => 'rgba(100, 116, 139, 0.35)',
        'tint_bg' => 'rgba(100, 116, 139, 0.14)',
        'tint_text' => '#334155'
    ],
    'Failed' => [
        'label' => 'Failed',
        'icon' => 'fas fa-exclamation-triangle',
        'count' => $status_counts['Failed'] ?? 0,
        'color' => '#f97316',
        'gradient' => 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
        'shadow' => 'rgba(249, 115, 22, 0.35)',
        'tint_bg' => 'rgba(249, 115, 22, 0.14)',
        'tint_text' => '#9a3412'
    ]
];
?>
<div class="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
    <a href="orders.php" class="btn btn-sm btn-primary d-inline-flex align-items-center gap-2 rounded-3 shadow-sm">
        <i class="fas fa-shopping-cart"></i>
        <span>Active Orders</span>
        <span class="badge bg-white text-primary rounded-pill"><?= number_format($active_orders_count) ?></span>
    </a>
    <a href="trash.php" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-2 rounded-3">
        <i class="fas fa-trash-alt"></i>
        <span>Trash (Deleted)</span>
        <span class="badge bg-secondary text-white rounded-pill"><?= number_format($trash_orders_count) ?></span>
    </a>
</div>

<!-- Dashboard Cards -->
<div class="row g-3 mb-3">
    <div class="col-md-6">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3">
            <div class="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
                <i class="fas fa-shopping-bag"></i>
            </div>
            <div>
                <div class="text-muted text-uppercase fw-bold" style="font-size:0.68rem; letter-spacing:0.6px;">Total Orders Placed</div>
                <div class="fw-bold" style="font-size: 1.25rem; color: var(--text);"><?= number_format($total_orders) ?></div>
            </div>
        </div>
    </div>
    <div class="col-md-6">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3">
            <div class="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
                <i class="fas fa-chart-line"></i>
            </div>
            <div>
                <div class="text-muted text-uppercase fw-bold" style="font-size:0.68rem; letter-spacing:0.6px;">Total Revenue</div>
                <div class="d-flex align-items-baseline gap-2 flex-wrap">
                    <span class="fw-bold" style="font-size: 1.25rem; color: var(--text);"><?= number_format($total_revenue, 0) ?> RFW</span>
                    <span style="font-size: 0.74rem;">
                        <?php if($growth_percent >= 0): ?>
                            <span class="text-success fw-bold"><i class="fas fa-arrow-up"></i> <?= number_format($growth_percent, 1) ?>%</span> <span class="text-muted">vs last month</span>
                        <?php else: ?>
                            <span class="text-danger fw-bold"><i class="fas fa-arrow-down"></i> <?= number_format(abs($growth_percent), 1) ?>%</span> <span class="text-muted">vs last month</span>
                        <?php endif; ?>
                    </span>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Global Order Settings -->
<div class="admin-card p-4 mb-4 global-order-control" style="border-left: 4px solid var(--primary);">
    <h5 class="mb-3 text-primary"><i class="fas fa-cogs me-2"></i> Global Order Control</h5>
    <form action="actions.php" method="POST" class="row g-3 align-items-end">
        <input type="hidden" name="action" value="update_order_settings">
        <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label">Store Order Status</label>
            <select name="settings[store_order_status]" class="form-select" id="store_order_status" onchange="toggleOrderSettings()">
                <option value="enable" <?= get_setting('store_order_status') == 'enable' ? 'selected' : '' ?>>Enable (Normal)</option>
                <option value="disable" <?= get_setting('store_order_status') == 'disable' ? 'selected' : '' ?>>Disable Ordering</option>
                <option value="schedule" <?= get_setting('store_order_status') == 'schedule' ? 'selected' : '' ?>>Auto Follow Schedule</option>
            </select>
        </div>
        <div class="col-12 col-md-6 col-lg-2" id="delay_col" style="<?= get_setting('store_order_status') == 'schedule' ? '' : 'display:none;' ?>">
            <label class="form-label">Wait Period (Hours)</label>
            <input type="number" name="settings[store_order_delay_hours]" class="form-control" value="<?= get_setting('store_order_delay_hours', '12') ?>" min="1">
        </div>
        <div class="col-12 col-md-6 col-lg-3" id="msg_col" style="<?= get_setting('store_order_status') != 'enable' ? '' : 'display:none;' ?>">
            <label class="form-label">Message to User</label>
            <input type="text" name="settings[store_order_message]" class="form-control" value="<?= get_setting('store_order_message', 'Ordering is temporarily disabled.') ?>" placeholder="e.g. We are closed right now.">
        </div>
        <div class="col-12 col-md-6 col-lg-2" id="reason_col" style="<?= get_setting('store_order_status') != 'enable' ? '' : 'display:none;' ?>">
            <label class="form-label">Fact / Problem Faced (Admin Note)</label>
            <input type="text" name="settings[store_order_problem_faced]" class="form-control" value="<?= get_setting('store_order_problem_faced', '') ?>" placeholder="e.g. Stock taking, holiday">
        </div>
        <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label">Auto Cancel Order Time</label>
            <div class="input-group">
                <input type="number" name="settings[global_delivery_days]" class="form-control" value="<?= get_setting('global_delivery_days', '0') ?>" min="0" placeholder="0 = Off">
                <select name="settings[auto_cancel_unit]" class="form-select" style="max-width: 105px;">
                    <option value="minutes" <?= get_setting('auto_cancel_unit') === 'minutes' ? 'selected' : '' ?>>Mins</option>
                    <option value="hours" <?= get_setting('auto_cancel_unit') === 'hours' ? 'selected' : '' ?>>Hours</option>
                    <option value="days" <?= get_setting('auto_cancel_unit', 'days') === 'days' ? 'selected' : '' ?>>Days</option>
                </select>
            </div>
            <div class="text-muted small" style="font-size: 0.72rem;">Pending orders cancel after this time</div>
        </div>
        <div class="col-12 col-md-6 col-lg-auto ms-lg-auto">
            <button type="submit" class="btn btn-primary px-4 w-100"><i class="fas fa-save me-1"></i> Save</button>
        </div>
    </form>
</div>

<script>
function toggleOrderSettings() {
    const status = document.getElementById('store_order_status').value;
    const delayCol = document.getElementById('delay_col');
    const msgCol = document.getElementById('msg_col');
    const reasonCol = document.getElementById('reason_col');
    
    delayCol.style.display = (status === 'schedule') ? 'block' : 'none';
    msgCol.style.display = (status !== 'enable') ? 'block' : 'none';
    reasonCol.style.display = (status !== 'enable') ? 'block' : 'none';
    
    // Toggle required attributes to ensure form validation
    const delayInput = delayCol.querySelector('input');
    const msgInput = msgCol.querySelector('input');
    const reasonInput = reasonCol.querySelector('input');
    
    if(delayInput) delayInput.required = (status === 'schedule');
    if(msgInput) msgInput.required = (status !== 'enable');
    if(reasonInput) reasonInput.required = (status !== 'enable');
}
document.addEventListener("DOMContentLoaded", function() { toggleOrderSettings(); });
</script>

<style>
/* Orders Table & Responsive Card Styles */
.orders-table-wrapper {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
    overflow: hidden;
}

.order-rider-select {
    min-width: 130px;
    font-size: 0.85rem;
    border-radius: 8px;
    background-color: var(--bg2);
    border-color: var(--border);
    color: var(--text);
}

.order-status-select {
    min-width: 115px;
    font-size: 0.85rem;
    border-radius: 8px;
    background-color: var(--bg2);
    border-color: var(--border);
    color: var(--text);
}

.orders-table-wrapper:has(.admin-custom-select.is-open) {
    overflow: visible !important;
}

.orders-table-wrapper .order-rider-select,
.orders-table-wrapper .order-status-select {
    min-width: 0;
}

.orders-table-wrapper .admin-custom-select {
    position: relative;
    z-index: 100;
}

.orders-table-wrapper .admin-custom-select.is-open {
    z-index: 100000 !important;
}

.orders-table-wrapper .admin-custom-select-menu {
    top: auto;
    bottom: calc(100% + 5px);
    z-index: 100001;
    min-width: 180px;
    max-height: 220px;
}

.order-action-cell {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    justify-content: flex-end;
}

@media (min-width: 992px) {
    .orders-table-wrapper {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }
    .orders-table-wrapper .admin-table {
        margin: 0;
        min-width: 1000px;
        width: 100%;
        border-collapse: separate;
        border-spacing: 0;
    }
    .orders-table-wrapper .admin-table th {
        background: var(--bg3);
        color: var(--text3);
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        padding: 0.85rem 0.85rem;
        border-bottom: 1px solid var(--border);
        white-space: nowrap;
    }
    .orders-table-wrapper .admin-table td {
        padding: 0.85rem 0.85rem;
        vertical-align: middle;
        border-bottom: 1px solid var(--border);
        white-space: nowrap;
        background: var(--card);
        color: var(--text);
    }
    .orders-table-wrapper .admin-table tbody tr:last-child td {
        border-bottom: none;
    }
    .orders-table-wrapper .admin-table tbody tr:hover td {
        background: var(--bg2);
    }
}

/* Mobile & Tablet Card View (< 992px) */
@media (max-width: 991px) {
    .orders-table-wrapper {
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        overflow: visible !important;
    }
    .orders-table-wrapper .admin-table,
    .orders-table-wrapper .admin-table tbody {
        display: flex !important;
        flex-direction: column !important;
        gap: 14px !important;
        width: 100% !important;
        background: transparent !important;
    }
    .orders-table-wrapper .admin-table thead {
        display: none !important;
    }
    .orders-table-wrapper .admin-table tr {
        display: flex !important;
        flex-direction: column !important;
        background: var(--card) !important;
        border: 1px solid var(--border) !important;
        border-radius: 16px !important;
        padding: 14px 16px !important;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.04) !important;
        margin: 0 !important;
        position: relative !important;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .orders-table-wrapper .admin-table td {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        padding: 6px 0 !important;
        border: none !important;
        width: 100% !important;
        font-size: 0.9rem !important;
        background: transparent !important;
    }
    .orders-table-wrapper .admin-table td::before {
        content: attr(data-label);
        font-weight: 700;
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text3);
        margin-right: 12px;
        flex-shrink: 0;
    }
    .orders-table-wrapper .admin-table td[data-label="Select"] {
        position: absolute !important;
        top: 14px !important;
        left: 14px !important;
        width: auto !important;
        padding: 0 !important;
        z-index: 2;
    }
    .orders-table-wrapper .admin-table td[data-label="Select"]::before {
        display: none !important;
    }
    .orders-table-wrapper .admin-table td[data-label="#"] {
        display: none !important;
    }
    .orders-table-wrapper .admin-table td[data-label="Order ID"] {
        padding-left: 32px !important;
        border-bottom: 1px dashed var(--border) !important;
        padding-bottom: 10px !important;
        margin-bottom: 4px !important;
    }
    .orders-table-wrapper .admin-table td[data-label="Customer"] a {
        font-size: 0.95rem;
    }
    .orders-table-wrapper .admin-table td[data-label="Action"] {
        border-top: 1px dashed var(--border) !important;
        margin-top: 8px !important;
        padding-top: 10px !important;
    }
    .orders-table-wrapper .admin-table td[data-label="Action"]::before {
        display: none !important;
    }
    .order-action-cell {
        width: 100% !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 10px !important;
    }
    .order-action-cell form {
        flex-grow: 1 !important;
    }
    .order-status-select {
        width: 100% !important;
        min-width: 0 !important;
    }
    .order-rider-select {
        width: 100% !important;
        max-width: 220px !important;
    }
}

/* Horizontal swipe-scroll for status tabs on mobile */
@media (max-width: 768px) {
    .order-status-tabs-track {
        flex-wrap: nowrap !important;
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch !important;
        padding-bottom: 6px !important;
        scrollbar-width: none !important;
    }
    .order-status-tabs-track::-webkit-scrollbar {
        display: none !important;
    }
    .order-search-box {
        width: 100% !important;
        min-width: 100% !important;
        margin-top: 6px;
    }
    .order-status-chip {
        flex-shrink: 0 !important;
    }
}
</style>

<!-- Order Status Filter Bar (Modern SaaS Redesign) -->
<div class="order-status-filter-card mb-4">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div class="order-status-select-wrap">
            <label class="order-status-select-label" for="orderStatusFilter">Order status</label>
            <select id="orderStatusFilter" class="form-select" onchange="window.location.href='orders.php?status=' + encodeURIComponent(this.value)">
                <?php foreach ($all_statuses as $st_key => $st_info):
                    if (in_array($st_key, ['Declined', 'Failed']) && $st_info['count'] == 0 && $current_status !== $st_key) continue;
                ?>
                    <option value="<?= htmlspecialchars($st_key) ?>" <?= $current_status === $st_key ? 'selected' : '' ?>><?= htmlspecialchars($st_info['label']) ?> (<?= number_format((int)$st_info['count']) ?>)</option>
                <?php endforeach; ?>
            </select>
        </div>
        <!-- status chips removed in favor of the compact selector -->
        <div class="order-status-tabs-track d-none">
            <?php foreach ($all_statuses as $st_key => $st_info): 
                // Only show Declined/Failed if count > 0 or if currently active
                if (in_array($st_key, ['Declined', 'Failed']) && $st_info['count'] == 0 && $current_status !== $st_key) {
                    continue;
                }
                $is_active = ($current_status === $st_key);
                $count = (int)$st_info['count'];
            ?>
                <a href="orders.php<?= $st_key === 'all' ? '' : '?status=' . urlencode($st_key) ?>" 
                   class="order-status-chip <?= $is_active ? 'is-active' : '' ?>"
                   style="<?= $is_active ? ('background: ' . $st_info['gradient'] . '; box-shadow: 0 4px 14px ' . $st_info['shadow'] . ';') : '' ?>"
                   title="<?= htmlspecialchars($st_info['label']) ?> (<?= number_format($count) ?>)">
                    
                    <span class="chip-icon-box" style="<?= $is_active ? '' : ('color: ' . $st_info['color'] . '; background: ' . $st_info['tint_bg'] . ';') ?>">
                        <i class="<?= $st_info['icon'] ?>"></i>
                    </span>

                    <span class="chip-label"><?= htmlspecialchars($st_info['label']) ?></span>

                    <span class="chip-count-badge" style="<?= $is_active ? '' : ($count > 0 ? ('background: ' . $st_info['tint_bg'] . '; color: ' . $st_info['tint_text'] . ';') : '') ?>">
                        <?= number_format($count) ?>
                    </span>
                </a>
            <?php endforeach; ?>
        </div>

        <div class="order-search-box flex-grow-1 flex-lg-grow-0" style="min-width: 250px;">
            <div class="position-relative">
                <span class="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style="pointer-events: none;">
                    <i class="fas fa-search"></i>
                </span>
                <input type="text" id="orderSearchInput" class="form-control order-search-input" placeholder="Search orders in list..." value="<?= htmlspecialchars($search_param) ?>" autocomplete="off">
            </div>
        </div>
    </div>
</div>

<?php if ($focus_order_id > 0 || $search_param !== ''): ?>
<div class="alert alert-primary d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 px-3 mb-3 rounded-3 shadow-sm">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-filter"></i>
        <span>
            <?php if ($focus_order_id > 0): ?>
                Showing only Order <strong>#<?= $focus_order_id ?></strong> placed by this customer.
            <?php else: ?>
                Filtered orders matching <strong>"<?= htmlspecialchars($search_param) ?>"</strong>.
            <?php endif; ?>
        </span>
    </div>
    <a href="orders.php" class="btn btn-sm btn-primary rounded-pill px-3">
        <i class="fas fa-layer-group me-1"></i> View All Orders
    </a>
</div>
<?php endif; ?>

<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_orders', 'Move selected orders to Trash?')">
            <i class="fas fa-trash-alt me-1"></i> Move Selected to Trash
        </button>
    </div>
</div>

<div class="orders-table-wrapper">
<table class="table admin-table mb-0">
    <thead>
        <tr>
            <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
            <th style="width:50px;">No</th>
            <th style="min-width:130px;">Order ID</th>
            <th style="min-width:140px;">Customer</th>
            <th style="min-width:110px;">Total</th>
            <th style="min-width:105px;">Status</th>
            <th style="min-width:135px;">Rider</th>
            <?php if ($show_deadline): ?><th style="min-width:120px;">Deadline</th><?php endif; ?>
            <th style="min-width:105px;">Date</th>
            <th style="min-width:160px;" class="text-end">Action</th>
        </tr>
    </thead>
    <tbody>
        <?php if(mysqli_num_rows($orders_query) == 0): ?>
        <tr>
            <td colspan="<?= $show_deadline ? 10 : 9 ?>" class="text-center text-muted py-5">
                <i class="fas fa-inbox fa-3x mb-3 d-block opacity-50"></i>
                <div class="fw-semibold fs-6">No <?= $current_status === 'all' ? '' : htmlspecialchars($current_status) ?> orders found</div>
                <div class="small text-muted mt-1">There are currently no orders in this status.</div>
                <?php if ($current_status !== 'all'): ?>
                    <a href="orders.php" class="btn btn-sm btn-outline-primary rounded-pill mt-3 px-3">
                        <i class="fas fa-layer-group me-1"></i> View All Orders
                    </a>
                <?php endif; ?>
            </td>
        </tr>
        <?php else: ?>
        <?php $row_count = 1; mysqli_data_seek($orders_query, 0); while($o = mysqli_fetch_assoc($orders_query)): ?>
        <?php 
            $c_name = $o['user_id'] ? ($o['first_name'] . ' ' . $o['last_name']) : $o['shipping_name'];
            $c_email = $o['user_id'] ? $o['user_email'] : $o['guest_email'];
            
            $st_badge = 'bg-secondary';
            if ($o['status'] === 'Pending') $st_badge = 'bg-warning text-dark';
            elseif ($o['status'] === 'Processing') $st_badge = 'bg-info text-dark';
            elseif ($o['status'] === 'Shipped') $st_badge = 'bg-primary text-white';
            elseif ($o['status'] === 'Delivery Requested') $st_badge = 'bg-secondary text-white';
            elseif ($o['status'] === 'Delivered') $st_badge = 'bg-success text-white';
            elseif (in_array($o['status'], ['Cancelled', 'Auto-Cancelled', 'Declined', 'Failed'])) $st_badge = 'bg-danger text-white';
            
            $safe_order_items = htmlspecialchars(json_encode($order_items[$o['id']] ?? []), ENT_QUOTES, 'UTF-8');
            $safe_order = htmlspecialchars(json_encode($o), ENT_QUOTES, 'UTF-8');
        ?>
        <tr>
            <td data-label="Select"><input type="checkbox" class="form-check-input row-checkbox" value="<?= $o['id'] ?>"></td>
            <td data-label="#"><?= $row_count++ ?></td>
            <td data-label="Order ID">
                <button type="button" class="btn btn-sm badge bg-secondary font-monospace border-0 p-2 text-decoration-none shadow-none text-white" style="cursor: pointer;" onclick='viewOrder(<?= $safe_order_items ?>, <?= $safe_order ?>)' title="View order details">
                    <?= $o['order_number'] ?: '#' . $o['id'] ?> <i class="fas fa-search-plus ms-1"></i>
                </button>
            </td>
            <td data-label="Customer">
                <a href="javascript:void(0)" class="text-decoration-none text-body fw-bold d-inline-flex align-items-center gap-1" onclick='viewOrder(<?= $safe_order_items ?>, <?= $safe_order ?>)' title="View order details">
                    <?= htmlspecialchars($c_name) ?>
                </a>
            </td>
            <td class="fw-bold text-primary" data-label="Total"><?= number_format($o['total_amount'], 0) ?> RFW</td>
            <td data-label="Status">
                <span class="badge <?= $st_badge ?> px-2 py-1"><?= htmlspecialchars($o['status']) ?></span>
                <?php if ($o['status'] === 'Delivered' && $o['del_fname']): ?>
                    <br><small class="text-success fw-bold">Approved by <?= htmlspecialchars($o['del_fname'] . ' ' . $o['del_lname']) ?></small>
                <?php elseif (in_array($o['status'], ['Cancelled', 'Auto-Cancelled'])): ?>
                    <?php
                        $cancelled_actor_name = trim(($o['cancel_fname'] ?? '') . ' ' . ($o['cancel_lname'] ?? ''));
                        if ($cancelled_actor_name === '') {
                            $cancelled_actor_name = trim((string)($o['cancelled_by_name'] ?? ''));
                        }
                        $cancelled_actor_role = trim((string)($o['cancel_user_role'] ?? $o['cancelled_by_role'] ?? ''));
                        $cancelled_role_label = $cancelled_actor_role === 'user'
                            ? 'Customer'
                            : ($cancelled_actor_role !== '' ? ucwords(str_replace('_', ' ', $cancelled_actor_role)) : '');
                    ?>
                    <?php if ($cancelled_actor_name !== ''): ?>
                        <br><small class="text-danger fw-bold"><i class="fas fa-user-times me-1"></i>Cancelled by <?= htmlspecialchars($cancelled_actor_name) ?><?= $cancelled_role_label !== '' ? ' (' . htmlspecialchars($cancelled_role_label) . ')' : '' ?></small>
                    <?php endif; ?>
                <?php endif; ?>
            </td>
            <td data-label="Rider">
                <form action="actions.php" method="POST" class="m-0">
                    <input type="hidden" name="action" value="assign_rider">
                    <input type="hidden" name="order_id" value="<?= $o['id'] ?>">
                    <input type="hidden" name="current_filter" value="<?= htmlspecialchars($current_status) ?>">
                    <select name="rider_id" class="form-select form-select-sm order-rider-select" onchange="this.form.submit()" <?= $o['status'] === 'Delivered' ? 'disabled' : '' ?>>
                        <option value="">Unassigned</option>
                        <?php foreach($riders as $rider): ?>
                        <option value="<?= $rider['id'] ?>" <?= $o['rider_id'] == $rider['id'] ? 'selected' : '' ?>><?= htmlspecialchars($rider['first_name']) ?></option>
                        <?php endforeach; ?>
                    </select>
                </form>
            </td>
            <?php if ($show_deadline): ?>
            <td data-label="Deadline">
                <?php if (in_array($o['status'], ['Cancelled', 'Auto-Cancelled', 'Declined', 'Failed'])): ?>
                    <span class="text-danger fw-bold d-block"><?= htmlspecialchars($o['status']) ?></span>
                    <small class="text-muted d-block" style="font-size: 0.75rem;"><?= !empty($o['cancelled_at']) ? date('M d, H:i', strtotime($o['cancelled_at'])) : date('M d, H:i', strtotime($o['created_at'])) ?></small>
                    <?php if (!empty($o['cancel_reason'])): ?>
                        <span class="badge bg-danger-subtle text-danger border border-danger-subtle mt-1 text-wrap text-start" style="font-size: 0.7rem; max-width: 140px; font-weight: 500;" title="<?= htmlspecialchars($o['cancel_reason']) ?>">
                            <?= htmlspecialchars($o['cancel_reason']) ?>
                        </span>
                    <?php endif; ?>
                <?php elseif ($o['delivery_deadline']): ?>
                    <?= date('M d, H:i', strtotime($o['delivery_deadline'])) ?>
                <?php else: ?>
                    <span class="text-muted">-</span>
                <?php endif; ?>
            </td>
            <?php endif; ?>
            <td data-label="Date"><?= date('M d, Y', strtotime($o['created_at'])) ?></td>
            <td data-label="Action">
                <div class="order-action-cell">
                    <form action="actions.php" method="POST" class="d-inline m-0 flex-grow-1">
                        <input type="hidden" name="action" value="update_order">
                        <input type="hidden" name="order_id" value="<?= $o['id'] ?>">
                        <input type="hidden" name="current_filter" value="<?= htmlspecialchars($current_status) ?>">
                        <input type="hidden" name="cancel_reason" value="">
                        <select name="status" class="form-select form-select-sm order-status-select" data-prev-status="<?= htmlspecialchars($o['status'], ENT_QUOTES, 'UTF-8') ?>" data-order-ref="<?= htmlspecialchars(!empty($o['order_number']) ? $o['order_number'] : ('#' . $o['id']), ENT_QUOTES, 'UTF-8') ?>" onchange="handleAdminOrderStatusChange(this)">
                            <option <?= $o['status']=='Pending'?'selected':'' ?>>Pending</option>
                            <option <?= $o['status']=='Processing'?'selected':'' ?>>Processing</option>
                            <option <?= $o['status']=='Shipped'?'selected':'' ?>>Shipped</option>
                            <option value="Delivery Requested" <?= $o['status']=='Delivery Requested'?'selected':'' ?>>Delivery Req.</option>
                            <option <?= $o['status']=='Delivered'?'selected':'' ?>>Delivered</option>
                            <option <?= $o['status']=='Cancelled'?'selected':'' ?>>Cancelled</option>
                            <option <?= $o['status']=='Declined'?'selected':'' ?>>Declined</option>
                            <option <?= $o['status']=='Failed'?'selected':'' ?>>Failed</option>
                        </select>
                    </form>
                    <div class="dropdown">
                        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                            <li>
                                <button type="button" class="dropdown-item" onclick='viewOrder(<?= $safe_order_items ?>, <?= $safe_order ?>)'>
                                    <i class="fas fa-file-invoice me-2 text-primary" style="width: 16px;"></i> View Order Details
                                </button>
                            </li>
                            <li>
                                <a class="dropdown-item" href="../<?= htmlspecialchars(order_print_url((int) $o['id']), ENT_QUOTES, 'UTF-8') ?>" target="_blank">
                                    <i class="fas fa-print me-2 text-secondary" style="width: 16px;"></i> Print Invoice
                                </a>
                            </li>
                            <?php if(!empty($o['delivery_proof'])): ?>
                            <li>
                                <a class="dropdown-item" href="../uploads/<?= htmlspecialchars($o['delivery_proof']) ?>" target="_blank">
                                    <i class="fas fa-camera me-2 text-success" style="width: 16px;"></i> Delivery Proof
                                </a>
                            </li>
                            <?php endif; ?>
                            <?php if(!empty($c_email)): ?>
                            <li>
                                <a class="dropdown-item" href="mailto:<?= htmlspecialchars($c_email) ?>?subject=Order%20<?= urlencode($o['order_number'] ?: ('#' . $o['id'])) ?>">
                                    <i class="fas fa-envelope me-2 text-info" style="width: 16px;"></i> Contact Customer
                                </a>
                            </li>
                            <?php endif; ?>
                            <li><hr class="dropdown-divider"></li>
                            <li>
                                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Delete this order completely?')">
                                    <input type="hidden" name="action" value="delete_order">
                                    <input type="hidden" name="order_id" value="<?= $o['id'] ?>">
                                    <button type="submit" class="dropdown-item text-danger">
                                        <i class="fas fa-trash me-2" style="width: 16px;"></i> Delete Order
                                    </button>
                                </form>
                            </li>
                        </ul>
                    </div>
                </div>
            </td>
        </tr>
        <?php endwhile; endif; ?>
    </tbody>
</table>
</div>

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
                    <div class="mb-1">
                        <span class="badge bg-secondary" id="vo_status"></span>
                        <div id="vo_cancel_reason_container" style="display:none;" class="mt-1"><span class="badge bg-danger text-wrap" id="vo_cancel_reason" style="font-size:0.8rem; font-weight:500;"></span></div>
                    </div>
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
function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function showLocation(address, city, state, zip, country) {
    let locStr = "Shipping Location:\n\n";
    if (address) locStr += "Address: " + address + "\n";
    if (city) locStr += "City: " + city + "\n";
    if (state) locStr += "State: " + state + "\n";
    if (zip) locStr += "ZIP: " + zip + "\n";
    if (country) locStr += "Country: " + country + "\n";
    customAlert(locStr);
}

function viewOrder(items, order) {
    document.getElementById('vo_id').innerText = order.order_number ? order.order_number : ('#' + order.id);
    let c_name = order.user_id ? (order.first_name + ' ' + order.last_name) : order.shipping_name;
    let c_email = order.user_id ? order.user_email : order.guest_email;
    document.getElementById('vo_customer').innerText = c_name;
    document.getElementById('vo_email').innerText = c_email || 'N/A';
    document.getElementById('vo_phone').innerText = order.shipping_phone || 'N/A';
    document.getElementById('vo_date').innerText = order.created_at;
    document.getElementById('vo_total').innerText = parseFloat(order.total_amount).toFixed(2);
    document.getElementById('vo_status').innerText = order.status;
    
    let crEl = document.getElementById('vo_cancel_reason');
    let crCont = document.getElementById('vo_cancel_reason_container');
    if (crEl && crCont) {
        if ((order.cancel_reason || order.cancelled_by_name || order.cancel_fname) && ['Cancelled', 'Auto-Cancelled', 'Declined', 'Failed'].includes(order.status)) {
            let cancelActor = ((order.cancel_fname || '') + ' ' + (order.cancel_lname || '')).trim() || (order.cancelled_by_name || '');
            let cancelRole = order.cancel_user_role || order.cancelled_by_role || '';
            let roleTag = cancelRole === 'user' ? 'Customer' : (cancelRole ? cancelRole.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '');
            let textParts = [];
            if (cancelActor && (order.status === 'Cancelled' || order.status === 'Auto-Cancelled')) {
                textParts.push('Cancelled by: ' + cancelActor + (roleTag ? ' (' + roleTag + ')' : ''));
            }
            if (order.cancel_reason) textParts.push(order.cancel_reason);
            crEl.innerText = textParts.join(' — ');
            crCont.style.display = textParts.length ? 'block' : 'none';
        } else {
            crCont.style.display = 'none';
        }
    }
    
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
    items.forEach((item, index) => {
        let sub = parseFloat(item.price) * parseInt(item.quantity);
        itemsSubtotal += sub;
        let name = escapeHtml(item.product_name) || 'Unknown Product';
        let img = item.image ? '../uploads/' + item.image : '../uploads/default_product.jpg';
        
        let options = [];
        if (item.color && item.color !== '') options.push('Color: <strong>' + escapeHtml(item.color) + '</strong>');
        if (item.size && item.size !== '') options.push('Size: <strong>' + escapeHtml(item.size) + '</strong>');
        let optionsHtml = options.length > 0 ? `<br><small class="text-muted">${options.join(' &bull; ')}</small>` : '';
        
        html += `<tr>
            <td class="text-muted fw-bold">(${index + 1})</td>
            <td>
                <div class="d-flex align-items-center">
                    <img src="${img}" alt="${name}" class="rounded me-3 shadow-sm" style="width: 50px; height: 50px; object-fit: cover;">
                    <div>
                        <div class="fw-bold">${name}</div>
                        ${optionsHtml}
                    </div>
                </div>
            </td>
            <td class="text-muted">${parseFloat(item.price).toFixed(0)} RFW</td>
            <td><span class="badge bg-light text-dark border px-2 py-1">${item.quantity}</span></td>
            <td class="text-end fw-bold text-primary">${sub.toFixed(0)} RFW</td>
        </tr>`;
    });
    
    let shippingOther = parseFloat(order.total_amount) - itemsSubtotal;
    if (shippingOther < 0) shippingOther = 0; // In case of massive discounts
    
    html += `<tr style="border-top: 2px solid var(--border);">
        <td colspan="3" class="text-end fw-bold text-muted">Subtotal</td>
        <td class="text-end fw-bold text-muted">${itemsSubtotal.toFixed(0)} RFW</td>
    </tr>
    <tr>
        <td colspan="3" class="text-end fw-bold text-muted">Shipping & Other</td>
        <td class="text-end fw-bold text-muted">${shippingOther.toFixed(0)} RFW</td>
    </tr>
    <tr style="background: var(--bg2);">
        <td colspan="3" class="text-end fw-bold text-primary" style="font-size: 1.1rem; border-bottom: none;">Total</td>
        <td class="text-end fw-bold text-primary" style="font-size: 1.1rem; border-bottom: none;">${parseFloat(order.total_amount).toFixed(0)} RFW</td>
    </tr>`;
    
    document.getElementById('vo_items').innerHTML = html;
    
    // Status Badge Color
    let statusBadge = document.getElementById('vo_status');
    statusBadge.innerText = order.status;
    statusBadge.className = 'badge px-3 py-2 ';
    if(order.status === 'Pending') statusBadge.classList.add('bg-warning', 'text-dark');
    else if(order.status === 'Processing') statusBadge.classList.add('bg-info', 'text-dark');
    else if(order.status === 'Shipped') statusBadge.classList.add('bg-primary');
    else if(order.status === 'Delivered') statusBadge.classList.add('bg-success');
    else if(order.status === 'Cancelled') statusBadge.classList.add('bg-danger');
    else statusBadge.classList.add('bg-secondary');

    new bootstrap.Modal(document.getElementById('viewOrderModal')).show();
}

document.getElementById('orderSearchInput')?.addEventListener('input', function() {
    const val = this.value.toLowerCase().trim();
    const rows = document.querySelectorAll('.admin-table tbody tr');
    rows.forEach(row => {
        if (row.querySelector('.fa-inbox')) return;
        const text = row.innerText.toLowerCase();
        row.style.display = text.includes(val) ? '' : 'none';
    });
});
</script>

<style>
.order-status-filter-card { padding: 10px 14px !important; margin-bottom: 12px !important; border-radius: 12px !important; }
.order-status-tabs-track { gap: 5px !important; }
.order-status-chip { padding: 7px 11px !important; border-radius: 9px !important; font-size: 12px !important; }
.order-search-input { height: 36px !important; font-size: 12px !important; }
.admin-main > .row.g-3.mb-3 > [class*="col-"] > .admin-card { min-height: 92px !important; padding: 14px !important; border-radius: 12px !important; }
.admin-main > .admin-card[style*="border-left"] { padding: 14px !important; margin-bottom: 12px !important; border-radius: 12px !important; }
.admin-main > .admin-card[style*="border-left"] h5 { font-size: 14px !important; margin-bottom: 10px !important; }
.admin-table th { padding: 9px 8px !important; font-size: 10px !important; }
.admin-table td { padding: 9px 8px !important; font-size: 12px !important; }
.admin-table tbody tr:hover { background: rgba(37, 99, 235, .04) !important; }
.global-order-control { border-left: 3px solid var(--primary) !important; background: var(--card); position: relative; z-index: 50; overflow: visible !important; }
.global-order-control form { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; }
.global-order-control form > div { flex: 0 1 255px; }
.global-order-control form > div:last-child { flex: 0 0 auto; margin-left: auto; }
.global-order-control .form-label { display: block; font-size: 11px; font-weight: 700; color: var(--text2); margin-bottom: 5px; }
.global-order-control .form-control, .global-order-control .admin-custom-select-button { min-height: 36px; border-radius: 9px; font-size: 12px; }
.global-order-control .admin-custom-select { position: relative; z-index: 100; }
.global-order-control .admin-custom-select-menu { z-index: 3000; min-width: 100%; }
.global-order-control .input-group { display: flex !important; flex-wrap: nowrap !important; align-items: stretch; overflow: visible !important; }
.global-order-control .input-group > .form-control { flex: 1 1 auto; min-width: 70px; border-radius: 9px 0 0 9px; }
.global-order-control .input-group > .admin-custom-select { flex: 0 0 105px; width: 105px; }
.global-order-control .input-group > .admin-custom-select .admin-custom-select-button { border-radius: 0 9px 9px 0; border-top: 0; border-right: 0; border-bottom: 0; border-left: 1px solid var(--border); }
.global-order-control .btn { min-height: 36px; border-radius: 9px; font-size: 12px; padding: 0 18px; }
.order-status-filter-card { position: relative; z-index: 1; border-radius: 14px !important; padding: 12px 14px !important; background: var(--card); box-shadow: 0 4px 16px rgba(15,23,42,.05); }
.order-status-tabs-track { display: flex; flex-wrap: wrap; gap: 6px !important; }
.order-status-select-wrap { width: 235px; }
.order-status-select-label { display: block; margin-bottom: 4px; color: var(--text3); font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; }
.order-status-select-wrap .admin-custom-select-button { min-height: 36px; border-radius: 9px; font-size: 12px; }
.order-status-chip { min-height: 34px; border-radius: 9px !important; padding: 7px 11px !important; font-size: 12px !important; }
.order-status-chip .chip-count-badge { min-width: 20px; }
.order-status-filter-card .order-search-input { height: 36px !important; border-radius: 9px !important; }
@media (max-width: 767px) { .global-order-control form > div, .global-order-control form > div:last-child { flex: 1 1 100%; margin-left: 0; } }
</style>

<!-- Admin Order Cancel / Decline / Fail Reason Modal -->
<div class="modal fade" id="adminOrderReasonModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 shadow-lg rounded-4 overflow-hidden" style="background: var(--card); color: var(--text);">
            <div class="modal-header bg-danger text-white border-0 py-3 px-4" id="adminOrderReasonHeader">
                <h5 class="modal-title fw-bold mb-0">
                    <i class="fas fa-exclamation-circle me-2"></i>
                    <span id="adminOrderReasonTitle">Reason Required</span>
                    <span id="adminOrderReasonOrderRef" class="font-monospace ms-1 opacity-75"></span>
                </h5>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form id="adminOrderReasonForm">
                <div class="modal-body p-4">
                    <p class="text-muted small mb-2" id="adminOrderReasonPrompt">Please enter the reason before updating this order status.</p>
                    <div class="d-flex flex-wrap gap-2 mb-3" id="adminOrderReasonPresets"></div>
                    <label for="adminOrderReasonText" class="form-label fw-semibold small">Reason <span class="text-danger">*</span></label>
                    <textarea id="adminOrderReasonText" class="form-control" rows="3" maxlength="255" required placeholder="Type why this order is being cancelled, declined, or marked failed..." style="background: var(--bg2); color: var(--text); border-color: var(--border);"></textarea>
                    <div id="adminOrderReasonErr" class="text-danger small mt-1 d-none">Please provide a reason before continuing.</div>
                </div>
                <div class="modal-footer py-2 px-4" style="background: var(--bg2); border-top: 1px solid var(--border);">
                    <button type="button" class="btn btn-outline-secondary rounded-pill px-4" data-bs-dismiss="modal">Keep Current Status</button>
                    <button type="submit" class="btn btn-danger rounded-pill px-4 fw-semibold" id="adminOrderReasonSubmitBtn">Save &amp; Update Order</button>
                </div>
            </form>
        </div>
    </div>
</div>

<script>
(function() {
    let pendingStatusSelect = null;
    let reasonSubmitted = false;

    const reasonPresetMap = {
        Cancelled: [
            'Customer requested cancellation',
            'Item out of stock',
            'Duplicate order',
            'Payment not received in time'
        ],
        Declined: [
            'Payment verification failed',
            'Invalid / incomplete order details',
            'Outside delivery coverage area',
            'Suspected fraudulent order'
        ],
        Failed: [
            'Customer phone unreachable',
            'Customer refused delivery',
            'Incorrect delivery address',
            'Delivery delayed / logistical issue'
        ]
    };

    function revertPendingSelect() {
        if (!pendingStatusSelect) return;
        const prev = pendingStatusSelect.dataset.prevStatus || '';
        if (prev && pendingStatusSelect.value !== prev) {
            pendingStatusSelect.dataset.reverting = '1';
            pendingStatusSelect.value = prev;
            pendingStatusSelect.dispatchEvent(new Event('change', { bubbles: false }));
        }
        pendingStatusSelect = null;
    }

    window.handleAdminOrderStatusChange = function(select) {
        if (!select) return;
        if (select.dataset.reverting === '1') {
            delete select.dataset.reverting;
            return;
        }
        const newStatus = select.value;
        const prevStatus = select.dataset.prevStatus || '';
        if (!['Cancelled', 'Declined', 'Failed'].includes(newStatus)) {
            select.form.submit();
            return;
        }
        if (newStatus === prevStatus) {
            return;
        }

        pendingStatusSelect = select;
        reasonSubmitted = false;

        const modalEl = document.getElementById('adminOrderReasonModal');
        const headerEl = document.getElementById('adminOrderReasonHeader');
        const titleEl = document.getElementById('adminOrderReasonTitle');
        const refEl = document.getElementById('adminOrderReasonOrderRef');
        const promptEl = document.getElementById('adminOrderReasonPrompt');
        const presetsEl = document.getElementById('adminOrderReasonPresets');
        const textEl = document.getElementById('adminOrderReasonText');
        const errEl = document.getElementById('adminOrderReasonErr');
        const submitBtn = document.getElementById('adminOrderReasonSubmitBtn');

        const isFailed = newStatus === 'Failed';
        if (headerEl) {
            headerEl.className = 'modal-header border-0 py-3 px-4 ' + (isFailed ? 'bg-warning text-dark' : 'bg-danger text-white');
            const closeBtn = headerEl.querySelector('.btn-close');
            if (closeBtn) closeBtn.classList.toggle('btn-close-white', !isFailed);
        }
        if (submitBtn) {
            submitBtn.className = 'btn rounded-pill px-4 fw-semibold ' + (isFailed ? 'btn-warning text-dark' : 'btn-danger');
            submitBtn.textContent = 'Confirm ' + newStatus;
        }
        if (titleEl) titleEl.textContent = 'Reason for ' + newStatus + ' Order';
        if (refEl) refEl.textContent = select.dataset.orderRef || '';
        if (promptEl) promptEl.textContent = 'Please state why Order ' + (select.dataset.orderRef || '') + ' is being marked as ' + newStatus + ':';

        if (presetsEl) {
            presetsEl.innerHTML = '';
            (reasonPresetMap[newStatus] || []).forEach(function(presetText) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-sm btn-outline-secondary rounded-pill px-3';
                btn.style.fontSize = '0.76rem';
                btn.textContent = presetText;
                btn.addEventListener('click', function() {
                    if (textEl) {
                        textEl.value = presetText;
                        textEl.focus();
                    }
                    if (errEl) errEl.classList.add('d-none');
                    presetsEl.querySelectorAll('button').forEach(function(other) {
                        const active = other === btn;
                        other.classList.toggle('btn-danger', active && !isFailed);
                        other.classList.toggle('btn-warning', active && isFailed);
                        other.classList.toggle('text-white', active && !isFailed);
                        other.classList.toggle('btn-outline-secondary', !active);
                    });
                });
                presetsEl.appendChild(btn);
            });
        }

        if (textEl) textEl.value = '';
        if (errEl) errEl.classList.add('d-none');

        if (modalEl) {
            bootstrap.Modal.getOrCreateInstance(modalEl).show();
            setTimeout(function() { if (textEl) textEl.focus(); }, 250);
        }
    };

    document.addEventListener('DOMContentLoaded', function() {
        const modalEl = document.getElementById('adminOrderReasonModal');
        const reasonForm = document.getElementById('adminOrderReasonForm');
        const textEl = document.getElementById('adminOrderReasonText');
        const errEl = document.getElementById('adminOrderReasonErr');

        if (modalEl) {
            modalEl.addEventListener('hidden.bs.modal', function() {
                if (!reasonSubmitted) {
                    revertPendingSelect();
                }
            });
        }

        if (reasonForm) {
            reasonForm.addEventListener('submit', function(e) {
                e.preventDefault();
                const reasonVal = textEl ? textEl.value.trim() : '';
                if (!reasonVal) {
                    if (errEl) errEl.classList.remove('d-none');
                    if (textEl) textEl.focus();
                    return;
                }
                if (errEl) errEl.classList.add('d-none');
                if (!pendingStatusSelect || !pendingStatusSelect.form) return;

                let hiddenReason = pendingStatusSelect.form.querySelector('input[name="cancel_reason"]');
                if (!hiddenReason) {
                    hiddenReason = document.createElement('input');
                    hiddenReason.type = 'hidden';
                    hiddenReason.name = 'cancel_reason';
                    pendingStatusSelect.form.appendChild(hiddenReason);
                }
                hiddenReason.value = reasonVal;
                reasonSubmitted = true;
                const formToSubmit = pendingStatusSelect.form;
                pendingStatusSelect = null;
                if (modalEl) {
                    bootstrap.Modal.getOrCreateInstance(modalEl).hide();
                }
                formToSubmit.submit();
            });
        }
    });
})();
</script>

<?php require_once 'includes/footer.php'; ?>
