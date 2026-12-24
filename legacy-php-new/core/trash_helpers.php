<?php
/**
 * Unified Trash Schema & Multi-Entity Soft-Delete / Restore Helpers
 */

if (!function_exists('ensure_trash_schema')) {
    function ensure_trash_schema($conn) {
        static $ensured = false;
        if ($ensured || !$conn) return;
        $ensured = true;

        @mysqli_query($conn, "CREATE TABLE IF NOT EXISTS trash (
            id INT AUTO_INCREMENT PRIMARY KEY,
            item_type VARCHAR(50) NOT NULL,
            item_id INT NOT NULL,
            item_identifier VARCHAR(150) NULL,
            item_title VARCHAR(255) NULL,
            item_summary TEXT NULL,
            payload LONGTEXT NULL,
            deleted_by INT NULL,
            deleted_by_name VARCHAR(150) NULL,
            deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            KEY idx_trash_type_deleted (item_type, deleted_at),
            KEY idx_trash_type_id (item_type, item_id)
        )");

        $cols = [];
        $col_res = @mysqli_query($conn, "SHOW COLUMNS FROM trash");
        if ($col_res) {
            while ($c = mysqli_fetch_assoc($col_res)) {
                $cols[$c['Field']] = true;
            }
        }
        if (!isset($cols['item_title'])) {
            @mysqli_query($conn, "ALTER TABLE trash ADD COLUMN item_title VARCHAR(255) NULL AFTER item_identifier");
        }
        if (!isset($cols['item_summary'])) {
            @mysqli_query($conn, "ALTER TABLE trash ADD COLUMN item_summary TEXT NULL AFTER item_title");
        }
        if (!isset($cols['payload'])) {
            @mysqli_query($conn, "ALTER TABLE trash ADD COLUMN payload LONGTEXT NULL AFTER item_summary");
        }
        if (!isset($cols['deleted_by'])) {
            @mysqli_query($conn, "ALTER TABLE trash ADD COLUMN deleted_by INT NULL AFTER payload");
        }
        if (!isset($cols['deleted_by_name'])) {
            @mysqli_query($conn, "ALTER TABLE trash ADD COLUMN deleted_by_name VARCHAR(150) NULL AFTER deleted_by");
        }

        // Backfill any soft-deleted orders missing a trash entry
        $missing_orders = @mysqli_query($conn, "SELECT o.id, o.order_number, o.total_amount, o.status, o.deleted_at, o.shipping_name, u.first_name, u.last_name
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
            WHERE o.deleted_at IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.item_type = 'order' AND t.item_id = o.id)");
        if ($missing_orders) {
            while ($o = mysqli_fetch_assoc($missing_orders)) {
                $oid = (int)$o['id'];
                $ord_ref = trim((string)($o['order_number'] ?: ('#' . $oid)));
                $cust = trim((string)(($o['first_name'] ?? '') . ' ' . ($o['last_name'] ?? '')));
                if ($cust === '') $cust = trim((string)($o['shipping_name'] ?? 'Customer'));
                $summary = number_format((float)$o['total_amount'], 0) . ' RFW • ' . trim((string)$o['status']);
                $del_at = !empty($o['deleted_at']) ? $o['deleted_at'] : date('Y-m-d H:i:s');
                $stmt = $conn->prepare("INSERT INTO trash (item_type, item_id, item_identifier, item_title, item_summary, deleted_at) VALUES ('order', ?, ?, ?, ?, ?)");
                if ($stmt) {
                    $stmt->bind_param("issss", $oid, $ord_ref, $cust, $summary, $del_at);
                    $stmt->execute();
                    $stmt->close();
                }
            }
        }
    }
}

if (!function_exists('trash_actor_info')) {
    function trash_actor_info($conn) {
        if (function_exists('resolve_activity_actor')) {
            $actor = resolve_activity_actor($conn);
            return [
                'id' => $actor['id'] !== null ? (int)$actor['id'] : null,
                'name' => (string)($actor['name'] ?? 'Admin'),
            ];
        }
        $uid = isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : null;
        return ['id' => $uid ?: null, 'name' => $uid ? ('User #' . $uid) : 'System'];
    }
}

if (!function_exists('trash_section_definitions')) {
    function trash_section_definitions() {
        return [
            'product' => [
                'label' => 'Products',
                'singular' => 'Product',
                'icon' => 'fas fa-box',
                'accent' => '#2563eb',
                'bg' => 'rgba(37, 99, 235, 0.10)',
            ],
            'category' => [
                'label' => 'Categories',
                'singular' => 'Category',
                'icon' => 'fas fa-tags',
                'accent' => '#0d9488',
                'bg' => 'rgba(13, 148, 136, 0.10)',
            ],
            'order' => [
                'label' => 'Orders',
                'singular' => 'Order',
                'icon' => 'fas fa-shopping-cart',
                'accent' => '#d97706',
                'bg' => 'rgba(217, 119, 6, 0.10)',
            ],
            'coupon' => [
                'label' => 'Discounts & Coupons',
                'singular' => 'Coupon',
                'icon' => 'fas fa-ticket-alt',
                'accent' => '#7c3aed',
                'bg' => 'rgba(124, 58, 237, 0.10)',
            ],
            'delivery_method' => [
                'label' => 'Delivery Methods',
                'singular' => 'Delivery Method',
                'icon' => 'fas fa-truck',
                'accent' => '#0284c7',
                'bg' => 'rgba(2, 132, 199, 0.10)',
            ],
            'ticket' => [
                'label' => 'Support Tickets',
                'singular' => 'Support Ticket',
                'icon' => 'fas fa-headset',
                'accent' => '#db2777',
                'bg' => 'rgba(219, 39, 119, 0.10)',
            ],
            'page' => [
                'label' => 'Content Pages',
                'singular' => 'Page',
                'icon' => 'fas fa-file-alt',
                'accent' => '#4f46e5',
                'bg' => 'rgba(79, 70, 229, 0.10)',
            ],
            'rider' => [
                'label' => 'Riders',
                'singular' => 'Rider',
                'icon' => 'fas fa-motorcycle',
                'accent' => '#059669',
                'bg' => 'rgba(5, 150, 105, 0.10)',
            ],
            'staff' => [
                'label' => 'Staff Accounts',
                'singular' => 'Staff Account',
                'icon' => 'fas fa-user-shield',
                'accent' => '#475569',
                'bg' => 'rgba(71, 85, 105, 0.12)',
            ],
        ];
    }
}

if (!function_exists('trash_get_counts')) {
    function trash_get_counts($conn) {
        ensure_trash_schema($conn);
        $defs = trash_section_definitions();
        $counts = ['total' => 0];
        foreach (array_keys($defs) as $type) {
            $counts[$type] = 0;
        }
        $res = @mysqli_query($conn, "SELECT item_type, COUNT(*) AS cnt FROM trash GROUP BY item_type");
        if ($res) {
            while ($r = mysqli_fetch_assoc($res)) {
                $t = (string)$r['item_type'];
                $c = (int)$r['cnt'];
                if ($t === 'order') {
                    // Only count orders still marked deleted_at IS NOT NULL
                    continue;
                }
                $counts[$t] = ($counts[$t] ?? 0) + $c;
                $counts['total'] += $c;
            }
        }
        $ord_res = @mysqli_query($conn, "SELECT COUNT(*) AS cnt FROM orders WHERE deleted_at IS NOT NULL");
        if ($ord_res && ($or = mysqli_fetch_assoc($ord_res))) {
            $counts['order'] = (int)$or['cnt'];
            $counts['total'] += $counts['order'];
        }
        return $counts;
    }
}

if (!function_exists('trash_insert_entry')) {
    function trash_insert_entry($conn, $item_type, $item_id, $identifier, $title, $summary, $payload_arr) {
        ensure_trash_schema($conn);
        $actor = trash_actor_info($conn);
        $item_id = (int)$item_id;
        $identifier = mb_substr((string)$identifier, 0, 150);
        $title = mb_substr((string)$title, 0, 255);
        $summary = (string)$summary;
        $payload = $payload_arr !== null ? json_encode($payload_arr, JSON_UNESCAPED_UNICODE) : null;
        $deleted_at = date('Y-m-d H:i:s');

        // Replace any stale trash record with same type + id
        $del_old = $conn->prepare("DELETE FROM trash WHERE item_type = ? AND item_id = ?");
        if ($del_old) {
            $del_old->bind_param("si", $item_type, $item_id);
            $del_old->execute();
            $del_old->close();
        }

        $stmt = $conn->prepare("INSERT INTO trash (item_type, item_id, item_identifier, item_title, item_summary, payload, deleted_by, deleted_by_name, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        if (!$stmt) return false;
        $stmt->bind_param(
            "sissssiss",
            $item_type,
            $item_id,
            $identifier,
            $title,
            $summary,
            $payload,
            $actor['id'],
            $actor['name'],
            $deleted_at
        );
        $ok = $stmt->execute();
        $stmt->close();
        return $ok;
    }
}

if (!function_exists('trash_table_columns')) {
    function trash_table_columns($conn, $table) {
        static $cache = [];
        if (isset($cache[$table])) return $cache[$table];
        $cols = [];
        $res = @mysqli_query($conn, "SHOW COLUMNS FROM `" . mysqli_real_escape_string($conn, $table) . "`");
        if ($res) {
            while ($row = mysqli_fetch_assoc($res)) {
                $cols[$row['Field']] = $row;
            }
        }
        $cache[$table] = $cols;
        return $cols;
    }
}

if (!function_exists('trash_insert_row')) {
    function trash_insert_row($conn, $table, $row_data, $prefer_id = true) {
        $cols_meta = trash_table_columns($conn, $table);
        if (empty($cols_meta) || !is_array($row_data)) return false;

        $data = [];
        foreach ($row_data as $col => $val) {
            if (!isset($cols_meta[$col])) continue;
            if ($col === 'id') continue;
            $data[$col] = $val;
        }

        if ($prefer_id && isset($row_data['id']) && (int)$row_data['id'] > 0 && isset($cols_meta['id'])) {
            $orig_id = (int)$row_data['id'];
            $chk = @mysqli_query($conn, "SELECT 1 FROM `" . mysqli_real_escape_string($conn, $table) . "` WHERE id = $orig_id LIMIT 1");
            if ($chk && mysqli_num_rows($chk) === 0) {
                $data = array_merge(['id' => $orig_id], $data);
            }
        }

        if (empty($data)) return false;

        $col_names = array_keys($data);
        $placeholders = implode(', ', array_fill(0, count($col_names), '?'));
        $col_sql = implode(', ', array_map(function ($c) { return '`' . $c . '`'; }, $col_names));
        $sql = "INSERT INTO `" . mysqli_real_escape_string($conn, $table) . "` ($col_sql) VALUES ($placeholders)";

        $stmt = $conn->prepare($sql);
        if (!$stmt) return false;

        $types = '';
        $values = [];
        foreach ($col_names as $c) {
            $v = $data[$c];
            $col_type = strtolower((string)($cols_meta[$c]['Type'] ?? ''));
            if ($v === null) {
                $types .= 's';
                $values[] = null;
            } elseif (preg_match('/^(tinyint|smallint|mediumint|int|bigint)\b/', $col_type)) {
                $types .= 'i';
                $values[] = (int)$v;
            } elseif (preg_match('/^(decimal|float|double)\b/', $col_type)) {
                $types .= 'd';
                $values[] = (float)$v;
            } else {
                $types .= 's';
                $values[] = (string)$v;
            }
        }

        $stmt->bind_param($types, ...$values);
        $ok = $stmt->execute();
        $new_id = $ok ? (int)($stmt->insert_id ?: ($data['id'] ?? 0)) : false;
        $stmt->close();
        return $new_id;
    }
}

if (!function_exists('trash_unlink_file_if_unused')) {
    function trash_unlink_file_if_unused($conn, $file_name) {
        $file_name = trim((string)$file_name);
        if ($file_name === '' || preg_match('#^https?://#i', $file_name)) return;
        $base = basename($file_name);
        $protected = ['default_product.jpg', 'icon.png', 'icon.webp', 'logo.png', 'hero_background_image.png', 'hero_background_image.webp'];
        if (in_array($base, $protected, true) || $base === '.' || $base === '..') return;

        $esc = mysqli_real_escape_string($conn, $base);
        $checks = [
            "SELECT 1 FROM products WHERE image = '$esc' LIMIT 1",
            "SELECT 1 FROM product_images WHERE image_path = '$esc' LIMIT 1",
            "SELECT 1 FROM categories WHERE image = '$esc' LIMIT 1",
        ];
        foreach ($checks as $q) {
            $r = @mysqli_query($conn, $q);
            if ($r && mysqli_num_rows($r) > 0) return;
        }
        $trash_chk = @mysqli_query($conn, "SELECT 1 FROM trash WHERE payload LIKE '%$esc%' LIMIT 1");
        if ($trash_chk && mysqli_num_rows($trash_chk) > 0) return;

        $path = __DIR__ . '/../uploads/' . $base;
        if (is_file($path)) {
            @unlink($path);
        }
    }
}

if (!function_exists('trash_archive_order')) {
    function trash_archive_order($conn, $order_id) {
        ensure_trash_schema($conn);
        $order_id = (int)$order_id;
        if ($order_id <= 0) return false;

        $q = mysqli_query($conn, "SELECT o.*, u.first_name, u.last_name FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE o.id = $order_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $o = mysqli_fetch_assoc($q);

        $ord_ref = trim((string)($o['order_number'] ?: ('#' . $order_id)));
        $cust = $o['user_id'] ? trim(($o['first_name'] ?? '') . ' ' . ($o['last_name'] ?? '')) : trim((string)($o['shipping_name'] ?? 'Guest'));
        if ($cust === '') $cust = 'Guest';
        $summary = number_format((float)$o['total_amount'], 0) . ' RFW • ' . trim((string)$o['status']);

        mysqli_query($conn, "UPDATE orders SET deleted_at = NOW() WHERE id = $order_id");
        mysqli_query($conn, "DELETE FROM payments WHERE order_id = $order_id");

        return trash_insert_entry($conn, 'order', $order_id, $ord_ref, $cust, $summary, null);
    }
}

if (!function_exists('trash_archive_product')) {
    function trash_archive_product($conn, $product_id) {
        ensure_trash_schema($conn);
        $product_id = (int)$product_id;
        if ($product_id <= 0) return false;

        $p_q = mysqli_query($conn, "SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = $product_id LIMIT 1");
        if (!$p_q || mysqli_num_rows($p_q) === 0) return false;
        $product = mysqli_fetch_assoc($p_q);
        $category_name = $product['category_name'] ?? 'Uncategorized';
        unset($product['category_name']);

        $images = [];
        $img_q = mysqli_query($conn, "SELECT * FROM product_images WHERE product_id = $product_id ORDER BY id ASC");
        if ($img_q) {
            while ($r = mysqli_fetch_assoc($img_q)) $images[] = $r;
        }

        $inventory = [];
        $inv_q = @mysqli_query($conn, "SELECT * FROM product_inventory WHERE product_id = $product_id ORDER BY id ASC");
        if ($inv_q) {
            while ($r = mysqli_fetch_assoc($inv_q)) $inventory[] = $r;
        }

        $cat_ids = [];
        $pc_q = @mysqli_query($conn, "SELECT category_id FROM product_categories WHERE product_id = $product_id");
        if ($pc_q) {
            while ($r = mysqli_fetch_assoc($pc_q)) $cat_ids[] = (int)$r['category_id'];
        }

        $order_item_ids = [];
        $oi_q = @mysqli_query($conn, "SELECT id FROM order_items WHERE product_id = $product_id");
        if ($oi_q) {
            while ($r = mysqli_fetch_assoc($oi_q)) $order_item_ids[] = (int)$r['id'];
        }

        $payload = [
            'product' => $product,
            'category_name' => $category_name,
            'product_images' => $images,
            'product_inventory' => $inventory,
            'product_categories' => $cat_ids,
            'order_item_ids' => $order_item_ids,
        ];

        $identifier = !empty($product['sku']) ? $product['sku'] : ('PRD-' . $product_id);
        $price_disp = number_format((float)($product['price'] ?? 0), 0) . ' RFW';
        $stock_disp = (int)($product['stock'] ?? 0);
        $summary = "$price_disp • Stock: $stock_disp • " . ($category_name ?: 'Uncategorized');

        if (!trash_insert_entry($conn, 'product', $product_id, $identifier, (string)$product['name'], $summary, $payload)) {
            return false;
        }

        @mysqli_query($conn, "DELETE FROM product_inventory WHERE product_id = $product_id");
        @mysqli_query($conn, "DELETE FROM product_categories WHERE product_id = $product_id");
        @mysqli_query($conn, "DELETE FROM product_images WHERE product_id = $product_id");
        return (bool)mysqli_query($conn, "DELETE FROM products WHERE id = $product_id");
    }
}

if (!function_exists('trash_archive_category')) {
    function trash_archive_category($conn, $category_id) {
        ensure_trash_schema($conn);
        $category_id = (int)$category_id;
        if ($category_id <= 0) return false;

        $root_q = mysqli_query($conn, "SELECT * FROM categories WHERE id = $category_id LIMIT 1");
        if (!$root_q || mysqli_num_rows($root_q) === 0) return false;
        $root_cat = mysqli_fetch_assoc($root_q);

        // BFS to gather category and all descendant subcategories in parent-first order
        $all_cats = [$root_cat];
        $all_ids = [$category_id];
        $pending = [$category_id];
        while (!empty($pending)) {
            $parent_sql = implode(',', array_map('intval', $pending));
            $pending = [];
            $cq = mysqli_query($conn, "SELECT * FROM categories WHERE parent_id IN ($parent_sql) ORDER BY id ASC");
            if ($cq) {
                while ($child = mysqli_fetch_assoc($cq)) {
                    $cid = (int)$child['id'];
                    if (!in_array($cid, $all_ids, true)) {
                        $all_ids[] = $cid;
                        $all_cats[] = $child;
                        $pending[] = $cid;
                    }
                }
            }
        }

        $ids_sql = implode(',', array_map('intval', $all_ids));

        $linked_products = [];
        $pq = mysqli_query($conn, "SELECT id, category_id FROM products WHERE category_id IN ($ids_sql)");
        if ($pq) {
            while ($r = mysqli_fetch_assoc($pq)) {
                $linked_products[] = ['product_id' => (int)$r['id'], 'category_id' => (int)$r['category_id']];
            }
        }

        $pc_links = [];
        $pcq = @mysqli_query($conn, "SELECT product_id, category_id FROM product_categories WHERE category_id IN ($ids_sql)");
        if ($pcq) {
            while ($r = mysqli_fetch_assoc($pcq)) {
                $pc_links[] = ['product_id' => (int)$r['product_id'], 'category_id' => (int)$r['category_id']];
            }
        }

        $sub_count = max(0, count($all_cats) - 1);
        $summary = ($sub_count > 0 ? "$sub_count subcategor" . ($sub_count === 1 ? 'y' : 'ies') : 'Main/Sub category')
            . ' • ' . (count($linked_products) + count($pc_links)) . ' product link(s)';

        $payload = [
            'categories' => $all_cats,
            'linked_products' => $linked_products,
            'product_categories' => $pc_links,
        ];

        if (!trash_insert_entry($conn, 'category', $category_id, 'CAT-' . $category_id, (string)$root_cat['name'], $summary, $payload)) {
            return false;
        }

        if (!mysqli_query($conn, "UPDATE products SET category_id = NULL WHERE category_id IN ($ids_sql)")) return false;
        @mysqli_query($conn, "DELETE FROM product_categories WHERE category_id IN ($ids_sql)");
        return (bool)mysqli_query($conn, "DELETE FROM categories WHERE id IN ($ids_sql)");
    }
}

if (!function_exists('trash_archive_coupon')) {
    function trash_archive_coupon($conn, $coupon_id) {
        ensure_trash_schema($conn);
        $coupon_id = (int)$coupon_id;
        if ($coupon_id <= 0) return false;

        $q = mysqli_query($conn, "SELECT c.*, p.name AS product_name FROM coupons c LEFT JOIN products p ON c.product_id = p.id WHERE c.id = $coupon_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $coupon = mysqli_fetch_assoc($q);
        $prod_name = $coupon['product_name'] ?? '';
        unset($coupon['product_name']);

        $val_str = ($coupon['discount_type'] ?? '') === 'percentage'
            ? (number_format((float)$coupon['discount_value'], 0) . '% OFF')
            : (number_format((float)$coupon['discount_value'], 0) . ' RFW OFF');
        $exp = !empty($coupon['expiry_date']) && $coupon['expiry_date'] !== '0000-00-00' ? ('Exp: ' . $coupon['expiry_date']) : 'No expiry';
        $summary = $val_str . ' • ' . $exp . ($prod_name !== '' ? (' • ' . $prod_name) : '');

        if (!trash_insert_entry($conn, 'coupon', $coupon_id, (string)$coupon['code'], (string)$coupon['code'], $summary, ['coupon' => $coupon, 'product_name' => $prod_name])) {
            return false;
        }
        return (bool)mysqli_query($conn, "DELETE FROM coupons WHERE id = $coupon_id");
    }
}

if (!function_exists('trash_archive_delivery_method')) {
    function trash_archive_delivery_method($conn, $method_id) {
        ensure_trash_schema($conn);
        $method_id = (int)$method_id;
        if ($method_id <= 0) return false;

        $q = mysqli_query($conn, "SELECT * FROM delivery_methods WHERE id = $method_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $row = mysqli_fetch_assoc($q);

        $summary = number_format((float)$row['price'], 0) . ' RFW • ' . (!empty($row['is_active']) ? 'Active' : 'Inactive');
        if (!trash_insert_entry($conn, 'delivery_method', $method_id, 'DLV-' . $method_id, (string)$row['name'], $summary, ['delivery_method' => $row])) {
            return false;
        }
        return (bool)mysqli_query($conn, "DELETE FROM delivery_methods WHERE id = $method_id");
    }
}

if (!function_exists('trash_archive_ticket')) {
    function trash_archive_ticket($conn, $ticket_id) {
        ensure_trash_schema($conn);
        $ticket_id = (int)$ticket_id;
        if ($ticket_id <= 0) return false;

        $q = mysqli_query($conn, "SELECT * FROM support_tickets WHERE id = $ticket_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $row = mysqli_fetch_assoc($q);

        $summary = trim((string)$row['customer_name']) . ' (' . trim((string)$row['customer_email']) . ') • ' . str_replace('_', ' ', (string)$row['status']);
        if (!trash_insert_entry($conn, 'ticket', $ticket_id, 'TKT-' . $ticket_id, (string)$row['subject'], $summary, ['ticket' => $row])) {
            return false;
        }
        return (bool)mysqli_query($conn, "DELETE FROM support_tickets WHERE id = $ticket_id");
    }
}

if (!function_exists('trash_archive_page')) {
    function trash_archive_page($conn, $page_id) {
        ensure_trash_schema($conn);
        $page_id = (int)$page_id;
        if ($page_id <= 0) return false;

        $q = mysqli_query($conn, "SELECT * FROM pages WHERE id = $page_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $row = mysqli_fetch_assoc($q);

        $summary = 'Slug: /' . ltrim((string)$row['slug'], '/');
        if (!trash_insert_entry($conn, 'page', $page_id, (string)$row['slug'], (string)$row['title'], $summary, ['page' => $row])) {
            return false;
        }
        return (bool)mysqli_query($conn, "DELETE FROM pages WHERE id = $page_id");
    }
}

if (!function_exists('trash_archive_user')) {
    function trash_archive_user($conn, $user_id, $allowed_roles = ['rider', 'admin', 'store_manager', 'data_entry']) {
        ensure_trash_schema($conn);
        $user_id = (int)$user_id;
        if ($user_id <= 0) return false;

        $q = mysqli_query($conn, "SELECT * FROM users WHERE id = $user_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $row = mysqli_fetch_assoc($q);
        $role = (string)($row['role'] ?? '');
        if (!in_array($role, $allowed_roles, true)) return false;

        $type = ($role === 'rider') ? 'rider' : 'staff';
        $full_name = trim((string)($row['first_name'] . ' ' . $row['last_name']));
        $summary = $row['email'] . (!empty($row['phone']) ? (' • ' . $row['phone']) : '') . ' • Role: ' . ucwords(str_replace('_', ' ', $role));
        $id_prefix = ($type === 'rider') ? 'RDR-' : 'STF-';

        if (!trash_insert_entry($conn, $type, $user_id, $id_prefix . $user_id, $full_name ?: $row['email'], $summary, ['user' => $row])) {
            return false;
        }
        return (bool)mysqli_query($conn, "DELETE FROM users WHERE id = $user_id");
    }
}

if (!function_exists('trash_restore_entry')) {
    function trash_restore_entry($conn, $trash_id) {
        ensure_trash_schema($conn);
        $trash_id = (int)$trash_id;
        $q = mysqli_query($conn, "SELECT * FROM trash WHERE id = $trash_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) {
            return ['ok' => false, 'message' => 'Trash item not found.', 'type' => ''];
        }
        $entry = mysqli_fetch_assoc($q);
        $type = (string)$entry['item_type'];
        $item_id = (int)$entry['item_id'];
        $title = (string)($entry['item_title'] ?: $entry['item_identifier'] ?: ('#' . $item_id));
        $payload = !empty($entry['payload']) ? json_decode($entry['payload'], true) : [];
        if (!is_array($payload)) $payload = [];

        if ($type === 'order') {
            mysqli_query($conn, "UPDATE orders SET deleted_at = NULL WHERE id = $item_id");
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            if (function_exists('sync_order_payment')) sync_order_payment($conn, $item_id);
            return ['ok' => true, 'message' => "Order " . ($entry['item_identifier'] ?: ('#' . $item_id)) . " restored successfully.", 'type' => $type];
        }

        if ($type === 'product') {
            $prod = $payload['product'] ?? null;
            if (!is_array($prod)) {
                return ['ok' => false, 'message' => 'Product snapshot missing.', 'type' => $type];
            }
            if (!empty($prod['category_id'])) {
                $cid_chk = (int)$prod['category_id'];
                $cr = mysqli_query($conn, "SELECT 1 FROM categories WHERE id = $cid_chk LIMIT 1");
                if (!$cr || mysqli_num_rows($cr) === 0) {
                    $prod['category_id'] = null;
                }
            }
            $new_pid = trash_insert_row($conn, 'products', $prod, true);
            if (!$new_pid) {
                return ['ok' => false, 'message' => "Failed to restore product \"$title\".", 'type' => $type];
            }
            foreach (($payload['product_images'] ?? []) as $img_row) {
                if (!is_array($img_row)) continue;
                $img_row['product_id'] = $new_pid;
                trash_insert_row($conn, 'product_images', $img_row, true);
            }
            foreach (($payload['product_inventory'] ?? []) as $inv_row) {
                if (!is_array($inv_row)) continue;
                $inv_row['product_id'] = $new_pid;
                trash_insert_row($conn, 'product_inventory', $inv_row, true);
            }
            foreach (($payload['product_categories'] ?? []) as $cid) {
                $cid = (int)$cid;
                $cr = mysqli_query($conn, "SELECT 1 FROM categories WHERE id = $cid LIMIT 1");
                if ($cr && mysqli_num_rows($cr) > 0) {
                    @mysqli_query($conn, "INSERT IGNORE INTO product_categories (product_id, category_id) VALUES ($new_pid, $cid)");
                }
            }
            foreach (($payload['order_item_ids'] ?? []) as $oi_id) {
                $oi_id = (int)$oi_id;
                if ($oi_id > 0) {
                    @mysqli_query($conn, "UPDATE order_items SET product_id = $new_pid WHERE id = $oi_id AND product_id IS NULL");
                }
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => "Product \"$title\" restored successfully.", 'type' => $type];
        }

        if ($type === 'category') {
            $cats = $payload['categories'] ?? [];
            if (empty($cats)) {
                return ['ok' => false, 'message' => 'Category snapshot missing.', 'type' => $type];
            }
            $id_map = [];
            foreach ($cats as $cat) {
                if (!is_array($cat)) continue;
                $old_cid = (int)($cat['id'] ?? 0);
                $old_parent = isset($cat['parent_id']) && $cat['parent_id'] !== null ? (int)$cat['parent_id'] : null;
                if ($old_parent !== null) {
                    if (isset($id_map[$old_parent])) {
                        $cat['parent_id'] = $id_map[$old_parent];
                    } else {
                        $pr = mysqli_query($conn, "SELECT 1 FROM categories WHERE id = $old_parent LIMIT 1");
                        if (!$pr || mysqli_num_rows($pr) === 0) {
                            $cat['parent_id'] = null;
                        }
                    }
                }
                $new_cid = trash_insert_row($conn, 'categories', $cat, true);
                if ($new_cid && $old_cid > 0) {
                    $id_map[$old_cid] = $new_cid;
                }
            }
            if (empty($id_map)) {
                return ['ok' => false, 'message' => "Failed to restore category \"$title\".", 'type' => $type];
            }
            foreach (($payload['linked_products'] ?? []) as $lp) {
                $pid = (int)($lp['product_id'] ?? 0);
                $old_c = (int)($lp['category_id'] ?? 0);
                $new_c = $id_map[$old_c] ?? 0;
                if ($pid > 0 && $new_c > 0) {
                    @mysqli_query($conn, "UPDATE products SET category_id = $new_c WHERE id = $pid AND category_id IS NULL");
                }
            }
            foreach (($payload['product_categories'] ?? []) as $pcl) {
                $pid = (int)($pcl['product_id'] ?? 0);
                $old_c = (int)($pcl['category_id'] ?? 0);
                $new_c = $id_map[$old_c] ?? 0;
                if ($pid > 0 && $new_c > 0) {
                    $pr = mysqli_query($conn, "SELECT 1 FROM products WHERE id = $pid LIMIT 1");
                    if ($pr && mysqli_num_rows($pr) > 0) {
                        @mysqli_query($conn, "INSERT IGNORE INTO product_categories (product_id, category_id) VALUES ($pid, $new_c)");
                    }
                }
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => "Category \"$title\" restored successfully.", 'type' => $type];
        }

        if ($type === 'coupon') {
            $coupon = $payload['coupon'] ?? null;
            if (!is_array($coupon)) return ['ok' => false, 'message' => 'Coupon snapshot missing.', 'type' => $type];
            $code_esc = mysqli_real_escape_string($conn, (string)($coupon['code'] ?? ''));
            $dup = mysqli_query($conn, "SELECT id FROM coupons WHERE code = '$code_esc' LIMIT 1");
            if ($dup && mysqli_num_rows($dup) > 0) {
                return ['ok' => false, 'message' => "Cannot restore coupon \"$title\": code already exists.", 'type' => $type];
            }
            if (!empty($coupon['product_id'])) {
                $pid_chk = (int)$coupon['product_id'];
                $pr = mysqli_query($conn, "SELECT 1 FROM products WHERE id = $pid_chk LIMIT 1");
                if (!$pr || mysqli_num_rows($pr) === 0) $coupon['product_id'] = null;
            }
            if (!trash_insert_row($conn, 'coupons', $coupon, true)) {
                return ['ok' => false, 'message' => "Failed to restore coupon \"$title\".", 'type' => $type];
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => "Coupon \"$title\" restored successfully.", 'type' => $type];
        }

        if ($type === 'delivery_method') {
            $row = $payload['delivery_method'] ?? null;
            if (!is_array($row) || !trash_insert_row($conn, 'delivery_methods', $row, true)) {
                return ['ok' => false, 'message' => "Failed to restore delivery method \"$title\".", 'type' => $type];
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => "Delivery method \"$title\" restored successfully.", 'type' => $type];
        }

        if ($type === 'ticket') {
            $row = $payload['ticket'] ?? null;
            if (!is_array($row) || !trash_insert_row($conn, 'support_tickets', $row, true)) {
                return ['ok' => false, 'message' => "Failed to restore support ticket.", 'type' => $type];
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => "Support ticket restored successfully.", 'type' => $type];
        }

        if ($type === 'page') {
            $row = $payload['page'] ?? null;
            if (!is_array($row)) return ['ok' => false, 'message' => 'Page snapshot missing.', 'type' => $type];
            $slug_esc = mysqli_real_escape_string($conn, (string)($row['slug'] ?? ''));
            $dup = mysqli_query($conn, "SELECT id FROM pages WHERE slug = '$slug_esc' LIMIT 1");
            if ($dup && mysqli_num_rows($dup) > 0) {
                return ['ok' => false, 'message' => "Cannot restore page \"$title\": slug already exists.", 'type' => $type];
            }
            if (!trash_insert_row($conn, 'pages', $row, true)) {
                return ['ok' => false, 'message' => "Failed to restore page \"$title\".", 'type' => $type];
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => "Page \"$title\" restored successfully.", 'type' => $type];
        }

        if ($type === 'rider' || $type === 'staff') {
            $row = $payload['user'] ?? null;
            if (!is_array($row)) return ['ok' => false, 'message' => 'Account snapshot missing.', 'type' => $type];
            $email_esc = mysqli_real_escape_string($conn, (string)($row['email'] ?? ''));
            $dup = mysqli_query($conn, "SELECT id FROM users WHERE email = '$email_esc' LIMIT 1");
            if ($dup && mysqli_num_rows($dup) > 0) {
                return ['ok' => false, 'message' => "Cannot restore \"$title\": email already exists.", 'type' => $type];
            }
            if (!trash_insert_row($conn, 'users', $row, true)) {
                return ['ok' => false, 'message' => "Failed to restore \"$title\".", 'type' => $type];
            }
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return ['ok' => true, 'message' => ucfirst($type) . " \"$title\" restored successfully.", 'type' => $type];
        }

        return ['ok' => false, 'message' => 'Unsupported trash item type.', 'type' => $type];
    }
}

if (!function_exists('trash_permanent_delete_entry')) {
    function trash_permanent_delete_entry($conn, $trash_id) {
        ensure_trash_schema($conn);
        $trash_id = (int)$trash_id;
        $q = mysqli_query($conn, "SELECT * FROM trash WHERE id = $trash_id LIMIT 1");
        if (!$q || mysqli_num_rows($q) === 0) return false;
        $entry = mysqli_fetch_assoc($q);
        $type = (string)$entry['item_type'];
        $item_id = (int)$entry['item_id'];
        $payload = !empty($entry['payload']) ? json_decode($entry['payload'], true) : [];
        if (!is_array($payload)) $payload = [];

        if ($type === 'order') {
            mysqli_query($conn, "DELETE FROM order_items WHERE order_id = $item_id");
            mysqli_query($conn, "DELETE FROM payments WHERE order_id = $item_id");
            mysqli_query($conn, "DELETE FROM orders WHERE id = $item_id");
            mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");
            return true;
        }

        $files_to_check = [];
        if ($type === 'product') {
            if (!empty($payload['product']['image'])) $files_to_check[] = $payload['product']['image'];
            foreach (($payload['product_images'] ?? []) as $img) {
                if (!empty($img['image_path'])) $files_to_check[] = $img['image_path'];
            }
        } elseif ($type === 'category') {
            foreach (($payload['categories'] ?? []) as $cat) {
                if (!empty($cat['image'])) $files_to_check[] = $cat['image'];
            }
        }

        mysqli_query($conn, "DELETE FROM trash WHERE id = $trash_id");

        foreach (array_unique($files_to_check) as $fname) {
            trash_unlink_file_if_unused($conn, $fname);
        }
        return true;
    }
}

if (!function_exists('trash_empty_section')) {
    function trash_empty_section($conn, $section_type = 'all') {
        ensure_trash_schema($conn);
        $section_type = trim((string)$section_type);
        $count = 0;
        if ($section_type === 'all' || $section_type === '') {
            $res = mysqli_query($conn, "SELECT id FROM trash");
        } else {
            $esc = mysqli_real_escape_string($conn, $section_type);
            $res = mysqli_query($conn, "SELECT id FROM trash WHERE item_type = '$esc'");
        }
        if ($res) {
            while ($r = mysqli_fetch_assoc($res)) {
                if (trash_permanent_delete_entry($conn, (int)$r['id'])) {
                    $count++;
                }
            }
        }
        return $count;
    }
}
?>
