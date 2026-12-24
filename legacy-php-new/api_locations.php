<?php
require_once 'core/config.php';

if (!headers_sent()) {
    header('Content-Type: application/json');
}

$parent_id = isset($_GET['parent_id']) && $_GET['parent_id'] !== '' ? (int)$_GET['parent_id'] : null;
$type = isset($_GET['type']) ? clean_input($conn, $_GET['type']) : 'province';
$all = isset($_GET['all']) && $_GET['all'] == '1';
$search = isset($_GET['search']) ? clean_input($conn, $_GET['search']) : '';

if (!empty($search)) {
    // Global search across all types with full parent hierarchy
    $sql = "SELECT l.id, l.name, l.type, l.delivery_fee, l.parent_id, p.name AS parent_name,
                   CONCAT_WS(' > ', NULLIF(ppp.name, ''), NULLIF(pp.name, ''), NULLIF(p.name, '')) AS hierarchy
            FROM rwanda_locations l
            LEFT JOIN rwanda_locations p ON l.parent_id = p.id
            LEFT JOIN rwanda_locations pp ON p.parent_id = pp.id
            LEFT JOIN rwanda_locations ppp ON pp.parent_id = ppp.id
            WHERE l.name LIKE '%$search%' 
            ORDER BY FIELD(l.type, 'district', 'province', 'sector', 'cell', 'village'), l.name ASC LIMIT 50";
} elseif ($all) {
    // Return all locations of this type, with optional parent_id filtering if provided
    $sql = "SELECT c.id, c.name, c.type, c.delivery_fee, c.parent_id, p.name AS parent_name
            FROM rwanda_locations c
            LEFT JOIN rwanda_locations p ON c.parent_id = p.id
            WHERE c.type = '$type'";
    if ($parent_id !== null) {
        $sql .= " AND c.parent_id = $parent_id";
    }
    $sql .= " ORDER BY p.name ASC, c.name ASC";
} else {
    if ($type === 'village') {
        $sql = "SELECT v.id, v.delivery_fee, v.parent_id,
                   COALESCE(
                       NULLIF(CONCAT(v.name, ' (', CONCAT_WS(', ', NULLIF(c.name, ''), NULLIF(s.name, ''), NULLIF(d.name, ''), NULLIF(p.name, '')), ')'), ''),
                       v.name
                   ) AS name
            FROM rwanda_locations v
            LEFT JOIN rwanda_locations c ON v.parent_id = c.id
            LEFT JOIN rwanda_locations s ON c.parent_id = s.id
            LEFT JOIN rwanda_locations d ON s.parent_id = d.id
            LEFT JOIN rwanda_locations p ON d.parent_id = p.id
            WHERE v.type = 'village'";
    } else {
        $sql = "SELECT id, name, delivery_fee, parent_id FROM rwanda_locations WHERE type = '$type'";
    }
    
    if ($parent_id !== null) {
        $sql .= " AND " . ($type === 'village' ? "v." : "") . "parent_id = $parent_id";
    } else {
        $sql .= " AND " . ($type === 'village' ? "v." : "") . "parent_id IS NULL";
    }
    $sql .= " ORDER BY " . ($type === 'village' ? "v." : "") . "name ASC";
}

$result = mysqli_query($conn, $sql);
$locations = [];
if ($result) {
    while ($row = mysqli_fetch_assoc($result)) {
        $loc = [
            'id' => (int)$row['id'],
            'name' => $row['name'],
            'delivery_fee' => (float)$row['delivery_fee'],
            'parent_id' => isset($row['parent_id']) ? (int)$row['parent_id'] : null
        ];
        if (isset($row['type'])) {
            $loc['type'] = $row['type'];
        }
        if (isset($row['parent_name']) && $row['parent_name']) {
            $loc['parent_name'] = $row['parent_name'];
        }
        if (isset($row['hierarchy']) && $row['hierarchy']) {
            $loc['hierarchy'] = $row['hierarchy'];
        } elseif (isset($row['parent_name']) && $row['parent_name']) {
            $loc['hierarchy'] = $row['parent_name'];
        } else {
            $loc['hierarchy'] = '';
        }
        $locations[] = $loc;
    }
}

echo json_encode(['status' => 'success', 'data' => $locations]);
