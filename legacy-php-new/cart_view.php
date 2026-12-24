<?php
require_once 'core/config.php';
require_once 'includes/header.php';

$cart_items = [];
$total = 0;
$category_ids = [];

if (isset($_SESSION['cart']) && !empty($_SESSION['cart'])) {
    $product_ids = array_unique(array_column($_SESSION['cart'], 'product_id'));
    $ids = empty($product_ids) ? '0' : implode(',', array_map('intval', $product_ids));
    $result = mysqli_query($conn, "SELECT id, name, price, discount_price, discount_expiry, image, category_id FROM products WHERE id IN ($ids)");
    
    $products_data = [];
    while ($row = mysqli_fetch_assoc($result)) {
        $products_data[$row['id']] = $row;
        if ($row['category_id']) {
            $category_ids[] = $row['category_id'];
        }
    }
    
    $color_images = [];
    $color_prices = [];
    $img_res = mysqli_query($conn, "SELECT product_id, color_name, image_path, price FROM product_images WHERE product_id IN ($ids)");
    if ($img_res) {
        while ($img_row = mysqli_fetch_assoc($img_res)) {
            $color_images[$img_row['product_id']][$img_row['color_name']] = $img_row['image_path'];
            if (!empty($img_row['price']) && (float)$img_row['price'] > 0) {
                $color_prices[$img_row['product_id']][$img_row['color_name']] = (float)$img_row['price'];
            }
        }
    }

    foreach ($_SESSION['cart'] as $cart_key => $item) {
        $pid = $item['product_id'];
        if (isset($products_data[$pid])) {
            $row = $products_data[$pid];
            $row['cart_key'] = $cart_key;
            $row['quantity'] = $item['quantity'];
            $row['variant_name'] = $item['variant_name'] ?? '';
            $row['color'] = $item['color'] ?? '';
            $row['size'] = $item['size'] ?? '';

            // Determine price: variation price first, then product discount/base price
            $has_discount = false;
            if (!empty($item['custom_price']) && (float)$item['custom_price'] > 0) {
                $actual_price = (float)$item['custom_price'];
            } elseif (!empty($row['color']) && isset($color_prices[$pid][$row['color']])) {
                $actual_price = $color_prices[$pid][$row['color']];
            } else {
                $has_discount = is_discount_active($row);
                $actual_price = $has_discount ? $row['discount_price'] : $row['price'];
            }

            $row['price_to_show'] = $actual_price;
            $row['has_discount'] = $has_discount;
            $row['subtotal'] = $item['quantity'] * $actual_price;
            
            if (!empty($item['selected_image'])) {
                $row['image'] = $item['selected_image'];
            } elseif (!empty($item['color']) && isset($color_images[$pid][$item['color']])) {
                $row['image'] = $color_images[$pid][$item['color']];
            }
            
            $total += $row['subtotal'];
            $cart_items[] = $row;
        }
    }
}

$status_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_status'");
$store_order_status = ($status_q && mysqli_num_rows($status_q) > 0) ? mysqli_fetch_assoc($status_q)['setting_value'] : 'enable';

$msg_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_message'");
$store_order_message = ($msg_q && mysqli_num_rows($msg_q) > 0) ? mysqli_fetch_assoc($msg_q)['setting_value'] : 'Ordering is temporarily disabled.';
?>

<div class="container py-5">
    <?php if ($store_order_status !== 'enable'): ?>
    <div class="alert <?= $store_order_status === 'disable' ? 'alert-danger' : 'alert-warning' ?> d-flex align-items-center mb-4 border-0 shadow-sm" role="alert">
        <i class="fas <?= $store_order_status === 'disable' ? 'fa-ban' : 'fa-clock' ?> fs-4 me-3"></i>
        <div>
            <strong><?= __('notice') ?></strong> <?= htmlspecialchars($store_order_message) ?>
        </div>
    </div>
    <?php endif; ?>

    <h2 class="section-title mb-4"><?= __('shopping_cart') ?></h2>
    
    <?php if(empty($cart_items)): ?>
        <div class="text-center py-5">
            <i class="fas fa-shopping-cart text-muted" style="font-size:4rem"></i>
            <h3 class="mt-4"><?= __('cart_empty') ?></h3>
            <a href="shop.php" class="btn-hero mt-3 text-decoration-none"><?= __('continue_shopping') ?></a>
        </div>
    <?php else: ?>
        <div class="row g-4">
            <div class="col-lg-8">
                <div class="admin-card p-3">
                    <div class="table-responsive">
                    <table class="table align-middle">
                        <thead>
                            <tr>
                                <th><?= __('image') ?></th>
                                <th><?= __('product') ?></th>
                                <th><?= __('price') ?></th>
                                <th><?= __('quantity') ?></th>
                                <th><?= __('subtotal') ?></th>
                                <th><?= __('action') ?></th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach($cart_items as $item): ?>
                            <tr>
                                <td>
                                    <?php if(isset($item['image']) && $item['image'] && file_exists('uploads/' . $item['image'])): ?>
                                        <img src="uploads/<?= htmlspecialchars($item['image']) ?>" alt="<?= htmlspecialchars($item['name']) ?>" style="width:50px;height:50px;object-fit:cover;border-radius:4px;">
                                    <?php else: ?>
                                        <div class="bg-secondary d-flex align-items-center justify-content-center" style="width:50px;height:50px;border-radius:4px;"><i class="fas fa-box text-white"></i></div>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <?php if (!empty($item['variant_name'])): ?>
                                        <span class="notranslate fw-bold"><?= htmlspecialchars($item['variant_name']) ?></span>
                                    <?php else: ?>
                                        <span class="notranslate"><?= htmlspecialchars($item['name']) ?></span>
                                    <?php endif; ?>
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
                                </td>
                                <td<?= ($item['has_discount'] && !empty($item['discount_expiry']) && $item['discount_expiry'] !== '0000-00-00 00:00:00') ? ' class="cart-discount-price-cell" data-discount-expiry-ms="' . (strtotime($item['discount_expiry']) * 1000) . '" data-regular-price-html="' . htmlspecialchars(number_format($item['price'], 0) . ' RWF', ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
                                    <?php if ($item['has_discount']): ?>
                                        <del class="text-muted d-block" style="font-size:0.8rem;"><?= number_format($item['price'], 0) ?> RWF</del>
                                        <span class="text-danger fw-bold"><?= number_format($item['price_to_show'], 0) ?> RWF</span>
                                    <?php else: ?>
                                        <?= number_format($item['price_to_show'], 0) ?> RWF
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <div class="cart-quantity-control">
                                        <form action="core/cart_actions.php" method="POST">
                                            <input type="hidden" name="action" value="update_quantity">
                                            <input type="hidden" name="cart_key" value="<?= htmlspecialchars($item['cart_key']) ?>">
                                            <input type="hidden" name="change" value="-1">
                                            <button type="submit" aria-label="Decrease quantity">−</button>
                                        </form>
                                        <span><?= (int)$item['quantity'] ?></span>
                                        <form action="core/cart_actions.php" method="POST">
                                            <input type="hidden" name="action" value="update_quantity">
                                            <input type="hidden" name="cart_key" value="<?= htmlspecialchars($item['cart_key']) ?>">
                                            <input type="hidden" name="change" value="1">
                                            <button type="submit" aria-label="Increase quantity">+</button>
                                        </form>
                                    </div>
                                </td>
                                <td><?= number_format($item['subtotal'], 0) ?> RWF</td>
                                <td>
                                    <form action="core/cart_actions.php" method="POST" style="display:inline;">
                                        <input type="hidden" name="action" value="remove_item">
                                        <input type="hidden" name="cart_key" value="<?= htmlspecialchars($item['cart_key']) ?>">
                                        <button class="btn btn-sm btn-danger"><i class="fas fa-trash"></i></button>
                                    </form>
                                </td>
                            </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                    </div>
                </div>
            </div>
            <div class="col-lg-4">
                <div class="order-summary-card">
                    <div class="admin-card-title mb-3"><?= __('order_summary') ?></div>
                    <div class="order-row"><span class="text-muted-custom"><?= __('subtotal') ?></span><span><?= number_format($total, 0) ?> RWF</span></div>
                    <div class="order-row"><span class="text-muted-custom"><?= __('shipping') ?></span><span class="gold" style="font-size: 0.82rem;">Due to selected location</span></div>
                    <div class="order-row total"><span><?= __('total') ?></span><span><?= number_format($total, 0) ?> RWF</span></div>
                    
                    <?php if ($store_order_status === 'disable'): ?>
                        <button disabled class="btn btn-secondary w-100 mt-4 text-center border-0 py-3" style="font-weight: 600; cursor: not-allowed;"><?= __('checkout_disabled') ?></button>
                    <?php else: ?>
                        <a href="checkout.php" class="btn-hero w-100 mt-4 text-center text-decoration-none d-block"><?= __('proceed_checkout') ?></a>
                    <?php endif; ?>
                </div>
            </div>
        </div>
        
        <?php 
        $cat_ids_str = !empty($category_ids) ? implode(',', array_unique($category_ids)) : '0';
        $related_query = "SELECT id, name, price, discount_price, discount_expiry, image FROM products WHERE category_id IN ($cat_ids_str) AND id NOT IN ($ids) AND stock > 0 LIMIT 4";
        $related_result = mysqli_query($conn, $related_query);
        if(mysqli_num_rows($related_result) > 0):
        ?>
        <div class="mt-5">
            <h3 class="section-title mb-4" style="font-size: 1.5rem;"><?= __('related_products') ?></h3>
            <div class="row g-4">
                <?php while($rp = mysqli_fetch_assoc($related_result)): ?>
                <div class="col-md-3 col-6">
                    <div class="product-card" onclick="window.location.href='<?= htmlspecialchars(product_url((int) $rp['id']), ENT_QUOTES, 'UTF-8') ?>'">
                        <div class="product-image">
                            <?php if(isset($rp['image']) && $rp['image'] && file_exists('uploads/' . $rp['image'])): ?>
                                <img src="uploads/<?= htmlspecialchars($rp['image']) ?>" alt="<?= htmlspecialchars($rp['name']) ?>" style="width:100%;height:100%;object-fit:cover;">
                            <?php else: ?>
                                <i class="fas fa-box text-muted"></i>
                            <?php endif; ?>
                        </div>
                        <div class="product-body">
                            <div class="product-name notranslate"><?= htmlspecialchars($rp['name']) ?></div>

                            <?php if (is_discount_active($rp)): ?>
                                <div class="product-price"<?= !empty($rp['discount_expiry']) && $rp['discount_expiry'] !== '0000-00-00 00:00:00' ? ' data-discount-expiry-ms="' . (strtotime($rp['discount_expiry']) * 1000) . '" data-regular-price-html="' . htmlspecialchars(number_format($rp['price'], 0) . ' RWF', ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
                                    <span class="text-danger fw-bold"><?= number_format($rp['discount_price'], 0) ?> RWF</span>
                                    <del class="text-muted ms-2" style="font-size: 0.8rem;"><?= number_format($rp['price'], 0) ?> RWF</del>
                                </div>
                            <?php else: ?>
                                <div class="product-price"><?= number_format($rp['price'], 0) ?> RWF</div>
                            <?php endif; ?>
                            <form action="core/actions.php" method="POST" class="mt-2" onclick="event.stopPropagation()">
                                <input type="hidden" name="action" value="add_to_cart">
                                <input type="hidden" name="product_code" value="<?= encode_id((int) $rp['id']) ?>">
                                <input type="hidden" name="quantity" value="1">
                                <?php
                                global $store_order_status, $store_order_message;
                                $btn_disabled = ($store_order_status === 'disable') ? 'disabled' : '';
                                if ($store_order_status === 'disable') {
                                    $btn_text = htmlspecialchars($store_order_message);
                                } else {
                                    $btn_text = __('add_to_cart');
                                }
                                ?>
                                <button type="submit" class="btn-add-cart w-100 notranslate" <?= $btn_disabled ?>><i class="fas fa-shopping-cart me-2"></i><?= $btn_text ?></button>
                            </form>
                        </div>
                    </div>
                </div>
                <?php endwhile; ?>
            </div>
        </div>
        <?php endif; ?>

    <?php endif; ?>
</div>

<?php require_once 'includes/footer.php'; ?>
