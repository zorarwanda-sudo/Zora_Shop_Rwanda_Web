<?php
require_once 'core/config.php';

$order_code = $_GET['code'] ?? '';
$order_id = is_string($order_code) ? decode_id($order_code) : null;

if ($order_id === null && isset($_GET['id'])) {
    $legacy_order_id = (int) $_GET['id'];
    if ($legacy_order_id > 0) {
        $location = order_success_url($legacy_order_id);
        if ($location !== '') {
            header('Location: ' . $location, true, 301);
            exit;
        }
    }
}

$order_id = (int) $order_id;
if ($order_id === 0) {
    header("Location: ./");
    exit;
}

// Check session to allow viewing it immediately after placing
if (!isset($_SESSION['last_order_id']) || $_SESSION['last_order_id'] != $order_id) {
    header("Location: " . order_track_url($order_id));
    exit;
}

$query = "SELECT * FROM orders WHERE id = $order_id";
$result = mysqli_query($conn, $query);
if (mysqli_num_rows($result) === 0) {
    header("Location: ./");
    exit;
}

$order = mysqli_fetch_assoc($result);

// Fetch ordered items with product name, variant options, small image, quantity, and price
$order_items = [];
$subtotal = 0;
$items_list_q = "SELECT oi.product_id, COALESCE(p.name, CONCAT('Product #', oi.product_id)) AS name, p.image AS default_image, oi.color, oi.size, SUM(oi.quantity) AS quantity, oi.price,
    (SELECT image_path FROM product_images WHERE product_id = oi.product_id AND color_name = oi.color COLLATE utf8mb4_unicode_ci LIMIT 1) AS color_image
    FROM order_items oi
    LEFT JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = $order_id
    GROUP BY oi.product_id, oi.color, oi.size, oi.price, p.name, p.image";
$items_list_res = mysqli_query($conn, $items_list_q);
if ($items_list_res) {
    while ($item_row = mysqli_fetch_assoc($items_list_res)) {
        $qty = (int)($item_row['quantity'] ?? 0);
        $unit_price = (float)($item_row['price'] ?? 0);
        $line_total = $qty * $unit_price;
        $subtotal += $line_total;
        $item_row['quantity'] = $qty;
        $item_row['price'] = $unit_price;
        $item_row['line_total'] = $line_total;
        $order_items[] = $item_row;
    }
}

$total_amount = $order['total_amount'];
$shipping_and_other = $total_amount - $subtotal;

$ussd_amount = round($total_amount);
$ussd_code = "*182*8*1* 675349*" . $ussd_amount . "#";
$ussd_link = "tel:" . urlencode("*182*8*1*675349*" . $ussd_amount . "#"); // Actual link without space

// Determine email
$email_display = $order['guest_email'];
if (!empty($order['user_id'])) {
    $u_q = mysqli_query($conn, "SELECT email FROM users WHERE id = " . $order['user_id']);
    if ($u_q && mysqli_num_rows($u_q) > 0) {
        $u_row = mysqli_fetch_assoc($u_q);
        $email_display = $u_row['email'];
    }
}
if (empty($email_display)) {
    $email_display = "N/A";
}

require_once 'includes/header.php';
?>

<div class="container py-5">
    <div class="text-center mb-5">
        <i class="fas fa-check-circle text-success mb-3" style="font-size: 4rem;"></i>
        <h2 class="section-title">Thank you for shopping with us!</h2>
        <p class="text-muted-custom mb-2" style="font-size: 1.1rem;">We truly appreciate your business. Your order is now being processed.</p>
        <p class="text-muted-custom small" style="max-width: 600px; margin: 0 auto; line-height: 1.5;">
            A confirmation email has been sent to <strong><?= htmlspecialchars($email_display) ?></strong> with your product details.<br>
            You can always check the status of your order by clicking the <strong>Track Your Order</strong> button below and entering your Order Number.
        </p>
    </div>

    <div class="row justify-content-center">
        <div class="col-md-8 col-lg-6">
            
            <div class="admin-card p-4 mb-4 shadow-sm" style="background: var(--bg2);">
                <h4 class="admin-card-title mb-3">Order Details</h4>
                <div class="d-flex justify-content-between mb-2">
                    <span class="text-muted-custom">Order Number:</span>
                    <span class="fw-bold"><?= htmlspecialchars($order['order_number']) ?></span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                    <span class="text-muted-custom">Email:</span>
                    <span><?= htmlspecialchars($email_display) ?></span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                    <span class="text-muted-custom">Status:</span>
                    <span class="badge bg-warning text-dark px-3 py-2" style="border-radius: 50px;"><?= htmlspecialchars($order['status'] ?? 'Pending') ?></span>
                </div>
            </div>

            <div class="admin-card p-4 mb-4 shadow-sm" style="background: var(--bg2);">
                <h4 class="admin-card-title mb-3">Ordered Products</h4>
                <?php if (!empty($order_items)): ?>
                <div class="table-responsive">
                    <table class="table table-borderless align-middle mb-0" style="color: var(--text);">
                        <thead style="border-bottom: 1px solid var(--border); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text3);">
                            <tr>
                                <th class="ps-0 py-2">Product</th>
                                <th class="text-center py-2">Qty</th>
                                <th class="text-end py-2">Price</th>
                                <th class="text-end pe-0 py-2">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($order_items as $oi):
                                $raw_img = !empty($oi['color_image']) ? $oi['color_image'] : ($oi['default_image'] ?? '');
                                $img_src = function_exists('product_image_url') ? product_image_url($raw_img) : ($raw_img !== '' ? 'uploads/' . $raw_img : '');
                                $disp_color = trim((string)($oi['color'] ?? ''));
                                $disp_size = trim((string)($oi['size'] ?? ''));
                                if ($disp_size === '' && $disp_color !== '') {
                                    if (strpos($disp_color, ' / ') !== false) {
                                        [$disp_color, $disp_size] = array_map('trim', explode(' / ', $disp_color, 2));
                                    } elseif (strpos($disp_color, ' - ') !== false) {
                                        [$disp_color, $disp_size] = array_map('trim', explode(' - ', $disp_color, 2));
                                    }
                                }
                            ?>
                            <tr style="border-bottom: 1px solid var(--border);">
                                <td class="ps-0 py-2">
                                    <div class="d-flex align-items-center gap-2">
                                        <div style="width: 42px; height: 42px; flex-shrink: 0; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); background: #fff; display: flex; align-items: center; justify-content: center;">
                                            <?php if (!empty($img_src)): ?>
                                                <img src="<?= htmlspecialchars($img_src, ENT_QUOTES, 'UTF-8') ?>" alt="<?= htmlspecialchars($oi['name'], ENT_QUOTES, 'UTF-8') ?>" style="width: 100%; height: 100%; object-fit: cover;">
                                            <?php else: ?>
                                                <i class="fas fa-box text-muted" style="font-size: 0.9rem;"></i>
                                            <?php endif; ?>
                                        </div>
                                        <div class="min-w-0">
                                            <div class="fw-semibold notranslate" style="font-size: 0.88rem; line-height: 1.25;"><?= htmlspecialchars($oi['name']) ?></div>
                                            <?php if ($disp_color !== '' || $disp_size !== ''): ?>
                                                <div class="text-muted-custom" style="font-size: 0.74rem;">
                                                    <?= $disp_color !== '' ? htmlspecialchars($disp_color) : '' ?><?= ($disp_color !== '' && $disp_size !== '') ? ' · ' : '' ?><?= $disp_size !== '' ? htmlspecialchars($disp_size) : '' ?>
                                                </div>
                                            <?php endif; ?>
                                        </div>
                                    </div>
                                </td>
                                <td class="text-center py-2 fw-semibold" style="font-size: 0.86rem; white-space: nowrap;"><?= (int)$oi['quantity'] ?></td>
                                <td class="text-end py-2 text-muted-custom" style="font-size: 0.84rem; white-space: nowrap;"><?= number_format($oi['price'], 0) ?> RWF</td>
                                <td class="text-end pe-0 py-2 fw-bold" style="font-size: 0.88rem; white-space: nowrap;"><?= number_format($oi['line_total'], 0) ?> RWF</td>
                            </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
                <?php else: ?>
                    <p class="text-muted-custom small mb-0">No items found for this order.</p>
                <?php endif; ?>
            </div>

            <div class="admin-card p-4 mb-4 shadow-sm" style="background: var(--bg2);">
                <h4 class="admin-card-title mb-3">Payment Summary</h4>
                <div class="d-flex justify-content-between mb-2">
                    <span class="text-muted-custom">Subtotal:</span>
                    <span><?= number_format($subtotal, 0) ?> RWF</span>
                </div>
                <div class="d-flex justify-content-between mb-3 pb-3 border-bottom border-secondary">
                    <span class="text-muted-custom">Shipping & Fees:</span>
                    <span><?= number_format($shipping_and_other, 0) ?> RWF</span>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                    <span class="fw-bold fs-5">Total to Pay:</span>
                    <span class="fw-bold fs-4 gold"><?= number_format($total_amount, 0) ?> RWF</span>
                </div>
            </div>

            <div class="admin-card p-4 text-center shadow-sm" style="background: linear-gradient(135deg, var(--bg2), var(--bg)); border: 1px solid var(--border);">
                <div class="mb-3">
                    <i class="fas fa-mobile-alt text-warning" style="font-size: 2rem;"></i>
                </div>
                <h4 class="mb-3">Pay with Mobile Money</h4>
                
                <a href="<?= $ussd_link ?>" class="btn-primary-full mb-4 py-3 fs-5" style="border-radius: 50px; display: block; max-width: 300px; margin: 0 auto;">
                    <i class="fas fa-hand-pointer me-2"></i> Click to Pay
                </a>
                
                <div class="alert mt-4 p-3" style="background-color: rgba(255,193,7,0.1); border: 1px dashed rgba(255,193,7,0.5); color: var(--text);">
                    <strong>Manual Dial Instruction:</strong><br>
                    <span class="text-muted-custom small">If the button doesn't work, manually dial:</span><br>
                    <span class="fs-5 fw-bold mt-2 d-inline-block gold"><?= htmlspecialchars($ussd_code) ?></span>
                </div>
            </div>
            
            <div class="text-center mt-5">
                <?php $track_link = order_track_url((int)$order['id'], $order['order_number'] ?? ''); ?>
                <a href="<?= htmlspecialchars($track_link, ENT_QUOTES, 'UTF-8') ?>" class="btn-hero-outline">Track Your Order</a>
            </div>
        </div>
    </div>
</div>

<!-- Appreciation Modal -->
<div class="modal fade" id="appreciationModal" tabindex="-1" aria-labelledby="appreciationModalLabel" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content" style="border-radius: 16px; border: none; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.1);">
      <div class="modal-header border-0 pb-4 pt-4 position-relative" style="background: linear-gradient(135deg, var(--primary), var(--accent)); color: white;">
        <h5 class="modal-title w-100 text-center fw-bold" id="appreciationModalLabel" style="font-size: 1.5rem; color: white;">
            <i class="fas fa-gift mb-2 d-block" style="font-size: 2.5rem;"></i>
            Thank You!
        </h5>
        <button type="button" class="btn-close btn-close-white position-absolute" style="top: 15px; right: 15px;" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body text-center p-4 bg-white">
        <p class="fs-5 mb-3 fw-bold text-dark">We truly appreciate your order!</p>
        <p class="text-muted mb-4" style="line-height: 1.6;">
            Your order <strong style="color: var(--primary);"><?= htmlspecialchars($order['order_number'] ?: '#'.$order['id']) ?></strong> has been successfully placed.<br><br>
            You can easily track its status using the <strong>"Track Your Order"</strong> button on this page, or through your User Panel active orders list at any time.
        </p>
        <button type="button" class="btn-primary-full px-5 py-2 fw-bold w-auto" style="border-radius: 30px;" data-bs-dismiss="modal">Got It!</button>
      </div>
    </div>
  </div>
</div>

<script>
document.addEventListener("DOMContentLoaded", function() {
    var myModal = new bootstrap.Modal(document.getElementById('appreciationModal'), {
        keyboard: false
    });
    myModal.show();
});
</script>

<?php require_once 'includes/footer.php'; ?>
