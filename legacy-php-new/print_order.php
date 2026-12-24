<?php
require_once __DIR__ . '/core/config.php';

// Authentication Check
$user_id = $_SESSION['user_id'] ?? null;
$is_admin = isset($_SESSION['role']) && in_array($_SESSION['role'], ['admin', 'store_manager'], true);

$order_id = 0;
if (!empty($_GET['code']) && is_string($_GET['code'])) {
    $decoded_order_id = decode_id($_GET['code']);
    if ($decoded_order_id !== null) {
        $order_id = (int)$decoded_order_id;
    }
}
if ($order_id <= 0 && isset($_GET['id'])) {
    $order_id = (int)$_GET['id'];
}
$is_history_mode = isset($_GET['history']) && $_GET['history'] == '1';
$is_active_mode = isset($_GET['active']) && $_GET['active'] == '1';

// Allow guest to print their own last order if they just purchased
$is_guest_allowed = false;
if (!$user_id && $order_id > 0 && isset($_SESSION['last_order_id']) && $_SESSION['last_order_id'] == $order_id) {
    $is_guest_allowed = true;
}

if (!$user_id && !$is_guest_allowed) {
    header("Location: index.php?error=" . urlencode("Please login to view and print your order report."));
    exit;
}

// Fetch user profile info
$user_profile = null;
if ($user_id) {
    $u_res = mysqli_query($conn, "SELECT first_name, last_name, email, phone FROM users WHERE id = " . (int)$user_id);
    if ($u_res && mysqli_num_rows($u_res) > 0) {
        $user_profile = mysqli_fetch_assoc($u_res);
    }
}

// Helper for status badge class
function getStatusBadgeStyle($status) {
    $status = strtolower(trim($status));
    switch ($status) {
        case 'delivered':
            return ['bg' => '#dcfce7', 'color' => '#15803d', 'border' => '#86efac'];
        case 'shipped':
            return ['bg' => '#e0f2fe', 'color' => '#0369a1', 'border' => '#7dd3fc'];
        case 'processing':
        case 'delivery requested':
            return ['bg' => '#fef3c7', 'color' => '#b45309', 'border' => '#fde68a'];
        case 'cancelled':
        case 'auto-cancelled':
        case 'declined':
        case 'failed':
            return ['bg' => '#fee2e2', 'color' => '#b91c1c', 'border' => '#fca5a5'];
        case 'pending':
        default:
            return ['bg' => '#fef9c3', 'color' => '#854d0e', 'border' => '#fef08a'];
    }
}

// -------------------------------------------------------------
// MODE 1: Full Order History / Statement Report (Table format)
// -------------------------------------------------------------
if ($is_history_mode || $is_active_mode):
    $page_heading = $is_history_mode ? "CUSTOMER ORDER HISTORY REPORT" : "CUSTOMER ACTIVE ORDERS REPORT";
    $status_condition = $is_history_mode 
        ? "o.status IN ('Delivered', 'Cancelled', 'Auto-Cancelled', 'Declined')" 
        : "o.status NOT IN ('Delivered', 'Cancelled', 'Auto-Cancelled', 'Declined')";

    $hist_query = "
        SELECT o.*, 
               p.name AS province_name, 
               d.name AS district_name, 
               s.name AS sector_name, 
               c.name AS cell_name, 
               v.name AS village_name
        FROM orders o
        LEFT JOIN rwanda_locations p ON o.shipping_province = p.id
        LEFT JOIN rwanda_locations d ON o.shipping_district = d.id
        LEFT JOIN rwanda_locations s ON o.shipping_sector = s.id
        LEFT JOIN rwanda_locations c ON o.shipping_cell = c.id
        LEFT JOIN rwanda_locations v ON o.shipping_village = v.id
        WHERE o.user_id = '" . (int)$user_id . "' AND o.status != 'cart' AND $status_condition
        ORDER BY o.created_at DESC
    ";
    $hist_res = mysqli_query($conn, $hist_query);
    $orders_list = [];
    $all_order_ids = [];
    if ($hist_res) {
        while ($o = mysqli_fetch_assoc($hist_res)) {
            $orders_list[] = $o;
            $all_order_ids[] = (int)$o['id'];
        }
    }

    // Fetch items for these orders
    $orders_items_map = [];
    if (!empty($all_order_ids)) {
        $ids_str = implode(',', $all_order_ids);
        $items_q = mysqli_query($conn, "
            SELECT oi.*, p.name AS product_name 
            FROM order_items oi 
            JOIN products p ON oi.product_id = p.id 
            WHERE oi.order_id IN ($ids_str)
        ");
        if ($items_q) {
            while ($it = mysqli_fetch_assoc($items_q)) {
                $orders_items_map[$it['order_id']][] = $it;
            }
        }
    }
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= htmlspecialchars($page_heading) ?> - Zora Online Shopping</title>
    <?= zora_render_favicons('', 'panel') ?>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
            background-color: #f1f5f9;
            color: #0f172a;
            margin: 0;
            padding: 20px;
            font-size: 13px;
            line-height: 1.45;
        }
        .action-bar {
            max-width: 1050px;
            margin: 0 auto 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #ffffff;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.06);
            border: 1px solid #e2e8f0;
        }
        .btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 16px;
            font-size: 13px;
            font-weight: 600;
            border-radius: 6px;
            cursor: pointer;
            text-decoration: none;
            border: 1px solid transparent;
            transition: all 0.15s ease;
        }
        .btn-primary { background: #1e3a8a; color: #fff; }
        .btn-primary:hover { background: #1e40af; }
        .btn-outline { background: #fff; color: #475569; border-color: #cbd5e1; }
        .btn-outline:hover { background: #f8fafc; color: #0f172a; }
        
        .report-page {
            max-width: 1050px;
            margin: 0 auto;
            background: #ffffff;
            padding: 36px 40px;
            border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.06);
            border: 1px solid #e2e8f0;
        }
        .report-header {
            text-align: center;
            padding-bottom: 18px;
            border-bottom: 3px solid #1e3a8a;
            margin-bottom: 22px;
        }
        .report-logo {
            max-height: 48px;
            margin-bottom: 8px;
        }
        .company-name {
            font-size: 20px;
            font-weight: 800;
            color: #1e3a8a;
            letter-spacing: 0.5px;
            margin: 0 0 4px;
        }
        .report-title {
            font-size: 15px;
            font-weight: 700;
            color: #334155;
            margin: 0 0 6px;
            text-transform: uppercase;
        }
        .report-subtitle {
            font-size: 12px;
            color: #64748b;
            margin: 0;
        }
        .client-info-box {
            display: flex;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 16px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 12px 18px;
            margin-bottom: 20px;
        }
        .client-info-item {
            font-size: 12.5px;
        }
        .client-info-item strong {
            color: #1e3a8a;
        }

        /* Report Table Styled Exactly like Admin Report */
        table.report-table {
            width: 100%;
            border-collapse: collapse;
            font-family: 'Segoe UI', Arial, sans-serif;
            font-size: 12px;
            margin-bottom: 20px;
        }
        table.report-table th, table.report-table td {
            border: 1px solid #d1d5db;
            padding: 8px 10px;
            text-align: left;
            vertical-align: middle;
        }
        table.report-table th {
            background-color: #1e3a8a !important;
            color: #ffffff !important;
            font-weight: 700;
            font-size: 12px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        table.report-table td {
            color: #111827;
        }
        table.report-table tbody tr:nth-child(even) {
            background-color: #f9fafb;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .tracking-code {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-weight: 700;
            color: #1e3a8a;
            white-space: nowrap;
        }
        .badge-status {
            display: inline-block;
            padding: 3px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 700;
            text-transform: capitalize;
            white-space: nowrap;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .total-row td {
            background-color: #f3f4f6 !important;
            font-weight: 700;
            font-size: 13px;
            color: #1e3a8a;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .total-amount {
            color: #1e3a8a;
            font-weight: 800;
            font-size: 14px;
            white-space: nowrap;
        }
        .report-footer {
            margin-top: 25px;
            padding-top: 15px;
            border-top: 1px dashed #cbd5e1;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 11.5px;
            color: #64748b;
        }

        @media print {
            body {
                background: #ffffff !important;
                padding: 0 !important;
                font-size: 11px !important;
            }
            .action-bar { display: none !important; }
            .report-page {
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
                max-width: 100% !important;
            }
            table.report-table th {
                background-color: #1e3a8a !important;
                color: #ffffff !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .total-row td {
                background-color: #f3f4f6 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            @page {
                size: A4 landscape;
                margin: 12mm 10mm;
            }
        }
    </style>
</head>
<body>
    <div class="action-bar no-print">
        <div>
            <?php if ($is_admin): ?>
                <a href="admin/payments.php" class="btn btn-outline"><i class="fas fa-arrow-left"></i> Back to Payments</a>
            <?php else: ?>
                <a href="user_panel.php" class="btn btn-outline"><i class="fas fa-arrow-left"></i> Back to My Account</a>
            <?php endif; ?>
        </div>
        <div style="display: flex; gap: 8px;">
            <button onclick="window.print()" class="btn btn-primary"><i class="fas fa-print"></i> Print Report / Save PDF</button>
            <button onclick="window.close()" class="btn btn-outline"><i class="fas fa-times"></i> Close</button>
        </div>
    </div>

    <div class="report-page">
        <div class="report-header">
            <?= zora_render_logo('uploads/logo.png', 'Zora Logo', '', 'report-logo', 'onerror="this.style.display=\'none\'"', 'md') ?>
            <h1 class="company-name">ZORA ONLINE SHOPPING</h1>
            <h2 class="report-title"><?= htmlspecialchars($page_heading) ?></h2>
            <p class="report-subtitle">Official Statement of Customer Order Records &bull; Kigali, Rwanda</p>
        </div>

        <div class="client-info-box">
            <div class="client-info-item">
                <strong>Customer:</strong> <?= htmlspecialchars(($user_profile['first_name'] ?? '') . ' ' . ($user_profile['last_name'] ?? '')) ?>
            </div>
            <div class="client-info-item">
                <strong>Email:</strong> <?= htmlspecialchars($user_profile['email'] ?? 'N/A') ?>
            </div>
            <div class="client-info-item">
                <strong>Total Orders:</strong> <?= count($orders_list) ?>
            </div>
            <div class="client-info-item">
                <strong>Report Generated:</strong> <?= date('M d, Y h:i A') ?>
            </div>
        </div>

        <table class="report-table">
            <thead>
                <tr>
                    <th style="width: 35px; text-align: center;">No</th>
                    <th style="width: 140px;">Tracking Code</th>
                    <th style="width: 90px;">Status</th>
                    <th style="width: 125px;">Date &amp; Time</th>
                    <th>Products &amp; Descriptions</th>
                    <th style="width: 45px; text-align: center;">Qty</th>
                    <th style="width: 110px;">Payment</th>
                    <th style="width: 120px; text-align: right;">Total (RWF)</th>
                </tr>
            </thead>
            <tbody>
                <?php 
                $grand_total = 0;
                $row_index = 1;
                if (!empty($orders_list)):
                    foreach ($orders_list as $ord):
                        $grand_total += (float)$ord['total_amount'];
                        $tracking_code = !empty($ord['order_number']) ? $ord['order_number'] : ('#ORD-' . $ord['id']);
                        $items = $orders_items_map[$ord['id']] ?? [];
                        
                        $items_descriptions = [];
                        $total_qty = 0;
                        foreach ($items as $it) {
                            $total_qty += (int)$it['quantity'];
                            $desc = htmlspecialchars($it['product_name']);
                            $vars = [];
                            if (!empty($it['color'])) $vars[] = 'Color: ' . htmlspecialchars($it['color']);
                            if (!empty($it['size'])) $vars[] = 'Size: ' . htmlspecialchars($it['size']);
                            if (!empty($vars)) $desc .= ' (' . implode(', ', $vars) . ')';
                            $items_descriptions[] = $desc . ' &times; ' . $it['quantity'];
                        }
                        $items_str = !empty($items_descriptions) ? implode('<br>', $items_descriptions) : 'Order Items';

                        $badge = getStatusBadgeStyle($ord['status']);
                ?>
                <tr>
                    <td style="text-align: center;"><?= $row_index++ ?></td>
                    <td>
                        <span class="tracking-code"><?= htmlspecialchars($tracking_code) ?></span>
                        <div style="font-size: 10px; color: #64748b;">ID: #<?= (int)$ord['id'] ?></div>
                    </td>
                    <td>
                        <span class="badge-status" style="background: <?= $badge['bg'] ?>; color: <?= $badge['color'] ?>; border: 1px solid <?= $badge['border'] ?>;">
                            <?= htmlspecialchars($ord['status']) ?>
                        </span>
                    </td>
                    <td style="white-space: nowrap;"><?= date('Y-m-d H:i', strtotime($ord['created_at'])) ?></td>
                    <td style="line-height: 1.4;"><?= $items_str ?></td>
                    <td style="text-align: center; font-weight: 700;"><?= $total_qty ?: 1 ?></td>
                    <td><?= htmlspecialchars($ord['payment_method'] ?? 'N/A') ?></td>
                    <td style="text-align: right; font-weight: 700; color: #1e3a8a; white-space: nowrap;">
                        <?= number_format($ord['total_amount'], 0) ?> RWF
                    </td>
                </tr>
                <?php 
                    endforeach;
                ?>
                <tr class="total-row">
                    <td colspan="7" style="text-align: right; font-size: 13px;">GRAND TOTAL:</td>
                    <td style="text-align: right;" class="total-amount"><?= number_format($grand_total, 0) ?> RWF</td>
                </tr>
                <?php else: ?>
                <tr>
                    <td colspan="8" style="text-align: center; padding: 25px; color: #64748b;">No order records found for this view.</td>
                </tr>
                <?php endif; ?>
            </tbody>
        </table>

        <div class="report-footer">
            <div>
                <strong>Zora Online Shopping Rwanda</strong> &bull; Fast Delivery in Kigali &bull; Tel: +250 785 242 513
            </div>
            <div>
                Page 1 of 1 &bull; Document verified electronically
            </div>
        </div>
    </div>
</body>
</html>
<?php
    exit;
endif;

// -------------------------------------------------------------
// MODE 2: Individual Order Details Report & Invoice (Table format)
// -------------------------------------------------------------
$order_query = "
    SELECT o.*, 
           p.name AS province_name, 
           d.name AS district_name, 
           s.name AS sector_name, 
           c.name AS cell_name, 
           v.name AS village_name,
           u.first_name AS user_fname,
           u.last_name AS user_lname,
           u.email AS user_email,
           u.phone AS user_phone
    FROM orders o
    LEFT JOIN rwanda_locations p ON o.shipping_province = p.id
    LEFT JOIN rwanda_locations d ON o.shipping_district = d.id
    LEFT JOIN rwanda_locations s ON o.shipping_sector = s.id
    LEFT JOIN rwanda_locations c ON o.shipping_cell = c.id
    LEFT JOIN rwanda_locations v ON o.shipping_village = v.id
    LEFT JOIN users u ON o.user_id = u.id
    WHERE o.id = $order_id
";
$order_res = mysqli_query($conn, $order_query);

if (!$order_res || mysqli_num_rows($order_res) === 0) {
    header("Location: user_panel.php?error=" . urlencode("Order not found."));
    exit;
}

$order = mysqli_fetch_assoc($order_res);

// Check permission: Must belong to this user unless user is admin or guest owner
if (!$is_admin && !$is_guest_allowed && $user_id && $order['user_id'] != $user_id) {
    header("Location: user_panel.php?error=" . urlencode("Unauthorized to view this order details."));
    exit;
}

// Fetch order items
$items_res = mysqli_query($conn, "
    SELECT oi.*, COALESCE(p.name, 'Product') AS product_name 
    FROM order_items oi 
    LEFT JOIN products p ON oi.product_id = p.id 
    WHERE oi.order_id = $order_id
");
$items = [];
$items_subtotal = 0;
if ($items_res) {
    while ($it = mysqli_fetch_assoc($items_res)) {
        $items[] = $it;
        $items_subtotal += ((float)$it['price'] * (int)$it['quantity']);
    }
}

// Location formatting
$location_str = '';
if (!empty($order['province_name'])) {
    $parts = array_filter([$order['village_name'], $order['cell_name'], $order['sector_name'], $order['district_name'], $order['province_name']]);
    $location_str = implode(', ', $parts);
} else {
    $parts = array_filter([$order['shipping_address'], $order['shipping_city'], $order['shipping_state']], function($val) {
        return !empty($val) && $val !== 'N/A';
    });
    $location_str = implode(', ', $parts);
}
if (empty($location_str)) $location_str = 'Kigali, Rwanda';

$shipping_fee = max(0, (float)$order['total_amount'] - $items_subtotal);
$tracking_code = !empty($order['order_number']) ? $order['order_number'] : ('#ORD-' . $order['id']);
$badge = getStatusBadgeStyle($order['status']);

$customer_display_name = trim($order['shipping_name'] ?? '');
if (empty($customer_display_name)) {
    $customer_display_name = trim(($order['user_fname'] ?? '') . ' ' . ($order['user_lname'] ?? ''));
}
if (empty($customer_display_name)) $customer_display_name = 'Valued Customer';

$customer_email = $order['guest_email'] ?: ($order['user_email'] ?: ($user_profile['email'] ?? 'N/A'));
$customer_phone = $order['shipping_phone'] ?: ($order['user_phone'] ?: 'N/A');
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Order Details - <?= htmlspecialchars($tracking_code) ?> - Zora Online Shopping</title>
    <?= zora_render_favicons('', 'panel') ?>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
            background-color: #f1f5f9;
            color: #0f172a;
            margin: 0;
            padding: 24px 20px;
            font-size: 13.5px;
            line-height: 1.5;
        }
        .action-bar {
            max-width: 900px;
            margin: 0 auto 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #ffffff;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.06);
            border: 1px solid #e2e8f0;
        }
        .btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 16px;
            font-size: 13px;
            font-weight: 600;
            border-radius: 6px;
            cursor: pointer;
            text-decoration: none;
            border: 1px solid transparent;
            transition: all 0.15s ease;
        }
        .btn-primary { background: #1e3a8a; color: #fff; }
        .btn-primary:hover { background: #1e40af; }
        .btn-outline { background: #fff; color: #475569; border-color: #cbd5e1; }
        .btn-outline:hover { background: #f8fafc; color: #0f172a; }
        
        .report-page {
            max-width: 900px;
            margin: 0 auto;
            background: #ffffff;
            padding: 40px 48px;
            border-radius: 8px;
            box-shadow: 0 4px 24px rgba(0,0,0,0.06);
            border: 1px solid #e2e8f0;
        }
        .report-header {
            text-align: center;
            padding-bottom: 16px;
            border-bottom: 3px solid #1e3a8a;
            margin-bottom: 24px;
        }
        .report-logo {
            max-height: 52px;
            margin-bottom: 8px;
        }
        .company-name {
            font-size: 22px;
            font-weight: 800;
            color: #1e3a8a;
            letter-spacing: 0.5px;
            margin: 0 0 4px;
        }
        .report-title {
            font-size: 15px;
            font-weight: 700;
            color: #334155;
            margin: 0 0 6px;
            text-transform: uppercase;
        }
        .report-subtitle {
            font-size: 12.5px;
            color: #64748b;
            margin: 0;
        }
        
        /* Two Column Info Grid */
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 24px;
        }
        .info-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 14px 18px;
        }
        .info-card-title {
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            color: #1e3a8a;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 6px;
            margin: 0 0 10px;
            display: flex;
            align-items: center;
            gap: 6px;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 6px;
            font-size: 12.5px;
        }
        .info-row:last-child { margin-bottom: 0; }
        .info-label { color: #64748b; }
        .info-value { font-weight: 600; color: #0f172a; text-align: right; }

        .tracking-code-pill {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-weight: 800;
            font-size: 14px;
            color: #1e3a8a;
            background: #e0e7ff;
            padding: 3px 10px;
            border-radius: 4px;
            border: 1px solid #c7d2fe;
            display: inline-block;
        }
        .badge-status {
            display: inline-block;
            padding: 3px 9px;
            border-radius: 4px;
            font-size: 11.5px;
            font-weight: 700;
            text-transform: capitalize;
            white-space: nowrap;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }

        /* Order Details Table (Matching Admin Report) */
        table.report-table {
            width: 100%;
            border-collapse: collapse;
            font-family: 'Segoe UI', Arial, sans-serif;
            font-size: 12.5px;
            margin-bottom: 20px;
        }
        table.report-table th, table.report-table td {
            border: 1px solid #d1d5db;
            padding: 9px 12px;
            text-align: left;
            vertical-align: middle;
        }
        table.report-table th {
            background-color: #1e3a8a !important;
            color: #ffffff !important;
            font-weight: 700;
            font-size: 12.5px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        table.report-table td {
            color: #111827;
        }
        table.report-table tbody tr:nth-child(even) {
            background-color: #f9fafb;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .summary-box {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 25px;
        }
        .summary-table {
            width: 320px;
            border-collapse: collapse;
            font-size: 13px;
        }
        .summary-table td {
            padding: 6px 12px;
            border-bottom: 1px solid #e2e8f0;
        }
        .summary-table tr.grand-total-row td {
            background-color: #f1f5f9;
            border-top: 2px solid #1e3a8a;
            border-bottom: 2px solid #1e3a8a;
            font-weight: 800;
            font-size: 15px;
            color: #1e3a8a;
        }

        .report-footer {
            margin-top: 30px;
            padding-top: 18px;
            border-top: 1px dashed #cbd5e1;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 11.5px;
            color: #64748b;
        }

        @media print {
            body {
                background: #ffffff !important;
                padding: 0 !important;
                font-size: 11.5px !important;
            }
            .action-bar { display: none !important; }
            .report-page {
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
                max-width: 100% !important;
            }
            table.report-table th {
                background-color: #1e3a8a !important;
                color: #ffffff !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            .grand-total-row td {
                background-color: #f1f5f9 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }
            @page {
                size: A4 portrait;
                margin: 15mm 12mm;
            }
        }
    </style>
</head>
<body>
    <div class="action-bar no-print">
        <div>
            <?php if ($is_admin): ?>
                <a href="admin/payments.php" class="btn btn-outline"><i class="fas fa-arrow-left"></i> Back to Payments</a>
            <?php else: ?>
                <a href="user_panel.php" class="btn btn-outline"><i class="fas fa-arrow-left"></i> Back to My Account</a>
            <?php endif; ?>
        </div>
        <div style="display: flex; gap: 8px;">
            <button onclick="window.print()" class="btn btn-primary"><i class="fas fa-print"></i> Print Order Details</button>
            <button onclick="window.close()" class="btn btn-outline"><i class="fas fa-times"></i> Close</button>
        </div>
    </div>

    <div class="report-page">
        <div class="report-header">
            <?= zora_render_logo('uploads/logo.png', 'Zora Logo', '', 'report-logo', 'onerror="this.style.display=\'none\'"', 'md') ?>
            <h1 class="company-name">ZORA ONLINE SHOPPING</h1>
            <h2 class="report-title">CUSTOMER ORDER REPORT &amp; INVOICE</h2>
            <p class="report-subtitle">Official Order Statement &bull; Kigali, Rwanda</p>
        </div>

        <div class="info-grid">
            <!-- Left Info Card -->
            <div class="info-card">
                <div class="info-card-title"><i class="fas fa-receipt"></i> Order Identification</div>
                <div class="info-row">
                    <span class="info-label">Tracking Code:</span>
                    <span class="info-value"><span class="tracking-code-pill"><?= htmlspecialchars($tracking_code) ?></span></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Order Date &amp; Time:</span>
                    <span class="info-value"><?= date('M d, Y h:i A', strtotime($order['created_at'])) ?></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Order Status:</span>
                    <span class="info-value">
                        <span class="badge-status" style="background: <?= $badge['bg'] ?>; color: <?= $badge['color'] ?>; border: 1px solid <?= $badge['border'] ?>;">
                            <?= htmlspecialchars($order['status']) ?>
                        </span>
                    </span>
                </div>
                <div class="info-row">
                    <span class="info-label">Payment Method:</span>
                    <span class="info-value"><?= htmlspecialchars($order['payment_method'] ?? 'Payment on Delivery') ?></span>
                </div>
            </div>

            <!-- Right Info Card -->
            <div class="info-card">
                <div class="info-card-title"><i class="fas fa-shipping-fast"></i> Customer &amp; Delivery Info</div>
                <div class="info-row">
                    <span class="info-label">Customer Name:</span>
                    <span class="info-value"><?= htmlspecialchars($customer_display_name) ?></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Phone Contact:</span>
                    <span class="info-value"><?= htmlspecialchars($customer_phone) ?></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Email:</span>
                    <span class="info-value"><?= htmlspecialchars($customer_email) ?></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Delivery Address:</span>
                    <span class="info-value"><?= htmlspecialchars($location_str) ?></span>
                </div>
            </div>
        </div>

        <!-- Order Items Table -->
        <table class="report-table">
            <thead>
                <tr>
                    <th style="width: 35px; text-align: center;">No</th>
                    <th>Product Name</th>
                    <th style="width: 80px;">Color</th>
                    <th style="width: 70px;">Size</th>
                    <th style="width: 120px; text-align: right;">Unit Price (RWF)</th>
                    <th style="width: 60px; text-align: center;">Qty</th>
                    <th style="width: 130px; text-align: right;">Subtotal (RWF)</th>
                </tr>
            </thead>
            <tbody>
                <?php 
                $item_index = 1;
                foreach ($items as $item):
                    $sub = (float)$item['price'] * (int)$item['quantity'];
                ?>
                <tr>
                    <td style="text-align: center;"><?= $item_index++ ?></td>
                    <td>
                        <strong style="color: #0f172a;"><?= htmlspecialchars($item['product_name']) ?></strong>
                    </td>
                    <td><?= htmlspecialchars($item['color'] ?: '-') ?></td>
                    <td><?= htmlspecialchars($item['size'] ?: '-') ?></td>
                    <td style="text-align: right;"><?= number_format($item['price'], 0) ?></td>
                    <td style="text-align: center; font-weight: 700;"><?= (int)$item['quantity'] ?></td>
                    <td style="text-align: right; font-weight: 700; color: #1e3a8a;">
                        <?= number_format($sub, 0) ?> RWF
                    </td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>

        <!-- Summary Totals -->
        <div class="summary-box">
            <table class="summary-table">
                <tr>
                    <td style="color: #64748b;">Items Subtotal:</td>
                    <td style="text-align: right; font-weight: 600;"><?= number_format($items_subtotal, 0) ?> RWF</td>
                </tr>
                <?php if ($shipping_fee > 0): ?>
                <tr>
                    <td style="color: #64748b;">Fee Delivery:</td>
                    <td style="text-align: right; font-weight: 600;"><?= number_format($shipping_fee, 0) ?> RWF</td>
                </tr>
                <?php endif; ?>
                <tr class="grand-total-row">
                    <td>TOTAL AMOUNT:</td>
                    <td style="text-align: right;"><?= number_format($order['total_amount'], 0) ?> RWF</td>
                </tr>
            </table>
        </div>

        <div class="report-footer">
            <div>
                <strong>Zora Online Shopping Rwanda</strong> &bull; Fast Delivery in Kigali &bull; Tel: +250 785 242 513
            </div>
            <div>
                Generated on <?= date('Y-m-d H:i') ?> &bull; Thank you for shopping with Zora!
            </div>
        </div>
    </div>
</body>
</html>
