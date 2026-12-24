<?php
require_once 'includes/header.php';

// Sync delivered orders so payments table reflects delivered orders only
$sync_delivered = mysqli_query($conn, "SELECT id FROM orders WHERE status = 'Delivered' AND deleted_at IS NULL");
if ($sync_delivered) {
    while ($d_ord = mysqli_fetch_assoc($sync_delivered)) {
        sync_order_payment($conn, $d_ord['id'], 'Delivered');
    }
}
// Clean up any payments for orders that are not Delivered or have been soft-deleted
mysqli_query($conn, "DELETE FROM payments WHERE order_id NOT IN (SELECT id FROM orders WHERE status = 'Delivered' AND deleted_at IS NULL)");

// Fetch all payments for delivered orders
$query = mysqli_query($conn, "SELECT 
    p.id as payment_id,
    p.order_id,
    p.amount,
    p.payment_method,
    p.status as payment_status,
    p.payment_date,
    p.created_at as payment_created_at,
    o.order_number,
    o.guest_email,
    o.shipping_name,
    u.first_name,
    u.last_name,
    u.email as user_email
FROM payments p
INNER JOIN orders o ON p.order_id = o.id
LEFT JOIN users u ON p.user_id = u.id OR (p.user_id IS NULL AND o.user_id = u.id)
WHERE o.deleted_at IS NULL AND o.status = 'Delivered'
ORDER BY p.payment_date DESC, p.id DESC");

$payments_rows = [];
$payment_methods = [];
$order_ids = [];
if ($query) {
    while ($r = mysqli_fetch_assoc($query)) {
        $payments_rows[] = $r;
        $order_ids[] = (int)$r['order_id'];
        $m = trim($r['payment_method'] ?? '');
        if ($m !== '' && !in_array($m, $payment_methods, true)) {
            $payment_methods[] = $m;
        }
    }
}
sort($payment_methods);
$total_records = count($payments_rows);

// Fetch purchased products for each delivered order
$order_products_map = [];
$order_ids = array_values(array_unique(array_filter($order_ids)));
if (!empty($order_ids)) {
    $ids_in = implode(',', $order_ids);
    $items_q = mysqli_query($conn, "SELECT oi.order_id, oi.quantity, oi.color, oi.size, COALESCE(p.name, 'Product') AS product_name
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id IN ($ids_in)
        ORDER BY oi.id ASC");
    if ($items_q) {
        while ($it = mysqli_fetch_assoc($items_q)) {
            $order_products_map[(int)$it['order_id']][] = $it;
        }
    }
}

// Summary metrics
$stats_q = mysqli_query($conn, "SELECT 
    COUNT(*) as total_count,
    COALESCE(SUM(p.amount), 0) as total_revenue,
    COALESCE(AVG(p.amount), 0) as avg_amount
FROM payments p
INNER JOIN orders o ON p.order_id = o.id
WHERE o.deleted_at IS NULL AND o.status = 'Delivered'");
$stats = $stats_q ? mysqli_fetch_assoc($stats_q) : [];
$total_revenue = (float)($stats['total_revenue'] ?? 0);
$avg_amount = (float)($stats['avg_amount'] ?? 0);
?>

<!-- Metrics Cards -->
<div class="row g-3 mb-3">
    <div class="col-md-4">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div class="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
                <i class="fas fa-wallet"></i>
            </div>
            <div>
                <span class="text-muted fw-semibold text-uppercase d-block" style="font-size: 0.66rem; letter-spacing: 0.5px;">Delivered Revenue</span>
                <div class="fw-bold mb-0 text-success tabular-nums" style="font-size: 1.2rem;"><?= number_format($total_revenue, 0) ?> RWF</div>
            </div>
        </div>
    </div>
    <div class="col-md-4">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div class="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
                <i class="fas fa-file-invoice-dollar"></i>
            </div>
            <div>
                <span class="text-muted fw-semibold text-uppercase d-block" style="font-size: 0.66rem; letter-spacing: 0.5px;">Paid Orders</span>
                <div class="fw-bold mb-0 tabular-nums" style="font-size: 1.2rem; color: var(--text);"><?= number_format($total_records) ?></div>
            </div>
        </div>
    </div>
    <div class="col-md-4">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div class="admin-kpi-icon-sm bg-info bg-opacity-10 text-info">
                <i class="fas fa-chart-line"></i>
            </div>
            <div>
                <span class="text-muted fw-semibold text-uppercase d-block" style="font-size: 0.66rem; letter-spacing: 0.5px;">Average Payment</span>
                <div class="fw-bold mb-0 tabular-nums" style="font-size: 1.2rem; color: var(--text);"><?= number_format($avg_amount, 0) ?> RWF</div>
            </div>
        </div>
    </div>
</div>

<div class="admin-card overflow-hidden payments-table-card">
    <div class="payments-toolbar d-flex flex-wrap justify-content-between align-items-center gap-3 p-3 px-4">
        <div class="d-flex align-items-center gap-2">
            <span class="payments-toolbar-icon">
                <i class="fas fa-list-ul"></i>
            </span>
            <div>
                <div class="d-flex align-items-center gap-2">
                    <h5 class="mb-0 fw-bold payments-toolbar-title">Payment Records</h5>
                    <span class="badge rounded-pill payments-count-pill" id="paymentsVisibleCount">
                        <?= number_format($total_records) ?> <?= $total_records === 1 ? 'record' : 'records' ?>
                    </span>
                </div>
                <small class="text-muted">Verified settlements linked to delivered orders</small>
            </div>
        </div>

        <div class="d-flex flex-wrap align-items-center gap-2 payments-toolbar-controls">
            <button type="button" class="btn btn-sm btn-outline-danger" onclick="submitBulkAction('bulk_delete_payments', 'Delete the selected payment records permanently?')"><i class="fas fa-trash-alt me-1"></i> Delete selected</button>
            <?php if (!empty($payment_methods)): ?>
            <select id="paymentMethodFilter" class="form-select form-select-sm payments-method-select" aria-label="Filter by payment method">
                <option value="">All Methods</option>
                <?php foreach ($payment_methods as $pm): ?>
                    <option value="<?= htmlspecialchars(strtolower($pm)) ?>"><?= htmlspecialchars($pm) ?></option>
                <?php endforeach; ?>
            </select>
            <?php endif; ?>
            <div class="position-relative payments-search-wrap">
                <span class="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style="pointer-events: none;">
                    <i class="fas fa-search"></i>
                </span>
                <input type="text" id="paymentSearchInput" class="form-control order-search-input" placeholder="Search order ID, customer, product..." autocomplete="off">
            </div>
        </div>
    </div>

    <div class="table-responsive payments-table-wrapper border-0">
        <table class="table zora-payments-table mb-0 align-middle" id="paymentsDataTable">
            <thead>
                <tr>
                    <th style="width: 38px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select all visible payments"></th>
                    <th style="width: 52px;">No</th>
                    <th>Customer</th>
                    <th>Product(s)</th>
                    <th>Payment Date</th>
                    <th>Method</th>
                    <th class="text-end">Amount</th>
                    <th class="text-center">Status</th>
                    <th class="text-end pe-4" style="width: 170px;">Action</th>
                </tr>
            </thead>
            <tbody>
                <?php if ($total_records === 0): ?>
                    <tr>
                        <td colspan="9" class="text-center py-5 text-muted">
                            <div class="py-4">
                                <i class="fas fa-receipt fa-3x text-muted mb-3 opacity-50"></i>
                                <h5 class="fw-bold text-dark mb-1">No Delivered Payments Recorded Yet</h5>
                                <p class="text-muted small mb-0">Payment records are automatically created once an order is marked as <strong>Delivered</strong>.</p>
                            </div>
                        </td>
                    </tr>
                <?php else: ?>
                    <?php $row_count = 1; foreach ($payments_rows as $row): 
                        $oid = (int)$row['order_id'];
                        $customer = !empty($row['first_name'])
                            ? trim($row['first_name'] . ' ' . $row['last_name'])
                            : (!empty($row['shipping_name']) ? trim($row['shipping_name']) : ($row['guest_email'] ?: 'Guest'));
                        $customer_email = !empty($row['guest_email']) ? $row['guest_email'] : ($row['user_email'] ?? '');
                        $order_display = !empty($row['order_number']) ? $row['order_number'] : ('#' . str_pad($oid, 5, '0', STR_PAD_LEFT));
                        $initials = strtoupper(substr($customer, 0, 1));
                        $method_raw = trim($row['payment_method'] ?: 'N/A');
                        $method_lower = strtolower($method_raw);

                        $bought_items = $order_products_map[$oid] ?? [];
                        $product_names_for_search = [];
                        foreach ($bought_items as $bi) {
                            $product_names_for_search[] = $bi['product_name'];
                        }

                        $method_class = 'pay-pill-default';
                        $method_icon = 'fa-wallet';
                        if (strpos($method_lower, 'momo') !== false || strpos($method_lower, 'mtn') !== false || strpos($method_lower, 'airtel') !== false || strpos($method_lower, 'mobile') !== false) {
                            $method_class = 'pay-pill-momo';
                            $method_icon = 'fa-mobile-alt';
                        } elseif (strpos($method_lower, 'card') !== false || strpos($method_lower, 'visa') !== false || strpos($method_lower, 'bank') !== false || strpos($method_lower, 'stripe') !== false) {
                            $method_class = 'pay-pill-card';
                            $method_icon = 'fa-credit-card';
                        } elseif (strpos($method_lower, 'cash') !== false || strpos($method_lower, 'delivery') !== false || strpos($method_lower, 'cod') !== false) {
                            $method_class = 'pay-pill-cash';
                            $method_icon = 'fa-money-bill-wave';
                        }

                        $status_label = trim($row['payment_status'] ?: 'Paid');
                        $search_blob = strtolower($order_display . ' ' . $customer . ' ' . $customer_email . ' ' . implode(' ', $product_names_for_search) . ' ' . $method_raw . ' ' . $status_label);
                        $view_order_url = 'orders.php?order_id=' . $oid;
                        $print_receipt_url = '../' . order_print_url($oid);
                    ?>
                    <tr class="payment-data-row" data-search="<?= htmlspecialchars($search_blob, ENT_QUOTES, 'UTF-8') ?>" data-method="<?= htmlspecialchars($method_lower, ENT_QUOTES, 'UTF-8') ?>">
                        <td data-label="Select"><input type="checkbox" class="form-check-input row-checkbox" name="selected_ids[]" value="<?= (int)$row['payment_id'] ?>"></td>
                        <td data-label="#" class="text-muted fw-semibold font-monospace">
                            <?= str_pad($row_count++, 2, '0', STR_PAD_LEFT) ?>
                        </td>
                        <td data-label="Customer">
                            <div class="d-flex align-items-center gap-2">
                                <div class="payment-avatar"><?= htmlspecialchars($initials) ?></div>
                                <div class="min-w-0">
                                    <div class="fw-semibold payment-customer-name text-truncate" style="max-width: 185px;"><?= htmlspecialchars($customer) ?></div>
                                    <?php if (!empty($customer_email)): ?>
                                        <small class="text-muted d-block text-truncate" style="font-size: 0.76rem; max-width: 185px;"><?= htmlspecialchars($customer_email) ?></small>
                                    <?php endif; ?>
                                </div>
                            </div>
                        </td>
                        <td data-label="Product(s)" class="payment-products-cell">
                            <?php if (empty($bought_items)): ?>
                                <span class="text-muted small">-</span>
                            <?php else: ?>
                                <div class="d-flex flex-column gap-1">
                                    <?php
                                        $shown = 0;
                                        $total_items_in_order = count($bought_items);
                                        foreach ($bought_items as $bi):
                                            if ($shown >= 2) break;
                                            $shown++;
                                            $vars = [];
                                            if (!empty($bi['color'])) $vars[] = htmlspecialchars($bi['color']);
                                            if (!empty($bi['size'])) $vars[] = htmlspecialchars($bi['size']);
                                    ?>
                                        <div class="payment-product-line">
                                            <span class="fw-semibold payment-product-name" title="<?= htmlspecialchars($bi['product_name']) ?>"><?= htmlspecialchars($bi['product_name']) ?></span>
                                            <span class="payment-qty-badge">&times;<?= (int)$bi['quantity'] ?></span>
                                            <?php if (!empty($vars)): ?>
                                                <small class="text-muted d-block" style="font-size: 0.72rem;"><?= implode(' · ', $vars) ?></small>
                                            <?php endif; ?>
                                        </div>
                                    <?php endforeach; ?>
                                    <?php if ($total_items_in_order > 2): ?>
                                        <a href="<?= htmlspecialchars($view_order_url) ?>" class="text-primary small fw-semibold text-decoration-none">+<?= $total_items_in_order - 2 ?> more item<?= ($total_items_in_order - 2) > 1 ? 's' : '' ?></a>
                                    <?php endif; ?>
                                </div>
                            <?php endif; ?>
                        </td>
                        <td data-label="Payment Date" style="white-space: nowrap;">
                            <div class="payment-date-main"><?= date('M d, Y', strtotime($row['payment_date'])) ?></div>
                            <small class="text-muted payment-date-time"><i class="far fa-clock me-1"></i><?= date('H:i', strtotime($row['payment_date'])) ?></small>
                        </td>
                        <td data-label="Method">
                            <span class="zora-pay-pill <?= $method_class ?>">
                                <i class="fas <?= $method_icon ?>"></i>
                                <span><?= htmlspecialchars($method_raw) ?></span>
                            </span>
                        </td>
                        <td data-label="Amount" class="text-end fw-bold tabular-nums payment-amount-cell" style="white-space: nowrap;">
                            <?= number_format($row['amount'], 0) ?> RWF
                        </td>
                        <td data-label="Status" class="text-center">
                            <span class="zora-status-pill status-pill-success">
                                <span class="status-dot"></span>
                                <span><?= htmlspecialchars($status_label) ?></span>
                            </span>
                        </td>
                        <td data-label="Action" class="text-end pe-4">
                            <div class="d-inline-flex align-items-center justify-content-end gap-1">
                                <a href="<?= htmlspecialchars($view_order_url) ?>" class="btn btn-sm btn-outline-primary payment-action-btn" title="View only this customer order">
                                    <i class="fas fa-eye"></i>
                                </a>
                                <a href="<?= htmlspecialchars($print_receipt_url, ENT_QUOTES, 'UTF-8') ?>" target="_blank" class="btn btn-sm btn-outline-secondary payment-action-btn" title="Print Receipt">
                                    <i class="fas fa-print"></i>
                                </a>
                                <div class="dropdown d-inline-block">
                                    <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="More Actions">
                                        <i class="fas fa-ellipsis-v"></i>
                                    </button>
                                    <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                        <li>
                                            <a class="dropdown-item" href="<?= htmlspecialchars($view_order_url) ?>">
                                                <i class="fas fa-file-invoice text-primary me-2" style="width: 16px;"></i> View Order
                                            </a>
                                        </li>
                                        <li>
                                            <a class="dropdown-item" href="<?= htmlspecialchars($print_receipt_url, ENT_QUOTES, 'UTF-8') ?>" target="_blank">
                                                <i class="fas fa-print text-secondary me-2" style="width: 16px;"></i> Print Receipt
                                            </a>
                                        </li>
                                        <?php if (!empty($customer_email)): ?>
                                        <li><hr class="dropdown-divider"></li>
                                        <li>
                                            <a class="dropdown-item" href="mailto:<?= htmlspecialchars($customer_email) ?>">
                                                <i class="fas fa-envelope text-info me-2" style="width: 16px;"></i> Email Customer
                                            </a>
                                        </li>
                                        <?php endif; ?>
                                    </ul>
                                </div>
                            </div>
                        </td>
                    </tr>
                    <?php endforeach; ?>
                    <tr id="paymentsNoMatchRow" class="d-none">
                        <td colspan="9" class="text-center py-5 text-muted">
                            <i class="fas fa-search fa-2x mb-2 opacity-50 d-block"></i>
                            <div class="fw-semibold">No matching payment records</div>
                            <small>Try adjusting your search keyword or payment method filter.</small>
                        </td>
                    </tr>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<style>
.payment-kpi-card {
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.payment-kpi-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}
.payments-table-card {
    border-radius: 16px !important;
    border: 1px solid var(--border) !important;
    box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04) !important;
}
.payments-toolbar {
    background: var(--card);
    border-bottom: 1px solid var(--border);
}
.payments-toolbar-icon {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
    font-size: 1rem;
    flex-shrink: 0;
}
[data-theme="dark"] .payments-toolbar-icon {
    color: #34d399;
}
.payments-toolbar-title {
    color: var(--text);
    font-size: 1.02rem;
}
.payments-count-pill {
    background: var(--bg3);
    color: var(--text2);
    border: 1px solid var(--border);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.3rem 0.65rem;
}
.payments-method-select {
    min-width: 145px;
    height: 36px;
    border-radius: 10px;
    font-size: 0.835rem;
    background-color: var(--bg2);
    border-color: var(--border);
    color: var(--text);
}
.payments-search-wrap {
    min-width: 240px;
}
.zora-payments-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
}
.zora-payments-table thead th {
    background: var(--bg3);
    color: var(--text3);
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 0.85rem 0.9rem;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
}
.zora-payments-table tbody td {
    padding: 0.9rem 0.9rem;
    border-bottom: 1px solid var(--border);
    color: var(--text2);
    font-size: 0.88rem;
    background: var(--card);
    transition: background-color 0.15s ease;
}
.zora-payments-table tbody tr.payment-data-row:last-of-type td {
    border-bottom: none;
}
.zora-payments-table tbody tr.payment-data-row:hover td {
    background: var(--bg2);
}
.payment-order-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 10px;
    border-radius: 8px;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--primary);
    background: rgba(37, 99, 235, 0.08);
    border: 1px solid rgba(37, 99, 235, 0.2);
    transition: all 0.15s ease;
    white-space: nowrap;
}
.payment-order-chip:hover {
    background: var(--primary);
    color: #ffffff;
    border-color: var(--primary);
}
.payment-avatar {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--primary);
    background: rgba(37, 99, 235, 0.1);
    border: 1px solid rgba(37, 99, 235, 0.18);
    flex-shrink: 0;
}
.payment-customer-name,
.payment-product-name {
    color: var(--text);
}
.payment-products-cell {
    max-width: 240px;
}
.payment-product-line {
    line-height: 1.3;
}
.payment-qty-badge {
    display: inline-block;
    margin-left: 4px;
    padding: 1px 6px;
    border-radius: 6px;
    font-size: 0.72rem;
    font-weight: 700;
    background: var(--bg3);
    color: var(--text);
    border: 1px solid var(--border);
}
.payment-action-btn {
    width: 32px;
    height: 32px;
    padding: 0;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
}
.payment-date-main {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--text);
}
.payment-date-time {
    font-size: 0.74rem;
}
.zora-pay-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 999px;
    white-space: nowrap;
}
.pay-pill-momo { background: rgba(245, 158, 11, 0.13); color: #b45309; border: 1px solid rgba(245, 158, 11, 0.28); }
.pay-pill-card { background: rgba(79, 70, 229, 0.12); color: #4338ca; border: 1px solid rgba(79, 70, 229, 0.25); }
.pay-pill-cash { background: rgba(16, 185, 129, 0.12); color: #047857; border: 1px solid rgba(16, 185, 129, 0.25); }
.pay-pill-default { background: var(--bg3); color: var(--text2); border: 1px solid var(--border); }

.zora-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.76rem;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
    white-space: nowrap;
}
.zora-status-pill .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
}
.status-pill-success { background: rgba(16, 185, 129, 0.14); color: #059669; border: 1px solid rgba(16, 185, 129, 0.28); }

[data-theme="dark"] .pay-pill-momo { color: #fbbf24; }
[data-theme="dark"] .pay-pill-card { color: #a5b4fc; }
[data-theme="dark"] .pay-pill-cash { color: #34d399; }
[data-theme="dark"] .status-pill-success { color: #34d399; }

.tabular-nums {
    font-variant-numeric: tabular-nums;
}
.payment-amount-cell {
    color: #059669 !important;
    font-size: 0.95rem !important;
}
[data-theme="dark"] .payment-amount-cell {
    color: #34d399 !important;
}
.zora-payments-table .dropdown-menu {
    border: 1px solid var(--border);
    background: var(--card);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    border-radius: 10px;
    padding: 0.35rem 0;
    min-width: 175px;
    font-size: 0.85rem;
    z-index: 1060;
}
.zora-payments-table .dropdown-item {
    color: var(--text);
    padding: 0.5rem 0.95rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}
.zora-payments-table .dropdown-item:hover {
    background: var(--bg3);
    color: var(--text);
}

@media (max-width: 991px) {
    .payments-toolbar-controls,
    .payments-search-wrap,
    .payments-method-select {
        width: 100%;
    }
    .payments-table-wrapper {
        padding: 0.75rem;
        background: transparent;
    }
    .zora-payments-table,
    .zora-payments-table tbody {
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: 100%;
    }
    .zora-payments-table thead {
        display: none;
    }
    .zora-payments-table tbody tr {
        display: flex;
        flex-direction: column;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 12px 14px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
    }
    .zora-payments-table tbody td {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 6px 0 !important;
        border: none !important;
        background: transparent !important;
        text-align: right !important;
        max-width: 100% !important;
    }
    .zora-payments-table tbody td::before {
        content: attr(data-label);
        font-weight: 700;
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text3);
        text-align: left;
        flex-shrink: 0;
    }
    .zora-payments-table tbody td[data-label="#"] {
        display: none;
    }
    .zora-payments-table tbody td[data-label="Action"] {
        border-top: 1px dashed var(--border) !important;
        margin-top: 6px;
        padding-top: 10px !important;
    }
    .zora-payments-table tbody td[colspan]::before {
        display: none;
    }
}
</style>

<script>
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('paymentSearchInput');
    const methodSelect = document.getElementById('paymentMethodFilter');
    const rows = Array.from(document.querySelectorAll('#paymentsDataTable tbody tr.payment-data-row'));
    const countBadge = document.getElementById('paymentsVisibleCount');
    const noMatchRow = document.getElementById('paymentsNoMatchRow');

    if (!rows.length) return;

    function filterPayments() {
        const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
        const method = (methodSelect ? methodSelect.value : '').trim().toLowerCase();
        let visible = 0;

        rows.forEach(function(row) {
            const haystack = row.getAttribute('data-search') || '';
            const rowMethod = row.getAttribute('data-method') || '';
            const matchesSearch = !q || haystack.includes(q);
            const matchesMethod = !method || rowMethod === method;
            const show = matchesSearch && matchesMethod;
            row.classList.toggle('d-none', !show);
            if (show) visible++;
        });

        if (countBadge) {
            countBadge.textContent = visible.toLocaleString() + (visible === 1 ? ' record' : ' records');
        }
        if (noMatchRow) {
            noMatchRow.classList.toggle('d-none', visible > 0);
        }
    }

    if (searchInput) searchInput.addEventListener('input', filterPayments);
    if (methodSelect) methodSelect.addEventListener('change', filterPayments);
});
</script>

<?php require_once 'includes/footer.php'; ?>
