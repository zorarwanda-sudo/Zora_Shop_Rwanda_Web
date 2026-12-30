<?php
require_once 'core/config.php';

header('Content-Type: application/json');

$offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 10;
if ($limit > 50) $limit = 50;
if ($offset < 0) $offset = 0;

$wishlist_product_ids = [];
if (isset($_SESSION['user_id'])) {
    $uid = (int)$_SESSION['user_id'];
    $w_res = mysqli_query($conn, "SELECT product_id FROM wishlist WHERE user_id = $uid");
    if ($w_res) {
        while ($w_row = mysqli_fetch_assoc($w_res)) {
            $wishlist_product_ids[] = $w_row['product_id'];
        }
    }
}

// Global order status for button text
$status_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_status'");
$store_order_status = ($status_q && mysqli_num_rows($status_q) > 0) ? mysqli_fetch_assoc($status_q)['setting_value'] : 'enable';

$msg_key = (!empty($is_rw)) ? 'store_order_message_rw' : 'store_order_message';
$msg_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = '$msg_key'");
$store_order_message = ($msg_q && mysqli_num_rows($msg_q) > 0) ? mysqli_fetch_assoc($msg_q)['setting_value'] : '';
if (empty($store_order_message) && !empty($is_rw)) {
    $fallback_msg_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_message'");
    $store_order_message = ($fallback_msg_q && mysqli_num_rows($fallback_msg_q) > 0) ? mysqli_fetch_assoc($fallback_msg_q)['setting_value'] : '';
}

// Render product card helper
function render_product_card_api($p, $wishlist_ids, $order_status, $order_msg) {
    $is_fav = in_array($p['id'], $wishlist_ids);
    $fav_active = $is_fav ? 'active' : '';
    ob_start();
    ?>
    <div class="col-5th">
      <div class="product-card h-100">
        <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="text-decoration-none">
            <div class="product-image">
              <?php
              $p_img_src = product_image_url($p['image'] ?? '');
              if (!empty($p_img_src)): ?>
                  <img src="<?= htmlspecialchars($p_img_src) ?>" alt="<?= htmlspecialchars($p['name']) ?>" loading="lazy" decoding="async" width="300" height="300">
              <?php else: ?>
                  <i class="fas fa-box text-muted"></i>
              <?php endif; ?>
              <?php if($p['stock'] <= 0): ?>
                  <div class="product-badge sale bg-danger text-white"><?= __('out_of_stock') ?></div>
              <?php endif; ?>
              <?php if(isset($p['is_new']) && $p['is_new']): ?>
                  <div class="product-badge bg-success text-white" style="left:auto;right:12px;"><?= __('new_badge') ?></div>
              <?php endif; ?>
              <div class="product-wishlist <?= $fav_active ?>" onclick="toggleWishlist('<?= encode_id((int) $p['id']) ?>', this); event.preventDefault(); event.stopPropagation();"><i class="fas fa-heart"></i></div>
            </div>
        </a>
        <div class="product-body">
          <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="text-decoration-none"><div class="product-name notranslate"><?= htmlspecialchars($p['name']) ?></div></a>

          <?php if (is_discount_active($p)): ?>
              <div class="product-price"<?= !empty($p['discount_expiry']) && $p['discount_expiry'] !== '0000-00-00 00:00:00' ? ' data-discount-expiry-ms="' . (strtotime($p['discount_expiry']) * 1000) . '" data-regular-price-html="' . htmlspecialchars(number_format($p['price'], 0) . ' RFW', ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
                  <span class="text-danger fw-bold"><?= number_format($p['discount_price'], 0) ?> RFW</span>
                  <del class="product-price-old"><?= number_format($p['price'], 0) ?> RFW</del>
              </div>
          <?php else: ?>
              <div class="product-price"><?= number_format($p['price'], 0) ?> RFW</div>
          <?php endif; ?>
          <?php
          $btn_disabled = ($p['stock'] <= 0 || $order_status === 'disable') ? 'disabled' : '';
          if ($order_status === 'disable') {
              $btn_text = htmlspecialchars($order_msg);
          } else {
              $btn_text = __('add_to_cart');
          }
          ?>
          <?php if ($btn_disabled): ?>
              <button class="btn-add-cart" disabled><i class="fas fa-shopping-cart me-1"></i><?= $btn_text ?></button>
          <?php else: ?>
              <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="btn-add-cart text-decoration-none"><i class="fas fa-shopping-cart me-1"></i><?= $btn_text ?></a>
          <?php endif; ?>
        </div>
      </div>
    </div>
    <?php
    return ob_get_clean();
}

$query = "SELECT p.*, c.name as cat_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE " . public_available_stock_sql() . " AND p.status = 'active' ORDER BY p.id ASC LIMIT $limit OFFSET $offset";
$result = mysqli_query($conn, $query);

$html = '';
$count = 0;
if ($result) {
    while ($p = mysqli_fetch_assoc($result)) {
        $html .= render_product_card_api($p, $wishlist_product_ids, $store_order_status, $store_order_message);
        $count++;
    }
}

// Check total remaining
$total_query = mysqli_query($conn, "SELECT COUNT(*) as total FROM products p WHERE " . public_available_stock_sql() . " AND p.status = 'active'");
$total_products = ($total_query && $t_row = mysqli_fetch_assoc($total_query)) ? (int)$t_row['total'] : 0;
$has_more = ($offset + $count) < $total_products;

echo json_encode([
    'status' => 'success',
    'html' => $html,
    'count' => $count,
    'has_more' => $has_more,
    'total' => $total_products,
    'next_offset' => $offset + $count
]);
exit;
