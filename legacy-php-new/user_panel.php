<?php
require_once 'core/config.php';

if (!isset($_SESSION['user_id'])) {
    header("Location: ./?error=" . urlencode("Please login to view your panel."));
    exit;
}

$session_role = strtolower(trim($_SESSION['role'] ?? 'user'));
if (in_array($session_role, ['admin', 'store_manager'])) {
    header("Location: " . BASE_URL . "admin/index.php");
    exit;
} elseif ($session_role === 'rider') {
    header("Location: " . BASE_URL . "admin/rider_dashboard.php");
    exit;
}

require_once 'includes/header.php';

$user_id = $_SESSION['user_id'];
$user_info_q = mysqli_query($conn, "SELECT first_name, last_name, email, profile_picture FROM users WHERE id = $user_id");
$user_info = mysqli_fetch_assoc($user_info_q);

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
    WHERE o.user_id = '$user_id' AND o.status != 'cart' 
    GROUP BY o.id 
    ORDER BY o.created_at DESC
";
$result = mysqli_query($conn, $query);

$active_orders = [];
$history_orders = [];

if ($result) {
    while($order = mysqli_fetch_assoc($result)) {
        if (in_array($order['status'], ['Delivered', 'Cancelled'])) {
            $history_orders[] = $order;
        } else {
            $active_orders[] = $order;
        }
    }
}

// Function to render an order card
function renderOrderCard($order, $conn, $isActiveTab) {
    $order_id = $order['id'];
    $items_query = "SELECT oi.product_id, p.name, p.image AS default_image, oi.color, oi.size, SUM(oi.quantity) as quantity, oi.price, 
                    (SELECT image_path FROM product_images WHERE product_id = oi.product_id AND color_name = oi.color COLLATE utf8mb4_unicode_ci LIMIT 1) AS color_image 
                    FROM order_items oi 
                    JOIN products p ON oi.product_id = p.id 
                    WHERE oi.order_id = $order_id 
                    GROUP BY oi.product_id, oi.color, oi.size, oi.price, p.name, p.image";
    $items_result = mysqli_query($conn, $items_query);
    
    $statusClass = 'warning';
    if ($order['status'] === 'Delivered') $statusClass = 'success';
    if ($order['status'] === 'Cancelled') $statusClass = 'danger';
    if ($order['status'] === 'Shipped') $statusClass = 'info';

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
    ?>
    <div class="card mb-4 shadow-sm border-0" style="border-radius: 16px; overflow: hidden; background: var(--bg2);">
        <div class="card-header bg-white border-bottom-0 pt-3 pb-2 px-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
                <h5 class="mb-1 fw-bold" style="color: var(--text1); font-size: 1.1rem;">Order <?= $order['order_number'] ?: '#' . $order['id'] ?></h5>
                <small class="text-muted-custom" style="font-size: 0.8rem;"><i class="far fa-calendar-alt me-1"></i> <?= date('M d, Y \a\t h:i A', strtotime($order['created_at'])) ?></small>
            </div>
            <div class="d-flex align-items-center gap-3">
                <span class="badge bg-<?= $statusClass ?> fs-6 px-3 py-1 rounded-pill" style="font-size: 0.85rem !important; font-weight: 600;">
                    <?= htmlspecialchars($order['status']) ?>
                </span>
                <?php if ($order['status'] === 'Pending'): ?>
                    <button type="button" class="btn btn-sm btn-outline-primary border-0" data-bs-toggle="modal" data-bs-target="#editLocationModal<?= $order['id'] ?>"><i class="fas fa-edit me-1"></i><?= __('edit_location') ?></button>
                    <button type="button" class="btn btn-sm btn-outline-danger border-0" onclick="openUserCancelOrderModal(<?= (int)$order['id'] ?>, '<?= htmlspecialchars($order['order_number'] ?: ('#' . $order['id']), ENT_QUOTES, 'UTF-8') ?>')">
                        <i class="fas fa-times-circle me-1"></i><?= __('cancel_order') ?>
                    </button>
                <?php endif; ?>
                <?php if (in_array($order['status'], ['Delivered', 'Cancelled']) && !$isActiveTab): ?>
                    <form action="core/actions.php" method="POST" class="m-0 p-0" onsubmit="return customConfirm(event, 'Are you sure you want to remove this order from your history?');">
                        <input type="hidden" name="action" value="delete_order_history">
                        <input type="hidden" name="order_id" value="<?= $order['id'] ?>">
                        <button type="submit" class="btn btn-sm btn-outline-danger border-0"><i class="fas fa-trash-alt me-1"></i><?= __('remove_order') ?></button>
                    </form>
                <?php endif; ?>
            </div>
        </div>
        <div class="card-body px-4 pt-2 pb-3">
            <div class="order-items-list mt-3">
                <?php while($item = mysqli_fetch_assoc($items_result)): ?>
                    <div class="d-flex align-items-center mb-3 pb-3 border-bottom" style="border-color: var(--border) !important;">
                        <div style="width: 70px; height: 70px; flex-shrink: 0; margin-right: 15px; background: #fff; border-radius: 12px; padding: 5px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
                            <?php 
                            $display_image = !empty($item['color_image']) ? $item['color_image'] : $item['default_image'];
                            if(!empty($display_image) && file_exists('uploads/' . $display_image)): 
                            ?>
                                <img src="uploads/<?= htmlspecialchars($display_image) ?>" alt="<?= htmlspecialchars($item['name']) ?>" style="width: 100%; height: 100%; object-fit: cover; border-radius: 8px;">
                            <?php else: ?>
                                <div class="w-100 h-100 d-flex align-items-center justify-content-center bg-light rounded"><i class="fas fa-box text-muted"></i></div>
                            <?php endif; ?>
                        </div>
                        <div class="flex-grow-1">
                            <h6 class="mb-1 fw-bold notranslate" style="color: var(--text1); font-size: 1rem;"><?= htmlspecialchars($item['name']) ?></h6>
                            <div class="text-muted-custom d-flex flex-wrap align-items-center gap-2 mt-1" style="font-size: 0.85rem;">
                                <span>Qty: <strong><?= $item['quantity'] ?></strong></span>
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
                                <?php if(!empty($display_color)): ?>
                                    <span class="badge py-1 px-2 rounded-pill" style="background: var(--bg3); color: var(--text1); border: 1px solid var(--border); font-size: 0.78rem;">
                                        <i class="fas fa-palette text-accent me-1"></i>Color: <strong class="ms-1"><?= htmlspecialchars($display_color) ?></strong>
                                    </span>
                                <?php endif; ?>
                                <?php if(!empty($display_size)): ?>
                                    <span class="badge py-1 px-2 rounded-pill" style="background: var(--bg3); color: var(--text1); border: 1px solid var(--border); font-size: 0.78rem;">
                                        <i class="fas fa-ruler text-accent me-1"></i>Size: <strong class="ms-1"><?= htmlspecialchars($display_size) ?></strong>
                                    </span>
                                <?php endif; ?>
                                <span>Price: <?= number_format($item['price'], 0) ?> RWF</span>
                            </div>
                        </div>
                        <div class="fw-bold ms-3 text-end" style="color: var(--text1); font-size: 1rem; white-space: nowrap;">
                            <?= number_format($item['quantity'] * $item['price'], 0) ?> RWF
                        </div>
                    </div>
                <?php endwhile; ?>
            </div>
            
            <div class="d-flex justify-content-between align-items-center mt-4 pt-2 flex-wrap gap-3">
                <div>
                    <span class="text-muted-custom d-block mb-1" style="font-size: 0.9rem;"><?= __('order_total') ?></span>
                    <h4 class="fw-bold mb-0" style="color: var(--accent);"><?= number_format($order['total_amount'], 0) ?> RWF</h4>
                </div>
                <div>
                    <span class="text-muted-custom d-block mb-1" style="font-size: 0.9rem;"><?= __('delivery_location_lbl') ?></span>
                    <span class="fw-bold" style="color: var(--text1); font-size: 0.95rem;">
                        <?= htmlspecialchars($location_str) ?>
                    </span>
                </div>
                <?php if (in_array($order['status'], ['Cancelled', 'Auto-Cancelled', 'Declined', 'Failed'])): ?>
                <div>
                    <span class="text-muted-custom d-block mb-1" style="font-size: 0.9rem;">Status &amp; Reason</span>
                    <span class="fw-bold text-danger d-block" style="font-size: 0.95rem;">
                        <i class="fas fa-times-circle me-1"></i> <?= htmlspecialchars($order['status']) ?> on <?= date('M d, H:i', strtotime($order['cancelled_at'] ?? ($order['updated_at'] ?? $order['created_at']))) ?>
                        <?php if (!empty($order['cancelled_by_name'])): ?>
                            <span class="fw-normal text-muted ms-1">(by <?= htmlspecialchars($order['cancelled_by_name']) ?>)</span>
                        <?php endif; ?>
                    </span>
                    <?php if (!empty($order['cancel_reason'])): ?>
                        <div class="badge bg-danger-subtle text-danger border border-danger-subtle mt-1 text-wrap text-start" style="font-size: 0.78rem; font-weight: 500;">
                            <i class="fas fa-info-circle me-1"></i><?= htmlspecialchars($order['cancel_reason']) ?>
                        </div>
                    <?php endif; ?>
                </div>
                <?php elseif ($order['delivery_deadline'] && $order['status'] !== 'Delivered'): ?>
                <div>
                    <span class="text-muted-custom d-block mb-1" style="font-size: 0.9rem;">Auto-Cancel Deadline</span>
                    <span class="fw-bold text-warning" style="font-size: 0.95rem;">
                        <i class="far fa-clock me-1"></i> <?= date('M d, H:i', strtotime($order['delivery_deadline'])) ?>
                    </span>
                </div>
                <?php endif; ?>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                    <a href="print_order.php?id=<?= $order['id'] ?>" target="_blank" class="btn btn-sm btn-outline-primary px-3 py-2 text-decoration-none d-inline-flex align-items-center" style="border-radius: 30px; font-weight: 600; font-size: 0.95rem; border: 1.5px solid var(--accent); color: var(--accent);" title="Print order details in official table report format">
                        <i class="fas fa-print me-2"></i><?= __('print_order_details', 'Print Details') ?>
                    </a>
                    <a href="order_track.php?id=<?= $order['id'] ?>" class="btn-hero text-decoration-none px-4 py-2" style="font-size: 0.95rem; border-radius: 30px;">
                        <i class="fas fa-<?= $order['status'] === 'Cancelled' ? 'info-circle' : 'map-marker-alt' ?> me-2"></i><?= $order['status'] === 'Cancelled' ? 'View Details' : 'Track Package' ?>
                    </a>
                </div>
            </div>
        </div>
    </div>
    
    <?php if ($order['status'] === 'Pending'): ?>
    <!-- Edit Location Modal -->
    <div class="modal fade" id="editLocationModal<?= $order['id'] ?>" tabindex="-1">
      <div class="modal-dialog">
        <div class="modal-content" style="background:var(--bg2);">
          <div class="modal-header border-0">
            <h5 class="modal-title fw-bold">Update Location (Order <?= $order['order_number'] ?: '#' . $order['id'] ?>)</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <form action="core/actions.php" method="POST">
            <div class="modal-body">
              <input type="hidden" name="action" value="update_order_location">
              <input type="hidden" name="order_id" value="<?= $order['id'] ?>">
              <div class="row g-2">
                <div class="col-md-6">
                    <label class="form-label-custom">Province</label>
                    <select class="form-select-custom w-100" name="shipping_province" id="sel_province_<?= $order['id'] ?>" onchange="loadUserLocations('district', this.value, <?= $order['id'] ?>)" required style="padding: 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg);">
                        <option value="">Select Province</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label-custom">District</label>
                    <select class="form-select-custom w-100" name="shipping_district" id="sel_district_<?= $order['id'] ?>" onchange="loadUserLocations('sector', this.value, <?= $order['id'] ?>)" disabled required style="padding: 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg);">
                        <option value="">Select District</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label-custom">Sector</label>
                    <select class="form-select-custom w-100" name="shipping_sector" id="sel_sector_<?= $order['id'] ?>" onchange="loadUserLocations('cell', this.value, <?= $order['id'] ?>)" disabled required style="padding: 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg);">
                        <option value="">Select Sector</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label-custom">Cell</label>
                    <select class="form-select-custom w-100" name="shipping_cell" id="sel_cell_<?= $order['id'] ?>" onchange="loadUserLocations('village', this.value, <?= $order['id'] ?>)" disabled required style="padding: 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg);">
                        <option value="">Select Cell</option>
                    </select>
                </div>
                <div class="col-12">
                    <label class="form-label-custom">Village</label>
                    <select class="form-select-custom w-100" name="shipping_village" id="sel_village_<?= $order['id'] ?>" disabled required style="padding: 8px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg);">
                        <option value="">Select Village</option>
                    </select>
                </div>
              </div>
              <small class="text-muted mt-2 d-block">Note: Location updates are only allowed while the order is pending.</small>
            </div>
            <div class="modal-footer border-0">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
              <button type="submit" class="btn-primary-full mt-0 w-auto px-4 py-2" style="border-radius: 8px;">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    </div>
    <?php endif; ?>
    <?php
}
?>

<div class="container py-5">
    <?php if(isset($_GET['msg'])): ?><div class="alert alert-success mb-4"><?= htmlspecialchars($_GET['msg']) ?></div><?php endif; ?>
    <?php if(isset($_GET['error'])): ?><div class="alert alert-danger mb-4"><?= htmlspecialchars($_GET['error']) ?></div><?php endif; ?>

    <?php
    $discount_q = mysqli_query($conn, "SELECT id, name, price, discount_price, image, discount_expiry FROM products WHERE discount_price IS NOT NULL AND discount_price > 0 AND (discount_expiry IS NULL OR discount_expiry > NOW()) AND stock > 0 LIMIT 1");
    if ($discount_q && mysqli_num_rows($discount_q) > 0):
        $discount_prod = mysqli_fetch_assoc($discount_q);
    ?>
    <div class="alert alert-info mb-4 shadow-sm border-0 d-flex align-items-center flex-wrap gap-3"<?= (!empty($discount_prod['discount_expiry']) && $discount_prod['discount_expiry'] !== '0000-00-00 00:00:00') ? ' data-discount-banner-expiry-ms="' . (strtotime($discount_prod['discount_expiry']) * 1000) . '"' : '' ?> style="border-radius: 12px; background: linear-gradient(135deg, rgba(251,124,0,0.1) 0%, rgba(251,124,0,0.05) 100%); border-left: 5px solid var(--accent) !important;">
        <div class="text-accent" style="color: var(--accent);">
            <?php if (!empty($discount_prod['image'])): ?>
                <img src="uploads/<?= htmlspecialchars($discount_prod['image']) ?>" alt="" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <?php else: ?>
                <i class="fas fa-tags fa-2x"></i>
            <?php endif; ?>
        </div>
        <div class="flex-grow-1">
            <h5 class="alert-heading fw-bold mb-1" style="color: var(--accent);">Special Offer on <?= htmlspecialchars($discount_prod['name']) ?>!</h5>
            <p class="mb-0 text-muted-custom" style="font-size: 0.95rem;">
                Get it now for just <strong style="color: var(--text);"><?= number_format($discount_prod['discount_price']) ?> RWF</strong> 
                (was <del><?= number_format($discount_prod['price']) ?> RWF</del>).
                <?php if (!empty($discount_prod['discount_expiry'])): ?>
                    <br><small class="text-danger fw-bold"><i class="far fa-clock"></i> Expires: <?= date('M d, H:i', strtotime($discount_prod['discount_expiry'])) ?></small>
                <?php endif; ?>
            </p>
        </div>
        <div>
            <a href="<?= htmlspecialchars(product_url((int) $discount_prod['id']), ENT_QUOTES, 'UTF-8') ?>" class="btn-hero text-decoration-none px-4 py-2" style="font-size: 0.9rem; border-radius: 30px;">Shop Now</a>
        </div>
    </div>
    <?php endif; ?>

    <div class="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-3">
        <div>
            <div class="section-eyebrow"><?= __('welcome_back') ?>, <?= htmlspecialchars($_SESSION['first_name']) ?></div>
            <h2 class="section-title"><?= __('my_account_orders') ?></h2>
        </div>
        <a href="core/actions.php?action=logout" class="customer-logout-btn text-decoration-none"><?= __('logout') ?></a>
    </div>

    <div class="row">
        <div class="col-lg-8 mx-auto">
            <!-- Tabs -->
            <ul class="nav nav-pills mb-4" id="orderTabs" role="tablist" style="background: var(--bg2); padding: 5px; border-radius: 12px; display: inline-flex;">
              <li class="nav-item" role="presentation">
                <button class="nav-link active fw-bold px-4" id="active-tab" data-bs-toggle="tab" data-bs-target="#active-orders" type="button" role="tab" style="border-radius: 8px; color: var(--text);"><i class="fas fa-box-open me-2"></i><?= __('active_orders') ?></button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link fw-bold px-4" id="history-tab" data-bs-toggle="tab" data-bs-target="#history-orders" type="button" role="tab" style="border-radius: 8px; color: var(--text);"><i class="fas fa-history me-2"></i><?= __('order_history') ?></button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link fw-bold px-4" id="notifications-tab" data-bs-toggle="tab" data-bs-target="#notifications" type="button" role="tab" style="border-radius: 8px; color: var(--text);"><i class="fas fa-bell me-2"></i><?= __('notifications') ?></button>
              </li>
              <li class="nav-item" role="presentation">
                <button class="nav-link fw-bold px-4" id="profile-tab" data-bs-toggle="tab" data-bs-target="#profile-settings" type="button" role="tab" style="border-radius: 8px; color: var(--text);"><i class="fas fa-user-cog me-2"></i><?= __('profile_settings') ?></button>
              </li>
            </ul>

            <div class="tab-content" id="orderTabsContent">
              <!-- Active Orders Tab -->
              <div class="tab-pane fade show active" id="active-orders" role="tabpanel">
                  <?php if(count($active_orders) > 0): ?>
                      <div class="d-flex justify-content-between align-items-center mb-3 p-3 rounded-3 flex-wrap gap-2" style="background: var(--bg2); border: 1px solid var(--border);">
                          <div>
                              <h6 class="fw-bold mb-0" style="color: var(--text1); font-size: 1rem;"><i class="fas fa-box-open me-2 text-accent"></i><?= __('active_orders') ?></h6>
                              <small class="text-muted-custom"><?= count($active_orders) ?> ongoing order<?= count($active_orders) > 1 ? 's' : '' ?></small>
                          </div>
                          <a href="print_order.php?active=1" target="_blank" class="btn btn-sm btn-primary px-3 py-2 rounded-pill d-inline-flex align-items-center shadow-sm" style="font-weight: 600;">
                              <i class="fas fa-print me-2"></i>Print Orders Table
                          </a>
                      </div>
                      <?php foreach($active_orders as $order) renderOrderCard($order, $conn, true); ?>
                  <?php else: ?>
                      <div class="text-center py-5 admin-card">
                          <i class="fas fa-box-open text-muted mb-3" style="font-size:4rem; opacity: 0.3;"></i>
                          <h5 class="fw-bold"><?= __('no_active_orders') ?></h5>
                          <p class="text-muted-custom mb-4"><?= __('no_active_orders_desc') ?></p>
                          <a href="shop.php" class="btn-hero text-decoration-none"><?= __('start_shopping') ?></a>
                      </div>
                  <?php endif; ?>
              </div>

              <!-- History Orders Tab -->
              <div class="tab-pane fade" id="history-orders" role="tabpanel">
                  <?php if(count($history_orders) > 0): ?>
                      <div class="d-flex justify-content-between align-items-center mb-3 p-3 rounded-3 flex-wrap gap-2" style="background: var(--bg2); border: 1px solid var(--border);">
                          <div>
                              <h6 class="fw-bold mb-0" style="color: var(--text1); font-size: 1rem;"><i class="fas fa-history me-2 text-accent"></i><?= __('order_history') ?></h6>
                              <small class="text-muted-custom"><?= count($history_orders) ?> completed / past order<?= count($history_orders) > 1 ? 's' : '' ?></small>
                          </div>
                          <a href="print_order.php?history=1" target="_blank" class="btn btn-sm btn-primary px-3 py-2 rounded-pill d-inline-flex align-items-center shadow-sm" style="font-weight: 600;">
                              <i class="fas fa-print me-2"></i>Print Order History Table
                          </a>
                      </div>
                      <?php foreach($history_orders as $order) renderOrderCard($order, $conn, false); ?>
                  <?php else: ?>
                      <div class="text-center py-5 admin-card">
                          <i class="fas fa-history text-muted mb-3" style="font-size:4rem; opacity: 0.3;"></i>
                          <h5 class="fw-bold"><?= __('no_order_history') ?></h5>
                          <p class="text-muted-custom mb-0"><?= __('no_order_history_desc') ?></p>
                      </div>
                  <?php endif; ?>
              </div>

              <!-- Notifications Tab -->
              <div class="tab-pane fade" id="notifications" role="tabpanel">
                  <?php 
                  $uid = (int)$_SESSION['user_id'];
                  $notif_q = mysqli_query($conn, "SELECT un.* FROM user_notifications un WHERE (un.link LIKE '/products/%' OR un.link LIKE 'product.php?id=%') AND (un.user_id = $uid OR un.user_id IS NULL) AND un.created_at >= DATE_SUB(NOW(), INTERVAL 3 DAY) AND (un.expires_at IS NULL OR un.expires_at > NOW()) AND NOT EXISTS (SELECT 1 FROM user_notifications newer WHERE newer.link = un.link AND (newer.user_id = $uid OR newer.user_id IS NULL) AND (newer.expires_at IS NULL OR newer.expires_at > NOW()) AND (newer.created_at > un.created_at OR (newer.created_at = un.created_at AND newer.id > un.id))) ORDER BY un.created_at DESC LIMIT 20");
                  if($notif_q && mysqli_num_rows($notif_q) > 0): 
                  ?>
                      <div class="admin-card p-0" id="userNotificationsCard">
                      <?php while($n = mysqli_fetch_assoc($notif_q)): ?>
                          <?php $n_exp_ts = (!empty($n['expires_at']) && $n['expires_at'] !== '0000-00-00 00:00:00') ? strtotime($n['expires_at']) : false; ?>
                          <div class="p-2 border-bottom d-flex align-items-center justify-content-between zora-notif-item" data-notif-link="<?= htmlspecialchars($n['link'], ENT_QUOTES, 'UTF-8') ?>" data-notif-unread="<?= $n['is_read'] ? '0' : '1' ?>"<?= $n_exp_ts !== false ? ' data-notif-expiry-ms="' . ($n_exp_ts * 1000) . '"' : '' ?> style="background: <?= $n['is_read'] ? 'transparent' : 'rgba(251,124,0,0.05)' ?>;">
                              <div class="d-flex align-items-center gap-2">
                                  <div class="text-accent" style="font-size: 0.85rem;"><i class="fas fa-bell"></i></div>
                                  <div>
                                      <p class="mb-0 fw-bold" style="font-size: 0.82rem; color: var(--text);"><?= htmlspecialchars(strip_tags(html_entity_decode($n['message']))) ?></p>
                                      <small class="text-muted-custom" style="font-size: 0.7rem;"><?= date('M d, Y h:i A', strtotime($n['created_at'])) ?></small>
                                  </div>
                              </div>
                              <a href="<?= htmlspecialchars($n['link']) ?>" class="btn btn-sm btn-hero-outline py-1 px-2" style="border-radius: 15px; font-size: 0.7rem;">View</a>
                          </div>
                      <?php endwhile; ?>
                      </div>
                  <?php else: ?>
                      <div class="text-center py-5 admin-card">
                          <i class="fas fa-bell-slash text-muted mb-3" style="font-size:4rem; opacity: 0.3;"></i>
                          <h5 class="fw-bold"><?= __('notifications') ?></h5>
                          <p class="text-muted-custom mb-0"><?= __('no_notifications_desc') ?></p>
                      </div>
                  <?php endif; ?>
              </div>

              <!-- Profile Tab -->
              <div class="tab-pane fade" id="profile-settings" role="tabpanel">
                  <div class="admin-card p-4">
                      <form action="core/actions.php" method="POST" enctype="multipart/form-data">
                          <input type="hidden" name="action" value="update_profile">
                          <div class="d-flex align-items-center mb-4 gap-4 flex-wrap">
                              <div style="width: 100px; height: 100px; border-radius: 50%; overflow: hidden; background: var(--bg3); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                  <?php if(!empty($user_info['profile_picture'])): ?>
                                      <img src="uploads/<?= htmlspecialchars($user_info['profile_picture']) ?>" style="width: 100%; height: 100%; object-fit: cover;">
                                  <?php else: ?>
                                      <i class="fas fa-user fa-3x text-muted"></i>
                                  <?php endif; ?>
                              </div>
                              <div>
                                  <label class="form-label-custom mb-1"><?= __('profile_picture_lbl') ?></label>
                                  <input type="file" name="profile_picture" class="form-control" accept="image/*" style="background: var(--bg1); color: var(--text); border-color: var(--border);">
                              </div>
                          </div>
                          
                          <div class="row g-3">
                              <div class="col-md-6">
                                  <label class="form-label-custom"><?= __('first_name') ?></label>
                                  <input type="text" name="first_name" class="form-control" value="<?= htmlspecialchars($user_info['first_name']) ?>" style="background: var(--bg1); color: var(--text); border-color: var(--border);" required>
                              </div>
                              <div class="col-md-6">
                                  <label class="form-label-custom"><?= __('last_name') ?></label>
                                  <input type="text" name="last_name" class="form-control" value="<?= htmlspecialchars($user_info['last_name']) ?>" style="background: var(--bg1); color: var(--text); border-color: var(--border);" required>
                              </div>
                              <div class="col-md-12">
                                  <label class="form-label-custom"><?= __('email_readonly') ?></label>
                                  <input type="email" class="form-control" value="<?= htmlspecialchars($user_info['email']) ?>" style="background: var(--bg1); color: var(--text); border-color: var(--border);" readonly disabled>
                              </div>
                              <div class="col-md-12">
                                  <label class="form-label-custom"><?= __('new_password_lbl') ?></label>
                                  <input type="password" name="new_password" class="form-control" style="background: var(--bg1); color: var(--text); border-color: var(--border);">
                              </div>
                              <div class="col-12 mt-4">
                                  <button type="submit" class="btn btn-primary px-4 py-2" style="border-radius: 8px;">
                                      <?= !empty($user_info['profile_picture']) ? __('update_info') : __('save_changes') ?>
                                  </button>
                              </div>
                          </div>
                      </form>
                  </div>

                  <!-- Danger Zone: Delete Account -->
                  <div class="card mt-4 border-0 shadow-sm" style="border-radius: 16px; background: var(--bg2); border-left: 4px solid #ef4444 !important;">
                      <div class="card-body p-4">
                          <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
                              <div>
                                  <h5 class="fw-bold text-danger mb-1"><i class="fas fa-exclamation-triangle me-2"></i><?= __('delete_account', 'Delete Account') ?></h5>
                                  <p class="text-muted mb-0" style="font-size: 0.9rem;">
                                      <?= __('delete_account_warning', 'Permanently delete your account. Your personal login and profile will be removed, but your past order history will be kept in our records for fulfillment and accounting.') ?>
                                  </p>
                              </div>
                              <button type="button" class="btn btn-outline-danger px-4 py-2 rounded-pill fw-semibold" data-bs-toggle="modal" data-bs-target="#deleteAccountModal">
                                  <i class="fas fa-trash-alt me-1"></i> <?= __('delete_my_account', 'Delete My Account') ?>
                              </button>
                          </div>
                      </div>
                  </div>
              </div>

            </div>

        </div>
    </div>
</div>

<!-- Delete Account Modal -->
<div class="modal fade" id="deleteAccountModal" tabindex="-1" aria-labelledby="deleteAccountModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content" style="border-radius: 16px; background: var(--bg2); color: var(--text); border: 1px solid var(--border);">
      <div class="modal-header border-0 pb-0">
        <h5 class="modal-title fw-bold text-danger" id="deleteAccountModalLabel"><i class="fas fa-exclamation-triangle me-2"></i><?= __('confirm_account_deletion', 'Confirm Account Deletion') ?></h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <form action="core/actions.php" method="POST" class="m-0">
        <input type="hidden" name="action" value="delete_account">
        <div class="modal-body py-3">
          <p class="text-muted" style="font-size: 0.95rem;">
            <?= __('delete_account_confirm_msg', 'Are you sure you want to delete your account? This action cannot be undone. To proceed, please enter your current password:') ?>
          </p>
          <div class="mb-3">
            <label class="form-label-custom mb-1"><?= __('current_password', 'Current Password') ?></label>
            <input type="password" name="confirm_password" class="form-control" required placeholder="<?= __('enter_your_password', 'Enter your password') ?>" style="background: var(--bg1); color: var(--text); border-color: var(--border);">
          </div>
          <div class="alert alert-warning py-2 px-3 small mb-0 rounded-3" style="font-size: 0.85rem;">
            <i class="fas fa-info-circle me-1"></i> <?= __('delete_account_order_notice', 'Note: Past orders placed by you will remain preserved in the store order system for bookkeeping and delivery records.') ?>
          </div>
        </div>
        <div class="modal-footer border-0 pt-0">
          <button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal"><?= __('cancel', 'Cancel') ?></button>
          <button type="submit" class="btn btn-danger rounded-pill px-4"><?= __('delete_permanently', 'Delete Permanently') ?></button>
        </div>
      </form>
    </div>
  </div>
</div>

<!-- User Cancel Order Reason Modal -->
<div class="modal fade" id="userCancelOrderModal" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content border-0 shadow-lg" style="background: var(--bg2); border-radius: 16px; overflow: hidden;">
      <div class="modal-header border-0 pb-2" style="background: rgba(220, 38, 38, 0.08);">
        <h5 class="modal-title fw-bold text-danger">
          <i class="fas fa-times-circle me-2"></i>Cancel Order <span id="userCancelOrderRef" class="font-monospace"></span>
        </h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <form action="core/actions.php" method="POST" id="userCancelOrderForm">
        <input type="hidden" name="action" value="cancel_order_user">
        <input type="hidden" name="order_id" id="userCancelOrderId" value="">
        <div class="modal-body pt-3">
          <p class="small text-muted-custom mb-2">Please tell us why you want to cancel this order:</p>
          <div class="d-flex flex-wrap gap-2 mb-3">
            <?php
              $cust_cancel_presets = [
                  'Changed my mind / Ordered by mistake',
                  'Found another product / better price',
                  'Delivery time is too long',
                  'Wrong delivery address or phone',
              ];
              foreach ($cust_cancel_presets as $preset):
            ?>
              <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3 user-cancel-preset-btn" onclick="selectUserCancelPreset(this.dataset.reason)" data-reason="<?= htmlspecialchars($preset, ENT_QUOTES, 'UTF-8') ?>" style="font-size: 0.78rem;">
                <?= htmlspecialchars($preset) ?>
              </button>
            <?php endforeach; ?>
          </div>
          <label for="userCancelOrderReasonInput" class="form-label fw-semibold small">Cancellation Reason <span class="text-danger">*</span></label>
          <textarea name="cancel_reason" id="userCancelOrderReasonInput" class="form-control" rows="3" maxlength="255" required placeholder="Write the reason why you are cancelling this order..." style="background: var(--bg1); color: var(--text); border-color: var(--border);"></textarea>
          <div id="userCancelReasonError" class="text-danger small mt-1 d-none">Please enter a reason before cancelling your order.</div>
        </div>
        <div class="modal-footer border-0 pt-0">
          <button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Keep Order</button>
          <button type="submit" class="btn btn-danger rounded-pill px-4 fw-semibold">Confirm Cancellation</button>
        </div>
      </form>
    </div>
  </div>
</div>

<style>
#orderTabs .nav-link.active {
    background-color: var(--accent);
    color: white !important;
}
</style>

<script>
async function loadUserLocations(type, parent_id, order_id) {
    const types = ['province', 'district', 'sector', 'cell', 'village'];
    const idx = types.indexOf(type);
    
    for (let i = idx; i < types.length; i++) {
        const el = document.getElementById('sel_' + types[i] + '_' + order_id);
        if (el) {
            el.innerHTML = '<option value="">Select ' + types[i].charAt(0).toUpperCase() + types[i].slice(1) + '</option>';
            if (i > idx) el.disabled = true;
        }
    }
    
    if (type !== 'province' && !parent_id) return;
    
    const targetEl = document.getElementById('sel_' + type + '_' + order_id);
    if (!targetEl) return;
    
    targetEl.disabled = true;
    targetEl.innerHTML = '<option value="">Loading...</option>';
    
    try {
        const res = await fetch(`api_locations.php?type=${type}&parent_id=${parent_id || ''}`);
        const json = await res.json();
        
        targetEl.innerHTML = '<option value="">Select ' + type.charAt(0).toUpperCase() + type.slice(1) + '</option>';
        if (json.status === 'success') {
            json.data.forEach(item => {
                const opt = document.createElement('option');
                opt.value = item.id;
                opt.textContent = item.name;
                targetEl.appendChild(opt);
            });
            targetEl.disabled = false;
        } else {
            throw new Error(json.message || 'Error from API');
        }
    } catch (e) {
        console.error('Failed to load locations', e);
        targetEl.innerHTML = '<option value="">Error loading</option>';
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const modals = document.querySelectorAll('.modal[id^="editLocationModal"]');
    modals.forEach(modal => {
        modal.addEventListener('show.bs.modal', function(e) {
            const orderId = this.id.replace('editLocationModal', '');
            const provSelect = document.getElementById('sel_province_' + orderId);
            if (provSelect && provSelect.options.length <= 1) {
                loadUserLocations('province', '', orderId);
            }
        });
    });
});

document.addEventListener("DOMContentLoaded", function() {
    const cancelForm = document.getElementById('userCancelOrderForm');
    if (cancelForm) {
        cancelForm.addEventListener('submit', function(e) {
            const input = document.getElementById('userCancelOrderReasonInput');
            const err = document.getElementById('userCancelReasonError');
            if (!input || !input.value.trim()) {
                e.preventDefault();
                if (err) err.classList.remove('d-none');
                if (input) input.focus();
            } else if (err) {
                err.classList.add('d-none');
            }
        });
    }

    const urlParams = new URLSearchParams(window.location.search);
    const tab = urlParams.get('tab');
    if (tab) {
        const tabEl = document.querySelector(`button[data-bs-target="#${tab}"]`);
        if (tabEl) {
            const bootstrapTab = new bootstrap.Tab(tabEl);
            bootstrapTab.show();
        }
    }
});

function openUserCancelOrderModal(orderId, orderRef) {
    const idInput = document.getElementById('userCancelOrderId');
    const refSpan = document.getElementById('userCancelOrderRef');
    const reasonInput = document.getElementById('userCancelOrderReasonInput');
    const err = document.getElementById('userCancelReasonError');
    if (idInput) idInput.value = orderId;
    if (refSpan) refSpan.textContent = orderRef || ('#' + orderId);
    if (reasonInput) reasonInput.value = '';
    if (err) err.classList.add('d-none');
    document.querySelectorAll('.user-cancel-preset-btn').forEach(b => b.classList.remove('active', 'btn-danger', 'text-white'));
    const modalEl = document.getElementById('userCancelOrderModal');
    if (modalEl) {
        bootstrap.Modal.getOrCreateInstance(modalEl).show();
        setTimeout(() => { if (reasonInput) reasonInput.focus(); }, 250);
    }
}

function selectUserCancelPreset(reason) {
    const reasonInput = document.getElementById('userCancelOrderReasonInput');
    const err = document.getElementById('userCancelReasonError');
    if (reasonInput) {
        reasonInput.value = reason;
        reasonInput.focus();
    }
    if (err) err.classList.add('d-none');
    document.querySelectorAll('.user-cancel-preset-btn').forEach(btn => {
        const match = btn.dataset.reason === reason;
        btn.classList.toggle('btn-danger', match);
        btn.classList.toggle('text-white', match);
        btn.classList.toggle('btn-outline-secondary', !match);
    });
}
</script>

<?php require_once 'includes/footer.php'; ?>
