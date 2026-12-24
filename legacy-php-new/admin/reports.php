<?php
require_once __DIR__ . '/../core/config.php';

// Date filtering logic
$start_date = isset($_GET['start_date']) ? clean_input($conn, $_GET['start_date']) : date('Y-m-01');
$end_date = isset($_GET['end_date']) ? clean_input($conn, $_GET['end_date']) : date('Y-m-d');
$status_filter = isset($_GET['status_filter']) ? clean_input($conn, $_GET['status_filter']) : '';

$date_condition = "DATE(created_at) BETWEEN '$start_date' AND '$end_date' AND deleted_at IS NULL";
if (!empty($status_filter)) {
    $date_condition .= " AND status = '$status_filter'";
}
$report_count_condition = $date_condition . (empty($status_filter) ? " AND status != 'Cancelled'" : '');
$report_count_query = mysqli_query($conn, "SELECT COUNT(*) AS report_count FROM orders WHERE $report_count_condition");
$report_has_rows = $report_count_query && (int)(mysqli_fetch_assoc($report_count_query)['report_count'] ?? 0) > 0;

// Export Excel logic
if (isset($_GET['export_excel'])) {
    header("Content-Type: application/vnd.ms-excel");
    header("Content-Disposition: attachment; filename=Sales_Report_" . $start_date . "_to_" . $end_date . ".xls");
    
    $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://';
    $logo_url = $protocol . $_SERVER['HTTP_HOST'] . "/uploads/logo.png";
    
    echo '<style>
        table { font-family: "Segoe UI", Arial, sans-serif; border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #d1d5db; padding: 7px 10px; text-align: left; vertical-align: middle; }
        th { background-color: #1e3a8a; color: white; font-weight: bold; font-size: 10pt; }
        td { font-size: 10pt; color: #111827; }
        .total-row td { font-weight: bold; font-size: 11pt; background-color: #f3f4f6; color: #1e3a8a; }
        .total-amount { color: #1e3a8a; font-weight: bold; }
        .badge-status { padding: 3px 7px; border-radius: 4px; font-weight: 600; font-size: 9pt; display: inline-block; }
    </style>';
    
    echo '<table>';
    echo '<tr><th colspan="13" style="text-align: center; padding: 18px; background-color: white; border-bottom: 3px solid #1e3a8a;"><img src="' . $logo_url . '" style="height: 48px;"><br><br><span style="font-size: 17pt; font-weight: bold; color: #1e3a8a;">ZORA SALES & ORDERS REPORT</span><br><span style="font-size: 11pt; font-weight: normal; color: #4b5563;">Period: ' . $start_date . ' to ' . $end_date . ($status_filter ? ' | Status: ' . $status_filter : ' | All Valid Orders') . '</span></th></tr>';
    echo '<tr>
            <th>No</th>
            <th>Customer Name</th>
            <th>Phone</th>
            <th>Email / Location</th>
            <th>Payment</th>
            <th>Product Description</th>
            <th>Track Code</th>
            <th>Status</th>
            <th>Date & Time</th>
            <th>Qty</th>
            <th>Unit Price (RFW)</th>
            <th>Subtotal (RFW)</th>
          </tr>';
    
    $export_sql = "SELECT o.id as order_id, o.order_number, o.status, o.created_at, o.shipping_name, o.shipping_phone, o.guest_email, o.shipping_city, o.shipping_address, o.payment_method, u.email as user_email, p.name as product_name, oi.color, oi.size, oi.quantity, oi.price, (oi.quantity * oi.price) as subtotal 
    FROM order_items oi 
    JOIN orders o ON oi.order_id = o.id 
    JOIN products p ON oi.product_id = p.id 
    LEFT JOIN users u ON o.user_id = u.id 
    WHERE DATE(o.created_at) BETWEEN '$start_date' AND '$end_date' AND o.deleted_at IS NULL";
    
    if (!empty($status_filter)) {
        $export_sql .= " AND o.status = '$status_filter'";
    } else {
        $export_sql .= " AND o.status != 'Cancelled'";
    }
    $export_sql .= " ORDER BY o.created_at DESC";
    
    $export_q = mysqli_query($conn, $export_sql);
    $grand_total = 0;
    $row_num = 1;
    while ($row = mysqli_fetch_assoc($export_q)) {
        $grand_total += $row['subtotal'];
        $tracking_code = !empty($row['order_number']) ? $row['order_number'] : ('#' . $row['order_id']);
        $cust_email = !empty($row['guest_email']) ? $row['guest_email'] : (!empty($row['user_email']) ? $row['user_email'] : 'N/A');
        $location = trim(($row['shipping_city'] ?? '') . ' ' . ($row['shipping_address'] ?? ''));
        $email_loc = $cust_email . ($location ? ' | ' . $location : '');
        
        $prod_info = $row['product_name'];
        $variants = [];
        if (!empty($row['color'])) $variants[] = 'Color: ' . $row['color'];
        if (!empty($row['size'])) $variants[] = 'Size: ' . $row['size'];
        if (!empty($variants)) $prod_info .= ' (' . implode(', ', $variants) . ')';
        
        echo '<tr>';
        echo '<td>' . ($row_num++) . '</td>';
        echo '<td>' . htmlspecialchars($row['shipping_name'] ?? 'Guest') . '</td>';
        echo '<td>' . htmlspecialchars($row['shipping_phone'] ?? '-') . '</td>';
        echo '<td>' . htmlspecialchars($email_loc) . '</td>';
        echo '<td>' . htmlspecialchars($row['payment_method'] ?? 'N/A') . '</td>';
        echo '<td>' . htmlspecialchars($prod_info) . '</td>';
        echo '<td style="font-weight: bold; color: #1e3a8a; font-family: monospace;">' . htmlspecialchars($tracking_code) . '</td>';
        echo '<td>' . htmlspecialchars($row['status']) . '</td>';
        echo '<td>' . date('Y-m-d H:i', strtotime($row['created_at'])) . '</td>';
        echo '<td>' . $row['quantity'] . '</td>';
        echo '<td>' . number_format($row['price'], 0) . '</td>';
        echo '<td style="font-weight: bold;">' . number_format($row['subtotal'], 0) . '</td>';
        echo '</tr>';
    }
    echo '<tr class="total-row"><td colspan="11" style="text-align:right;">Grand Total:</td><td class="total-amount">' . number_format($grand_total, 0) . ' RFW</td></tr>';
    echo '</table>';
    exit;
}

require_once 'includes/header.php';

// Calculate filtered stats
$total_sales_q = mysqli_query($conn, "SELECT SUM(total_amount) as total FROM orders WHERE status != 'Cancelled' AND $date_condition");
$total_sales = mysqli_fetch_assoc($total_sales_q)['total'] ?? 0;

$total_orders_q = mysqli_query($conn, "SELECT COUNT(id) as count FROM orders WHERE $date_condition");
$total_orders = mysqli_fetch_assoc($total_orders_q)['count'] ?? 0;

$total_customers_q = mysqli_query($conn, "SELECT COUNT(DISTINCT user_id) as count FROM orders WHERE user_id IS NOT NULL AND $date_condition");
$total_customers = mysqli_fetch_assoc($total_customers_q)['count'] ?? 0;

// Daily sales for the chart based on filter
$sales_data = [];
$labels = [];
$chart_q = mysqli_query($conn, "SELECT DATE(created_at) as d, SUM(total_amount) as t FROM orders WHERE status != 'Cancelled' AND $date_condition GROUP BY DATE(created_at) ORDER BY d ASC");
while ($row = mysqli_fetch_assoc($chart_q)) {
    $labels[] = date('M d', strtotime($row['d']));
    $sales_data[] = (float)$row['t'];
}
?>

<script src="https://cdn.jsdelivr.net/npm/apexcharts"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>

<!-- Filter & Export Form -->
<div class="admin-card p-3 mb-3 report-filter-card" data-html2canvas-ignore="true">
    <form method="GET" action="reports.php" class="report-filter-form">
        <div>
            <label class="form-label-custom">Start Date</label>
            <input type="date" name="start_date" class="form-input" value="<?= htmlspecialchars($start_date) ?>" required>
        </div>
        <div>
            <label class="form-label-custom">End Date</label>
            <input type="date" name="end_date" class="form-input" value="<?= htmlspecialchars($end_date) ?>" required>
        </div>
        <div>
            <label class="form-label-custom">Status</label>
            <select name="status_filter" class="form-select">
                <option value="">All Statuses</option>
                <option value="Pending" <?= $status_filter == 'Pending' ? 'selected' : '' ?>>Pending</option>
                <option value="Processing" <?= $status_filter == 'Processing' ? 'selected' : '' ?>>Processing</option>
                <option value="Delivery Requested" <?= $status_filter == 'Delivery Requested' ? 'selected' : '' ?>>Delivery Requested</option>
                <option value="Shipped" <?= $status_filter == 'Shipped' ? 'selected' : '' ?>>Shipped</option>
                <option value="Delivered" <?= $status_filter == 'Delivered' ? 'selected' : '' ?>>Delivered</option>
                <option value="Cancelled" <?= $status_filter == 'Cancelled' ? 'selected' : '' ?>>Cancelled</option>
                <option value="Declined" <?= $status_filter == 'Declined' ? 'selected' : '' ?>>Declined</option>
            </select>
        </div>
        <div class="report-filter-actions">
            <button type="submit" class="btn btn-primary"><i class="fas fa-filter me-2"></i>Filter</button>
            <button type="submit" name="export_excel" value="1" class="btn btn-success" <?= !$report_has_rows ? 'disabled title="No report data to export"' : '' ?>><i class="fas fa-file-excel me-2"></i>Export Excel</button>
            <button type="button" onclick="exportPDF()" class="btn btn-danger" <?= !$report_has_rows ? 'disabled title="No report data to export"' : '' ?>><i class="fas fa-file-pdf me-2"></i>Export PDF</button>
        </div>
    </form>
</div>

<div id="pdf-content">

<!-- KPI Cards -->
<div class="row g-3 mb-3">
    <div class="col-md-4">
        <div class="admin-card p-3 text-center">
            <div class="text-muted mb-1 text-uppercase fw-bold" style="font-size: 0.68rem; letter-spacing: 0.7px;">Revenue (Filtered)</div>
            <div class="fw-bold text-success m-0" style="font-size: 1.25rem;"><?= number_format($total_sales, 0) ?> RFW</div>
        </div>
    </div>
    <div class="col-md-4">
        <div class="admin-card p-3 text-center">
            <div class="text-muted mb-1 text-uppercase fw-bold" style="font-size: 0.68rem; letter-spacing: 0.7px;">Orders (Filtered)</div>
            <div class="fw-bold text-primary m-0" style="font-size: 1.25rem;"><?= number_format($total_orders, 0) ?></div>
        </div>
    </div>
    <div class="col-md-4">
        <div class="admin-card p-3 text-center">
            <div class="text-muted mb-1 text-uppercase fw-bold" style="font-size: 0.68rem; letter-spacing: 0.7px;">Active Customers (Filtered)</div>
            <div class="fw-bold text-info m-0" style="font-size: 1.25rem;"><?= number_format($total_customers, 0) ?></div>
        </div>
    </div>
</div>

<div class="row g-3">
    <!-- Daily Sales Chart -->
    <div class="col-md-8">
        <div class="admin-card p-3 h-100">
            <h5 class="mb-3">Sales Trend (<?= date('M d', strtotime($start_date)) ?> - <?= date('M d', strtotime($end_date)) ?>)</h5>
            <?php if (empty($sales_data)): ?>
                <div class="text-center text-muted py-4"><i class="fas fa-chart-bar fa-2x mb-2 opacity-50"></i><br>No sales data for this period.</div>
            <?php else: ?>
                <div id="reportChart" style="min-height: 230px;"></div>
            <?php endif; ?>
        </div>
    </div>
    <!-- Top Selling Products Filtered -->
    <div class="col-md-4">
        <div class="admin-card p-3 h-100">
            <h5 class="mb-3">Top Products (Filtered)</h5>
            <ul class="list-group list-group-flush">
                <?php 
                $top_q = mysqli_query($conn, "SELECT p.name, SUM(oi.quantity) as sold FROM order_items oi JOIN orders o ON oi.order_id = o.id JOIN products p ON oi.product_id = p.id WHERE o.status != 'Cancelled' AND o.deleted_at IS NULL AND DATE(o.created_at) BETWEEN '$start_date' AND '$end_date' GROUP BY oi.product_id ORDER BY sold DESC LIMIT 5");
                if (mysqli_num_rows($top_q) > 0):
                    $rank = 1;
                    while($tp = mysqli_fetch_assoc($top_q)):
                        $iconColor = 'text-muted';
                        $iconClass = 'fa-box';
                        $badgeBg = 'background: var(--bg3); color: var(--text);';
                        $textColor = 'var(--text)';
                        
                        if ($rank == 1) {
                            $iconColor = '';
                            $iconClass = 'fa-crown';
                            $badgeBg = 'background: linear-gradient(45deg, #FFD700, #FFA500); color: #000; box-shadow: 0 4px 10px rgba(255,215,0,0.3);'; // Gold
                            $textColor = '#FFD700';
                        } elseif ($rank == 2) {
                            $iconColor = '';
                            $iconClass = 'fa-medal';
                            $badgeBg = 'background: linear-gradient(45deg, #E0E0E0, #9E9E9E); color: #000; box-shadow: 0 4px 10px rgba(224,224,224,0.3);'; // Silver
                            $textColor = '#E0E0E0';
                        } elseif ($rank == 3) {
                            $iconColor = '';
                            $iconClass = 'fa-award';
                            $badgeBg = 'background: linear-gradient(45deg, #CD7F32, #A0522D); color: #fff; box-shadow: 0 4px 10px rgba(205,127,50,0.3);'; // Bronze
                            $textColor = '#CD7F32';
                        }
                ?>
                <li class="list-group-item bg-transparent px-0 border-0 mb-3 rounded" style="transition: all 0.2s; <?php if($rank==1) echo 'background: rgba(255, 215, 0, 0.05) !important; border-left: 3px solid #FFD700 !important; padding-left: 12px !important; margin-left: -12px; margin-right: -12px; padding-right: 12px;'; ?>">
                    <div class="d-flex justify-content-between align-items-center">
                        <span class="text-truncate fw-bold" style="max-width: 180px; color: <?= $textColor ?>;">
                            <i class="fas <?= $iconClass ?> me-2 <?= $iconColor ?>" <?php if($rank<=3) echo 'style="color: '.$textColor.';"'; ?>></i>
                            <?= htmlspecialchars($tp['name']) ?>
                        </span>
                        <span class="badge rounded-pill" style="<?= $badgeBg ?> font-weight: 700; padding: 6px 12px; border: 1px solid rgba(255,255,255,0.2);"><?= $tp['sold'] ?> sold</span>
                    </div>
                </li>
                <?php 
                        $rank++;
                    endwhile; 
                else: 
                ?>
                    <li class="list-group-item bg-transparent px-0 border-0 text-muted">No products sold in this period.</li>
                <?php endif; ?>
            </ul>
        </div>
    </div>
</div>

<?php
// Fetch records for the table
$table_sql = "SELECT o.id as order_id, o.order_number, o.status, o.created_at, o.shipping_name, o.shipping_phone, o.guest_email, o.shipping_city, o.shipping_address, o.payment_method, u.email as user_email, p.name as product_name, oi.color, oi.size, oi.quantity, oi.price, (oi.quantity * oi.price) as subtotal 
FROM order_items oi 
JOIN orders o ON oi.order_id = o.id 
JOIN products p ON oi.product_id = p.id 
LEFT JOIN users u ON o.user_id = u.id 
WHERE DATE(o.created_at) BETWEEN '$start_date' AND '$end_date' AND o.deleted_at IS NULL";

// We allow seeing Cancelled if explicitly filtered, otherwise hide Cancelled by default
if (!empty($status_filter)) {
    $table_sql .= " AND o.status = '$status_filter'";
} else {
    $table_sql .= " AND o.status != 'Cancelled'";
}
$table_sql .= " ORDER BY o.created_at DESC";

$orders_q = mysqli_query($conn, $table_sql);
$grand_total = 0;
?>
<div class="row mt-4">
    <div class="col-12">
        <div class="admin-card p-0 overflow-hidden report-table-card" id="pdf-table-export">
            <div style="display:none;" id="pdf-header" class="mb-4 text-center">
                <?= zora_render_logo('../uploads/logo.png', 'ZORA', 'height: 50px; width: auto; object-fit: contain; margin-bottom: 10px;', '', '', 'lg') ?>
                <h2 style="color: #0b3d6e; font-family: 'Times New Roman', Times, serif;">ZORA Sales & Orders Report</h2>
                <p style="font-family: 'Times New Roman', Times, serif;"><strong>Period:</strong> <?= date('M d, Y', strtotime($start_date)) ?> to <?= date('M d, Y', strtotime($end_date)) ?> <?= $status_filter ? ' (' . htmlspecialchars($status_filter) . ')' : '' ?></p>
                <hr style="border-top: 3px solid #2563eb;">
            </div>

            <?php $report_row_total = $orders_q ? mysqli_num_rows($orders_q) : 0; ?>
            <div class="report-table-toolbar d-flex flex-wrap justify-content-between align-items-center gap-3 p-3 px-4" id="table-title" data-html2canvas-ignore="true">
                <div class="d-flex flex-wrap align-items-center gap-2">
                    <span class="report-toolbar-icon">
                        <i class="fas fa-receipt"></i>
                    </span>
                    <div>
                        <div class="d-flex align-items-center gap-2">
                            <h5 class="mb-0 fw-bold report-toolbar-title">Order Records</h5>
                            <span class="badge rounded-pill report-count-pill" id="reportVisibleCount">
                                <?= number_format($report_row_total) ?> <?= $report_row_total === 1 ? 'item' : 'items' ?>
                            </span>
                        </div>
                        <small class="text-muted">
                            <?= date('M d, Y', strtotime($start_date)) ?> – <?= date('M d, Y', strtotime($end_date)) ?>
                            <?= $status_filter ? ' · ' . htmlspecialchars($status_filter) : ' · All Valid Orders' ?>
                        </small>
                    </div>
                </div>
                <div class="report-search-wrap">
                    <div class="position-relative">
                        <span class="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style="pointer-events: none;">
                            <i class="fas fa-search"></i>
                        </span>
                        <input type="text" id="reportSearchInput" class="form-control order-search-input" placeholder="Search customer, product, track code..." autocomplete="off">
                    </div>
                </div>
            </div>

            <div class="table-responsive report-table-wrapper border-0">
                <table class="table zora-report-table align-middle mb-0" id="reportDataTable">
                    <thead>
                        <tr>
                            <th style="width: 56px;">No</th>
                            <th>Customer</th>
                            <th>Contact</th>
                            <th>Payment</th>
                            <th>Product</th>
                            <th>Track Code</th>
                            <th>Status</th>
                            <th>Date</th>
                            <th class="text-center">Qty</th>
                            <th class="text-end">Price (RFW)</th>
                            <th class="text-end pe-4">Total (RFW)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if ($orders_q && $report_row_total > 0): ?>
                            <?php $row_count = 1; while($row = mysqli_fetch_assoc($orders_q)): 
                                $grand_total += $row['subtotal'];
                                $tracking_code = !empty($row['order_number']) ? $row['order_number'] : ('#' . $row['order_id']);
                                $cust_name = trim($row['shipping_name'] ?: 'Guest');
                                $cust_email = !empty($row['guest_email']) ? $row['guest_email'] : (!empty($row['user_email']) ? $row['user_email'] : '');
                                $initials = strtoupper(substr($cust_name, 0, 1));
                                $pay_method = trim($row['payment_method'] ?: 'N/A');
                                $pay_lower = strtolower($pay_method);
                                $pay_class = 'pay-pill-default';
                                $pay_icon = 'fa-wallet';
                                if (strpos($pay_lower, 'momo') !== false || strpos($pay_lower, 'mtn') !== false || strpos($pay_lower, 'airtel') !== false || strpos($pay_lower, 'mobile') !== false) {
                                    $pay_class = 'pay-pill-momo';
                                    $pay_icon = 'fa-mobile-alt';
                                } elseif (strpos($pay_lower, 'card') !== false || strpos($pay_lower, 'visa') !== false || strpos($pay_lower, 'bank') !== false || strpos($pay_lower, 'stripe') !== false) {
                                    $pay_class = 'pay-pill-card';
                                    $pay_icon = 'fa-credit-card';
                                } elseif (strpos($pay_lower, 'cash') !== false || strpos($pay_lower, 'delivery') !== false || strpos($pay_lower, 'cod') !== false) {
                                    $pay_class = 'pay-pill-cash';
                                    $pay_icon = 'fa-money-bill-wave';
                                }

                                $st_class = 'status-pill-neutral';
                                if ($row['status'] === 'Delivered') $st_class = 'status-pill-success';
                                elseif ($row['status'] === 'Shipped') $st_class = 'status-pill-info';
                                elseif (in_array($row['status'], ['Processing', 'Delivery Requested'])) $st_class = 'status-pill-warning';
                                elseif (in_array($row['status'], ['Cancelled', 'Auto-Cancelled', 'Declined', 'Failed'])) $st_class = 'status-pill-danger';

                                $search_blob = strtolower($cust_name . ' ' . $cust_email . ' ' . ($row['shipping_phone'] ?? '') . ' ' . $pay_method . ' ' . $row['product_name'] . ' ' . $tracking_code . ' ' . $row['status']);
                            ?>
                            <tr class="report-data-row" data-search="<?= htmlspecialchars($search_blob, ENT_QUOTES, 'UTF-8') ?>" data-subtotal="<?= (float)$row['subtotal'] ?>">
                                <td data-label="No" class="text-muted fw-semibold font-monospace"><?= str_pad($row_count++, 2, '0', STR_PAD_LEFT) ?></td>
                                <td data-label="Customer">
                                    <div class="d-flex align-items-center gap-2">
                                        <div class="report-avatar pdf-hide"><?= htmlspecialchars($initials) ?></div>
                                        <div class="min-w-0">
                                            <div class="fw-semibold report-cell-strong text-truncate" style="max-width: 190px;"><?= htmlspecialchars($cust_name) ?></div>
                                            <?php if ($cust_email): ?>
                                                <small class="text-muted d-block text-truncate" style="font-size: 0.78rem; max-width: 190px;"><?= htmlspecialchars($cust_email) ?></small>
                                            <?php endif; ?>
                                        </div>
                                    </div>
                                </td>
                                <td data-label="Contact" style="white-space: nowrap; font-size: 0.85rem;">
                                    <?php if (!empty($row['shipping_phone'])): ?>
                                        <span class="report-phone"><i class="fas fa-phone-alt me-1 text-muted pdf-hide" style="font-size: 0.72rem;"></i><?= htmlspecialchars($row['shipping_phone']) ?></span>
                                    <?php else: ?>
                                        <span class="text-muted">-</span>
                                    <?php endif; ?>
                                </td>
                                <td data-label="Payment">
                                    <span class="zora-pay-pill <?= $pay_class ?>">
                                        <i class="fas <?= $pay_icon ?> pdf-hide"></i>
                                        <span><?= htmlspecialchars($pay_method) ?></span>
                                    </span>
                                </td>
                                <td data-label="Product" class="report-product-cell">
                                    <div class="fw-medium report-cell-strong"><?= htmlspecialchars($row['product_name']) ?></div>
                                    <?php if (!empty($row['color']) || !empty($row['size'])): ?>
                                        <div class="d-flex flex-wrap gap-1 mt-1">
                                            <?php if (!empty($row['color'])): ?>
                                                <span class="report-variant-chip">Color: <?= htmlspecialchars($row['color']) ?></span>
                                            <?php endif; ?>
                                            <?php if (!empty($row['size'])): ?>
                                                <span class="report-variant-chip">Size: <?= htmlspecialchars($row['size']) ?></span>
                                            <?php endif; ?>
                                        </div>
                                    <?php endif; ?>
                                </td>
                                <td data-label="Track Code" style="white-space: nowrap;">
                                    <span class="report-track-chip font-monospace">
                                        <?= htmlspecialchars($tracking_code) ?>
                                    </span>
                                </td>
                                <td data-label="Status">
                                    <span class="zora-status-pill <?= $st_class ?>">
                                        <span class="status-dot pdf-hide"></span>
                                        <span><?= htmlspecialchars($row['status']) ?></span>
                                    </span>
                                </td>
                                <td data-label="Date" style="white-space: nowrap;">
                                    <div class="report-date-main"><?= date('M d, Y', strtotime($row['created_at'])) ?></div>
                                    <small class="text-muted report-date-time"><?= date('H:i', strtotime($row['created_at'])) ?></small>
                                </td>
                                <td data-label="Qty" class="text-center">
                                    <span class="report-qty-pill"><?= (int)$row['quantity'] ?></span>
                                </td>
                                <td data-label="Price (RFW)" class="text-end tabular-nums text-muted" style="white-space: nowrap;">
                                    <?= number_format($row['price']) ?>
                                </td>
                                <td data-label="Total (RFW)" class="text-end pe-4 fw-bold tabular-nums report-row-total" style="white-space: nowrap;">
                                    <?= number_format($row['subtotal']) ?> RFW
                                </td>
                            </tr>
                            <?php endwhile; ?>
                            <tr id="reportNoSearchMatchRow" class="d-none">
                                <td colspan="11" class="text-center py-5 text-muted">
                                    <i class="fas fa-search fa-2x mb-2 opacity-50 d-block"></i>
                                    <div class="fw-semibold">No matching records found</div>
                                    <small>Try clearing or adjusting your search query.</small>
                                </td>
                            </tr>
                            <tr class="report-grand-total-row" id="reportGrandTotalRow">
                                <td colspan="10" class="text-end fw-bold">Grand Total:</td>
                                <td class="text-end pe-4 fw-bold tabular-nums report-grand-total-amount" id="reportGrandTotalVal" data-full-total="<?= number_format($grand_total) ?> RFW" style="white-space: nowrap;">
                                    <?= number_format($grand_total) ?> RFW
                                </td>
                            </tr>
                        <?php else: ?>
                            <tr>
                                <td colspan="11" class="text-center text-muted py-5">
                                    <i class="fas fa-inbox fa-3x mb-3 opacity-50 d-block"></i>
                                    <div class="fw-semibold">No records found for this period</div>
                                    <small>Try expanding the date range or selecting a different order status.</small>
                                </td>
                            </tr>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</div>

</div> <!-- End pdf-content -->

<style>
.report-table-card {
    border-radius: 16px !important;
    border: 1px solid var(--border) !important;
    box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04) !important;
}
.report-table-toolbar {
    background: var(--card);
    border-bottom: 1px solid var(--border);
}
.report-toolbar-icon {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(37, 99, 235, 0.1);
    color: var(--primary);
    font-size: 1rem;
    flex-shrink: 0;
}
.report-toolbar-title {
    color: var(--text);
    font-size: 1.02rem;
}
.report-count-pill {
    background: var(--bg3);
    color: var(--text2);
    border: 1px solid var(--border);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.3rem 0.65rem;
}
.report-search-wrap {
    min-width: 260px;
    flex: 0 1 320px;
}
.zora-report-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
}
.zora-report-table thead th {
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
.zora-report-table tbody td {
    padding: 0.9rem 0.9rem;
    border-bottom: 1px solid var(--border);
    color: var(--text2);
    font-size: 0.88rem;
    background: var(--card);
    transition: background-color 0.15s ease;
}
.zora-report-table tbody tr.report-data-row:hover td {
    background: var(--bg2);
}
.report-cell-strong {
    color: var(--text);
}
.report-avatar {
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
.report-variant-chip {
    display: inline-block;
    font-size: 0.72rem;
    font-weight: 600;
    padding: 1px 7px;
    border-radius: 6px;
    background: var(--bg3);
    color: var(--text3);
    border: 1px solid var(--border);
}
.report-track-chip {
    display: inline-block;
    font-size: 0.8rem;
    font-weight: 600;
    padding: 4px 9px;
    border-radius: 8px;
    background: var(--bg2);
    color: var(--text);
    border: 1px solid var(--border);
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
.status-pill-info { background: rgba(14, 165, 233, 0.14); color: #0284c7; border: 1px solid rgba(14, 165, 233, 0.28); }
.status-pill-warning { background: rgba(245, 158, 11, 0.14); color: #b45309; border: 1px solid rgba(245, 158, 11, 0.28); }
.status-pill-danger { background: rgba(239, 68, 68, 0.14); color: #dc2626; border: 1px solid rgba(239, 68, 68, 0.28); }
.status-pill-neutral { background: var(--bg3); color: var(--text2); border: 1px solid var(--border); }

[data-theme="dark"] .pay-pill-momo { color: #fbbf24; }
[data-theme="dark"] .pay-pill-card { color: #a5b4fc; }
[data-theme="dark"] .pay-pill-cash { color: #34d399; }
[data-theme="dark"] .status-pill-success { color: #34d399; }
[data-theme="dark"] .status-pill-info { color: #38bdf8; }
[data-theme="dark"] .status-pill-warning { color: #fbbf24; }
[data-theme="dark"] .status-pill-danger { color: #f87171; }

.report-date-main {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--text);
}
.report-date-time {
    font-size: 0.74rem;
}
.report-qty-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 28px;
    height: 26px;
    padding: 0 8px;
    border-radius: 8px;
    font-weight: 700;
    font-size: 0.82rem;
    background: var(--bg3);
    color: var(--text);
    border: 1px solid var(--border);
}
.tabular-nums {
    font-variant-numeric: tabular-nums;
}
.report-row-total {
    color: var(--primary);
}
.report-grand-total-row td {
    background: var(--bg3) !important;
    border-top: 2px solid var(--border) !important;
    border-bottom: none !important;
    padding: 1rem 0.9rem !important;
    font-size: 1rem;
    color: var(--text);
}
.report-grand-total-amount {
    color: #059669 !important;
    font-size: 1.12rem !important;
}
[data-theme="dark"] .report-grand-total-amount {
    color: #34d399 !important;
}

@media (max-width: 991px) {
    .report-search-wrap {
        width: 100%;
        flex: 1 1 100%;
    }
    #pdf-table-export:not(.pdf-export-mode) .report-table-wrapper {
        padding: 0.75rem;
        background: transparent;
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table,
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table tbody {
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: 100%;
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table thead {
        display: none;
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table tbody tr {
        display: flex;
        flex-direction: column;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 12px 14px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table tbody td {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 6px 0 !important;
        border: none !important;
        background: transparent !important;
        text-align: right !important;
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table tbody td::before {
        content: attr(data-label);
        font-weight: 700;
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text3);
        text-align: left;
        flex-shrink: 0;
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table tbody td[data-label="No"] {
        display: none;
    }
    #pdf-table-export:not(.pdf-export-mode) .zora-report-table tbody td[colspan]::before {
        display: none;
    }
    #pdf-table-export:not(.pdf-export-mode) .report-grand-total-row td:first-child {
        display: none !important;
    }
    #pdf-table-export:not(.pdf-export-mode) .report-grand-total-row td:last-child::before {
        content: "Grand Total";
    }
}

#pdf-table-export {
    border-right: 1px solid var(--border) !important;
}
.pdf-export-mode {
    background: #ffffff !important;
    padding: 8px 14px 8px 8px !important;
    border: 1px solid #d1d5db !important;
    border-right: 1.5px solid #d1d5db !important;
    overflow: visible !important;
    box-sizing: border-box !important;
}
.pdf-export-mode .report-table-toolbar,
.pdf-export-mode .pdf-hide {
    display: none !important;
}
.pdf-export-mode .table-responsive {
    overflow: visible !important;
}
.pdf-export-mode table {
    font-family: 'Segoe UI', Arial, sans-serif !important;
    border-collapse: collapse !important;
    width: 100% !important;
    table-layout: auto !important;
    margin: 0 !important;
}
.pdf-export-mode th, .pdf-export-mode td {
    font-family: 'Segoe UI', Arial, sans-serif !important;
    font-size: 8pt !important;
    padding: 5px 6px !important;
    border: 1px solid #d1d5db !important;
    vertical-align: middle !important;
    background: #ffffff !important;
    color: #111827 !important;
}
.pdf-export-mode th:last-child, .pdf-export-mode td:last-child {
    border-right: 1px solid #d1d5db !important;
}
.pdf-export-mode th {
    background-color: #1e3a8a !important;
    color: white !important;
    font-weight: 700 !important;
    white-space: nowrap !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
}
.pdf-export-mode .badge,
.pdf-export-mode .zora-pay-pill,
.pdf-export-mode .zora-status-pill,
.pdf-export-mode .report-track-chip,
.pdf-export-mode .report-variant-chip,
.pdf-export-mode .report-qty-pill {
    border: 1px solid #d1d5db !important;
    font-size: 7.5pt !important;
    padding: 2px 5px !important;
    color: #111827 !important;
    background: #f3f4f6 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    display: inline-block !important;
}
.pdf-export-mode .report-grand-total-row td {
    background: #f3f4f6 !important;
    color: #1e3a8a !important;
    font-size: 9pt !important;
}
.pdf-export-mode .text-primary,
.pdf-export-mode .report-row-total {
    color: #1e3a8a !important;
}
.pdf-export-mode td small {
    font-size: 7pt !important;
    display: block !important;
    white-space: normal !important;
}
</style>
<script>
<?php if (!empty($sales_data)): ?>
const options = {
    series: [{
        name: 'Daily Revenue (RFW)',
        data: <?= json_encode($sales_data) ?>
    }],
    chart: {
        type: 'area',
        height: 235,
        fontFamily: "'DM Sans', sans-serif",
        toolbar: { show: false },
        animations: {
            enabled: false
        }
    },
    colors: ['#012a5e'],
    fill: {
        type: 'gradient',
        gradient: {
            shadeIntensity: 1,
            opacityFrom: 0.7,
            opacityTo: 0.1,
            stops: [0, 90, 100]
        }
    },
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 3 },
    xaxis: {
        categories: <?= json_encode($labels) ?>,
        tooltip: { enabled: false }
    },
    yaxis: {
        labels: {
            formatter: function (value) {
                return value.toLocaleString() + ' RFW';
            }
        }
    },
    tooltip: {
        y: {
            formatter: function(value) {
                return value.toLocaleString() + ' RFW';
            }
        }
    }
};

const chart = new ApexCharts(document.querySelector("#reportChart"), options);
chart.render();
<?php endif; ?>

function exportPDF() {
    const element = document.getElementById('pdf-table-export');
    const header = document.getElementById('pdf-header');
    const title = document.getElementById('table-title');
    
    // Temporarily show the header for the PDF
    if (header) header.style.display = 'block';
    if (title) title.classList.add('d-none');
    
    element.classList.add('pdf-export-mode');
    
    const opt = {
      margin:       [10, 10, 10, 10],
      filename:     'Sales_Report_<?= $start_date ?>_to_<?= $end_date ?>.pdf',
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' },
      pagebreak:    { mode: ['css', 'legacy'], avoid: ['tr', '.report-data-row'] }
    };

    html2pdf().set(opt).from(element).save().then(() => {
        // Hide the header again
        if (header) header.style.display = 'none';
        if (title) title.classList.remove('d-none');
        element.classList.remove('pdf-export-mode');
    });
}

document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('reportSearchInput');
    const rows = Array.from(document.querySelectorAll('#reportDataTable tbody tr.report-data-row'));
    const countBadge = document.getElementById('reportVisibleCount');
    const noMatchRow = document.getElementById('reportNoSearchMatchRow');
    const grandTotalRow = document.getElementById('reportGrandTotalRow');
    const grandTotalVal = document.getElementById('reportGrandTotalVal');

    if (!searchInput || !rows.length) return;

    searchInput.addEventListener('input', function() {
        const q = this.value.trim().toLowerCase();
        let visible = 0;
        let filteredTotal = 0;

        rows.forEach(function(row) {
            const haystack = row.getAttribute('data-search') || '';
            const show = !q || haystack.includes(q);
            row.classList.toggle('d-none', !show);
            if (show) {
                visible++;
                filteredTotal += parseFloat(row.getAttribute('data-subtotal') || '0') || 0;
            }
        });

        if (countBadge) {
            countBadge.textContent = visible.toLocaleString() + (visible === 1 ? ' item' : ' items');
        }
        if (noMatchRow) {
            noMatchRow.classList.toggle('d-none', visible > 0);
        }
        if (grandTotalRow) {
            grandTotalRow.classList.toggle('d-none', visible === 0);
        }
        if (grandTotalVal) {
            grandTotalVal.textContent = q
                ? Math.round(filteredTotal).toLocaleString() + ' RFW'
                : (grandTotalVal.getAttribute('data-full-total') || Math.round(filteredTotal).toLocaleString() + ' RFW');
        }
    });
});
</script>

<?php require_once 'includes/footer.php'; ?>
