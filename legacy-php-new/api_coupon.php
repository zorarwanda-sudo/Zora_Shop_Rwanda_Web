<?php
require_once 'core/config.php';

header('Content-Type: application/json');

if (!isset($_GET['code'])) {
    echo json_encode(['status' => 'error', 'message' => 'No coupon code provided.']);
    exit;
}

$code = clean_input($conn, strtoupper($_GET['code']));

$query = "SELECT * FROM coupons WHERE code = '$code' AND is_active = 1";
$result = mysqli_query($conn, $query);

if ($result && mysqli_num_rows($result) > 0) {
    $coupon = mysqli_fetch_assoc($result);
    
    // Check expiry against current local Kigali time
    if (!empty($coupon['expiry_date']) && $coupon['expiry_date'] !== '0000-00-00 00:00:00') {
        $exp_ts = strtotime($coupon['expiry_date']);
        if ($exp_ts !== false && time() >= $exp_ts) {
            echo json_encode(['status' => 'error', 'message' => 'This coupon has expired.']);
            exit;
        }
    }
    
    echo json_encode([
        'status' => 'success',
        'type' => $coupon['discount_type'], // 'percentage' or 'fixed'
        'value' => (float)$coupon['discount_value'],
        'product_id' => $coupon['product_id'] ? (int)$coupon['product_id'] : null,
        'message' => 'Coupon applied successfully!'
    ]);
} else {
    echo json_encode(['status' => 'error', 'message' => 'Invalid or inactive coupon.']);
}
