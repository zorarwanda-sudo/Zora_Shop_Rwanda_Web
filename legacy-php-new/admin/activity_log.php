<?php
require_once __DIR__ . '/../core/config.php';

if (isset($_GET['delete_log']) && ctype_digit((string)$_GET['delete_log'])) {
    if (!isset($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
        header('Location: activity_log.php?error=' . urlencode('Only administrators can delete activity logs.'));
        exit;
    }
    ensure_activity_log_schema($conn);
    $delete_log_id = (int)$_GET['delete_log'];
    $deleted = ($delete_log_id > 0 && mysqli_query($conn, "DELETE FROM activity_logs WHERE id = $delete_log_id") && mysqli_affected_rows($conn) > 0);
    $redirect_query = $_GET;
    unset($redirect_query['delete_log'], $redirect_query['error']);
    $redirect_query['msg'] = $deleted ? 'Activity log record deleted.' : 'Activity log record not found or already deleted.';
    header('Location: activity_log.php?' . http_build_query($redirect_query));
    exit;
}

require_once 'includes/header.php';

ensure_activity_log_schema($conn);

// Filters
$start_date = isset($_GET['start_date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['start_date']) ? $_GET['start_date'] : date('Y-m-d', strtotime('-29 days'));
$end_date = isset($_GET['end_date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['end_date']) ? $_GET['end_date'] : date('Y-m-d');
$role_filter = trim((string)($_GET['role_filter'] ?? ''));
$action_filter = trim((string)($_GET['action_filter'] ?? ''));
$search_q = trim((string)($_GET['search'] ?? ''));
$page = max(1, (int)($_GET['page'] ?? 1));
$per_page = 40;
$offset = ($page - 1) * $per_page;

$where = ["DATE(l.created_at) BETWEEN '" . mysqli_real_escape_string($conn, $start_date) . "' AND '" . mysqli_real_escape_string($conn, $end_date) . "'"];
if ($role_filter !== '') {
    $where[] = "l.actor_role = '" . mysqli_real_escape_string($conn, $role_filter) . "'";
}
if ($action_filter !== '') {
    $where[] = "l.action_type = '" . mysqli_real_escape_string($conn, $action_filter) . "'";
}
if ($search_q !== '') {
    $s_esc = mysqli_real_escape_string($conn, $search_q);
    $where[] = "(l.actor_name LIKE '%$s_esc%' OR l.entity_ref LIKE '%$s_esc%' OR l.description LIKE '%$s_esc%' OR l.metadata LIKE '%$s_esc%' OR o.cancel_reason LIKE '%$s_esc%' OR l.ip_address LIKE '%$s_esc%')";
}
$where_sql = implode(' AND ', $where);

// Website Evaluation Metrics for selected period (ignoring role/action/search so overview stays meaningful, or scoped by date)
$date_where = "DATE(created_at) BETWEEN '" . mysqli_real_escape_string($conn, $start_date) . "' AND '" . mysqli_real_escape_string($conn, $end_date) . "'";

$eval_q = mysqli_query($conn, "SELECT
    COUNT(*) AS total_events,
    COUNT(DISTINCT COALESCE(CAST(actor_id AS CHAR), actor_name)) AS unique_actors,
    SUM(CASE WHEN action_type = 'order_placed' THEN 1 ELSE 0 END) AS orders_placed,
    SUM(CASE WHEN action_type IN ('order_cancelled', 'order_auto_cancelled') THEN 1 ELSE 0 END) AS orders_cancelled,
    SUM(CASE WHEN action_type = 'order_cancelled' AND actor_role = 'user' THEN 1 ELSE 0 END) AS user_cancellations,
    SUM(CASE WHEN action_type = 'order_cancelled' AND actor_role IN ('admin', 'store_manager', 'rider') THEN 1 ELSE 0 END) AS staff_cancellations,
    SUM(CASE WHEN action_type = 'order_auto_cancelled' THEN 1 ELSE 0 END) AS auto_cancellations,
    SUM(CASE WHEN action_type IN ('product_added', 'product_updated', 'product_deleted', 'product_out_of_stock') THEN 1 ELSE 0 END) AS catalog_changes,
    SUM(CASE WHEN action_type IN ('user_login', 'user_registered') THEN 1 ELSE 0 END) AS auth_events
FROM activity_logs WHERE $date_where");
$eval = $eval_q ? mysqli_fetch_assoc($eval_q) : [];

$total_events = (int)($eval['total_events'] ?? 0);
$unique_actors = (int)($eval['unique_actors'] ?? 0);
$orders_placed = (int)($eval['orders_placed'] ?? 0);
$orders_cancelled = (int)($eval['orders_cancelled'] ?? 0);
$user_cancellations = (int)($eval['user_cancellations'] ?? 0);
$staff_cancellations = (int)($eval['staff_cancellations'] ?? 0);
$auto_cancellations = (int)($eval['auto_cancellations'] ?? 0);
$catalog_changes = (int)($eval['catalog_changes'] ?? 0);
$auth_events = (int)($eval['auth_events'] ?? 0);

// Also evaluate overall orders in period for accurate site cancellation rate
$ord_eval_q = mysqli_query($conn, "SELECT
    COUNT(*) AS total_orders_period,
    SUM(CASE WHEN status IN ('Cancelled', 'Auto-Cancelled') THEN 1 ELSE 0 END) AS cancelled_orders_period,
    SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS delivered_orders_period,
    COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Auto-Cancelled', 'Declined', 'Failed') THEN total_amount ELSE 0 END), 0) AS valid_revenue_period
FROM orders WHERE deleted_at IS NULL AND $date_where");
$ord_eval = $ord_eval_q ? mysqli_fetch_assoc($ord_eval_q) : [];
$total_orders_period = (int)($ord_eval['total_orders_period'] ?? 0);
$cancelled_orders_period = (int)($ord_eval['cancelled_orders_period'] ?? 0);
$delivered_orders_period = (int)($ord_eval['delivered_orders_period'] ?? 0);
$cancel_rate = $total_orders_period > 0 ? round(($cancelled_orders_period / $total_orders_period) * 100, 1) : 0.0;
$fulfillment_rate = $total_orders_period > 0 ? round(($delivered_orders_period / $total_orders_period) * 100, 1) : 0.0;

// Recent cancellations breakdown with assigned user
$recent_cancels_q = mysqli_query($conn, "SELECT o.id, o.order_number, o.total_amount, o.cancel_reason, o.cancelled_at, o.cancelled_by, o.cancelled_by_name, o.cancelled_by_role, u.first_name as cb_fname, u.last_name as cb_lname, u.role as cb_role
    FROM orders o
    LEFT JOIN users u ON o.cancelled_by = u.id
    WHERE o.deleted_at IS NULL AND o.status IN ('Cancelled', 'Auto-Cancelled')
    ORDER BY COALESCE(o.cancelled_at, o.created_at) DESC
    LIMIT 6");

// Paginated activity rows
$count_q = mysqli_query($conn, "SELECT COUNT(*) AS cnt FROM activity_logs l LEFT JOIN orders o ON (l.entity_type = 'order' AND l.entity_id = o.id) WHERE $where_sql");
$filtered_total = $count_q ? (int)(mysqli_fetch_assoc($count_q)['cnt'] ?? 0) : 0;
$total_pages = max(1, (int)ceil($filtered_total / $per_page));

$logs_q = mysqli_query($conn, "SELECT l.*, u.first_name, u.last_name, u.email as user_email, o.status as order_status, o.cancel_reason as order_cancel_reason, o.order_notes as order_notes
    FROM activity_logs l
    LEFT JOIN users u ON l.actor_id = u.id
    LEFT JOIN orders o ON (l.entity_type = 'order' AND l.entity_id = o.id)
    WHERE $where_sql
    ORDER BY l.created_at DESC, l.id DESC
    LIMIT $per_page OFFSET $offset");

if (!function_exists('zora_resolve_activity_reason')) {
    function zora_resolve_activity_reason(array $log): array {
        $meta = [];
        if (!empty($log['metadata'])) {
            $decoded = json_decode((string)$log['metadata'], true);
            if (is_array($decoded)) {
                $meta = $decoded;
            }
        }
        $action = (string)($log['action_type'] ?? '');
        $new_status = strtolower(trim((string)($meta['new_status'] ?? '')));
        $order_status = strtolower(trim((string)($log['order_status'] ?? '')));
        $meta_reason = trim((string)($meta['reason'] ?? $meta['fail_reason'] ?? ''));

        $is_cancel_or_fail = in_array($action, ['order_cancelled', 'order_auto_cancelled', 'rider_delivery_failed'], true)
            || ($action === 'order_status_updated' && in_array($new_status, ['cancelled', 'auto-cancelled', 'failed', 'declined'], true));

        if (!$is_cancel_or_fail && $meta_reason === '') {
            return ['text' => '', 'tone' => ''];
        }

        $reason = $meta_reason;
        if ($reason === '' && ($action === 'rider_delivery_failed' || $new_status === 'failed')) {
            if (preg_match('/delivery issue on Order #[^:]+:\s*(.+)$/i', (string)($log['description'] ?? ''), $m)) {
                $reason = trim($m[1]);
            } elseif (!empty($log['order_notes']) && preg_match_all('/\[Rider Note:\s*([^\]]+)\]/i', (string)$log['order_notes'], $nm) && !empty($nm[1])) {
                $reason = trim((string)end($nm[1]));
            }
        }
        if ($reason === '') {
            $reason = trim((string)($log['order_cancel_reason'] ?? ''));
        }
        if ($reason === '') {
            if ($action === 'order_auto_cancelled') {
                $reason = 'Confirmation/payment time limit expired';
            } elseif ($action === 'order_cancelled' || $new_status === 'cancelled') {
                $reason = 'Cancelled (no reason recorded)';
            } elseif ($action === 'rider_delivery_failed' || $new_status === 'failed') {
                $reason = 'Delivery failed (no reason recorded)';
            } elseif ($new_status === 'declined') {
                $reason = 'Order declined';
            } elseif ($order_status !== '') {
                $reason = ucwords(str_replace('-', ' ', $order_status));
            }
        }

        $tone = ($action === 'rider_delivery_failed' || $new_status === 'failed') ? 'warning' : 'danger';
        return ['text' => $reason, 'tone' => $tone];
    }
}

$action_labels = [
    'order_placed' => ['label' => 'Order Placed', 'icon' => 'fa-shopping-bag', 'cls' => 'act-pill-primary'],
    'order_cancelled' => ['label' => 'Order Cancelled', 'icon' => 'fa-times-circle', 'cls' => 'act-pill-danger'],
    'order_auto_cancelled' => ['label' => 'Auto-Cancelled', 'icon' => 'fa-hourglass-end', 'cls' => 'act-pill-danger'],
    'order_status_updated' => ['label' => 'Order Updated', 'icon' => 'fa-sync-alt', 'cls' => 'act-pill-info'],
    'order_location_updated' => ['label' => 'Location Updated', 'icon' => 'fa-map-marker-alt', 'cls' => 'act-pill-info'],
    'rider_assigned' => ['label' => 'Rider Assigned', 'icon' => 'fa-motorcycle', 'cls' => 'act-pill-info'],
    'rider_delivery_requested' => ['label' => 'Delivery Requested', 'icon' => 'fa-check-double', 'cls' => 'act-pill-success'],
    'rider_shipped' => ['label' => 'Out for Delivery', 'icon' => 'fa-shipping-fast', 'cls' => 'act-pill-info'],
    'rider_delivery_failed' => ['label' => 'Delivery Issue', 'icon' => 'fa-exclamation-triangle', 'cls' => 'act-pill-warning'],
    'order_trashed' => ['label' => 'Order Trashed', 'icon' => 'fa-trash-alt', 'cls' => 'act-pill-warning'],
    'order_restored' => ['label' => 'Order Restored', 'icon' => 'fa-undo', 'cls' => 'act-pill-success'],
    'product_added' => ['label' => 'Product Added', 'icon' => 'fa-plus-circle', 'cls' => 'act-pill-success'],
    'product_updated' => ['label' => 'Product Updated', 'icon' => 'fa-edit', 'cls' => 'act-pill-info'],
    'product_deleted' => ['label' => 'Product Deleted', 'icon' => 'fa-trash', 'cls' => 'act-pill-danger'],
    'product_out_of_stock' => ['label' => 'Out of Stock', 'icon' => 'fa-ban', 'cls' => 'act-pill-warning'],
    'coupon_created' => ['label' => 'Coupon Created', 'icon' => 'fa-ticket-alt', 'cls' => 'act-pill-success'],
    'coupon_updated' => ['label' => 'Coupon Updated', 'icon' => 'fa-ticket-alt', 'cls' => 'act-pill-info'],
    'coupon_toggled' => ['label' => 'Coupon Toggled', 'icon' => 'fa-power-off', 'cls' => 'act-pill-warning'],
    'coupon_deleted' => ['label' => 'Coupon Deleted', 'icon' => 'fa-trash', 'cls' => 'act-pill-danger'],
    'user_registered' => ['label' => 'New Registration', 'icon' => 'fa-user-plus', 'cls' => 'act-pill-success'],
    'user_login' => ['label' => 'User Sign In', 'icon' => 'fa-sign-in-alt', 'cls' => 'act-pill-neutral'],
    'user_logout' => ['label' => 'User Sign Out', 'icon' => 'fa-sign-out-alt', 'cls' => 'act-pill-neutral'],
    'review_submitted' => ['label' => 'Review Posted', 'icon' => 'fa-star', 'cls' => 'act-pill-warning'],
    'staff_added' => ['label' => 'Staff Added', 'icon' => 'fa-user-shield', 'cls' => 'act-pill-primary'],
    'staff_revoked' => ['label' => 'Staff Revoked', 'icon' => 'fa-user-slash', 'cls' => 'act-pill-danger'],
    'settings_updated' => ['label' => 'Settings Updated', 'icon' => 'fa-cog', 'cls' => 'act-pill-neutral'],
    'order_settings_updated' => ['label' => 'Order Rules Updated', 'icon' => 'fa-sliders-h', 'cls' => 'act-pill-neutral'],
];

$role_badges = [
    'admin' => ['label' => 'Admin', 'cls' => 'role-pill-admin'],
    'store_manager' => ['label' => 'Manager', 'cls' => 'role-pill-manager'],
    'rider' => ['label' => 'Rider', 'cls' => 'role-pill-rider'],
    'data_entry' => ['label' => 'Data Entry', 'cls' => 'role-pill-manager'],
    'user' => ['label' => 'Customer', 'cls' => 'role-pill-user'],
    'guest' => ['label' => 'Guest', 'cls' => 'role-pill-guest'],
    'system' => ['label' => 'System', 'cls' => 'role-pill-system'],
];
?>

<!-- Website Evaluation KPI Cards -->
<div class="row g-3 mb-4">
    <div class="col-sm-6 col-xl-3">
        <div class="admin-card p-3 h-100 eval-kpi-card">
            <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="text-muted small fw-semibold text-uppercase" style="letter-spacing: 0.5px;">Fulfillment Rate</span>
                <span class="eval-kpi-icon bg-success bg-opacity-10 text-success"><i class="fas fa-check-circle"></i></span>
            </div>
            <h3 class="fw-bold mb-1 text-success tabular-nums"><?= number_format($fulfillment_rate, 1) ?>%</h3>
            <small class="text-muted"><?= number_format($delivered_orders_period) ?> delivered of <?= number_format($total_orders_period) ?> orders</small>
        </div>
    </div>
    <div class="col-sm-6 col-xl-3">
        <div class="admin-card p-3 h-100 eval-kpi-card">
            <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="text-muted small fw-semibold text-uppercase" style="letter-spacing: 0.5px;">Cancellation Rate</span>
                <span class="eval-kpi-icon bg-danger bg-opacity-10 text-danger"><i class="fas fa-ban"></i></span>
            </div>
            <h3 class="fw-bold mb-1 text-danger tabular-nums"><?= number_format($cancel_rate, 1) ?>%</h3>
            <small class="text-muted">
                <?= number_format($cancelled_orders_period) ?> cancelled (<?= $user_cancellations ?> user · <?= $staff_cancellations ?> staff · <?= $auto_cancellations ?> auto)
            </small>
        </div>
    </div>
    <div class="col-sm-6 col-xl-3">
        <div class="admin-card p-3 h-100 eval-kpi-card">
            <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="text-muted small fw-semibold text-uppercase" style="letter-spacing: 0.5px;">Logged Events</span>
                <span class="eval-kpi-icon bg-primary bg-opacity-10 text-primary"><i class="fas fa-stream"></i></span>
            </div>
            <h3 class="fw-bold mb-1 text-dark tabular-nums"><?= number_format($total_events) ?></h3>
            <small class="text-muted"><?= number_format($catalog_changes) ?> catalog updates · <?= number_format($auth_events) ?> auth events</small>
        </div>
    </div>
    <div class="col-sm-6 col-xl-3">
        <div class="admin-card p-3 h-100 eval-kpi-card">
            <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="text-muted small fw-semibold text-uppercase" style="letter-spacing: 0.5px;">Active Contributors</span>
                <span class="eval-kpi-icon bg-info bg-opacity-10 text-info"><i class="fas fa-users"></i></span>
            </div>
            <h3 class="fw-bold mb-1 text-dark tabular-nums"><?= number_format($unique_actors) ?></h3>
            <small class="text-muted"><?= number_format($orders_placed) ?> orders logged in selected range</small>
        </div>
    </div>
</div>

<!-- Recent Order Cancellations Attributed to User/Admin -->
<?php if ($recent_cancels_q && mysqli_num_rows($recent_cancels_q) > 0): ?>
<div class="admin-card p-3 px-4 mb-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div class="d-flex align-items-center gap-2">
            <span class="eval-section-icon text-danger bg-danger bg-opacity-10"><i class="fas fa-user-times"></i></span>
            <div>
                <h6 class="mb-0 fw-bold" style="color: var(--text);">Recent Order Cancellations (Assigned Actor)</h6>
                <small class="text-muted">Tracks exactly which customer, admin, or system rule cancelled each order</small>
            </div>
        </div>
        <a href="activity_log.php?action_filter=order_cancelled" class="btn btn-sm btn-outline-danger rounded-pill px-3">Filter All Cancellations</a>
    </div>
    <div class="row g-2">
        <?php while ($rc = mysqli_fetch_assoc($recent_cancels_q)):
            $rc_ref = !empty($rc['order_number']) ? $rc['order_number'] : ('#' . $rc['id']);
            $rc_actor = trim(($rc['cb_fname'] ?? '') . ' ' . ($rc['cb_lname'] ?? ''));
            if ($rc_actor === '') $rc_actor = trim((string)($rc['cancelled_by_name'] ?? ''));
            if ($rc_actor === '') $rc_actor = 'Legacy / Unassigned';
            $rc_role = strtolower(trim((string)($rc['cb_role'] ?? $rc['cancelled_by_role'] ?? '')));
            $rc_badge = $role_badges[$rc_role] ?? ['label' => ($rc_role !== '' ? ucwords(str_replace('_', ' ', $rc_role)) : 'Unknown'), 'cls' => 'role-pill-guest'];
        ?>
        <div class="col-md-6 col-xl-4">
            <div class="cancel-attribution-card p-2 px-3 rounded-3 h-100">
                <div class="d-flex justify-content-between align-items-center gap-2 mb-1">
                    <a href="orders.php?search=<?= (int)$rc['id'] ?>" class="fw-bold text-primary text-decoration-none font-monospace"><?= htmlspecialchars($rc_ref) ?></a>
                    <span class="zora-role-pill <?= $rc_badge['cls'] ?>"><?= htmlspecialchars($rc_badge['label']) ?></span>
                </div>
                <div class="fw-semibold small" style="color: var(--text);">
                    <i class="fas fa-user-circle me-1 text-muted"></i> <?= htmlspecialchars($rc_actor) ?>
                </div>
                <div class="d-flex justify-content-between align-items-center mt-1">
                    <small class="text-muted text-truncate" style="max-width: 65%;" title="<?= htmlspecialchars($rc['cancel_reason'] ?? '') ?>"><?= htmlspecialchars($rc['cancel_reason'] ?: 'No reason recorded') ?></small>
                    <small class="text-muted font-monospace"><?= !empty($rc['cancelled_at']) ? date('M d, H:i', strtotime($rc['cancelled_at'])) : '' ?></small>
                </div>
            </div>
        </div>
        <?php endwhile; ?>
    </div>
</div>
<?php endif; ?>

<!-- Filters -->
<div class="admin-card p-3 px-4 mb-4">
    <form method="GET" action="activity_log.php" class="row g-2 align-items-end">
        <div class="col-6 col-md-2">
            <label class="form-label small fw-semibold mb-1">Start Date</label>
            <input type="date" name="start_date" class="form-control form-control-sm" value="<?= htmlspecialchars($start_date) ?>">
        </div>
        <div class="col-6 col-md-2">
            <label class="form-label small fw-semibold mb-1">End Date</label>
            <input type="date" name="end_date" class="form-control form-control-sm" value="<?= htmlspecialchars($end_date) ?>">
        </div>
        <div class="col-6 col-md-2">
            <label class="form-label small fw-semibold mb-1">Actor Role</label>
            <select name="role_filter" class="form-select form-select-sm">
                <option value="">All Roles</option>
                <option value="admin" <?= $role_filter === 'admin' ? 'selected' : '' ?>>Admin</option>
                <option value="store_manager" <?= $role_filter === 'store_manager' ? 'selected' : '' ?>>Store Manager</option>
                <option value="rider" <?= $role_filter === 'rider' ? 'selected' : '' ?>>Rider</option>
                <option value="user" <?= $role_filter === 'user' ? 'selected' : '' ?>>Customer</option>
                <option value="guest" <?= $role_filter === 'guest' ? 'selected' : '' ?>>Guest</option>
                <option value="system" <?= $role_filter === 'system' ? 'selected' : '' ?>>System</option>
            </select>
        </div>
        <div class="col-6 col-md-2">
            <label class="form-label small fw-semibold mb-1">Action Type</label>
            <select name="action_filter" class="form-select form-select-sm">
                <option value="">All Actions</option>
                <?php foreach ($action_labels as $ak => $av): ?>
                    <option value="<?= htmlspecialchars($ak) ?>" <?= $action_filter === $ak ? 'selected' : '' ?>><?= htmlspecialchars($av['label']) ?></option>
                <?php endforeach; ?>
            </select>
        </div>
        <div class="col-12 col-md-2">
            <label class="form-label small fw-semibold mb-1">Search</label>
            <input type="text" name="search" class="form-control form-control-sm" placeholder="User, order #, reason..." value="<?= htmlspecialchars($search_q) ?>">
        </div>
        <div class="col-12 col-md-2 d-flex gap-2">
            <button type="submit" class="btn btn-sm btn-primary flex-grow-1"><i class="fas fa-filter me-1"></i> Filter</button>
            <a href="activity_log.php" class="btn btn-sm btn-outline-secondary" title="Reset"><i class="fas fa-redo"></i></a>
        </div>
    </form>
</div>

<!-- Activity Log Table -->
<div class="admin-card overflow-hidden activity-table-card">
    <div class="activity-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 px-4">
        <div class="d-flex align-items-center gap-2">
            <h5 class="mb-0 fw-bold" style="color: var(--text);">Event Stream</h5>
            <span class="badge rounded-pill activity-count-pill"><?= number_format($filtered_total) ?> events</span>
        </div>
        <small class="text-muted">Page <?= $page ?> of <?= $total_pages ?></small>
        <?php if (($_SESSION['role'] ?? '') === 'admin'): ?><button type="button" class="btn btn-sm btn-outline-danger" onclick="submitBulkAction('bulk_delete_activity_logs', 'Delete the selected activity log entries permanently?')"><i class="fas fa-trash-alt me-1"></i> Delete selected</button><?php endif; ?>
    </div>

    <div class="table-responsive activity-table-wrapper border-0">
        <table class="table zora-activity-table mb-0 align-middle">
            <thead>
                <tr>
                    <th style="width: 38px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select all visible logs"></th>
                    <th>Timestamp</th>
                    <th>Performed By</th>
                    <th>Action</th>
                    <th>Details</th>
                    <th>Order Reason</th>
                    <th class="text-end" style="width: 58px;">Delete</th>
                </tr>
            </thead>
            <tbody>
                <?php if (!$logs_q || mysqli_num_rows($logs_q) === 0): ?>
                    <tr>
                        <td colspan="7" class="text-center py-5 text-muted">
                            <i class="fas fa-history fa-3x mb-3 opacity-50 d-block"></i>
                            <div class="fw-semibold text-dark">No activity logs recorded for this filter</div>
                            <small>Actions such as placing or cancelling orders, logins, and product/coupon updates will appear here automatically.</small>
                        </td>
                    </tr>
                <?php else: ?>
                    <?php $idx = $offset + 1; while ($log = mysqli_fetch_assoc($logs_q)):
                        $actor_disp = trim(($log['first_name'] ?? '') . ' ' . ($log['last_name'] ?? ''));
                        if ($actor_disp === '') $actor_disp = trim((string)($log['actor_name'] ?? 'Unknown'));
                        $role_key = strtolower(trim((string)($log['actor_role'] ?? 'guest')));
                        $r_info = $role_badges[$role_key] ?? ['label' => ucfirst($role_key), 'cls' => 'role-pill-guest'];
                        $a_info = $action_labels[$log['action_type']] ?? ['label' => ucwords(str_replace('_', ' ', $log['action_type'])), 'icon' => 'fa-dot-circle', 'cls' => 'act-pill-neutral'];
                        $initials = strtoupper(substr($actor_disp, 0, 1));
                        $reason_info = zora_resolve_activity_reason($log);

                        $target_link = '';
                        if ($log['entity_type'] === 'order' && !empty($log['entity_id'])) {
                            $target_link = 'orders.php?search=' . (int)$log['entity_id'];
                        } elseif ($log['entity_type'] === 'product' && !empty($log['entity_id'])) {
                            $target_link = 'edit_product.php?code=' . urlencode(encode_id((int)$log['entity_id']));
                        } elseif ($log['entity_type'] === 'coupon') {
                            $target_link = 'discounts.php';
                        } elseif ($log['entity_type'] === 'user' && !empty($log['actor_id']) && $role_key === 'user') {
                            $target_link = 'customers.php';
                        }
                    ?>
                    <tr>
                        <td data-label="Select"><input type="checkbox" class="form-check-input row-checkbox" name="selected_ids[]" value="<?= (int)$log['id'] ?>"></td>
                        <td data-label="Timestamp" style="white-space: nowrap;">
                            <div class="fw-semibold" style="font-size: 0.84rem; color: var(--text);"><?= date('M d, Y', strtotime($log['created_at'])) ?></div>
                            <small class="text-muted"><i class="far fa-clock me-1"></i><?= date('H:i:s', strtotime($log['created_at'])) ?></small>
                        </td>
                        <td data-label="Performed By">
                            <div class="d-flex align-items-center gap-2">
                                <div class="activity-avatar"><?= htmlspecialchars($initials) ?></div>
                                <div class="min-w-0">
                                    <div class="fw-semibold text-truncate" style="max-width: 180px; color: var(--text);"><?= htmlspecialchars($actor_disp) ?></div>
                                    <span class="zora-role-pill <?= $r_info['cls'] ?>"><?= htmlspecialchars($r_info['label']) ?></span>
                                </div>
                            </div>
                        </td>
                        <td data-label="Action">
                            <span class="zora-act-pill <?= $a_info['cls'] ?>">
                                <i class="fas <?= $a_info['icon'] ?>"></i>
                                <span><?= htmlspecialchars($a_info['label']) ?></span>
                            </span>
                        </td>
                        <td data-label="Details" style="max-width: 320px;">
                            <div style="color: var(--text2); font-size: 0.86rem; line-height: 1.4;">
                                <?= htmlspecialchars($log['description']) ?>
                                <?php if (!empty($log['entity_ref']) && $target_link !== ''): ?>
                                    <a href="<?= htmlspecialchars($target_link) ?>" class="activity-target-chip text-decoration-none font-monospace ms-1"><?= htmlspecialchars($log['entity_ref']) ?></a>
                                <?php endif; ?>
                            </div>
                        </td>
                        <td data-label="Order Reason" style="max-width: 260px;">
                            <?php if ($reason_info['text'] !== ''): ?>
                                <span class="zora-reason-pill <?= $reason_info['tone'] === 'warning' ? 'reason-pill-warning' : 'reason-pill-danger' ?>" title="<?= htmlspecialchars($reason_info['text']) ?>">
                                    <i class="fas <?= $reason_info['tone'] === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle' ?>"></i>
                                    <span><?= htmlspecialchars($reason_info['text']) ?></span>
                                </span>
                            <?php else: ?>
                                <span class="text-muted">-</span>
                            <?php endif; ?>
                        </td>
                        <td data-label="Delete" class="text-end">
                            <?php if (($_SESSION['role'] ?? '') === 'admin'): ?>
                                <a href="activity_log.php?<?= htmlspecialchars(http_build_query(array_merge($_GET, ['delete_log' => (int)$log['id']]))) ?>" class="btn btn-sm btn-outline-danger activity-delete-btn" title="Delete activity log" onclick="return customConfirm(event, 'Delete this activity log entry permanently?')"><i class="fas fa-trash-alt"></i></a>
                            <?php endif; ?>
                        </td>
                    </tr>
                    <?php endwhile; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>

    <?php if ($total_pages > 1): ?>
    <div class="d-flex justify-content-between align-items-center p-3 px-4 border-top" style="border-color: var(--border) !important;">
        <small class="text-muted">Showing <?= min($filtered_total, $offset + 1) ?>–<?= min($filtered_total, $offset + $per_page) ?> of <?= number_format($filtered_total) ?></small>
        <nav aria-label="Activity log pagination">
            <ul class="pagination pagination-sm mb-0">
                <?php
                $qs = $_GET;
                for ($p_i = 1; $p_i <= $total_pages; $p_i++):
                    if ($total_pages > 9 && abs($p_i - $page) > 2 && $p_i !== 1 && $p_i !== $total_pages) continue;
                    $qs['page'] = $p_i;
                ?>
                    <li class="page-item <?= $p_i === $page ? 'active' : '' ?>">
                        <a class="page-link" href="activity_log.php?<?= htmlspecialchars(http_build_query($qs)) ?>"><?= $p_i ?></a>
                    </li>
                <?php endfor; ?>
            </ul>
        </nav>
    </div>
    <?php endif; ?>
</div>

<style>
.eval-kpi-card {
    border-radius: 14px !important;
    padding: .75rem !important;
    min-height: 118px;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.eval-kpi-card h3 { font-size: 1.35rem !important; }
.eval-kpi-card .text-uppercase { font-size: .68rem !important; }
.eval-kpi-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}
.eval-kpi-icon, .eval-section-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.95rem;
    flex-shrink: 0;
}
.cancel-attribution-card {
    background: var(--bg2);
    border: 1px solid var(--border);
}
.activity-table-card {
    border-radius: 16px !important;
    border: 1px solid var(--border) !important;
}
.activity-toolbar {
    background: var(--card);
    border-bottom: 1px solid var(--border);
}
.activity-count-pill {
    background: var(--bg3);
    color: var(--text2);
    border: 1px solid var(--border);
    font-size: 0.72rem;
    font-weight: 700;
}
.zora-activity-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
}
.zora-activity-table thead th {
    background: var(--bg3);
    color: var(--text3);
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 0.85rem 0.95rem;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
}
.zora-activity-table tbody td {
    padding: 0.85rem 0.95rem;
    border-bottom: 1px solid var(--border);
    background: var(--card);
    font-size: 0.87rem;
}
.zora-activity-table tbody tr:hover td {
    background: var(--bg2);
}
.activity-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--primary);
    background: rgba(37, 99, 235, 0.1);
    border: 1px solid rgba(37, 99, 235, 0.18);
    flex-shrink: 0;
}
.activity-target-chip {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 7px;
    font-size: 0.79rem;
    font-weight: 600;
    background: var(--bg2);
    color: var(--primary);
    border: 1px solid var(--border);
}
.zora-role-pill {
    display: inline-block;
    font-size: 0.68rem;
    font-weight: 700;
    padding: 1px 7px;
    border-radius: 999px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}
.role-pill-admin { background: rgba(79, 70, 229, 0.13); color: #4338ca; }
.role-pill-manager { background: rgba(14, 165, 233, 0.13); color: #0284c7; }
.role-pill-rider { background: rgba(245, 158, 11, 0.15); color: #b45309; }
.role-pill-user { background: rgba(16, 185, 129, 0.14); color: #047857; }
.role-pill-guest { background: var(--bg3); color: var(--text3); }
.role-pill-system { background: rgba(100, 116, 139, 0.16); color: #475569; }

.zora-act-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.76rem;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
    white-space: nowrap;
}
.act-pill-primary { background: rgba(37, 99, 235, 0.12); color: #1d4ed8; }
.act-pill-success { background: rgba(16, 185, 129, 0.14); color: #059669; }
.act-pill-info { background: rgba(14, 165, 233, 0.14); color: #0284c7; }
.act-pill-warning { background: rgba(245, 158, 11, 0.14); color: #b45309; }
.act-pill-danger { background: rgba(239, 68, 68, 0.14); color: #dc2626; }
.act-pill-neutral { background: var(--bg3); color: var(--text2); }

.zora-reason-pill {
    display: inline-flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.35;
    padding: 4px 10px;
    border-radius: 10px;
    max-width: 100%;
    word-break: break-word;
}
.zora-reason-pill i {
    margin-top: 2px;
    flex-shrink: 0;
}
.reason-pill-danger { background: rgba(239, 68, 68, 0.12); color: #dc2626; border: 1px solid rgba(239, 68, 68, 0.22); }
.reason-pill-warning { background: rgba(245, 158, 11, 0.14); color: #b45309; border: 1px solid rgba(245, 158, 11, 0.24); }

[data-theme="dark"] .role-pill-admin,
[data-theme="dark"] .act-pill-primary { color: #93c5fd; }
[data-theme="dark"] .role-pill-manager,
[data-theme="dark"] .act-pill-info { color: #38bdf8; }
[data-theme="dark"] .role-pill-rider,
[data-theme="dark"] .act-pill-warning,
[data-theme="dark"] .reason-pill-warning { color: #fbbf24; }
[data-theme="dark"] .role-pill-user,
[data-theme="dark"] .act-pill-success { color: #34d399; }
[data-theme="dark"] .act-pill-danger,
[data-theme="dark"] .reason-pill-danger { color: #f87171; }
[data-theme="dark"] .role-pill-system { color: #cbd5e1; }

.tabular-nums { font-variant-numeric: tabular-nums; }

@media (max-width: 991px) {
    .activity-table-wrapper { padding: 0.75rem; background: transparent; }
    .zora-activity-table, .zora-activity-table tbody { display: flex; flex-direction: column; gap: 12px; width: 100%; }
    .zora-activity-table thead { display: none; }
    .zora-activity-table tbody tr {
        display: flex; flex-direction: column; background: var(--card);
        border: 1px solid var(--border); border-radius: 14px; padding: 12px 14px;
    }
    .zora-activity-table tbody td {
        display: flex; align-items: center; justify-content: space-between;
        gap: 10px; width: 100%; padding: 6px 0 !important; border: none !important;
        background: transparent !important; text-align: right !important; max-width: 100% !important;
    }
    .zora-activity-table tbody td::before {
        content: attr(data-label); font-weight: 700; font-size: 0.7rem;
        text-transform: uppercase; letter-spacing: 0.5px; color: var(--text3);
        text-align: left; flex-shrink: 0;
    }
    .zora-activity-table tbody td[data-label="#"] { display: none; }
    .zora-activity-table tbody td[colspan]::before { display: none; }
}
</style>

<style>
.activity-table-card { overflow: visible !important; }
.activity-table-card .table-responsive { overflow-x: auto; overflow-y: visible; }
.activity-delete-btn { width: 30px; height: 30px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; }
.admin-main:has(.activity-table-card) .admin-custom-select { z-index: 50; }
.admin-main:has(.activity-table-card) .admin-custom-select-menu { z-index: 3000; }
.admin-main:has(.activity-table-card) .admin-card:has(.cancel-attribution-card) { display: none !important; }
</style>

<?php require_once 'includes/footer.php'; ?>
