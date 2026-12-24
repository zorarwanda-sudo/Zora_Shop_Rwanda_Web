<?php
require_once __DIR__ . '/../core/config.php';

header('Content-Type: application/json; charset=utf-8');

// Verify admin permissions
if (!isset($_SESSION['user_id']) || !in_array($_SESSION['role'], ['admin', 'store_manager', 'data_entry'], true)) {
    http_response_code(403);
    echo json_encode(['duplicate' => false, 'error' => 'Unauthorized access']);
    exit;
}

// Support JSON body or standard form POST/GET
$raw_input = file_get_contents('php://input');
$json_data = json_decode($raw_input, true);

if (is_array($json_data)) {
    $product_name = trim($json_data['name'] ?? '');
    $product_id = (int)($json_data['product_id'] ?? 0);
    $variations = is_array($json_data['variations'] ?? null) ? $json_data['variations'] : [];
} else {
    $product_name = trim($_REQUEST['name'] ?? '');
    $product_id = (int)($_REQUEST['product_id'] ?? 0);
    $variations_raw = $_REQUEST['variations'] ?? [];
    if (is_string($variations_raw)) {
        $variations = json_decode($variations_raw, true) ?: [];
    } else {
        $variations = is_array($variations_raw) ? $variations_raw : [];
    }
}

$res = check_product_variant_duplicate($conn, $product_name, $product_id, $variations);

echo json_encode($res);
exit;
