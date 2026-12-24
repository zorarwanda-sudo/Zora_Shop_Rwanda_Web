<?php
require_once 'core/config.php';

header('Content-Type: application/json; charset=utf-8');

$term = trim($_GET['q'] ?? '');
if (mb_strlen($term) < 2) {
    echo json_encode([]);
    exit;
}

$escaped_term = mysqli_real_escape_string($conn, $term);
$query = "SELECT p.id, p.name, p.image
          FROM products p
          WHERE p.status = 'active'
            AND " . public_available_stock_sql('p') . "
            AND (p.name LIKE '%$escaped_term%' OR p.tags LIKE '%$escaped_term%')
          ORDER BY CASE WHEN p.name LIKE '$escaped_term%' THEN 0 ELSE 1 END, p.name ASC
          LIMIT 8";
$result = mysqli_query($conn, $query);
$suggestions = [];
if ($result) {
    while ($product = mysqli_fetch_assoc($result)) {
        $suggestions[] = [
            'id' => (int)$product['id'],
            'code' => encode_id((int)$product['id']),
            'url' => product_url((int)$product['id']),
            'name' => $product['name'],
            'image' => $product['image']
        ];
    }
}

echo json_encode($suggestions, JSON_UNESCAPED_UNICODE);
