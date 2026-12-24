<?php
require_once 'core/config.php';

$order_code = $_GET['code'] ?? '';
$order_id = (is_string($order_code) && $order_code !== '') ? (int) decode_id($order_code) : 0;

// If accessed via numeric ?id=..., redirect immediately to encrypted code
if ($order_id === 0 && isset($_GET['id'])) {
    $legacy_order_id = (int)$_GET['id'];
    if ($legacy_order_id > 0) {
        $enc_code = encode_id($legacy_order_id);
        if ($enc_code !== '') {
            header("Location: order_track?code=" . urlencode($enc_code), true, 301);
            exit;
        }
    }
}

$order_number_get = isset($_GET['order_number']) ? clean_input($conn, $_GET['order_number']) : '';

if ($order_id === 0 && !empty($order_number_get)) {
    // Check if order_number passed is actually an encrypted code
    $code_decoded = decode_id($order_number_get);
    if ($code_decoded !== null && $code_decoded > 0) {
        $order_id = (int)$code_decoded;
    } else {
        $q_get = "SELECT id FROM orders WHERE order_number = '$order_number_get'";
        $res_get = mysqli_query($conn, $q_get);
        if ($res_get && mysqli_num_rows($res_get) > 0) {
            $row_get = mysqli_fetch_assoc($res_get);
            $order_id = (int)$row_get['id'];
        }
    }
}

$is_guest_owner = false;

// Handle Search Submission
$search_error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['search_order'])) {
    $search_input = trim($_POST['order_number']);
    $search_input = clean_input($conn, $search_input);
    
    // Check if user submitted an encrypted UUID code
    $decoded_input = decode_id($search_input);
    if ($decoded_input !== null && $decoded_input > 0) {
        $q = "SELECT id, order_number, user_id FROM orders WHERE id = " . (int)$decoded_input;
    } elseif (is_numeric($search_input)) {
        $q = "SELECT id, order_number, user_id FROM orders WHERE id = " . (int)$search_input;
    } else {
        $q = "SELECT id, order_number, user_id FROM orders WHERE order_number = '$search_input'";
    }
    
    $res = mysqli_query($conn, $q);
    if ($res && mysqli_num_rows($res) > 0) {
        $row = mysqli_fetch_assoc($res);
        $order_owner_id = $row['user_id'];
        
        // Permission check: if the order belongs to a registered user, only they can track it.
        if (!empty($order_owner_id) && $order_owner_id != 0) {
            if (!isset($_SESSION['user_id']) || $_SESSION['user_id'] != $order_owner_id) {
                $search_error = __('access_denied_order');
                $order_id = 0;
            }
        }
        
        if (empty($search_error)) {
            $found_id = (int)$row['id'];
            $_SESSION['last_order_id'] = $found_id; // Authenticate them for this session
            if (!empty($row['order_number'])) {
                header("Location: order_track?order_number=" . urlencode($row['order_number']));
            } else {
                header("Location: order_track?code=" . urlencode(encode_id($found_id)));
            }
            exit;
        }
    } else {
        $search_error = __('order_not_found_short');
        $order_id = 0; // Force to show form
    }
}

if ($order_id !== 0) {
    if (isset($_SESSION['last_order_id']) && $_SESSION['last_order_id'] == $order_id) {
        $is_guest_owner = true;
    } else {
        $check_order = mysqli_query($conn, "SELECT user_id, order_number FROM orders WHERE id = $order_id");
        if ($check_order && mysqli_num_rows($check_order) > 0) {
            $ord_row = mysqli_fetch_assoc($check_order);
            if (empty($ord_row['user_id']) || $ord_row['user_id'] == 0) {
                $is_guest_owner = true;
            } elseif (!isset($_SESSION['user_id']) || $_SESSION['user_id'] != $ord_row['user_id']) {
                header("Location: ./?error=" . urlencode(__('login_to_track')));
                exit;
            }
        } else {
            $order_id = 0;
            $search_error = __('order_not_found_short');
        }
    }
}

// All redirects are done. We can safely include the header now.
require_once 'includes/header.php';
?>

<style>
    .track-hero {
        text-align: center;
        padding: 40px 15px 20px;
    }
    .track-title {
        font-weight: 800;
        font-size: 2.2rem;
        color: var(--text);
        margin-bottom: 5px;
    }
    .track-subtitle {
        color: var(--text2);
        font-size: 1rem;
    }
    .track-search-container {
        max-width: 650px;
        margin: 0 auto 40px;
        background: var(--bg2);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 15px;
    }
    .track-input {
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--bg3);
        color: var(--text);
        padding: 12px 20px;
        flex: 1;
        outline: none;
        font-size: 1rem;
    }
    .track-input::placeholder {
        color: var(--text3);
    }
    .track-btn {
        background-color: var(--accent);
        color: white;
        border: none;
        padding: 12px 30px;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
        transition: 0.3s;
    }
    .track-btn:hover {
        background-color: var(--accent2);
        transform: translateY(-2px);
    }

    .track-result-card {
        max-width: 800px;
        margin: 0 auto;
        border-radius: 16px;
        overflow: hidden;
        background: var(--bg2);
        box-shadow: 0 4px 15px rgba(0,0,0,0.05);
        border: 1px solid var(--border);
    }
    .track-result-header {
        background-color: var(--accent);
        color: white;
        padding: 25px 30px;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    .track-result-header .label {
        font-size: 0.85rem;
        opacity: 0.8;
        margin-bottom: 5px;
    }
    .track-result-header .value {
        font-size: 1.5rem;
        font-weight: 700;
    }
    
    .track-result-body {
        padding: 30px;
    }
    
    .track-details-row {
        display: flex;
        margin-bottom: 15px;
    }
    .track-details-label {
        width: 120px;
        color: var(--text2);
    }
    .track-details-value {
        font-weight: 600;
        color: var(--text);
        flex: 1;
    }
    
    .track-items-table th {
        background: var(--bg3);
        color: var(--text2);
        font-size: 0.85rem;
        text-transform: uppercase;
        padding: 10px;
        border-bottom: 1px solid var(--border);
    }
    .track-items-table td {
        padding: 15px 10px;
        vertical-align: middle;
        border-bottom: 1px solid var(--border);
        color: var(--text);
    }
    .track-items-table tr:last-child td {
        border-bottom: none;
    }
    .track-item-img {
        width: 50px;
        height: 50px;
        object-fit: cover;
        border-radius: 8px;
        border: 1px solid var(--border);
    }
    
    @media (max-width: 768px) {
        .track-title {
            font-size: 1.8rem;
        }
        .track-details-row {
            flex-direction: column;
        }
        .track-details-label {
            width: 100%;
            margin-bottom: 2px;
        }
        .track-result-header {
            flex-direction: column;
            text-align: center;
            gap: 15px;
        }
        .track-result-header .text-end {
            text-align: center !important;
        }
        
        /* Mobile Table Styles */
        .track-items-table thead {
            display: none;
        }
        .track-items-table tbody tr {
            display: block;
            border: 1px solid var(--border);
            border-radius: 8px;
            margin-bottom: 15px;
            padding: 10px;
        }
        .track-items-table tbody td {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border: none;
            padding: 8px 0;
            border-bottom: 1px dashed var(--border);
        }
        .track-items-table tbody td:last-child {
            border-bottom: none;
        }
        .track-items-table tbody td::before {
            content: attr(data-label);
            font-weight: 600;
            color: var(--text2);
            font-size: 0.85rem;
            text-transform: uppercase;
        }
        .track-items-table tbody td:first-child {
            display: block;
            text-align: left;
        }
        .track-items-table tbody td:first-child::before {
            display: none;
        }
        
        .track-items-table tfoot tr {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid var(--border);
        }
        .track-items-table tfoot tr:last-child {
            border-bottom: none;
        }
        .track-items-table tfoot td {
            display: block;
            padding: 10px 0 !important;
            border: none !important;
            text-align: right;
        }
        .track-items-table tfoot td[colspan="3"] {
            text-align: left;
        }
    }
</style>

<div class="container py-4" style="min-height: 70vh;">
    <div class="track-hero">
        <h2 class="track-title"><?= __('track_your_order') ?></h2>
        <p class="track-subtitle"><?= __('track_order_subtitle') ?></p>
    </div>

    <div class="track-search-container shadow-sm">
        <?php if ($search_error): ?>
            <div class="alert alert-danger py-2 mb-3"><i class="fas fa-exclamation-circle me-2"></i><?= htmlspecialchars($search_error) ?></div>
        <?php endif; ?>
        <form action="order_track.php" method="POST" class="d-flex flex-column flex-sm-row gap-2 w-100">
            <input type="hidden" name="search_order" value="1">
            <input type="text" name="order_number" class="track-input" placeholder="ORD-545514-825" required>
            <button type="submit" class="track-btn"><i class="fas fa-search me-2"></i> <?= __('track') ?></button>
        </form>
    </div>

    <?php
    if ($order_id !== 0) {
        $query = "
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
            WHERE o.id = $order_id " . ($is_guest_owner ? "" : "AND o.user_id = " . $_SESSION['user_id']) . "
        ";
        $result = mysqli_query($conn, $query);

        if (mysqli_num_rows($result) > 0) {
            $order = mysqli_fetch_assoc($result);
            
            // Fetch order items
            $items_query = "SELECT oi.*, p.name, p.image AS default_image, 
                            (SELECT image_path FROM product_images WHERE product_id = oi.product_id AND color_name = oi.color COLLATE utf8mb4_unicode_ci LIMIT 1) AS color_image 
                            FROM order_items oi 
                            JOIN products p ON oi.product_id = p.id 
                            WHERE oi.order_id = $order_id";
            $items_result = mysqli_query($conn, $items_query);
            
            $items = [];
            $itemsSubtotal = 0;
            while ($item = mysqli_fetch_assoc($items_result)) {
                $itemsSubtotal += $item['price'] * $item['quantity'];
                $items[] = $item;
            }
            
            $shippingOther = $order['total_amount'] - $itemsSubtotal;
            if ($shippingOther < 0) $shippingOther = 0;
            
            $status = strtolower($order['status'] ?? 'pending');
            $current_step = 0;
            if ($status === 'pending' || $status === 'awaiting payment') $current_step = 0;
            elseif ($status === 'payment confirmed') $current_step = 1;
            elseif ($status === 'processing' || $status === 'shipped') $current_step = 2;
            elseif ($status === 'delivered') $current_step = 3;
            else $current_step = 0; // Default or cancelled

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
            if (empty($location_str)) $location_str = "N/A";
            
            $display_order_number = !empty($order['order_number']) ? $order['order_number'] : "ORD-" . $order['id'];
            ?>
            <div class="mb-3 text-center">
                <a href="order_track.php" class="btn btn-sm btn-outline-secondary rounded-pill px-3"><i class="fas fa-arrow-left me-1"></i> <?= __('all_orders', 'View All Orders') ?></a>
            </div>
            <div class="track-result-card">
                <div class="track-result-header">
                    <div>
                        <div class="label"><?= __('order_number') ?></div>
                        <div class="value"><?= htmlspecialchars($display_order_number) ?></div>
                    </div>
                    <div class="text-end">
                        <div class="label"><?= __('total') ?></div>
                        <div class="value"><?= number_format($order['total_amount'], 0) ?> RWF</div>
                    </div>
                </div>
                
                <div class="track-result-body">
                    <?php 
                    $is_expired_cancel = ($status === 'cancelled' && ((!empty($order['cancel_reason']) && (stripos($order['cancel_reason'], 'expired') !== false || stripos($order['cancel_reason'], 'time') !== false)) || (!empty($order['delivery_deadline']) && strtotime($order['delivery_deadline']) <= time())));
                    ?>
                    <?php if ($status === 'cancelled'): ?>
                        <?php if ($is_expired_cancel): ?>
                        <div class="alert alert-danger p-3 mb-4 rounded-3 d-flex align-items-center gap-3 shadow-sm" style="background: rgba(220, 53, 69, 0.08); border: 1px solid rgba(220, 53, 69, 0.3); border-left: 5px solid #dc3545;">
                            <i class="fas fa-clock text-danger fa-2x"></i>
                            <div>
                                <div class="fw-bold text-danger" style="font-size: 1.05rem;">
                                    <?= __('order_auto_cancelled_title', 'Order Cancelled: Time Limit Expired') ?>
                                </div>
                                <div class="text-muted small mt-1">
                                    <?= __('order_auto_cancelled_desc', 'This order was automatically cancelled because the payment and confirmation time window set for this order has expired. All reserved items have been restored to product stock.') ?>
                                    <?php if (!empty($order['cancelled_at'])): ?>
                                        <span class="d-block mt-1 text-danger fw-semibold"><i class="fas fa-calendar-times me-1"></i>Cancelled on: <?= date('M j, Y, g:i A', strtotime($order['cancelled_at'])) ?></span>
                                    <?php elseif (!empty($order['delivery_deadline'])): ?>
                                        <span class="d-block mt-1 text-danger fw-semibold"><i class="fas fa-calendar-times me-1"></i>Expired on: <?= date('M j, Y, g:i A', strtotime($order['delivery_deadline'])) ?></span>
                                    <?php endif; ?>
                                </div>
                            </div>
                        </div>
                        <?php else: ?>
                        <div class="alert alert-danger p-3 mb-4 rounded-3 d-flex align-items-center gap-3 shadow-sm" style="background: rgba(220, 53, 69, 0.08); border: 1px solid rgba(220, 53, 69, 0.3); border-left: 5px solid #dc3545;">
                            <i class="fas fa-times-circle text-danger fa-2x"></i>
                            <div>
                                <div class="fw-bold text-danger" style="font-size: 1.05rem;"><?= __('order_cancelled', 'Order Cancelled') ?></div>
                                <div class="text-muted small mt-1">
                                    <?= htmlspecialchars($order['cancel_reason'] ?: 'This order has been cancelled.') ?>
                                    <?php if (!empty($order['cancelled_at'])): ?>
                                        <span class="d-block mt-1 text-danger fw-semibold"><i class="fas fa-calendar-times me-1"></i>Cancelled on: <?= date('M j, Y, g:i A', strtotime($order['cancelled_at'])) ?></span>
                                    <?php endif; ?>
                                </div>
                            </div>
                        </div>
                        <?php endif; ?>
                    <?php elseif ($status === 'pending' && !empty($order['delivery_deadline'])): ?>
                        <?php 
                        $dl_ts = strtotime($order['delivery_deadline']);
                        $rem_secs = $dl_ts - time();
                        if ($rem_secs > 0):
                        ?>
                        <div class="alert alert-warning p-3 mb-4 rounded-3 d-flex align-items-center gap-3 shadow-sm" style="background: rgba(255, 193, 7, 0.12); border: 1px solid rgba(255, 193, 7, 0.4); border-left: 5px solid #ffc107;">
                            <i class="fas fa-hourglass-half text-warning fa-2x"></i>
                            <div>
                                <div class="fw-bold text-dark" style="font-size: 0.98rem;">
                                    <?= __('auto_cancel_timer_title', 'Auto-Cancel Confirmation Window Active') ?>
                                </div>
                                <div class="text-muted small mt-1">
                                    Please complete your payment / confirmation before <strong><?= date('M j, Y, g:i A', $dl_ts) ?></strong>. Orders not confirmed within this time window are cancelled automatically to return reserved items to stock.
                                </div>
                            </div>
                        </div>
                        <?php endif; ?>
                    <?php endif; ?>

                    <h5 class="fw-bold mb-3" style="color: var(--text);"><?= __('order_status') ?> <span class="badge" style="background-color: var(--accent);"><?= htmlspecialchars(ucwords($status)) ?></span></h5>
                    <hr style="border-color: var(--border); margin: 20px 0 30px;">
                    
                    <div class="row">
                        <div class="col-12 col-md-6">
                            <div class="track-details-row">
                                <div class="track-details-label"><?= __('customer') ?></div>
                                <div class="track-details-value"><?= htmlspecialchars($order['shipping_name']) ?></div>
                            </div>
                            <div class="track-details-row">
                                <div class="track-details-label"><?= __('phone') ?></div>
                                <div class="track-details-value"><?= htmlspecialchars($order['shipping_phone']) ?></div>
                            </div>
                            <div class="track-details-row">
                                <div class="track-details-label"><?= __('time') ?></div>
                                <div class="track-details-value"><?= date('M j, Y, g:i A', strtotime($order['created_at'])) ?></div>
                            </div>
                            <?php if ($status === 'cancelled'): ?>
                            <div class="track-details-row">
                                <div class="track-details-label text-danger">Cancellation</div>
                                <div class="track-details-value text-danger fw-bold">
                                    <?= htmlspecialchars($order['cancel_reason'] ?: ($is_expired_cancel ? 'Auto-cancelled: Time expired' : 'Cancelled')) ?>
                                </div>
                            </div>
                            <?php elseif ($order['delivery_deadline'] && $status !== 'delivered'): ?>
                            <div class="track-details-row">
                                <div class="track-details-label text-danger">Deadline</div>
                                <div class="track-details-value text-danger fw-bold"><i class="far fa-clock me-1"></i> <?= date('M j, Y, g:i A', strtotime($order['delivery_deadline'])) ?></div>
                            </div>
                            <?php endif; ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <div class="track-details-row align-items-center">
                                <div class="track-details-label"><?= __('payment') ?></div>
                                <div class="track-details-value">
                                    <?= htmlspecialchars($order['payment_method']) ?>
                                    <br>
                                    <span class="badge" style="background-color: var(--bg3); color: var(--text); border: 1px solid var(--border); margin-top: 5px; font-weight: normal;"><?= __('payment_on_delivery') ?></span>
                                </div>
                            </div>
                            <div class="track-details-row">
                                <div class="track-details-label"><?= __('address') ?></div>
                                <div class="track-details-value"><?= htmlspecialchars($location_str) ?></div>
                            </div>
                        </div>
                    </div>
                    
                    <hr style="border-color: var(--border); margin: 30px 0 20px;">
                    <h5 class="fw-bold mb-3" style="color: var(--text);"><?= __('order_details') ?></h5>
                    
                    <div class="table-responsive">
                        <table class="table track-items-table w-100 m-0">
                            <thead>
                                <tr>
                                    <th><?= __('product') ?></th>
                                    <th><?= __('price') ?></th>
                                    <th><?= __('qty') ?></th>
                                    <th class="text-end"><?= __('total') ?></th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($items as $item): 
                                    $img = !empty($item['color_image']) ? $item['color_image'] : $item['default_image'];
                                    if(empty($img)) $img = 'default_product.jpg';
                                ?>
                                <tr>
                                    <td>
                                        <div class="d-flex align-items-center gap-3">
                                            <img src="uploads/<?= htmlspecialchars($img) ?>" class="track-item-img" alt="<?= htmlspecialchars($item['name']) ?>">
                                            <div>
                                                <div class="fw-bold" style="color: var(--text);"><?= htmlspecialchars($item['name']) ?></div>
                                                <?php
                                                $display_color = trim($item['color'] ?? '');
                                                $display_size = trim($item['size'] ?? '');
                                                if (empty($display_size) && !empty($display_color)) {
                                                    if (strpos($display_color, ' / ') !== false) {
                                                        $c_parts = explode(' / ', $display_color, 2);
                                                        $display_color = trim($c_parts[0]);
                                                        $display_size = trim($c_parts[1]);
                                                    } elseif (strpos($display_color, ' - ') !== false) {
                                                        $c_parts = explode(' - ', $display_color, 2);
                                                        $display_color = trim($c_parts[0]);
                                                        $display_size = trim($c_parts[1]);
                                                    }
                                                }
                                                ?>
                                                <?php if(!empty($display_color) || !empty($display_size)): ?>
                                                    <div class="d-flex flex-wrap gap-1 mt-1">
                                                        <?php if(!empty($display_color)): ?>
                                                            <span class="badge py-1 px-2 rounded-pill" style="background: var(--bg3); color: var(--text1); border: 1px solid var(--border); font-size: 0.75rem;">
                                                                <i class="fas fa-palette text-accent me-1"></i>Color: <strong class="ms-1"><?= htmlspecialchars($display_color) ?></strong>
                                                            </span>
                                                        <?php endif; ?>
                                                        <?php if(!empty($display_size)): ?>
                                                            <span class="badge py-1 px-2 rounded-pill" style="background: var(--bg3); color: var(--text1); border: 1px solid var(--border); font-size: 0.75rem;">
                                                                <i class="fas fa-ruler text-accent me-1"></i>Size: <strong class="ms-1"><?= htmlspecialchars($display_size) ?></strong>
                                                            </span>
                                                        <?php endif; ?>
                                                    </div>
                                                <?php endif; ?>
                                            </div>
                                        </div>
                                    </td>
                                    <td data-label="<?= __('price') ?>"><?= number_format($item['price'], 0) ?> RWF</td>
                                    <td data-label="<?= __('qty') ?>"><?= $item['quantity'] ?></td>
                                    <td data-label="<?= __('total') ?>" class="text-end fw-bold"><?= number_format($item['price'] * $item['quantity'], 0) ?> RWF</td>
                                </tr>
                                <?php endforeach; ?>
                            </tbody>
                            <tfoot style="border-top: 2px solid var(--border);">
                                <tr>
                                    <td colspan="3" class="text-end" style="color: var(--text2); padding: 15px 10px 5px;"><?= __('subtotal') ?></td>
                                    <td class="text-end fw-bold" style="color: var(--text); padding: 15px 10px 5px;"><?= number_format($itemsSubtotal, 0) ?> RWF</td>
                                </tr>
                                <tr>
                                    <td colspan="3" class="text-end" style="color: var(--text2); padding: 5px 10px;"><?= __('shipping_fee') ?></td>
                                    <td class="text-end fw-bold" style="color: var(--text); padding: 5px 10px;"><?= number_format($shippingOther, 0) ?> RWF</td>
                                </tr>
                                <tr>
                                    <td colspan="3" class="text-end" style="color: var(--text); padding: 5px 10px 15px; font-size: 1.1rem; font-weight: 800;"><?= __('total') ?></td>
                                    <td class="text-end fw-bold text-primary" style="padding: 5px 10px 15px; font-size: 1.1rem;"><?= number_format($order['total_amount'], 0) ?> RWF</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                </div>
            </div>
            <?php
        } else {
            echo "<div class='alert alert-warning text-center mx-auto' style='max-width: 650px;'><i class='fas fa-exclamation-triangle me-2'></i>" . __('order_not_found') . "</div>";
        }
    } else {
        // Display Ordering History for logged in user or guidance prompt
        if (isset($_SESSION['user_id'])) {
            $uid = (int)$_SESSION['user_id'];
            $history_q = mysqli_query($conn, "SELECT o.*, 
                (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count,
                (SELECT p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = o.id LIMIT 1) AS sample_item_name,
                (SELECT p.image FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = o.id LIMIT 1) AS sample_item_img
                FROM orders o 
                WHERE o.user_id = $uid AND o.deleted_at IS NULL 
                ORDER BY o.created_at DESC");
            $order_count = $history_q ? mysqli_num_rows($history_q) : 0;
            ?>
            <div class="track-history-container mt-4" style="max-width: 900px; margin: 0 auto;">
                <div class="d-flex justify-content-between align-items-center mb-4">
                    <h4 class="fw-bold m-0" style="color: var(--text);"><i class="fas fa-history me-2 text-primary"></i><?= __('order_history') ?></h4>
                    <span class="badge bg-light text-dark border px-3 py-2 fs-6 rounded-pill"><?= $order_count ?> <?= __('orders', 'Orders') ?></span>
                </div>

                <?php if ($order_count === 0): ?>
                    <div class="admin-card p-5 text-center shadow-sm" style="background: var(--bg2); border-radius: 16px; border: 1px solid var(--border);">
                        <i class="fas fa-box-open fa-3x text-muted mb-3 opacity-50"></i>
                        <h5 class="fw-bold"><?= __('no_orders_yet', 'No orders placed yet') ?></h5>
                        <p class="text-muted mb-4"><?= __('no_orders_desc', 'When you place an order, it will appear here so you can track its delivery status.') ?></p>
                        <a href="shop.php" class="btn btn-primary rounded-pill px-4"><?= __('start_shopping', 'Start Shopping') ?></a>
                    </div>
                <?php else: ?>
                    <div class="card border-0 shadow-sm overflow-hidden" style="background: var(--bg2); border-radius: 16px; border: 1px solid var(--border) !important;">
                        <div class="table-responsive">
                            <table class="table align-middle mb-0" style="color: var(--text);">
                                <thead style="background: var(--bg3);">
                                    <tr>
                                        <th class="ps-4">#</th>
                                        <th><?= __('order_number') ?></th>
                                        <th><?= __('items', 'Items') ?></th>
                                        <th><?= __('total') ?></th>
                                        <th><?= __('order_status') ?></th>
                                        <th><?= __('time') ?></th>
                                        <th class="text-end pe-4"><?= __('action') ?></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php 
                                    $h_counter = 1;
                                    while ($h_order = mysqli_fetch_assoc($history_q)): 
                                        $h_status = $h_order['status'];
                                        $badge_class = 'bg-secondary';
                                        if ($h_status === 'Delivered') $badge_class = 'bg-success';
                                        elseif ($h_status === 'Processing' || $h_status === 'Shipped') $badge_class = 'bg-info text-dark';
                                        elseif ($h_status === 'Pending') $badge_class = 'bg-warning text-dark';
                                        elseif ($h_status === 'Cancelled' || $h_status === 'Declined') $badge_class = 'bg-danger';

                                        $h_num = !empty($h_order['order_number']) ? $h_order['order_number'] : ('#' . $h_order['id']);
                                        $h_img = (!empty($h_order['sample_item_img']) && file_exists('uploads/' . $h_order['sample_item_img'])) ? ('uploads/' . $h_order['sample_item_img']) : 'uploads/default_product.jpg';
                                    ?>
                                    <tr>
                                        <td class="ps-4 text-muted fw-bold"><?= $h_counter++ ?></td>
                                        <td>
                                            <strong><?= htmlspecialchars($h_num) ?></strong>
                                        </td>
                                        <td>
                                            <div class="d-flex align-items-center gap-2">
                                                <img src="<?= htmlspecialchars($h_img) ?>" style="width: 38px; height: 38px; object-fit: cover; border-radius: 6px;" alt="Product">
                                                <div>
                                                    <div class="text-truncate" style="max-width: 160px; font-size: 0.85rem; font-weight: 600;"><?= htmlspecialchars($h_order['sample_item_name'] ?? 'Product') ?></div>
                                                    <small class="text-muted"><?= (int)$h_order['item_count'] ?> <?= __('items', 'item(s)') ?></small>
                                                </div>
                                            </div>
                                        </td>
                                        <td class="fw-bold text-primary"><?= number_format($h_order['total_amount'], 0) ?> RWF</td>
                                        <td>
                                            <span class="badge <?= $badge_class ?> px-2 py-1"><?= htmlspecialchars($h_status) ?></span>
                                            <?php if (!empty($h_order['cancel_reason'])): ?>
                                                <small class="text-danger d-block mt-1" style="font-size: 0.72rem;"><i class="fas fa-info-circle me-1"></i><?= htmlspecialchars($h_order['cancel_reason']) ?></small>
                                            <?php endif; ?>
                                        </td>
                                        <td class="text-muted" style="font-size: 0.85rem;"><?= date('M d, Y', strtotime($h_order['created_at'])) ?></td>
                                        <td class="text-end pe-4">
                                            <?php $row_track_url = order_track_url((int)$h_order['id'], $h_order['order_number'] ?? ''); ?>
                                            <a href="<?= htmlspecialchars($row_track_url, ENT_QUOTES, 'UTF-8') ?>" class="btn btn-sm btn-primary rounded-pill px-3 shadow-sm">
                                                <i class="fas fa-map-marker-alt me-1"></i> <?= __('track') ?>
                                            </a>
                                        </td>
                                    </tr>
                                    <?php endwhile; ?>
                                </tbody>
                            </table>
                        </div>
                    </div>
                <?php endif; ?>
            </div>
        <?php } else { ?>
            <div class="text-center py-4" style="max-width: 600px; margin: 0 auto;">
                <div class="p-4 rounded-4 shadow-sm" style="background: var(--bg2); border: 1px solid var(--border);">
                    <i class="fas fa-user-circle fa-3x text-primary mb-3"></i>
                    <h5 class="fw-bold"><?= __('view_full_history', 'Want to see your full order history?') ?></h5>
                    <p class="text-muted mb-3"><?= __('login_history_prompt', 'Log in to your account to review all past and active orders, or enter your Order Number above to track a guest order.') ?></p>
                    <a href="javascript:void(0)" onclick="openAuthModal()" class="btn btn-primary rounded-pill px-4"><?= __('login_register', 'Login / Register') ?></a>
                </div>
            </div>
        <?php } ?>
    <?php } ?>
</div>

<?php require_once 'includes/footer.php'; ?>
