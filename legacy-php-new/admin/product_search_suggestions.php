<?php
require_once __DIR__ . '/../core/config.php';

header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id']) || !in_array($_SESSION['role'] ?? '', ['admin', 'store_manager', 'data_entry'], true)) {
    http_response_code(403);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

$term = isset($_GET['q']) && is_string($_GET['q']) ? trim($_GET['q']) : '';
if (mb_strlen($term) < 2) {
    echo json_encode([]);
    exit;
}

$is_data_entry = (($_SESSION['role'] ?? '') === 'data_entry');
$current_uid = (int)($_SESSION['user_id'] ?? 0);
$creator_filter_sql = $is_data_entry ? " AND created_by = $current_uid" : "";

$query = "SELECT id, name, brand, sku, image
          FROM products
          WHERE (name LIKE ?
             OR COALESCE(brand, '') LIKE ?
             OR COALESCE(sku, '') LIKE ?
             OR COALESCE(tags, '') LIKE ?)$creator_filter_sql
          ORDER BY CASE WHEN name LIKE ? THEN 0 ELSE 1 END, name ASC
          LIMIT 8";
$statement = mysqli_prepare($conn, $query);
if (!$statement) {
    error_log('Unable to prepare admin product suggestions query: ' . mysqli_error($conn));
    http_response_code(500);
    echo json_encode(['error' => 'Search suggestions are temporarily unavailable']);
    exit;
}

$like_term = '%' . $term . '%';
$prefix_term = $term . '%';
mysqli_stmt_bind_param($statement, 'sssss', $like_term, $like_term, $like_term, $like_term, $prefix_term);
if (!mysqli_stmt_execute($statement)) {
    error_log('Unable to execute admin product suggestions query: ' . mysqli_stmt_error($statement));
    http_response_code(500);
    echo json_encode(['error' => 'Search suggestions are temporarily unavailable']);
    mysqli_stmt_close($statement);
    exit;
}

$result = mysqli_stmt_get_result($statement);
$suggestions = [];
while ($product = mysqli_fetch_assoc($result)) {
    $suggestions[] = [
        'id' => (int)$product['id'],
        'name' => $product['name'],
        'brand' => $product['brand'] ?? '',
        'sku' => $product['sku'] ?? '',
        'image' => $product['image'] ?? ''
    ];
}

mysqli_stmt_close($statement);
echo json_encode($suggestions, JSON_UNESCAPED_UNICODE);
