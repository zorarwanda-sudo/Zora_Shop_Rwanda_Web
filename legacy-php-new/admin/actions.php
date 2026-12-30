<?php
require_once __DIR__ . '/../core/config.php';

function sync_product_discount_notification($conn, $product_id, $name, $status, $discount_price, $discount_expiry, $should_notify = true) {
    $pid = (int)$product_id;
    if ($pid <= 0) return;

    $link = function_exists('product_url') ? product_url($pid) : ('product.php?id=' . $pid);
    $link_esc = mysqli_real_escape_string($conn, $link);
    $legacy_link_esc = mysqli_real_escape_string($conn, 'product.php?id=' . $pid);
    $dp = $discount_price !== null ? (float)$discount_price : 0.0;
    $is_active_product = (strtolower(trim((string)$status)) === 'active');

    if ($dp <= 0 || !$is_active_product) {
        @mysqli_query($conn, "DELETE FROM user_notifications WHERE link IN ('$link_esc', '$legacy_link_esc') AND message LIKE 'Special Offer:%'");
        return;
    }

    if (!$should_notify) {
        return;
    }

    @mysqli_query($conn, "DELETE FROM user_notifications WHERE link IN ('$link_esc', '$legacy_link_esc') AND message LIKE 'Special Offer:%'");

    $exp_clean = trim((string)($discount_expiry ?? ''));
    $exp_ts = ($exp_clean !== '' && $exp_clean !== '0000-00-00 00:00:00') ? strtotime($exp_clean) : false;
    $expiry_msg = ($exp_ts !== false) ? (' (Ends: ' . date('M d, Y H:i', $exp_ts) . ')') : '';
    $msg = "Special Offer: " . $name . " is available with a discount!" . $expiry_msg;
    $expires_sql = ($exp_ts !== false)
        ? ("'" . mysqli_real_escape_string($conn, date('Y-m-d H:i:s', $exp_ts)) . "'")
        : "DATE_ADD(NOW(), INTERVAL 3 DAY)";

    $msg_esc = mysqli_real_escape_string($conn, $msg);
    @mysqli_query($conn, "INSERT INTO user_notifications (message, link, expires_at) VALUES ('$msg_esc', '$link_esc', $expires_sql)");
}

function normalize_discount_expiry($raw_value, $date_only_end_of_day = false) {
    $raw = trim((string)$raw_value);
    if ($raw === '') {
        return null;
    }
    if ($date_only_end_of_day && preg_match('/^\d{4}-\d{2}-\d{2}$/', $raw)) {
        $raw .= ' 23:59:59';
    }
    $ts = strtotime($raw);
    if ($ts === false) {
        return null;
    }
    return date('Y-m-d H:i:s', $ts);
}

function optimize_and_save_uploaded_image($tmpPath, $destPath, $maxDim = 1200, $quality = 82) {
    if (empty($tmpPath) || !file_exists($tmpPath)) return false;
    
    $ext = strtolower(pathinfo($destPath, PATHINFO_EXTENSION));
    $destDir = dirname($destPath);
    $filenameNoExt = pathinfo($destPath, PATHINFO_FILENAME);
    $webpTarget = $destDir . '/' . $filenameNoExt . '.webp';
    $webpCompanion = $destPath . '.webp';
    
    if (!function_exists('imagecreatefromjpeg') || !in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'])) {
        return move_uploaded_file($tmpPath, $destPath);
    }
    
    $im = null;
    if ($ext === 'png') {
        $im = @imagecreatefrompng($tmpPath);
    } elseif ($ext === 'jpg' || $ext === 'jpeg') {
        $im = @imagecreatefromjpeg($tmpPath);
    } elseif ($ext === 'webp') {
        $im = @imagecreatefromwebp($tmpPath);
    } elseif ($ext === 'gif') {
        $im = @imagecreatefromgif($tmpPath);
    }
    
    if (!$im) {
        return move_uploaded_file($tmpPath, $destPath);
    }
    
    $w = imagesx($im);
    $h = imagesy($im);
    if ($w > $maxDim || $h > $maxDim) {
        $ratio = min($maxDim / $w, $maxDim / $h);
        $nw = max(1, (int)round($w * $ratio));
        $nh = max(1, (int)round($h * $ratio));
        $dst = imagecreatetruecolor($nw, $nh);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagecopyresampled($dst, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
        imagedestroy($im);
        $im = $dst;
    }
    
    // Save WebP target and companion
    if (function_exists('imagewebp')) {
        @imagewebp($im, $webpTarget, $quality);
        if (!file_exists($webpCompanion)) {
            @copy($webpTarget, $webpCompanion);
        }
    }
    
    // Also save optimized original format
    if ($ext === 'png') {
        imagealphablending($im, false);
        imagesavealpha($im, true);
        imagepng($im, $destPath, 8);
    } elseif ($ext === 'webp') {
        imagewebp($im, $destPath, $quality);
    } elseif ($ext === 'gif') {
        imagegif($im, $destPath);
    } else {
        imagejpeg($im, $destPath, $quality);
    }
    
    imagedestroy($im);
    return true;
}

function safe_unlink_image($filePath) {
    if (empty($filePath)) return;
    $baseName = basename($filePath);
    $protected = ['default_product.jpg', 'icon.png', 'logo.png', 'icon-hat.png', 'favicon-48.png', 'favicon-96.png', 'apple-touch-icon.png', 'favicon-hat-48.png', 'favicon-hat-96.png', 'apple-touch-icon-hat.png'];
    if (in_array($baseName, $protected, true)) {
        return;
    }
    if (is_file($filePath)) {
        @unlink($filePath);
    }
    $dir = dirname($filePath);
    $filenameNoExt = pathinfo($filePath, PATHINFO_FILENAME);
    $webp1 = $dir . '/' . $filenameNoExt . '.webp';
    $webp2 = $filePath . '.webp';
    if (is_file($webp1) && $webp1 !== $filePath) {
        @unlink($webp1);
    }
    if (is_file($webp2)) {
        @unlink($webp2);
    }
}

function process_image_upload_or_url($fileField, $urlField, $prefix) {
    if (!empty($_POST[$urlField])) {
        $url = trim($_POST[$urlField]);
        if (filter_var($url, FILTER_VALIDATE_URL)) {
            $ctx = stream_context_create(['http' => ['timeout' => 5], 'https' => ['timeout' => 5]]);
            $imgData = @file_get_contents($url, false, $ctx);
            if ($imgData !== false) {
                $ext = pathinfo(parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION);
                if (empty($ext) || !in_array(strtolower($ext), ['jpg','jpeg','png','gif','webp'])) { $ext = 'jpg'; }
                $img = $prefix . '_' . time() . '_' . rand(100,999) . '.' . $ext;
                if (file_put_contents('../uploads/' . $img, $imgData)) {
                    optimize_and_save_uploaded_image('../uploads/' . $img, '../uploads/' . $img);
                    return $img;
                }
            }
        }
    }
    if (isset($_FILES[$fileField]) && $_FILES[$fileField]['error'] == 0) {
        $ext = pathinfo($_FILES[$fileField]['name'], PATHINFO_EXTENSION);
        $img = $prefix . '_' . time() . '_' . rand(100,999) . '.' . $ext;
        if (optimize_and_save_uploaded_image($_FILES[$fileField]['tmp_name'], '../uploads/' . $img)) { return $img; }
    }
    return null;
}

if (!isset($_SESSION['user_id']) || !in_array($_SESSION['role'], ['admin', 'store_manager', 'data_entry'])) {
    header("Location: ../index.php?error=" . urlencode("Unauthorized access."));
    exit;
}

if ((isset($_GET['action']) && $_GET['action'] === 'mark_notifications_read') || (isset($_POST['action']) && $_POST['action'] === 'mark_notifications_read')) {
    mysqli_query($conn, "UPDATE admin_notifications SET is_read = 1 WHERE is_read = 0");
    if (isset($_REQUEST['ajax']) || (isset($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest')) {
        header('Content-Type: application/json');
        echo json_encode(['success' => true]);
        exit;
    }
    header("Location: notifications.php");
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (empty($_POST) && empty($_FILES) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
        $ref = $_SERVER['HTTP_REFERER'] ?? 'products.php';
        header("Location: " . $ref . (strpos($ref, '?') !== false ? '&' : '?') . "error=" . urlencode("Upload limit exceeded. Please upload smaller or fewer images at once."));
        exit;
    }

    $action = $_POST['action'] ?? '';
    if (($_SESSION['role'] ?? '') === 'data_entry' && !in_array($action, ['add_product', 'add_product_advanced'], true)) {
        if (!empty($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest') {
            http_response_code(403);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['status' => 'error', 'error' => 'Data Entry accounts can only add new products.']);
            exit;
        }
        $deny_target = strpos($action, 'category') !== false ? 'categories.php' : 'products.php';
        header("Location: $deny_target?error=" . urlencode("Access denied: Data Entry accounts can only add new products."));
        exit;
    }

    function trigger_async_discount_mail($product_id, $discount_price) {
        if (!function_exists('curl_init') || empty($product_id)) return;
        try {
            $mail_url = rtrim(BASE_URL, '/') . '/core/async_mass_mail.php';
            $ch = @curl_init();
            if (!$ch) return;
            curl_setopt($ch, CURLOPT_URL, $mail_url);
            curl_setopt($ch, CURLOPT_POST, 1);
            curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query(['product_id' => (int)$product_id, 'discount_price' => (float)$discount_price]));
            curl_setopt($ch, CURLOPT_TIMEOUT, 1);
            curl_setopt($ch, CURLOPT_NOSIGNAL, 1);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
            @curl_exec($ch);
            @curl_close($ch);
        } catch (Throwable $e) {
            // Silently suppress background email trigger failures on restrictive hosts
        }
    }

    function generate_product_image_name($baseName, $ext, $uploadDir = '../uploads') {
        $ext = strtolower(ltrim(trim($ext), '.'));
        if (empty($ext)) { $ext = 'jpg'; }
        $slug = strtolower(trim(preg_replace('/[^A-Za-z0-9-]+/', '-', $baseName), '-'));
        if (empty($slug)) { $slug = 'product'; }
        $fileName = $slug . '.' . $ext;
        $counter = 1;
        while (file_exists($uploadDir . '/' . $fileName)) {
            $fileName = $slug . '-' . $counter . '.' . $ext;
            $counter++;
        }
        return $fileName;
    }

    function parse_clean_tags($raw_tags) {
        if (empty($raw_tags)) return '';
        $tag_list = [];
        $decoded = json_decode($raw_tags, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            foreach ($decoded as $item) {
                if (is_array($item) && isset($item['value'])) {
                    $tag_list[] = trim($item['value']);
                } elseif (is_string($item)) {
                    $tag_list[] = trim($item);
                }
            }
        } else {
            $parts = preg_split('/[,\n\r;]+/', $raw_tags);
            foreach ($parts as $p) {
                $trimmed = trim($p);
                if ($trimmed !== '') {
                    $tag_list[] = $trimmed;
                }
            }
        }
        $unique = array_unique(array_filter($tag_list));
        return implode(', ', $unique);
    }

    function resolve_product_category_ids($conn, $raw_categories, $raw_subcategories = []) {
        $values = [];
        $decoded = is_string($raw_categories) ? json_decode($raw_categories, true) : $raw_categories;
        if (is_array($decoded)) {
            foreach ($decoded as $item) {
                $values[] = is_array($item)
                    ? trim((string)($item['id'] ?? $item['value'] ?? ''))
                    : trim((string)$item);
            }
        } elseif (is_string($raw_categories) && trim($raw_categories) !== '') {
            $values = preg_split('/[,;\n\r]+/', $raw_categories);
        }
        $ids = [];
        foreach ($values as $value) {
            if ($value === '') continue;
            if (ctype_digit($value)) {
                $id = (int)$value;
                $check = mysqli_query($conn, "SELECT id FROM categories WHERE id = $id");
            } else {
                $name = mysqli_real_escape_string($conn, $value);
                $check = mysqli_query($conn, "SELECT id FROM categories WHERE name = '$name' LIMIT 1");
            }
            if ($check && ($row = mysqli_fetch_assoc($check))) $ids[] = (int)$row['id'];
        }
        $parent_ids = array_values(array_unique(array_filter($ids)));
        $parent_ids_sql = implode(',', array_map('intval', $parent_ids));
        $subcategories = is_string($raw_subcategories) ? json_decode($raw_subcategories, true) : $raw_subcategories;
        if (!is_array($subcategories)) $subcategories = [$raw_subcategories];
        foreach ($subcategories as $subcategory) {
            $subcategory_value = trim((string)(is_array($subcategory)
                ? ($subcategory['id'] ?? $subcategory['value'] ?? '')
                : $subcategory));
            if ($subcategory_value === '') continue;
            if (ctype_digit($subcategory_value)) {
                $subcategory_check = $parent_ids_sql !== ''
                    ? mysqli_query($conn, "SELECT id FROM categories WHERE id = " . (int)$subcategory_value . " AND parent_id IN ($parent_ids_sql)")
                    : false;
            } else {
                $subcategory_name = mysqli_real_escape_string($conn, $subcategory_value);
                $subcategory_check = $parent_ids_sql !== ''
                    ? mysqli_query($conn, "SELECT id FROM categories WHERE name = '$subcategory_name' AND parent_id IN ($parent_ids_sql) LIMIT 1")
                    : false;
            }
            if ($subcategory_check && ($subcategory_row = mysqli_fetch_assoc($subcategory_check))) {
                $ids[] = (int)$subcategory_row['id'];
            }
        }
        return array_values(array_unique(array_filter($ids)));
    }

    function sync_product_categories($conn, $product_id, $category_ids) {
        $product_id = (int)$product_id;
        mysqli_query($conn, "DELETE FROM product_categories WHERE product_id = $product_id");
        foreach ($category_ids as $category_id) {
            $category_id = (int)$category_id;
            if ($category_id <= 0) continue;
            mysqli_query($conn, "INSERT IGNORE INTO product_categories (product_id, category_id) VALUES ($product_id, $category_id)");
        }
    }

    function validate_variation_colors($conn, $product_id, $variations) {
        // Color-card uniqueness is validated on color groups; multiple sizes inside one color share the color name.
        $seen = [];
        foreach ($variations as $variation) {
            if (!empty($variation['_allow_shared_color'])) continue;
            $color = strtolower(trim((string)($variation['color'] ?? '')));
            if ($color === '') continue;
            if (isset($seen[$color])) return "Duplicate color '$color' is not allowed for this product.";
            $seen[$color] = true;
        }
        return '';
    }

    function collect_color_group_submissions() {
        $groups = [];
        $keys = $_POST['color_group_key'] ?? [];
        if (!is_array($keys)) return $groups;
        foreach ($keys as $cKey) {
            $cKey = (string)$cKey;
            $cName = trim((string)($_POST['color_group_name'][$cKey] ?? ''));
            $rowIds = $_POST['color_row_id'][$cKey] ?? [];
            $rowSizes = $_POST['color_row_size'][$cKey] ?? [];
            $rowStocks = $_POST['color_row_stock'][$cKey] ?? [];
            $rowPrices = $_POST['color_row_price'][$cKey] ?? [];
            $maxRows = max(
                is_array($rowIds) ? count($rowIds) : 0,
                is_array($rowSizes) ? count($rowSizes) : 0,
                is_array($rowStocks) ? count($rowStocks) : 0,
                is_array($rowPrices) ? count($rowPrices) : 0
            );
            $rows = [];
            for ($ri = 0; $ri < $maxRows; $ri++) {
                $rows[] = [
                    'id' => (int)($rowIds[$ri] ?? 0),
                    'size' => trim((string)($rowSizes[$ri] ?? '')),
                    'stock_raw' => trim((string)($rowStocks[$ri] ?? '')),
                    'price_raw' => trim((string)($rowPrices[$ri] ?? ''))
                ];
            }
            $groups[] = [
                'key' => $cKey,
                'color' => $cName,
                'rows' => $rows
            ];
        }
        return $groups;
    }

    function upload_color_group_images($cKey, $base_name, $color_name) {
        $uploaded = [];
        if (!isset($_FILES['color_group_images']['name'][$cKey]) || !is_array($_FILES['color_group_images']['name'][$cKey])) {
            return $uploaded;
        }
        $total = count($_FILES['color_group_images']['name'][$cKey]);
        $slugBase = trim($base_name . ($color_name !== '' ? '-' . $color_name : '-color-' . $cKey));
        for ($m = 0; $m < $total; $m++) {
            if (($_FILES['color_group_images']['error'][$cKey][$m] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
                $ext = pathinfo($_FILES['color_group_images']['name'][$cKey][$m], PATHINFO_EXTENSION);
                $suffix = ($m === 0) ? '' : '-extra-' . ($m + 1);
                $imgName = generate_product_image_name($slugBase . $suffix, $ext);
                if (optimize_and_save_uploaded_image($_FILES['color_group_images']['tmp_name'][$cKey][$m], '../uploads/' . $imgName)) {
                    $uploaded[] = $imgName;
                }
            }
        }
        return $uploaded;
    }

    function upsert_variation_inventory_rows($conn, $product_id, $color_for_inv, $sizes_arr, $vPrice, $vStock) {
        $cEsc = mysqli_real_escape_string($conn, $color_for_inv);
        if (!empty($sizes_arr)) {
            foreach ($sizes_arr as $szItem) {
                $szItem = trim((string)$szItem);
                if ($szItem === '') continue;
                $sEsc = mysqli_real_escape_string($conn, $szItem);
                $chk = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND size_name = '$sEsc' LIMIT 1");
                if ($chk && mysqli_num_rows($chk) > 0) {
                    $inv_id = (int)mysqli_fetch_assoc($chk)['id'];
                    mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                } else {
                    $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                    $inv_stmt->bind_param("issdi", $product_id, $color_for_inv, $szItem, $vPrice, $vStock);
                    $inv_stmt->execute();
                    $inv_stmt->close();
                }
            }
        } else {
            $chk = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND (size_name = '' OR size_name IS NULL) LIMIT 1");
            if ($chk && mysqli_num_rows($chk) > 0) {
                $inv_id = (int)mysqli_fetch_assoc($chk)['id'];
                mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
            } else {
                $empty_sz = '';
                $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                $inv_stmt->bind_param("issdi", $product_id, $color_for_inv, $empty_sz, $vPrice, $vStock);
                $inv_stmt->execute();
                $inv_stmt->close();
            }
        }
    }

    function unlink_product_image_if_unused($conn, $image_path) {
        $image_path = trim((string)$image_path);
        if ($image_path === '' || $image_path === 'default_product.jpg') return;
        $esc = mysqli_real_escape_string($conn, $image_path);
        $p_chk = mysqli_query($conn, "SELECT id FROM products WHERE image = '$esc' LIMIT 1");
        $pi_chk = mysqli_query($conn, "SELECT id FROM product_images WHERE image_path = '$esc' LIMIT 1");
        if ((!$p_chk || mysqli_num_rows($p_chk) === 0) && (!$pi_chk || mysqli_num_rows($pi_chk) === 0)) {
            @safe_unlink_image('../uploads/' . $image_path);
        }
    }

    if ($action === 'update_order') {
        $order_id = (int)$_POST['order_id'];
        $status = clean_input($conn, $_POST['status']);
        $actor = resolve_activity_actor($conn);
        $actor_id_sql = $actor['id'] !== null ? (string)(int)$actor['id'] : 'NULL';
        $actor_name_esc = mysqli_real_escape_string($conn, $actor['name']);
        $actor_role_esc = mysqli_real_escape_string($conn, $actor['role']);
        $role_label = ucwords(str_replace('_', ' ', $actor['role']));

        $prev_q = mysqli_query($conn, "SELECT status, order_number, cancel_reason FROM orders WHERE id = $order_id LIMIT 1");
        $prev_row = $prev_q ? mysqli_fetch_assoc($prev_q) : null;
        $prev_status = $prev_row['status'] ?? '';
        $prev_cancel_reason = trim((string)($prev_row['cancel_reason'] ?? ''));
        $ord_ref = !empty($prev_row['order_number']) ? $prev_row['order_number'] : ('#' . $order_id);
        $posted_reason = mb_substr(trim((string)($_POST['cancel_reason'] ?? $_POST['fail_reason'] ?? $_POST['reason'] ?? '')), 0, 255);

        if ($prev_status !== $status && in_array($status, ['Cancelled', 'Declined', 'Failed'], true) && $posted_reason === '' && $prev_cancel_reason === '') {
            $curr_filter = clean_input($conn, $_POST['current_filter'] ?? 'all');
            $err_redirect = "orders.php?error=" . urlencode("Please enter a reason before marking Order $ord_ref as $status.");
            if (!empty($curr_filter) && $curr_filter !== 'all') {
                $err_redirect .= "&status=" . urlencode($curr_filter);
            }
            header("Location: $err_redirect");
            exit;
        }

        mysqli_query($conn, "UPDATE orders SET status = '$status' WHERE id = $order_id");
        
        // Ensure payments table is synced: recorded for Delivered orders only
        sync_order_payment($conn, $order_id, $status);
        
        // Handle manual cancellation restocking and attribution
        if ($status === 'Cancelled') {
            $effective_reason = $posted_reason !== ''
                ? $posted_reason
                : ($prev_cancel_reason !== '' ? $prev_cancel_reason : ('Cancelled by ' . $role_label . ': ' . $actor['name']));
            $cancel_reason_esc = mysqli_real_escape_string($conn, $effective_reason);
            mysqli_query($conn, "UPDATE orders SET cancel_reason = " . ($posted_reason !== '' ? "'$cancel_reason_esc'" : "COALESCE(NULLIF(cancel_reason, ''), '$cancel_reason_esc')") . ", cancelled_at = COALESCE(cancelled_at, NOW()), cancelled_by = $actor_id_sql, cancelled_by_name = '$actor_name_esc', cancelled_by_role = '$actor_role_esc' WHERE id = $order_id");
            restock_order_items($conn, $order_id);
            log_activity($conn, 'order_cancelled', "Order #$ord_ref cancelled by {$actor['name']} ({$role_label})", [
                'entity_type' => 'order',
                'entity_id' => $order_id,
                'entity_ref' => (string)$ord_ref,
                'metadata' => ['reason' => $effective_reason, 'previous_status' => $prev_status, 'new_status' => 'Cancelled']
            ]);
        } else {
            if ($status === 'Delivered' && $actor['id'] !== null) {
                mysqli_query($conn, "UPDATE orders SET delivered_by = COALESCE(delivered_by, $actor_id_sql) WHERE id = $order_id");
            }
            $status_meta = ['previous_status' => $prev_status, 'new_status' => $status];
            if (in_array($status, ['Failed', 'Declined'], true)) {
                $fail_reason_text = $posted_reason !== ''
                    ? $posted_reason
                    : ($prev_cancel_reason !== '' ? $prev_cancel_reason : (($status === 'Failed' ? 'Delivery failed' : 'Order declined') . ' (marked by ' . $actor['name'] . ' - ' . $role_label . ')'));
                $status_meta['reason'] = $fail_reason_text;
                $fail_reason_esc = mysqli_real_escape_string($conn, $fail_reason_text);
                mysqli_query($conn, "UPDATE orders SET cancel_reason = " . ($posted_reason !== '' ? "'$fail_reason_esc'" : "COALESCE(NULLIF(cancel_reason, ''), '$fail_reason_esc')") . " WHERE id = $order_id");
            }
            if ($prev_status !== $status) {
                log_activity($conn, 'order_status_updated', "Order #$ord_ref status changed from " . ($prev_status ?: 'Unknown') . " to $status by {$actor['name']}", [
                    'entity_type' => 'order',
                    'entity_id' => $order_id,
                    'entity_ref' => (string)$ord_ref,
                    'metadata' => $status_meta
                ]);
            }
        }
        
        // Send Email Notification
        $order_q = mysqli_query($conn, "SELECT o.order_number, o.user_id, o.guest_email, o.shipping_name, o.cancel_reason, u.email, u.first_name FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE o.id = $order_id");
        $order_num = $order_id;
        if ($order_q && mysqli_num_rows($order_q) > 0) {
            $order_data = mysqli_fetch_assoc($order_q);
            $order_num = !empty($order_data['order_number']) ? $order_data['order_number'] : $order_id;
            $to = !empty($order_data['user_id']) ? $order_data['email'] : $order_data['guest_email'];
            $name = !empty($order_data['user_id']) ? $order_data['first_name'] : $order_data['shipping_name'];
            
            if (!empty($to)) {
                require_once __DIR__ . '/../core/mailer.php';

                $subject = "Order Status Update - " . $order_num;
                $track_link = get_site_base_url() . "order_track.php?order_number=" . urlencode($order_num);

                // Status badge styling
                $statusColor = '#d97706';
                $statusBg = '#fef3c7';
                if (strtolower($status) === 'delivered') { $statusColor = '#16a34a'; $statusBg = '#dcfce7'; }
                elseif (in_array(strtolower($status), ['cancelled', 'declined', 'failed'], true)) { $statusColor = '#dc2626'; $statusBg = '#fee2e2'; }
                elseif (strtolower($status) === 'shipped') { $statusColor = '#0284c7'; $statusBg = '#e0f2fe'; }

                $reason_html = '';
                if (in_array($status, ['Cancelled', 'Declined', 'Failed'], true) && !empty($order_data['cancel_reason'])) {
                    $reason_html = "<div style='margin-top: 12px; font-size: 13px; color: #991b1b;'><strong>Reason:</strong> " . htmlspecialchars($order_data['cancel_reason']) . "</div>";
                }

                $embedded_images = [];
                $items_rows_html = zora_build_order_email_items_rows($conn, $order_id, $embedded_images);
                $items_block_html = '';
                if ($items_rows_html !== '') {
                    $items_block_html = "<div style='background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; margin: 20px 0;'>
                        <div style='font-weight: 700; font-size: 14px; color: #0f172a; padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0;'>Ordered Products</div>
                        <table width='100%' cellpadding='0' cellspacing='0' style='border-collapse: collapse; font-size: 14px;'>{$items_rows_html}</table>
                    </div>";
                }

                $status_body = "<p>The status of your order <strong>#" . htmlspecialchars($order_num) . "</strong> has been updated.</p>
                <div style='background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 25px 20px; text-align: center; margin: 25px 0;'>
                    <div style='color: #64748b; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 8px;'>Current Order Status</div>
                    <div style='display: inline-block; background-color: {$statusBg}; color: {$statusColor}; font-size: 20px; font-weight: 800; padding: 8px 24px; border-radius: 50px; letter-spacing: 0.5px;'>
                        " . strtoupper(htmlspecialchars($status)) . "
                    </div>
                    {$reason_html}
                </div>
                {$items_block_html}
                <p>You can follow the live delivery progress and view all order details anytime using the tracking link below:</p>";

                $html = build_branded_email_template("Order Status Update #" . $order_num, $name, $status_body, "Track Live Status", $track_link);
                sendMail($to, $name, $subject, $html, $embedded_images);
            }
        }
        
        $curr_filter = clean_input($conn, $_POST['current_filter'] ?? 'all');
        $redirect = "orders.php?msg=" . urlencode("Order $order_num updated.");
        if (!empty($curr_filter) && $curr_filter !== 'all') {
            $redirect .= "&status=" . urlencode($curr_filter);
        }
        header("Location: $redirect");
        exit;
    }

    if ($action === 'assign_rider') {
        $order_id = (int)$_POST['order_id'];
        $rider_id = !empty($_POST['rider_id']) ? (int)$_POST['rider_id'] : 'NULL';
        $curr_filter = clean_input($conn, $_POST['current_filter'] ?? 'all');
        mysqli_query($conn, "UPDATE orders SET rider_id = $rider_id WHERE id = $order_id");
        $ord_q = mysqli_query($conn, "SELECT order_number FROM orders WHERE id = $order_id LIMIT 1");
        $ord_ref = ($ord_q && ($or = mysqli_fetch_assoc($ord_q)) && !empty($or['order_number'])) ? $or['order_number'] : ('#' . $order_id);
        $rider_label = 'Unassigned';
        if ($rider_id !== 'NULL') {
            $rq = mysqli_query($conn, "SELECT first_name, last_name FROM users WHERE id = $rider_id LIMIT 1");
            if ($rq && ($rr = mysqli_fetch_assoc($rq))) {
                $rider_label = trim(($rr['first_name'] ?? '') . ' ' . ($rr['last_name'] ?? '')) ?: ('Rider #' . $rider_id);
            }
        }
        log_activity($conn, 'rider_assigned', "Rider '$rider_label' assigned to Order #$ord_ref", [
            'entity_type' => 'order',
            'entity_id' => $order_id,
            'entity_ref' => (string)$ord_ref,
            'metadata' => ['rider' => $rider_label]
        ]);
        $redirect = "orders.php?msg=" . urlencode("Rider updated.");
        if (!empty($curr_filter) && $curr_filter !== 'all') {
            $redirect .= "&status=" . urlencode($curr_filter);
        }
        header("Location: $redirect");
        exit;
    }



    ensure_trash_schema($conn);

    if ($action === 'delete_order') {
        $order_id = (int)$_POST['order_id'];
        $order_q = mysqli_query($conn, "SELECT order_number FROM orders WHERE id = $order_id");
        $order_num = ($order_q && mysqli_num_rows($order_q) > 0) ? mysqli_fetch_assoc($order_q)['order_number'] : $order_id;
        
        trash_archive_order($conn, $order_id);
        log_activity($conn, 'order_trashed', "Moved Order #" . ($order_num ?: $order_id) . " to Trash", [
            'entity_type' => 'order',
            'entity_id' => $order_id,
            'entity_ref' => (string)($order_num ?: '#' . $order_id)
        ]);
        
        header("Location: orders.php?msg=" . urlencode("Order " . ($order_num ?: $order_id) . " moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_orders') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_order($conn, $id)) {
                $count++;
            }
        }
        header("Location: orders.php?msg=" . urlencode("$count orders moved to Trash."));
        exit;
    }

    if ($action === 'restore_order') {
        $order_id = (int)$_POST['order_id'];
        $order_q = mysqli_query($conn, "SELECT order_number FROM orders WHERE id = $order_id");
        $order_num = ($order_q && mysqli_num_rows($order_q) > 0) ? mysqli_fetch_assoc($order_q)['order_number'] : $order_id;
        
        mysqli_query($conn, "UPDATE orders SET deleted_at = NULL WHERE id = $order_id");
        mysqli_query($conn, "DELETE FROM trash WHERE item_type = 'order' AND item_id = $order_id");
        sync_order_payment($conn, $order_id);
        log_activity($conn, 'order_restored', "Restored Order #" . ($order_num ?: $order_id) . " from Trash", [
            'entity_type' => 'order',
            'entity_id' => $order_id,
            'entity_ref' => (string)($order_num ?: '#' . $order_id)
        ]);
        
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        header("Location: trash.php?msg=" . urlencode("Order " . ($order_num ?: $order_id) . " restored successfully.") . $sec);
        exit;
    }

    if ($action === 'bulk_restore_orders') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0) {
                mysqli_query($conn, "UPDATE orders SET deleted_at = NULL WHERE id = $id");
                mysqli_query($conn, "DELETE FROM trash WHERE item_type = 'order' AND item_id = $id");
                sync_order_payment($conn, $id);
                $count++;
            }
        }
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        header("Location: trash.php?msg=" . urlencode("$count orders restored successfully.") . $sec);
        exit;
    }

    if ($action === 'permanent_delete_order') {
        $order_id = (int)$_POST['order_id'];
        mysqli_query($conn, "DELETE FROM order_items WHERE order_id = $order_id");
        mysqli_query($conn, "DELETE FROM payments WHERE order_id = $order_id");
        mysqli_query($conn, "DELETE FROM orders WHERE id = $order_id");
        mysqli_query($conn, "DELETE FROM trash WHERE item_type = 'order' AND item_id = $order_id");
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        header("Location: trash.php?msg=" . urlencode("Order permanently deleted.") . $sec);
        exit;
    }

    if ($action === 'bulk_permanent_delete_orders') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0) {
                mysqli_query($conn, "DELETE FROM order_items WHERE order_id = $id");
                mysqli_query($conn, "DELETE FROM payments WHERE order_id = $id");
                mysqli_query($conn, "DELETE FROM orders WHERE id = $id");
                mysqli_query($conn, "DELETE FROM trash WHERE item_type = 'order' AND item_id = $id");
                $count++;
            }
        }
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        header("Location: trash.php?msg=" . urlencode("$count orders permanently deleted.") . $sec);
        exit;
    }

    if ($action === 'restore_trash_item') {
        $trash_id = (int)($_POST['trash_id'] ?? 0);
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        $res = trash_restore_entry($conn, $trash_id);
        if (!empty($res['ok'])) {
            log_activity($conn, 'trash_restored', $res['message'], [
                'entity_type' => $res['type'] ?: 'trash',
                'entity_id' => $trash_id
            ]);
            header("Location: trash.php?msg=" . urlencode($res['message']) . $sec);
        } else {
            header("Location: trash.php?error=" . urlencode($res['message']) . $sec);
        }
        exit;
    }

    if ($action === 'bulk_restore_trash_items') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        $ok_count = 0;
        $err_msgs = [];
        foreach ($ids as $tid) {
            $tid = (int)$tid;
            if ($tid > 0) {
                $res = trash_restore_entry($conn, $tid);
                if (!empty($res['ok'])) {
                    $ok_count++;
                } elseif (!empty($res['message'])) {
                    $err_msgs[] = $res['message'];
                }
            }
        }
        if ($ok_count > 0) {
            log_activity($conn, 'trash_bulk_restored', "Restored $ok_count item(s) from Trash");
            $msg = "$ok_count item(s) restored successfully.";
            if (!empty($err_msgs)) $msg .= ' Note: ' . $err_msgs[0];
            header("Location: trash.php?msg=" . urlencode($msg) . $sec);
        } else {
            header("Location: trash.php?error=" . urlencode(!empty($err_msgs) ? $err_msgs[0] : "No items restored.") . $sec);
        }
        exit;
    }

    if ($action === 'permanent_delete_trash_item') {
        $trash_id = (int)($_POST['trash_id'] ?? 0);
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        if ($trash_id > 0 && trash_permanent_delete_entry($conn, $trash_id)) {
            log_activity($conn, 'trash_permanent_deleted', "Permanently deleted trash item #$trash_id");
            header("Location: trash.php?msg=" . urlencode("Item permanently deleted.") . $sec);
        } else {
            header("Location: trash.php?error=" . urlencode("Unable to delete trash item.") . $sec);
        }
        exit;
    }

    if ($action === 'bulk_permanent_delete_trash_items') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        $count = 0;
        foreach ($ids as $tid) {
            $tid = (int)$tid;
            if ($tid > 0 && trash_permanent_delete_entry($conn, $tid)) {
                $count++;
            }
        }
        header("Location: trash.php?msg=" . urlencode("$count item(s) permanently deleted.") . $sec);
        exit;
    }

    if ($action === 'empty_trash_section') {
        $sec_type = trim((string)($_POST['section_type'] ?? 'all'));
        $sec = isset($_POST['section']) && $_POST['section'] !== '' ? ('&section=' . urlencode($_POST['section'])) : '';
        $count = trash_empty_section($conn, $sec_type);
        log_activity($conn, 'trash_emptied', "Permanently emptied $count item(s) from Trash section ($sec_type)");
        header("Location: trash.php?msg=" . urlencode("Permanently removed $count item(s) from Trash.") . $sec);
        exit;
    }

    if ($action === 'bulk_delete_products') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_product($conn, $id)) {
                $count++;
            }
        }
        if ($count > 0) {
            log_activity($conn, 'product_trashed', "Moved $count product(s) to Trash");
        }
        header("Location: products.php?msg=" . urlencode("$count products moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_categories') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_category($conn, $id)) {
                $count++;
            }
        }
        if ($count > 0) {
            log_activity($conn, 'category_trashed', "Moved $count category(s) to Trash");
        }
        header("Location: categories.php?msg=" . urlencode("$count categories moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_customers') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_user($conn, $id, ['user'])) $count++;
        }
        if ($count > 0) log_activity($conn, 'customer_trashed', "Moved $count customer(s) to Trash");
        header("Location: customers.php?msg=" . urlencode("$count customers moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_coupons') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_coupon($conn, $id)) {
                $count++;
            }
        }
        if ($count > 0) {
            log_activity($conn, 'coupon_trashed', "Moved $count coupon(s) to Trash");
        }
        header("Location: discounts.php?msg=" . urlencode("$count coupons moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_payments') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) { $id = (int)$id; if ($id > 0 && mysqli_query($conn, "DELETE FROM payments WHERE id = $id")) $count++; }
        header("Location: payments.php?msg=" . urlencode("$count payment record(s) deleted."));
        exit;
    }

    if ($action === 'bulk_delete_activity_logs') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) { $id = (int)$id; if ($id > 0 && mysqli_query($conn, "DELETE FROM activity_logs WHERE id = $id")) $count++; }
        header("Location: activity_log.php?msg=" . urlencode("$count activity log record(s) deleted."));
        exit;
    }

    if ($action === 'bulk_delete_riders') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_user($conn, $id, ['rider'])) {
                $count++;
            }
        }
        if ($count > 0) {
            log_activity($conn, 'rider_trashed', "Moved $count rider(s) to Trash");
        }
        header("Location: riders.php?msg=" . urlencode("$count riders moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_staff') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        $my_id = (int)($_SESSION['user_id'] ?? 0);
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && $id !== $my_id && trash_archive_user($conn, $id, ['admin', 'store_manager', 'data_entry'])) {
                $count++;
            }
        }
        if ($count > 0) {
            log_activity($conn, 'staff_trashed', "Moved $count staff account(s) to Trash");
        }
        header("Location: roles.php?msg=" . urlencode("$count staff accounts moved to Trash."));
        exit;
    }

    if ($action === 'revoke_staff') {
        $id = (int)$_POST['id'];
        $my_id = (int)($_SESSION['user_id'] ?? 0);
        if ($id !== $my_id) {
            trash_archive_user($conn, $id, ['admin', 'store_manager', 'data_entry']);
            log_activity($conn, 'staff_revoked', "Moved staff account #$id to Trash", [
                'entity_type' => 'user',
                'entity_id' => $id,
                'entity_ref' => 'User #' . $id
            ]);
            header("Location: roles.php?msg=" . urlencode("Staff member moved to Trash."));
        } else {
            header("Location: roles.php?error=" . urlencode("You cannot delete your own account."));
        }
        exit;
    }

    if ($action === 'bulk_delete_tickets') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_ticket($conn, $id)) {
                $count++;
            }
        }
        header("Location: support.php?msg=" . urlencode("$count tickets moved to Trash."));
        exit;
    }

    if ($action === 'bulk_delete_pages') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_page($conn, $id)) {
                $count++;
            }
        }
        header("Location: content.php?msg=" . urlencode("$count pages moved to Trash."));
        exit;
    }

    if ($action === 'delete_payment') {
        header("Location: payments.php?error=" . urlencode("Payment records cannot be deleted."));
        exit;
    }

    if ($action === 'add_product') {
        $name = clean_input($conn, $_POST['name']);
        $brand = clean_input($conn, $_POST['brand'] ?? '');
        $sku = clean_input($conn, $_POST['sku'] ?? '');

        $dup_check = check_product_variant_duplicate($conn, $name, 0, []);
        if ($dup_check['duplicate']) {
            header("Location: products.php?error=" . urlencode($dup_check['message']));
            exit;
        }
        $price = (float)$_POST['price'];
        $discount_price = (!empty($_POST['discount_price']) && (float)$_POST['discount_price'] > 0) ? (float)$_POST['discount_price'] : 'NULL';
        $normalized_expiry = ($discount_price !== 'NULL') ? normalize_discount_expiry($_POST['discount_expiry'] ?? '') : null;
        if ($discount_price !== 'NULL' && $normalized_expiry !== null && strtotime($normalized_expiry) <= time()) {
            header("Location: products.php?error=" . urlencode("Discount expiry time must be in the future (current Kigali time: " . date('M d, Y H:i') . ")."));
            exit;
        }
        $discount_expiry = $normalized_expiry !== null ? "'" . clean_input($conn, $normalized_expiry) . "'" : 'NULL';
        $stock = (int)$_POST['stock'];
        $status = $stock <= 0 ? 'draft' : 'active';
        $cat_id = (int)$_POST['category_id'];
        $desc = mysqli_real_escape_string($conn, trim($_POST['description']));
        $tags = clean_input($conn, $_POST['tags'] ?? '');
        $img = process_image_upload_or_url('image', 'image_url', 'prod');
        $image = $img ? $img : 'default_product.jpg';
        $created_by = (int)($_SESSION['user_id'] ?? 0);
        $created_by_sql = $created_by > 0 ? $created_by : 'NULL';
        
        mysqli_query($conn, "INSERT INTO products (category_id, name, brand, sku, description, price, discount_price, discount_expiry, stock, image, tags, status, created_by) VALUES ($cat_id, '$name', '$brand', '$sku', '$desc', $price, $discount_price, $discount_expiry, $stock, '$image', '$tags', '$status', $created_by_sql)");
        $product_id = mysqli_insert_id($conn);
        
        // Notify authorized customers only for active products with stock.
        if ($status === 'active') {
            $msg_new = mysqli_real_escape_string($conn, "New Arrival: " . $name . " is now available!");
            $link_new = product_url((int) $product_id);
            mysqli_query($conn, "INSERT INTO user_notifications (message, link, expires_at) VALUES ('$msg_new', '$link_new', DATE_ADD(NOW(), INTERVAL 3 DAY))");
        }
        
        if ($discount_price !== 'NULL' && (float)$discount_price > 0) {
            sync_product_discount_notification($conn, $product_id, $name, $status, (float)$discount_price, $normalized_expiry, true);
            trigger_async_discount_mail($product_id, (float)$discount_price);
        }

        header("Location: products.php?msg=" . urlencode("Product added successfully."));
        exit;
    }

    if ($action === 'edit_product') {
        $product_id = (int)$_POST['product_id'];
        $name = clean_input($conn, $_POST['name']);
        $brand = clean_input($conn, $_POST['brand'] ?? '');
        $sku = clean_input($conn, $_POST['sku'] ?? '');
        $price = (float)$_POST['price'];
        $discount_price = (!empty($_POST['discount_price']) && (float)$_POST['discount_price'] > 0) ? (float)$_POST['discount_price'] : 'NULL';
        $normalized_expiry = ($discount_price !== 'NULL') ? normalize_discount_expiry($_POST['discount_expiry'] ?? '') : null;
        if ($discount_price !== 'NULL' && $normalized_expiry !== null && strtotime($normalized_expiry) <= time()) {
            header("Location: products.php?error=" . urlencode("Discount expiry time must be in the future (current Kigali time: " . date('M d, Y H:i') . ")."));
            exit;
        }
        $discount_expiry = $normalized_expiry !== null ? "'" . clean_input($conn, $normalized_expiry) . "'" : 'NULL';
        $stock = (int)$_POST['stock'];
        $status = $stock <= 0 ? 'draft' : null;
        $cat_id = (int)$_POST['category_id'];
        $desc = mysqli_real_escape_string($conn, trim($_POST['description']));
        $tags = clean_input($conn, $_POST['tags'] ?? '');
        $imageUpdate = "";
        if (isset($_FILES['image']) && $_FILES['image']['error'] == 0) {
            $ext = pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION);
            $imageName = generate_product_image_name($name, $ext);
            if (optimize_and_save_uploaded_image($_FILES['image']['tmp_name'], '../uploads/' . $imageName)) {
                $imageUpdate = ", image = '$imageName'";
                $res = mysqli_query($conn, "SELECT image FROM products WHERE id=$product_id");
                if ($row = mysqli_fetch_assoc($res)) {
                    if (!empty($row['image']) && $row['image'] !== 'default_product.jpg') {
                        $path = '../uploads/' . $row['image'];
                        if (file_exists($path)) {
                            safe_unlink_image($path);
                        }
                    }
                }
            }
        }
        
        $old_res = mysqli_query($conn, "SELECT discount_price, image FROM products WHERE id=$product_id");
        $old_row = mysqli_fetch_assoc($old_res);
        $old_discount = $old_row ? (float)$old_row['discount_price'] : 0;
        $prod_image = $old_row ? $old_row['image'] : 'default_product.jpg';
        
        $statusUpdate = $status !== null ? ", status='draft'" : "";
        mysqli_query($conn, "UPDATE products SET category_id=$cat_id, name='$name', brand='$brand', sku='$sku', description='$desc', price=$price, discount_price=$discount_price, discount_expiry=$discount_expiry, stock=$stock, tags='$tags' $statusUpdate $imageUpdate WHERE id=$product_id");
        
        if ($discount_price !== 'NULL' && (float)$discount_price > 0 && (float)$discount_price != $old_discount) {
            sync_product_discount_notification($conn, $product_id, $name, $status ?? 'active', (float)$discount_price, $normalized_expiry, true);
            trigger_async_discount_mail($product_id, (float)$discount_price);
        } elseif ($discount_price === 'NULL' || (float)$discount_price == 0) {
            sync_product_discount_notification($conn, $product_id, $name, 'active', null, null, false);
        }
        
        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Product updated successfully."));
        exit;
    }

    if ($action === 'delete_product') {
        $product_id = (int)$_POST['product_id'];
        if (trash_archive_product($conn, $product_id)) {
            log_activity($conn, 'product_trashed', "Moved product #$product_id to Trash", [
                'entity_type' => 'product',
                'entity_id' => $product_id,
                'entity_ref' => 'Product #' . $product_id
            ]);
            header("Location: products.php?msg=" . urlencode("Product moved to Trash."));
        } else {
            header("Location: products.php?error=" . urlencode("Product could not be moved to Trash."));
        }
        exit;
    }

    if ($action === 'mark_out_of_stock') {
        $product_id = (int)($_POST['product_id'] ?? 0);
        if ($product_id > 0) {
            mysqli_query($conn, "UPDATE products SET stock = 0, base_stock = 0, status = 'draft' WHERE id = $product_id");
            mysqli_query($conn, "UPDATE product_images SET stock = 0 WHERE product_id = $product_id AND is_gallery = 0");
            mysqli_query($conn, "UPDATE product_inventory SET stock = 0 WHERE product_id = $product_id");
            log_activity($conn, 'product_out_of_stock', "Marked product #$product_id as out of stock", [
                'entity_type' => 'product',
                'entity_id' => $product_id,
                'entity_ref' => 'Product #' . $product_id
            ]);
            header("Location: products.php?msg=" . urlencode("Product marked as out of stock."));
            exit;
        }
        header("Location: products.php?error=" . urlencode("Invalid product."));
        exit;
    }

    if (!function_exists('redirect_add_product_error')) {
        function redirect_add_product_error($message) {
            $_SESSION['add_product_old'] = $_POST;
            header("Location: add_product.php?error=" . urlencode($message));
            exit;
        }
    }

    if ($action === 'add_product_advanced') {
        try {
            $name = trim($_POST['name'] ?? '');
            $brand = trim($_POST['brand'] ?? '');
            $sku = trim($_POST['sku'] ?? '');
            if ($name === '') {
                redirect_add_product_error("Product name is required.");
            }

        // Collect variations for duplicate & required validation
        $submitted_color_groups = collect_color_group_submissions();
        $submitted_variations = [];
        if (!empty($submitted_color_groups)) {
            $seen_group_colors = [];
            foreach ($submitted_color_groups as $gIdx => $grp) {
                if ($grp['color'] === '') {
                    redirect_add_product_error("Color is required for Variation " . ($gIdx + 1) . ".");
                }
                $cLow = strtolower($grp['color']);
                if (isset($seen_group_colors[$cLow])) {
                    redirect_add_product_error("Duplicate color '{$grp['color']}' is not allowed. Use '+ Add size' inside the same color card.");
                }
                $seen_group_colors[$cLow] = true;
                foreach ($grp['rows'] as $row) {
                    if ($row['stock_raw'] === '' || (int)$row['stock_raw'] < 0) {
                        redirect_add_product_error("Quantity is required for every size under color '{$grp['color']}'.");
                    }
                    $submitted_variations[] = [
                        'color' => $grp['color'],
                        'size' => $row['size'],
                        'variant_title' => '',
                        '_allow_shared_color' => true
                    ];
                }
            }
        } else {
            $variant_list = $_POST['variant_title'] ?? $_POST['variant_color'] ?? $_POST['variant_name'] ?? [];
            if (is_array($variant_list)) {
                foreach ($variant_list as $i => $vTitleRaw) {
                    $vTitle = trim($_POST['variant_title'][$i] ?? '');
                    $vColor = trim($_POST['variant_color'][$i] ?? '');
                    $vSize = trim($_POST['variant_size'][$i] ?? '');
                    if ($vTitle === '' && $vColor === '' && $vSize === '') continue;
                    if (($_POST['variant_stock'][$i] ?? '') === '') {
                        redirect_add_product_error("Each variation must have a quantity.");
                    }
                    $submitted_variations[] = [
                        'color' => $vColor,
                        'size' => $vSize,
                        'variant_title' => $vTitle
                    ];
                }
            }
        }

        $dup_check = check_product_variant_duplicate($conn, $name, 0, $submitted_variations);
        if ($dup_check['duplicate']) {
            redirect_add_product_error($dup_check['message']);
        }
        $color_error = validate_variation_colors($conn, 0, $submitted_variations);
        if ($color_error !== '') {
            redirect_add_product_error($color_error);
        }

        $has_variations = count($submitted_variations) > 0;
        if (!$has_variations && (($_POST['price'] ?? '') === '' || ($_POST['stock'] ?? '') === '')) {
            redirect_add_product_error("Price and quantity are required when no variations are added.");
        }
        $price = (float)($_POST['price'] ?? 0);
        $discount_price = (!empty($_POST['discount_price']) && (float)$_POST['discount_price'] > 0) ? (float)$_POST['discount_price'] : null;
        $discount_expiry = ($discount_price !== null) ? normalize_discount_expiry($_POST['discount_expiry'] ?? '') : null;
        if ($discount_price !== null && $discount_expiry !== null && strtotime($discount_expiry) <= time()) {
            redirect_add_product_error("Discount expiry time must be in the future (current Kigali time: " . date('M d, Y H:i') . ").");
        }
        $stock = (int)($_POST['stock'] ?? 0);
        $category_ids = resolve_product_category_ids($conn, $_POST['category_ids'] ?? '', $_POST['subcategory_ids'] ?? []);
        if (empty($category_ids)) {
            redirect_add_product_error("At least one category is required.");
        }
        $cat_id = (int)$category_ids[0];
        $status = in_array($_POST['status'] ?? 'active', ['draft', 'active'], true) ? $_POST['status'] : 'active';
        $desc = trim($_POST['description'] ?? '');
        $short_desc = trim($_POST['short_description'] ?? '');
        $clean_tags = parse_clean_tags($_POST['tags'] ?? '');
        
        $primaryImage = '';
        $extraPrimaryGalleryImages = [];
        $primary_choice_idx = isset($_POST['primary_image_index']) ? (int)$_POST['primary_image_index'] : 0;
        $uploadedPrimaryFiles = [];

        // Check multi-file primary_images input (allows picking any image as the primary cover)
        if (isset($_FILES['primary_images']['name']) && is_array($_FILES['primary_images']['name'])) {
            $count_p = count($_FILES['primary_images']['name']);
            for ($k = 0; $k < $count_p; $k++) {
                if ($_FILES['primary_images']['error'][$k] == 0) {
                    $ext = pathinfo($_FILES['primary_images']['name'][$k], PATHINFO_EXTENSION);
                    $imgSuffix = ($k === $primary_choice_idx) ? '' : '-gallery-p' . ($k + 1);
                    $imgName = generate_product_image_name($name . $imgSuffix, $ext);
                    if (optimize_and_save_uploaded_image($_FILES['primary_images']['tmp_name'][$k], '../uploads/' . $imgName)) {
                        $uploadedPrimaryFiles[$k] = $imgName;
                    }
                }
            }
        }

        if (!empty($uploadedPrimaryFiles)) {
            if (isset($uploadedPrimaryFiles[$primary_choice_idx])) {
                $primaryImage = $uploadedPrimaryFiles[$primary_choice_idx];
                unset($uploadedPrimaryFiles[$primary_choice_idx]);
            } else {
                $firstKey = array_key_first($uploadedPrimaryFiles);
                $primaryImage = $uploadedPrimaryFiles[$firstKey];
                unset($uploadedPrimaryFiles[$firstKey]);
            }
            $extraPrimaryGalleryImages = array_values($uploadedPrimaryFiles);
        }

        // Check single 'image' file input fallback
        if (empty($primaryImage) && isset($_FILES['image']) && !is_array($_FILES['image']['name']) && $_FILES['image']['error'] == 0) {
            $ext = pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION);
            $imgName = generate_product_image_name($name, $ext);
            if (optimize_and_save_uploaded_image($_FILES['image']['tmp_name'], '../uploads/' . $imgName)) {
                $primaryImage = $imgName;
            }
        }

        // Fallback to image_url
        if (empty($primaryImage) && !empty($_POST['image_url'])) {
            $url = trim($_POST['image_url']);
            $url_ext = pathinfo(parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION) ?: 'jpg';
            $imgName = generate_product_image_name($name . '-url', $url_ext);
            $imgData = @file_get_contents($url);
            if ($imgData && file_put_contents('../uploads/' . $imgName, $imgData)) {
                $primaryImage = $imgName;
            } else {
                $primaryImage = 'default_product.jpg';
            }
        }

        if (empty($primaryImage)) {
            $primaryImage = 'default_product.jpg';
        }
        
        // Insert parent product with exact original description, tags, base_stock, stock and creator
        $created_by_id = isset($_SESSION['user_id']) && (int)$_SESSION['user_id'] > 0 ? (int)$_SESSION['user_id'] : null;
        $stmt = $conn->prepare("INSERT INTO products (category_id, name, brand, sku, short_description, description, price, discount_price, discount_expiry, stock, base_stock, image, tags, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        if (!$stmt) {
            redirect_add_product_error("Database prepare error: " . $conn->error);
        }
        $stmt->bind_param("isssssddsiisssi", $cat_id, $name, $brand, $sku, $short_desc, $desc, $price, $discount_price, $discount_expiry, $stock, $stock, $primaryImage, $clean_tags, $status, $created_by_id);
        if (!$stmt->execute()) {
            redirect_add_product_error("Database insert error: " . $stmt->error);
        }
        $product_id = $stmt->insert_id;
        $stmt->close();
        sync_product_categories($conn, $product_id, $category_ids);

        // Insert extra images from primary multi-upload into product_images as gallery
        foreach ($extraPrimaryGalleryImages as $extraImg) {
            $gstmt = $conn->prepare("INSERT INTO product_images (product_id, color_name, image_path, is_gallery) VALUES (?, 'Gallery', ?, 1)");
            $gstmt->bind_param("is", $product_id, $extraImg);
            $gstmt->execute();
            $gstmt->close();
        }

        // Notify authorized customers only when the product is active.
        if ($status === 'active') {
            $msg_new = "New Arrival: " . $name . " is now available!";
            $link_new = product_url((int) $product_id);
            $notif_stmt = $conn->prepare("INSERT INTO user_notifications (message, link, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 3 DAY))");
            if ($notif_stmt) {
                $notif_stmt->bind_param("ss", $msg_new, $link_new);
                $notif_stmt->execute();
                $notif_stmt->close();
            }
        }
        
        if ($discount_price !== null && (float)$discount_price > 0) {
            sync_product_discount_notification($conn, $product_id, $name, $status, (float)$discount_price, $discount_expiry, true);
            trigger_async_discount_mail($product_id, (float)$discount_price);
        }

        // Handle Color-Grouped Product Variations (Shared color images + per-size qty & optional price)
        if (!empty($submitted_color_groups)) {
            foreach ($submitted_color_groups as $grp) {
                $cKey = $grp['key'];
                $savedColor = clean_input($conn, $grp['color']);
                $savedTitle = $name;

                $colorUploadedImages = upload_color_group_images($cKey, $name, $savedColor);
                $primaryColorImage = !empty($colorUploadedImages) ? $colorUploadedImages[0] : $primaryImage;

                // Insert shared extra color images once (is_gallery = 1)
                $extraCnt = count($colorUploadedImages);
                for ($m = 1; $m < $extraCnt; $m++) {
                    $exImg = $colorUploadedImages[$m];
                    $emptySizes = '';
                    $exPrice = $price;
                    $exStock = 0;
                    $exstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 1)");
                    $exstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $emptySizes, $exImg, $exPrice, $exStock);
                    $exstmt->execute();
                    $exstmt->close();
                }

                foreach ($grp['rows'] as $row) {
                    $rowSizeClean = clean_input($conn, $row['size']);
                    $vStock = (int)$row['stock_raw'];
                    $vPrice = ($row['price_raw'] !== '' && (float)$row['price_raw'] > 0) ? (float)$row['price_raw'] : $price;
                    list($var_sizes_arr, $clean_sizes_str) = parse_clean_sizes($rowSizeClean);

                    $vstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 0)");
                    $vstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $clean_sizes_str, $primaryColorImage, $vPrice, $vStock);
                    $vstmt->execute();
                    $vstmt->close();

                    upsert_variation_inventory_rows($conn, $product_id, $savedColor, $var_sizes_arr, $vPrice, $vStock);
                }
            }
        }

        // Handle Product Variations (Optional: Supports one or more pictures per variation, name, price, stock)
        $variant_list = empty($submitted_color_groups) ? ($_POST['variant_title'] ?? $_POST['variant_color'] ?? $_POST['variant_name'] ?? []) : [];
        if (is_array($variant_list)) {
            foreach ($variant_list as $i => $vTitleRaw) {
                $vTitle = clean_input($conn, $_POST['variant_title'][$i] ?? '');
                $vColor = isset($_POST['variant_color'][$i]) ? clean_input($conn, $_POST['variant_color'][$i]) : (isset($_POST['variant_name'][$i]) && empty($vTitle) ? clean_input($conn, $_POST['variant_name'][$i]) : '');
                $vPrice = (!empty($_POST['variant_price'][$i]) && (float)$_POST['variant_price'][$i] > 0) ? (float)$_POST['variant_price'][$i] : $price;
                $vStock = isset($_POST['variant_stock'][$i]) ? (int)$_POST['variant_stock'][$i] : 0;
                $vSize = isset($_POST['variant_size'][$i]) ? clean_input($conn, $_POST['variant_size'][$i]) : (isset($_POST['variant_sizes'][$i]) ? clean_input($conn, $_POST['variant_sizes'][$i]) : '');

                // Check and collect multi-file variant_images[i][] or fallback single variant_image[i]
                $varUploadedImages = [];
                if (isset($_FILES['variant_images']['name'][$i]) && is_array($_FILES['variant_images']['name'][$i])) {
                    $total_v_imgs = count($_FILES['variant_images']['name'][$i]);
                    for ($m = 0; $m < $total_v_imgs; $m++) {
                        if ($_FILES['variant_images']['error'][$i][$m] == 0) {
                            $ext = pathinfo($_FILES['variant_images']['name'][$i][$m], PATHINFO_EXTENSION);
                            $slugBase = !empty($vTitle) ? $vTitle : (!empty($vColor) ? $name . '-' . $vColor : $name . '-variant-' . ($i + 1));
                            $imgSuffix = ($m === 0) ? '' : '-extra-' . ($m + 1);
                            $vImgName = generate_product_image_name($slugBase . $imgSuffix, $ext);
                            if (optimize_and_save_uploaded_image($_FILES['variant_images']['tmp_name'][$i][$m], '../uploads/' . $vImgName)) {
                                $varUploadedImages[] = $vImgName;
                            }
                        }
                    }
                }
                if (empty($varUploadedImages) && isset($_FILES['variant_image']['name'][$i]) && $_FILES['variant_image']['error'][$i] == 0) {
                    $ext = pathinfo($_FILES['variant_image']['name'][$i], PATHINFO_EXTENSION);
                    $slugBase = !empty($vTitle) ? $vTitle : (!empty($vColor) ? $name . '-' . $vColor : $name . '-variant-' . ($i + 1));
                    $vImgName = generate_product_image_name($slugBase, $ext);
                    if (optimize_and_save_uploaded_image($_FILES['variant_image']['tmp_name'][$i], '../uploads/' . $vImgName)) {
                        $varUploadedImages[] = $vImgName;
                    }
                }

                if ($vTitle === '' && $vColor === '' && $vSize === '' && empty($varUploadedImages)) continue;

                $primaryVarImage = !empty($varUploadedImages) ? $varUploadedImages[0] : $primaryImage;
                $savedTitle = !empty($vTitle) ? $vTitle : $name;
                $savedColor = !empty($vColor) ? $vColor : null;

                // Parse sizes (supports Tagify JSON, comma lists, or single size)
                list($var_sizes_arr, $clean_sizes_str) = parse_clean_sizes($vSize);

                // 1st variation record (is_gallery = 0, holds variation price & stock)
                $vstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 0)");
                $vstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $clean_sizes_str, $primaryVarImage, $vPrice, $vStock);
                $vstmt->execute();
                $vstmt->close();

                // Extra variation images (2..N) saved as variation gallery photos (is_gallery = 1, holds variation stock & price)
                $countVarImgs = count($varUploadedImages);
                for ($m = 1; $m < $countVarImgs; $m++) {
                    $extraImg = $varUploadedImages[$m];
                    $exstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 1)");
                    $exstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $clean_sizes_str, $extraImg, $vPrice, $vStock);
                    $exstmt->execute();
                    $exstmt->close();
                }

                if (!empty($savedColor) || !empty($clean_sizes_str) || !empty($savedTitle)) {
                    $cForInv = (!empty($vTitle) && strcasecmp($vTitle, $name) !== 0)
                        ? (!empty($savedColor) ? $vTitle . ' - ' . $savedColor : $vTitle)
                        : (!empty($savedColor) ? $savedColor : 'Default');
                    $cEsc = mysqli_real_escape_string($conn, $cForInv);

                    if (!empty($var_sizes_arr)) {
                        foreach ($var_sizes_arr as $vSzItem) {
                            $vSzItem = trim($vSzItem);
                            if (empty($vSzItem)) continue;
                            $sEsc = mysqli_real_escape_string($conn, $vSzItem);
                            $chk_inv = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND size_name = '$sEsc'");
                            if ($chk_inv && mysqli_num_rows($chk_inv) > 0) {
                                $inv_id = (int)(mysqli_fetch_assoc($chk_inv)['id']);
                                mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                            } else {
                                $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                                $inv_stmt->bind_param("issdi", $product_id, $cForInv, $vSzItem, $vPrice, $vStock);
                                $inv_stmt->execute();
                                $inv_stmt->close();
                            }
                        }
                    } else {
                        $empty_sz = '';
                        $chk_inv = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND (size_name = '' OR size_name IS NULL)");
                        if ($chk_inv && mysqli_num_rows($chk_inv) > 0) {
                            $inv_id = (int)(mysqli_fetch_assoc($chk_inv)['id']);
                            mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                        } else {
                            $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                            $inv_stmt->bind_param("issdi", $product_id, $cForInv, $empty_sz, $vPrice, $vStock);
                            $inv_stmt->execute();
                            $inv_stmt->close();
                        }
                    }
                }
            }
        }

        // Handle Legacy Variants (if submitted via legacy form)
        if (!isset($_POST['variant_title']) && isset($_POST['variant_size_names']) && is_array($_POST['variant_color'])) {
            foreach ($_POST['variant_color'] as $i => $vColorRaw) {
                $vColor = clean_input($conn, $vColorRaw);
                
                $sizeNames = $_POST['variant_size_names'][$i] ?? [];
                $sizeStocks = $_POST['variant_size_stocks'][$i] ?? [];
                
                $vSizes = '';
                if (!empty($sizeNames)) {
                    $cleanSizes = array_map(function($s) use ($conn) { return clean_input($conn, $s); }, $sizeNames);
                    $vSizes = implode(', ', array_filter($cleanSizes));
                }
                
                $vImages = [];
                if (isset($_FILES['variant_images']['name'][$i]) && is_array($_FILES['variant_images']['name'][$i])) {
                    $total_v_images = count($_FILES['variant_images']['name'][$i]);
                    for ($j = 0; $j < $total_v_images; $j++) {
                        if ($_FILES['variant_images']['error'][$i][$j] == 0) {
                            $ext = pathinfo($_FILES['variant_images']['name'][$i][$j], PATHINFO_EXTENSION);
                            $imageName = generate_product_image_name($name . '-' . $vColor, $ext);
                            if (optimize_and_save_uploaded_image($_FILES['variant_images']['tmp_name'][$i][$j], '../uploads/' . $imageName)) {
                                $vImages[] = $imageName;
                            }
                        }
                    }
                }
                
                if (!empty($vColor) && !empty($vImages)) {
                    foreach ($vImages as $vImage) {
                        $vstmt = $conn->prepare("INSERT INTO product_images (product_id, color_name, image_path, sizes) VALUES (?, ?, ?, ?)");
                        $vstmt->bind_param("isss", $product_id, $vColor, $vImage, $vSizes);
                        $vstmt->execute();
                        $vstmt->close();
                    }
                    
                    for ($s = 0; $s < count($sizeNames); $s++) {
                        $sName = clean_input($conn, $sizeNames[$s]);
                        $sStockRaw = $sizeStocks[$s] ?? '';
                        $sStock = (int)$sStockRaw;
                        if ($sName !== '' || $sStockRaw !== '') {
                            $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, stock) VALUES (?, ?, ?, ?)");
                            $inv_stmt->bind_param("issi", $product_id, $vColor, $sName, $sStock);
                            $inv_stmt->execute();
                            $inv_stmt->close();
                        }
                    }
                }
            }
        }

        // Recalculate combined total stock (Base Stock + All active variations stock)
        $sum_var_q = mysqli_query($conn, "SELECT SUM(COALESCE(stock, 0)) as total_var_stock FROM product_images WHERE product_id = $product_id AND is_gallery = 0");
        $total_var_stock = (int)(mysqli_fetch_assoc($sum_var_q)['total_var_stock'] ?? 0);
        $combined_stock = $stock + $total_var_stock;
        if ($combined_stock <= 0) {
            $status = 'draft';
        }
        mysqli_query($conn, "UPDATE products SET stock = $combined_stock, base_stock = $stock, status = '$status' WHERE id = $product_id");
        log_activity($conn, 'product_added', "Added product '$name' (#$product_id)", [
            'entity_type' => 'product',
            'entity_id' => $product_id,
            'entity_ref' => $name,
            'metadata' => ['price' => $price, 'discount_price' => $discount_price, 'stock' => $combined_stock, 'status' => $status]
        ]);
        
        unset($_SESSION['add_product_old']);
        header("Location: products.php?msg=" . urlencode("Product and variants added successfully."));
        exit;
        } catch (Throwable $e) {
            error_log("add_product_advanced failed: " . $e->getMessage());
            redirect_add_product_error("Failed to add product: " . $e->getMessage());
        }
    }

    if ($action === 'update_product_advanced') {
        $product_id = (int)($_POST['product_id'] ?? 0);
        try {
            $old_status_query = mysqli_query($conn, "SELECT status, discount_price, discount_expiry FROM products WHERE id = $product_id");
            $old_status_row = $old_status_query ? mysqli_fetch_assoc($old_status_query) : null;
            $old_status = $old_status_row['status'] ?? 'active';
            $old_discount_price = ($old_status_row && isset($old_status_row['discount_price']) && (float)$old_status_row['discount_price'] > 0) ? (float)$old_status_row['discount_price'] : null;
            $old_discount_expiry = trim((string)($old_status_row['discount_expiry'] ?? ''));
            $name = trim($_POST['name'] ?? '');
            if ($name === '') {
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Product name is required."));
                exit;
            }
            $brand = trim($_POST['brand'] ?? '');
            $sku = trim($_POST['sku'] ?? '');

            // Collect variations for duplicate & required validation
            $submitted_color_groups = collect_color_group_submissions();
            $submitted_variations = [];
            $del_var_ids = isset($_POST['delete_variants']) && is_array($_POST['delete_variants'])
                ? array_map('intval', $_POST['delete_variants'])
                : [];

            if (!empty($submitted_color_groups)) {
                $seen_group_colors = [];
                foreach ($submitted_color_groups as $gIdx => $grp) {
                    if ($grp['color'] === '') {
                        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Color is required for Variation " . ($gIdx + 1) . "."));
                        exit;
                    }
                    $cLow = strtolower($grp['color']);
                    if (isset($seen_group_colors[$cLow])) {
                        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Duplicate color '{$grp['color']}' is not allowed. Use '+ Add size' inside the same color card."));
                        exit;
                    }
                    $seen_group_colors[$cLow] = true;
                    foreach ($grp['rows'] as $row) {
                        if ($row['id'] > 0 && in_array($row['id'], $del_var_ids, true)) continue;
                        if ($row['stock_raw'] === '' || (int)$row['stock_raw'] < 0) {
                            header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Quantity is required for every size under color '{$grp['color']}'."));
                            exit;
                        }
                        $submitted_variations[] = [
                            'color' => $grp['color'],
                            'size' => $row['size'],
                            'variant_title' => '',
                            'is_existing' => ($row['id'] > 0),
                            'variant_id' => $row['id'],
                            '_allow_shared_color' => true
                        ];
                    }
                }
            } else {
                if (isset($_POST['existing_variant_id']) && is_array($_POST['existing_variant_id'])) {
                    foreach ($_POST['existing_variant_id'] as $vIdRaw) {
                        $vId = (int)$vIdRaw;
                        if (in_array($vId, $del_var_ids, true)) continue;
                        $vTitle = trim($_POST['existing_variant_title'][$vId] ?? '');
                        $vColor = trim($_POST['existing_variant_color'][$vId] ?? '');
                        $vSize = trim($_POST['existing_variant_size'][$vId] ?? '');
                        $submitted_variations[] = [
                            'color' => $vColor,
                            'size' => $vSize,
                            'variant_title' => $vTitle,
                            'is_existing' => true,
                            'variant_id' => $vId
                        ];
                    }
                }
                $newVariantTitles = $_POST['new_variant_title'] ?? ($_POST['new_variant_color'] ?? ($_POST['new_variant_name'] ?? []));
                if (is_array($newVariantTitles)) {
                    foreach ($newVariantTitles as $i => $vTitleRaw) {
                        $vTitle = trim($vTitleRaw ?? '');
                        $vColor = trim($_POST['new_variant_color'][$i] ?? '');
                        $vSize = trim($_POST['new_variant_size'][$i] ?? '');
                        if ($vTitle === '' && $vColor === '' && $vSize === '') continue;
                        $submitted_variations[] = [
                            'color' => $vColor,
                            'size' => $vSize,
                            'variant_title' => $vTitle,
                            'is_existing' => false
                        ];
                    }
                }
            }

            $dup_check = check_product_variant_duplicate($conn, $name, $product_id, $submitted_variations);
            if ($dup_check['duplicate']) {
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode($dup_check['message']));
                exit;
            }
            $color_error = validate_variation_colors($conn, $product_id, $submitted_variations);
            if ($color_error !== '') {
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode($color_error));
                exit;
            }

        $has_variations = count($submitted_variations) > 0;
        if (!$has_variations && (($_POST['price'] ?? '') === '' || ($_POST['stock'] ?? '') === '')) {
            header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Price and quantity are required when no variations are added."));
            exit;
        }
        $price = (float)($_POST['price'] ?? 0);
        $discount_price = (!empty($_POST['discount_price']) && (float)$_POST['discount_price'] > 0) ? (float)$_POST['discount_price'] : null;
        $discount_expiry = ($discount_price !== null) ? normalize_discount_expiry($_POST['discount_expiry'] ?? '') : null;
        if ($discount_price !== null && $discount_expiry !== null && strtotime($discount_expiry) <= time()) {
            header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Discount expiry time must be in the future (current Kigali time: " . date('M d, Y H:i') . ")."));
            exit;
        }
        $stock = (int)($_POST['stock'] ?? 0);
        $category_ids = resolve_product_category_ids($conn, $_POST['category_ids'] ?? '', $_POST['subcategory_ids'] ?? []);
        if (empty($category_ids)) {
            header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("At least one category is required."));
            exit;
        }
        $cat_id = (int)$category_ids[0];
        $status = in_array($_POST['status'] ?? 'active', ['draft', 'active'], true) ? $_POST['status'] : 'active';
        $desc = trim($_POST['description'] ?? '');
        $short_desc = trim($_POST['short_description'] ?? '');
        $clean_tags = parse_clean_tags($_POST['tags'] ?? '');

        // Handle Primary Image (multi-file, single file, image_url, or existing gallery selection)
        $newPrimaryImage = null;
        $extraPrimaryGalleryImages = [];
        $primary_source = $_POST['primary_source'] ?? 'default';
        $primary_choice_idx = isset($_POST['primary_image_index']) ? (int)$_POST['primary_image_index'] : 0;
        $selected_gallery_id = isset($_POST['selected_gallery_id']) ? (int)$_POST['selected_gallery_id'] : 0;

        // Fetch current product image to preserve if replaced
        $old_prod_img_res = mysqli_query($conn, "SELECT image FROM products WHERE id = $product_id");
        $old_prod_img = ($old_prod_img_res && $op_row = mysqli_fetch_assoc($old_prod_img_res)) ? ($op_row['image'] ?? '') : '';

        $uploadedPrimaryFiles = [];
        if (isset($_FILES['primary_images']['name']) && is_array($_FILES['primary_images']['name'])) {
            $count_p = count($_FILES['primary_images']['name']);
            for ($k = 0; $k < $count_p; $k++) {
                if ($_FILES['primary_images']['error'][$k] == 0) {
                    $ext = pathinfo($_FILES['primary_images']['name'][$k], PATHINFO_EXTENSION);
                    $imgSuffix = ($k === $primary_choice_idx && $primary_source === 'new_upload') ? '' : '-gallery-p' . ($k + 1);
                    $imgName = generate_product_image_name($name . $imgSuffix, $ext);
                    if (optimize_and_save_uploaded_image($_FILES['primary_images']['tmp_name'][$k], '../uploads/' . $imgName)) {
                        $uploadedPrimaryFiles[$k] = $imgName;
                    }
                }
            }
        }

        if (!empty($uploadedPrimaryFiles)) {
            if ($primary_source === 'new_upload' && isset($uploadedPrimaryFiles[$primary_choice_idx])) {
                $newPrimaryImage = $uploadedPrimaryFiles[$primary_choice_idx];
                unset($uploadedPrimaryFiles[$primary_choice_idx]);
                // Preserve old primary image into gallery so it isn't lost
                if (!empty($old_prod_img) && $old_prod_img !== 'default_product.jpg') {
                    $extraPrimaryGalleryImages[] = $old_prod_img;
                }
            } elseif ($primary_source === 'new_upload') {
                $firstKey = array_key_first($uploadedPrimaryFiles);
                $newPrimaryImage = $uploadedPrimaryFiles[$firstKey];
                unset($uploadedPrimaryFiles[$firstKey]);
                if (!empty($old_prod_img) && $old_prod_img !== 'default_product.jpg') {
                    $extraPrimaryGalleryImages[] = $old_prod_img;
                }
            }
            // All remaining uploaded files are added to gallery
            foreach ($uploadedPrimaryFiles as $extraUp) {
                $extraPrimaryGalleryImages[] = $extraUp;
            }
        }

        // If user chose an existing gallery photo to be the new primary
        if ($primary_source === 'existing_gallery' && $selected_gallery_id > 0) {
            $gal_q = mysqli_query($conn, "SELECT image_path FROM product_images WHERE id = $selected_gallery_id AND product_id = $product_id");
            if ($gal_row = mysqli_fetch_assoc($gal_q)) {
                $newPrimaryImage = $gal_row['image_path'];
                // Delete that gallery row since it is now the primary image
                mysqli_query($conn, "DELETE FROM product_images WHERE id = $selected_gallery_id AND product_id = $product_id");
                // Preserve old primary image into gallery
                if (!empty($old_prod_img) && $old_prod_img !== 'default_product.jpg' && $old_prod_img !== $newPrimaryImage) {
                    $extraPrimaryGalleryImages[] = $old_prod_img;
                }
            }
        }

        // Single image fallback
        if (empty($newPrimaryImage) && isset($_FILES['primary_images']) && !is_array($_FILES['primary_images']['name']) && $_FILES['primary_images']['error'] == 0) {
            $ext = pathinfo($_FILES['primary_images']['name'], PATHINFO_EXTENSION);
            $imgName = generate_product_image_name($name, $ext);
            if (optimize_and_save_uploaded_image($_FILES['primary_images']['tmp_name'], '../uploads/' . $imgName)) {
                $newPrimaryImage = $imgName;
            }
        }
        if (empty($newPrimaryImage) && isset($_FILES['image']) && !is_array($_FILES['image']['name']) && $_FILES['image']['error'] == 0) {
            $ext = pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION);
            $imgName = generate_product_image_name($name, $ext);
            if (optimize_and_save_uploaded_image($_FILES['image']['tmp_name'], '../uploads/' . $imgName)) {
                $newPrimaryImage = $imgName;
            }
        }

        // URL fallback
        if (empty($newPrimaryImage) && !empty($_POST['image_url'])) {
            $url = trim($_POST['image_url']);
            $url_ext = pathinfo(parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION) ?: 'jpg';
            $imgName = generate_product_image_name($name . '-url', $url_ext);
            $imgData = @file_get_contents($url);
            if ($imgData && file_put_contents('../uploads/' . $imgName, $imgData)) {
                $newPrimaryImage = $imgName;
            }
        }

        // Update product table with prepared statement preserving original content, base_stock and stock
        if ($newPrimaryImage !== null) {
            $up_stmt = $conn->prepare("UPDATE products SET category_id = ?, name = ?, brand = ?, sku = ?, short_description = ?, description = ?, price = ?, discount_price = ?, discount_expiry = ?, stock = ?, base_stock = ?, tags = ?, status = ?, image = ? WHERE id = ?");
            if (!$up_stmt) {
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Product update could not be prepared: " . $conn->error));
                exit;
            }
            $up_stmt->bind_param("isssssddsiisssi", $cat_id, $name, $brand, $sku, $short_desc, $desc, $price, $discount_price, $discount_expiry, $stock, $stock, $clean_tags, $status, $newPrimaryImage, $product_id);
            if (!$up_stmt->execute()) {
                $error = $up_stmt->error;
                $up_stmt->close();
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Product update failed: " . $error));
                exit;
            }
            $up_stmt->close();
        } else {
            $up_stmt = $conn->prepare("UPDATE products SET category_id = ?, name = ?, brand = ?, sku = ?, short_description = ?, description = ?, price = ?, discount_price = ?, discount_expiry = ?, stock = ?, base_stock = ?, tags = ?, status = ? WHERE id = ?");
            if (!$up_stmt) {
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Product update could not be prepared: " . $conn->error));
                exit;
            }
            $up_stmt->bind_param("isssssddsiissi", $cat_id, $name, $brand, $sku, $short_desc, $desc, $price, $discount_price, $discount_expiry, $stock, $stock, $clean_tags, $status, $product_id);
            if (!$up_stmt->execute()) {
                $error = $up_stmt->error;
                $up_stmt->close();
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Product update failed: " . $error));
                exit;
            }
            $up_stmt->close();
        }
        sync_product_categories($conn, $product_id, $category_ids);

        $product_notification_link = product_url((int) $product_id);
        $discount_changed = (
            ($discount_price !== null ? (float)$discount_price : null) !== $old_discount_price
            || trim((string)($discount_expiry ?? '')) !== $old_discount_expiry
            || ($status === 'active' && $old_status === 'draft')
        );
        if ($status === 'draft') {
            mysqli_query($conn, "DELETE FROM user_notifications WHERE link = '" . mysqli_real_escape_string($conn, $product_notification_link) . "'");
        } elseif ($old_status === 'draft') {
            $activation_message = mysqli_real_escape_string($conn, "New Arrival: " . $name . " is now available!");
            $activation_link = mysqli_real_escape_string($conn, $product_notification_link);
            mysqli_query($conn, "INSERT INTO user_notifications (message, link, expires_at) VALUES ('$activation_message', '$activation_link', DATE_ADD(NOW(), INTERVAL 3 DAY))");
        }
        sync_product_discount_notification($conn, $product_id, $name, $status, $discount_price, $discount_expiry, $discount_changed);

        // Insert extra images from primary multi-upload into product_images as gallery
        foreach ($extraPrimaryGalleryImages as $extraImg) {
            $gstmt = $conn->prepare("INSERT INTO product_images (product_id, color_name, image_path, is_gallery) VALUES (?, 'Gallery', ?, 1)");
            $gstmt->bind_param("is", $product_id, $extraImg);
            $gstmt->execute();
            $gstmt->close();
        }



        // Handle Delete Variations (preserving shared color images if other rows still use them)
        $deleted_img_candidates = [];
        if (isset($_POST['delete_variants']) && is_array($_POST['delete_variants'])) {
            foreach ($_POST['delete_variants'] as $del_var_id) {
                $dId = (int)$del_var_id;
                $v_res = mysqli_query($conn, "SELECT image_path, color_name, variant_name, sizes FROM product_images WHERE id = $dId AND product_id = $product_id");
                if ($v_row = mysqli_fetch_assoc($v_res)) {
                    if (!empty($v_row['image_path'])) {
                        $deleted_img_candidates[] = $v_row['image_path'];
                    }
                    $cEsc = mysqli_real_escape_string($conn, $v_row['color_name'] ?? '');
                    $sizes_to_delete = parse_sizes_to_array($v_row['sizes'] ?? '');
                    if (!empty($cEsc)) {
                        foreach ($sizes_to_delete as $szDel) {
                            if ($szDel !== '') {
                                $szDelEsc = mysqli_real_escape_string($conn, $szDel);
                                mysqli_query($conn, "DELETE FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND size_name = '$szDelEsc'");
                            } else {
                                mysqli_query($conn, "DELETE FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND (size_name = '' OR size_name IS NULL)");
                            }
                        }
                    }
                }
                mysqli_query($conn, "DELETE FROM product_images WHERE id = $dId AND product_id = $product_id");
            }
        }
        if (!empty($_POST['delete_color_gallery_ids']) && is_array($_POST['delete_color_gallery_ids'])) {
            foreach ($_POST['delete_color_gallery_ids'] as $gIdRaw) {
                $gId = (int)$gIdRaw;
                if ($gId <= 0) continue;
                $g_res = mysqli_query($conn, "SELECT image_path FROM product_images WHERE id = $gId AND product_id = $product_id");
                if ($g_row = ($g_res ? mysqli_fetch_assoc($g_res) : null)) {
                    $deleted_img_candidates[] = $g_row['image_path'];
                }
                mysqli_query($conn, "DELETE FROM product_images WHERE id = $gId AND product_id = $product_id");
            }
        }
        foreach (array_unique($deleted_img_candidates) as $imgCand) {
            unlink_product_image_if_unused($conn, $imgCand);
        }

        // Handle Color-Grouped Variations Save in Edit Mode
        if (!empty($submitted_color_groups)) {
            $p_img_res = mysqli_query($conn, "SELECT image FROM products WHERE id = $product_id LIMIT 1");
            $base_prod_img = ($p_img_res && ($pr = mysqli_fetch_assoc($p_img_res))) ? ($pr['image'] ?: 'default_product.jpg') : 'default_product.jpg';

            foreach ($submitted_color_groups as $grp) {
                $cKey = $grp['key'];
                $savedColor = clean_input($conn, $grp['color']);
                $savedTitle = $name;

                // Determine existing primary image for this color group from surviving rows
                $existingColorImg = '';
                $oldColorNames = [];
                foreach ($grp['rows'] as $r) {
                    $rId = (int)$r['id'];
                    if ($rId > 0 && !in_array($rId, $del_var_ids, true)) {
                        $er_q = mysqli_query($conn, "SELECT image_path, color_name FROM product_images WHERE id = $rId AND product_id = $product_id LIMIT 1");
                        if ($er_q && ($er = mysqli_fetch_assoc($er_q))) {
                            if (!empty($er['color_name'])) $oldColorNames[] = trim($er['color_name']);
                            if ($existingColorImg === '' && !empty($er['image_path']) && $er['image_path'] !== $base_prod_img) {
                                $existingColorImg = $er['image_path'];
                            }
                        }
                    }
                }

                $newColorImgs = upload_color_group_images($cKey, $name, $savedColor);
                $primaryColorImg = !empty($newColorImgs) ? $newColorImgs[0] : ($existingColorImg ?: $base_prod_img);

                // Sync any existing shared extra gallery photos if color was renamed
                foreach (array_unique($oldColorNames) as $oldCName) {
                    if ($oldCName !== '' && strcasecmp($oldCName, $savedColor) !== 0) {
                        $oldCEsc = mysqli_real_escape_string($conn, $oldCName);
                        $newCEsc = mysqli_real_escape_string($conn, $savedColor);
                        mysqli_query($conn, "UPDATE product_images SET color_name = '$newCEsc', variant_name = '" . mysqli_real_escape_string($conn, $savedTitle) . "' WHERE product_id = $product_id AND is_gallery = 1 AND color_name = '$oldCEsc'");
                    }
                }

                // Insert newly uploaded extra images (2..N) once as shared color gallery photos
                if (!empty($newColorImgs)) {
                    $extraCnt = count($newColorImgs);
                    for ($m = 1; $m < $extraCnt; $m++) {
                        $exImg = $newColorImgs[$m];
                        $emptySizes = '';
                        $exPrice = $price;
                        $exStock = 0;
                        $exstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 1)");
                        $exstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $emptySizes, $exImg, $exPrice, $exStock);
                        $exstmt->execute();
                        $exstmt->close();
                    }
                }

                foreach ($grp['rows'] as $r) {
                    $rId = (int)$r['id'];
                    if ($rId > 0 && in_array($rId, $del_var_ids, true)) continue;

                    $rSizeClean = clean_input($conn, $r['size']);
                    $vStock = (int)$r['stock_raw'];
                    $vPrice = ($r['price_raw'] !== '' && (float)$r['price_raw'] > 0) ? (float)$r['price_raw'] : $price;
                    list($row_sizes_arr, $clean_sizes_str) = parse_clean_sizes($rSizeClean);

                    if ($rId > 0) {
                        $imgUpdateSql = !empty($newColorImgs) ? (", image_path = '" . mysqli_real_escape_string($conn, $newColorImgs[0]) . "'") : '';
                        $vTitleEsc = mysqli_real_escape_string($conn, $savedTitle);
                        $vColorEsc = mysqli_real_escape_string($conn, $savedColor);
                        $vSizeEsc = mysqli_real_escape_string($conn, $clean_sizes_str);
                        mysqli_query($conn, "UPDATE product_images SET variant_name = '$vTitleEsc', color_name = '$vColorEsc', sizes = '$vSizeEsc', price = $vPrice, stock = $vStock $imgUpdateSql WHERE id = $rId AND product_id = $product_id");
                    } else {
                        $vstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 0)");
                        $vstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $clean_sizes_str, $primaryColorImg, $vPrice, $vStock);
                        $vstmt->execute();
                        $vstmt->close();
                    }

                    upsert_variation_inventory_rows($conn, $product_id, $savedColor, $row_sizes_arr, $vPrice, $vStock);
                }
            }
        }

        // Handle Update Existing Variations
        if (isset($_POST['existing_variant_id']) && is_array($_POST['existing_variant_id'])) {
            foreach ($_POST['existing_variant_id'] as $vIdRaw) {
                $vId = (int)$vIdRaw;
                if (isset($_POST['delete_variants']) && in_array($vId, $_POST['delete_variants'])) continue;

                // Capture old variation state before updating to replace old sizes
                $old_v_q = mysqli_query($conn, "SELECT color_name, variant_name, sizes FROM product_images WHERE id = $vId AND product_id = $product_id");
                $old_v = $old_v_q ? mysqli_fetch_assoc($old_v_q) : null;
                $old_color = trim($old_v['color_name'] ?? '');
                $old_title = trim($old_v['variant_name'] ?? '');
                $old_sizes_raw = trim($old_v['sizes'] ?? '');
                $old_cForInv = (!empty($old_title) && strcasecmp($old_title, $name) !== 0)
                    ? (!empty($old_color) ? $old_title . ' - ' . $old_color : $old_title)
                    : (!empty($old_color) ? $old_color : (!empty($old_title) ? $old_title : 'Default'));

                $vTitle = $old_title !== '' ? $old_title : clean_input($conn, $_POST['existing_variant_title'][$vId] ?? '');
                $vColor = clean_input($conn, $_POST['existing_variant_color'][$vId] ?? '');
                if ($vTitle === '' && $vColor === '' && !empty($_POST['existing_variant_name'][$vId])) {
                    $vTitle = clean_input($conn, $_POST['existing_variant_name'][$vId]);
                }

                $vSize = clean_input($conn, $_POST['existing_variant_size'][$vId] ?? '');
                $vPrice = (!empty($_POST['existing_variant_price'][$vId]) && (float)$_POST['existing_variant_price'][$vId] > 0) ? (float)$_POST['existing_variant_price'][$vId] : $price;
                $vStock = isset($_POST['existing_variant_stock'][$vId]) ? (int)$_POST['existing_variant_stock'][$vId] : 0;

                $varUploadedImages = [];
                if (isset($_FILES['existing_variant_images']['name'][$vId]) && is_array($_FILES['existing_variant_images']['name'][$vId])) {
                    $total_v_imgs = count($_FILES['existing_variant_images']['name'][$vId]);
                    for ($m = 0; $m < $total_v_imgs; $m++) {
                        if ($_FILES['existing_variant_images']['error'][$vId][$m] == 0) {
                            $ext = pathinfo($_FILES['existing_variant_images']['name'][$vId][$m], PATHINFO_EXTENSION);
                            $slugBase = !empty($vTitle) ? $vTitle : (!empty($vColor) ? $name . '-' . $vColor : $name . '-var-' . $vId);
                            $imgSuffix = ($m === 0) ? '' : '-extra-' . ($m + 1);
                            $vImgName = generate_product_image_name($slugBase . $imgSuffix, $ext);
                            if (optimize_and_save_uploaded_image($_FILES['existing_variant_images']['tmp_name'][$vId][$m], '../uploads/' . $vImgName)) {
                                $varUploadedImages[] = $vImgName;
                            }
                        }
                    }
                }
                if (empty($varUploadedImages) && isset($_FILES['existing_variant_image']['name'][$vId]) && $_FILES['existing_variant_image']['error'][$vId] == 0) {
                    $ext = pathinfo($_FILES['existing_variant_image']['name'][$vId], PATHINFO_EXTENSION);
                    $slugBase = !empty($vTitle) ? $vTitle : (!empty($vColor) ? $name . '-' . $vColor : $name . '-var-' . $vId);
                    $vImgName = generate_product_image_name($slugBase, $ext);
                    if (optimize_and_save_uploaded_image($_FILES['existing_variant_image']['tmp_name'][$vId], '../uploads/' . $vImgName)) {
                        $varUploadedImages[] = $vImgName;
                    }
                }

                // Parse old sizes and new sizes cleanly
                list($new_sizes_arr, $clean_sizes_str) = parse_clean_sizes($vSize);
                list($old_sizes_arr, $clean_old_sizes_str) = parse_clean_sizes($old_sizes_raw);

                $varImgUpdate = "";
                if (!empty($varUploadedImages)) {
                    $vMainImg = $varUploadedImages[0];
                    $varImgUpdate = ", image_path = '$vMainImg'";
                    
                    // Extra uploaded images for this variation (2..N) saved as variation gallery photos (is_gallery = 1, holds variation stock & price)
                    $countV = count($varUploadedImages);
                    for ($m = 1; $m < $countV; $m++) {
                        $exImg = $varUploadedImages[$m];
                        $exstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 1)");
                        $exstmt->bind_param("issssdi", $product_id, $vTitle, $vColor, $clean_sizes_str, $exImg, $vPrice, $vStock);
                        $exstmt->execute();
                        $exstmt->close();
                    }
                }

                $vTitleSql = !empty($vTitle) ? "'" . mysqli_real_escape_string($conn, $vTitle) . "'" : "NULL";
                $vColorSql = !empty($vColor) ? "'" . mysqli_real_escape_string($conn, $vColor) . "'" : "NULL";
                $vSizeEsc = mysqli_real_escape_string($conn, $clean_sizes_str);

                mysqli_query($conn, "UPDATE product_images SET variant_name = $vTitleSql, color_name = $vColorSql, sizes = '$vSizeEsc', price = $vPrice, stock = $vStock $varImgUpdate WHERE id = $vId AND product_id = $product_id");

                // Keep extra photos for this variation in sync with the updated variation attributes
                if (!empty($old_color) || !empty($old_title)) {
                    $sync_where = [];
                    if (!empty($old_color)) $sync_where[] = "color_name = '" . mysqli_real_escape_string($conn, $old_color) . "'";
                    if (!empty($old_title)) $sync_where[] = "variant_name = '" . mysqli_real_escape_string($conn, $old_title) . "'";
                    if ($old_sizes_raw !== '') $sync_where[] = "sizes = '" . mysqli_real_escape_string($conn, $old_sizes_raw) . "'";
                    if (!empty($sync_where)) {
                        mysqli_query($conn, "UPDATE product_images SET variant_name = $vTitleSql, color_name = $vColorSql, sizes = '$vSizeEsc', price = $vPrice, stock = $vStock WHERE product_id = $product_id AND is_gallery = 1 AND " . implode(' AND ', $sync_where));
                    }
                }

                $cForInv = (!empty($vTitle) && strcasecmp($vTitle, $name) !== 0)
                    ? (!empty($vColor) ? $vTitle . ' - ' . $vColor : $vTitle)
                    : (!empty($vColor) ? $vColor : 'Default');
                $cEsc = mysqli_real_escape_string($conn, $cForInv);
                $old_cEsc = mysqli_real_escape_string($conn, $old_cForInv);

                // REPLACE: Delete previous sizes for this variation that were replaced, modified, or removed
                if (!empty($old_sizes_arr)) {
                    foreach ($old_sizes_arr as $old_sz) {
                        $old_sz_trim = trim($old_sz);
                        if (!empty($old_sz_trim) && (!in_array($old_sz_trim, $new_sizes_arr) || $old_cForInv !== $cForInv)) {
                            $old_sz_esc = mysqli_real_escape_string($conn, $old_sz_trim);
                            mysqli_query($conn, "DELETE FROM product_inventory WHERE product_id = $product_id AND color_name = '$old_cEsc' AND size_name = '$old_sz_esc'");
                        }
                    }
                } elseif (!empty($old_cEsc) && $old_cForInv !== $cForInv) {
                    mysqli_query($conn, "DELETE FROM product_inventory WHERE product_id = $product_id AND color_name = '$old_cEsc' AND (size_name = '' OR size_name IS NULL)");
                }

                if (!empty($new_sizes_arr)) {
                    foreach ($new_sizes_arr as $new_sz) {
                        $nSz = trim($new_sz);
                        if (empty($nSz)) continue;
                        $nSzEsc = mysqli_real_escape_string($conn, $nSz);
                        $chk_inv = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND size_name = '$nSzEsc'");
                        if ($chk_inv && mysqli_num_rows($chk_inv) > 0) {
                            $inv_id = (int)(mysqli_fetch_assoc($chk_inv)['id']);
                            mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                        } else {
                            $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                            $inv_stmt->bind_param("issdi", $product_id, $cForInv, $nSz, $vPrice, $vStock);
                            $inv_stmt->execute();
                            $inv_stmt->close();
                        }
                    }
                } else {
                    $chk_inv = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND (size_name = '' OR size_name IS NULL)");
                    if ($chk_inv && mysqli_num_rows($chk_inv) > 0) {
                        $inv_id = (int)(mysqli_fetch_assoc($chk_inv)['id']);
                        mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                    } else {
                        $empty_sz = '';
                        $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                        $inv_stmt->bind_param("issdi", $product_id, $cForInv, $empty_sz, $vPrice, $vStock);
                        $inv_stmt->execute();
                        $inv_stmt->close();
                    }
                }
            }
        }

        // Handle Newly Added Variations
        $newVariantIndexes = [];
        foreach (['new_variant_title', 'new_variant_name', 'new_variant_color', 'new_variant_size', 'new_variant_price', 'new_variant_stock', 'new_variant_images'] as $field) {
            if (isset($_POST[$field]) && is_array($_POST[$field])) {
                $newVariantIndexes = array_merge($newVariantIndexes, array_keys($_POST[$field]));
            }
            if ($field === 'new_variant_images' && isset($_FILES[$field]['name']) && is_array($_FILES[$field]['name'])) {
                $newVariantIndexes = array_merge($newVariantIndexes, array_keys($_FILES[$field]['name']));
            }
        }
        $newVariantIndexes = array_values(array_unique($newVariantIndexes, SORT_REGULAR));
        foreach ($newVariantIndexes as $i) {
                $vTitle = clean_input($conn, $_POST['new_variant_title'][$i] ?? '');
                $vColor = clean_input($conn, $_POST['new_variant_color'][$i] ?? '');

                $vSize = clean_input($conn, $_POST['new_variant_size'][$i] ?? '');
                $vPrice = (!empty($_POST['new_variant_price'][$i]) && (float)$_POST['new_variant_price'][$i] > 0) ? (float)$_POST['new_variant_price'][$i] : $price;
                $vStock = isset($_POST['new_variant_stock'][$i]) ? (int)$_POST['new_variant_stock'][$i] : 0;

                $newVarUploadedImages = [];
                if (isset($_FILES['new_variant_images']['name'][$i]) && is_array($_FILES['new_variant_images']['name'][$i])) {
                    $total_n_imgs = count($_FILES['new_variant_images']['name'][$i]);
                    for ($m = 0; $m < $total_n_imgs; $m++) {
                        if ($_FILES['new_variant_images']['error'][$i][$m] == 0) {
                            $ext = pathinfo($_FILES['new_variant_images']['name'][$i][$m], PATHINFO_EXTENSION);
                            $slugBase = !empty($vTitle) ? $vTitle : (!empty($vColor) ? $name . '-' . $vColor : $name . '-newvar-' . ($i + 1));
                            $imgSuffix = ($m === 0) ? '' : '-extra-' . ($m + 1);
                            $vImgName = generate_product_image_name($slugBase . $imgSuffix, $ext);
                            if (optimize_and_save_uploaded_image($_FILES['new_variant_images']['tmp_name'][$i][$m], '../uploads/' . $vImgName)) {
                                $newVarUploadedImages[] = $vImgName;
                        }
                    }
                }
                if (empty($newVarUploadedImages) && isset($_FILES['new_variant_image']['name'][$i]) && $_FILES['new_variant_image']['error'][$i] == 0) {
                    $ext = pathinfo($_FILES['new_variant_image']['name'][$i], PATHINFO_EXTENSION);
                    $slugBase = !empty($vTitle) ? $vTitle : (!empty($vColor) ? $name . '-' . $vColor : $name . '-newvar-' . ($i + 1));
                    $vImgName = generate_product_image_name($slugBase, $ext);
                    if (optimize_and_save_uploaded_image($_FILES['new_variant_image']['tmp_name'][$i], '../uploads/' . $vImgName)) {
                        $newVarUploadedImages[] = $vImgName;
                    }
                }

                if ($vTitle === '' && $vColor === '' && $vSize === '' && empty($newVarUploadedImages)) continue;
                if (empty($vTitle)) {
                    $vTitle = $name;
                }

                if (empty($newVarUploadedImages)) {
                    $p_res = mysqli_query($conn, "SELECT image FROM products WHERE id = $product_id");
                    $p_row = mysqli_fetch_assoc($p_res);
                    $newVarUploadedImages[] = $p_row ? $p_row['image'] : 'default_product.jpg';
                }

                $primaryNewVarImage = $newVarUploadedImages[0];
                $savedTitle = !empty($vTitle) ? $vTitle : $name;
                $savedColor = !empty($vColor) ? $vColor : null;

                // Parse new variation sizes cleanly
                list($new_var_sizes_arr, $clean_sizes_str) = parse_clean_sizes($vSize);

                $vstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 0)");
                $vstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $clean_sizes_str, $primaryNewVarImage, $vPrice, $vStock);
                $vstmt->execute();
                $vstmt->close();

                // Extra images (2..N) saved as variation gallery photos
                $countN = count($newVarUploadedImages);
                for ($m = 1; $m < $countN; $m++) {
                    $exImg = $newVarUploadedImages[$m];
                    $exstmt = $conn->prepare("INSERT INTO product_images (product_id, variant_name, color_name, sizes, image_path, price, stock, is_gallery) VALUES (?, ?, ?, ?, ?, ?, ?, 1)");
                    $exstmt->bind_param("issssdi", $product_id, $savedTitle, $savedColor, $clean_sizes_str, $exImg, $vPrice, $vStock);
                    $exstmt->execute();
                    $exstmt->close();
                }

                $cForInv = (!empty($savedTitle) && strcasecmp($savedTitle, $name) !== 0)
                    ? (!empty($savedColor) ? $savedTitle . ' - ' . $savedColor : $savedTitle)
                    : (!empty($savedColor) ? $savedColor : 'Default');
                $cEsc = mysqli_real_escape_string($conn, $cForInv);

                if (!empty($new_var_sizes_arr)) {
                    foreach ($new_var_sizes_arr as $nSz) {
                        $nSz = trim($nSz);
                        if (empty($nSz)) continue;
                        $nSzEsc = mysqli_real_escape_string($conn, $nSz);
                        $chk_inv = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND size_name = '$nSzEsc'");
                        if ($chk_inv && mysqli_num_rows($chk_inv) > 0) {
                            $inv_id = (int)(mysqli_fetch_assoc($chk_inv)['id']);
                            mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                        } else {
                            $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                            $inv_stmt->bind_param("issdi", $product_id, $cForInv, $nSz, $vPrice, $vStock);
                            $inv_stmt->execute();
                            $inv_stmt->close();
                        }
                    }
                } else {
                    $chk_inv = mysqli_query($conn, "SELECT id FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND (size_name = '' OR size_name IS NULL)");
                    if ($chk_inv && mysqli_num_rows($chk_inv) > 0) {
                        $inv_id = (int)(mysqli_fetch_assoc($chk_inv)['id']);
                        mysqli_query($conn, "UPDATE product_inventory SET price = $vPrice, stock = $vStock WHERE id = $inv_id");
                    } else {
                        $empty_sz = '';
                        $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                        $inv_stmt->bind_param("issdi", $product_id, $cForInv, $empty_sz, $vPrice, $vStock);
                        $inv_stmt->execute();
                        $inv_stmt->close();
                    }
                }
            }
        }

        // Clean up any orphaned inventory rows that don't match any current active variation or base product
        $active_vars_q = mysqli_query($conn, "SELECT color_name, variant_name, sizes FROM product_images WHERE product_id = $product_id AND is_gallery = 0");
        $valid_pairs = [];
        if ($active_vars_q) {
            while ($av = mysqli_fetch_assoc($active_vars_q)) {
                $avColor = trim($av['color_name'] ?? '');
                $avTitle = trim($av['variant_name'] ?? '');
                $sRaw = trim($av['sizes'] ?? '');
                list($sArr, $unused_s) = parse_clean_sizes($sRaw);

                $cOptions = [];
                if (!empty($avColor)) $cOptions[] = $avColor;
                if (!empty($avTitle)) $cOptions[] = $avTitle;
                if (!empty($avTitle) && !empty($avColor) && strcasecmp($avTitle, $name) !== 0) {
                    $cOptions[] = $avTitle . ' - ' . $avColor;
                }
                if (empty($cOptions)) $cOptions[] = 'Default';

                foreach ($cOptions as $cOpt) {
                    if (!empty($sArr)) {
                        foreach ($sArr as $sz) {
                            $valid_pairs[strtolower($cOpt) . '|||' . strtolower($sz)] = true;
                        }
                    } else {
                        $valid_pairs[strtolower($cOpt) . '|||'] = true;
                    }
                }
            }
        }

        // Also allow base product colors and sizes if set
        $p_base_q = mysqli_query($conn, "SELECT colors, sizes FROM products WHERE id = $product_id");
        if ($p_base = mysqli_fetch_assoc($p_base_q)) {
            $bColors = !empty($p_base['colors']) ? array_filter(array_map('trim', explode(',', $p_base['colors']))) : ['Default'];
            $bSizes = !empty($p_base['sizes']) ? array_filter(array_map('trim', explode(',', $p_base['sizes']))) : [''];
            foreach ($bColors as $bc) {
                foreach ($bSizes as $bs) {
                    $valid_pairs[strtolower($bc) . '|||' . strtolower($bs)] = true;
                }
            }
        }

        $cur_inv_q = mysqli_query($conn, "SELECT id, color_name, size_name FROM product_inventory WHERE product_id = $product_id");
        if ($cur_inv_q) {
            while ($inv_row = mysqli_fetch_assoc($cur_inv_q)) {
                $key = strtolower(trim($inv_row['color_name'] ?? '')) . '|||' . strtolower(trim($inv_row['size_name'] ?? ''));
                if (!isset($valid_pairs[$key])) {
                    $orphan_id = (int)$inv_row['id'];
                    mysqli_query($conn, "DELETE FROM product_inventory WHERE id = $orphan_id");
                }
            }
        }

        // Recalculate combined total stock (Base Stock + All active variations stock)
        $sum_var_q = mysqli_query($conn, "SELECT SUM(COALESCE(stock, 0)) as total_var_stock FROM product_images WHERE product_id = $product_id AND is_gallery = 0");
        $total_var_stock = (int)(mysqli_fetch_assoc($sum_var_q)['total_var_stock'] ?? 0);
        $combined_stock = $stock + $total_var_stock;
        if ($combined_stock <= 0) {
            $status = 'draft';
        }
        mysqli_query($conn, "UPDATE products SET stock = $combined_stock, base_stock = $stock, status = '$status' WHERE id = $product_id");
        log_activity($conn, 'product_updated', "Updated product '$name' (#$product_id)", [
            'entity_type' => 'product',
            'entity_id' => $product_id,
            'entity_ref' => $name,
            'metadata' => ['price' => $price, 'discount_price' => $discount_price, 'stock' => $combined_stock, 'status' => $status]
        ]);

        header("Location: products.php?msg=" . urlencode("Product updated successfully."));
        exit;
        } catch (Throwable $e) {
            error_log("update_product_advanced failed: " . $e->getMessage());
            header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Failed to update product: " . $e->getMessage()));
            exit;
        }
    }

    if ($action === 'delete_gallery_image') {
        $img_id = (int)$_POST['image_id'];
        $product_id = (int)$_POST['product_id'];

        $res = mysqli_query($conn, "SELECT image_path FROM product_images WHERE id = $img_id AND product_id = $product_id");
        if ($row = mysqli_fetch_assoc($res)) {
            if (!empty($row['image_path']) && $row['image_path'] !== 'default_product.jpg') {
                $p_check = mysqli_query($conn, "SELECT id FROM products WHERE image = '{$row['image_path']}'");
                if (mysqli_num_rows($p_check) == 0) {
                    @safe_unlink_image('../uploads/' . $row['image_path']);
                }
            }
            mysqli_query($conn, "DELETE FROM product_images WHERE id = $img_id AND product_id = $product_id");
        }
        
        if (!empty($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest') {
            header('Content-Type: application/json');
            echo json_encode(['status' => 'success', 'message' => 'Gallery photo removed.']);
            exit;
        }

        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Gallery photo removed."));
        exit;
    }

    if ($action === 'set_primary_image') {
        $img_id = (int)($_POST['image_id'] ?? 0);
        $product_id = (int)($_POST['product_id'] ?? 0);

        $gal_res = mysqli_query($conn, "SELECT image_path FROM product_images WHERE id = $img_id AND product_id = $product_id");
        if ($gal_row = mysqli_fetch_assoc($gal_res)) {
            $new_main_img = $gal_row['image_path'];

            $p_res = mysqli_query($conn, "SELECT image FROM products WHERE id = $product_id");
            $p_row = mysqli_fetch_assoc($p_res);
            $old_main_img = $p_row['image'] ?? '';

            // 1. Update product image to new_main_img
            $up = $conn->prepare("UPDATE products SET image = ? WHERE id = ?");
            $up->bind_param("si", $new_main_img, $product_id);
            $up->execute();
            $up->close();

            // 2. Remove the selected image from product_images
            mysqli_query($conn, "DELETE FROM product_images WHERE id = $img_id AND product_id = $product_id");

            // 3. Move old main image to product_images (gallery) if valid
            $old_img_new_id = 0;
            if (!empty($old_main_img) && $old_main_img !== 'default_product.jpg' && $old_main_img !== $new_main_img) {
                $gstmt = $conn->prepare("INSERT INTO product_images (product_id, color_name, image_path, is_gallery) VALUES (?, 'Gallery', ?, 1)");
                $gstmt->bind_param("is", $product_id, $old_main_img);
                $gstmt->execute();
                $old_img_new_id = $gstmt->insert_id;
                $gstmt->close();
            }

            if (!empty($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest') {
                header('Content-Type: application/json');
                echo json_encode([
                    'status' => 'success',
                    'message' => 'Primary photo updated! This photo is now the first shown on screen.',
                    'new_primary' => $new_main_img,
                    'old_primary' => $old_main_img,
                    'old_img_id' => $old_img_new_id
                ]);
                exit;
            }

            header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("First shown photo updated successfully."));
            exit;
        }

        if (!empty($_SERVER['HTTP_X_REQUESTED_WITH']) && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'xmlhttprequest') {
            header('Content-Type: application/json');
            echo json_encode(['status' => 'error', 'message' => 'Gallery photo not found.']);
            exit;
        }
        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Gallery photo not found."));
        exit;
    }

    if ($action === 'add_category') {
        $name_raw = trim($_POST['name'] ?? '');
        $name_en_raw = trim($_POST['name_en'] ?? '');
        if ($name_raw === '' && $name_en_raw === '') {
            header("Location: categories.php?error=" . urlencode("Enter at least one category name."));
            exit;
        }
        $name = clean_input($conn, $name_raw !== '' ? $name_raw : $name_en_raw);
        $name_en = clean_input($conn, $name_en_raw !== '' ? $name_en_raw : $name_raw);
        $parent_id = !empty($_POST['parent_id']) ? (int)$_POST['parent_id'] : 'NULL';

        $duplicate_parent = $parent_id === 'NULL' ? "parent_id IS NULL" : "parent_id = $parent_id";
        $check = mysqli_query($conn, "SELECT id FROM categories WHERE name = '$name' AND $duplicate_parent LIMIT 1");
        if(mysqli_num_rows($check) > 0) {
            $location = $parent_id === 'NULL' ? 'top level' : 'the selected parent category';
            header("Location: categories.php?error=" . urlencode("Category '$name' already exists in $location."));
            exit;
        }
        
        $img = process_image_upload_or_url('image', 'image_url', 'cat');
        $imageName = $img ? "'$img'" : 'NULL';
        
        mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, parent_id, image) VALUES ('$name', '$name_en', '$name', $parent_id, $imageName)");
        header("Location: categories.php?msg=" . urlencode("Category added."));
        exit;
    }
    
    if ($action === 'edit_category') {
        $cat_id = (int)$_POST['category_id'];
        $name_raw = trim($_POST['name'] ?? '');
        $name_en_raw = trim($_POST['name_en'] ?? '');
        if ($name_raw === '' && $name_en_raw === '') {
            header("Location: categories.php?error=" . urlencode("Enter at least one category name."));
            exit;
        }
        $name = clean_input($conn, $name_raw !== '' ? $name_raw : $name_en_raw);
        $name_en = clean_input($conn, $name_en_raw !== '' ? $name_en_raw : $name_raw);
        $parent_id = !empty($_POST['parent_id']) ? (int)$_POST['parent_id'] : 'NULL';

        if ($cat_id <= 0) {
            header("Location: categories.php?error=" . urlencode("Please provide a valid category name."));
            exit;
        }

        if ($parent_id !== 'NULL' && $parent_id === $cat_id) {
            header("Location: categories.php?error=" . urlencode("A category cannot be its own parent."));
            exit;
        }

        $duplicate_parent = $parent_id === 'NULL' ? "parent_id IS NULL" : "parent_id = $parent_id";
        $duplicate_check = mysqli_query($conn, "SELECT id FROM categories WHERE name = '$name' AND $duplicate_parent AND id <> $cat_id LIMIT 1");
        if ($duplicate_check && mysqli_num_rows($duplicate_check) > 0) {
            header("Location: categories.php?error=" . urlencode("A category with this name already exists under the selected parent."));
            exit;
        }
        
        $imageUpdate = "";
        $img = process_image_upload_or_url('image', 'image_url', 'cat');
        if ($img) {
            $imageUpdate = ", image='$img'";
            $res = mysqli_query($conn, "SELECT image FROM categories WHERE id=$cat_id");
            if ($row = mysqli_fetch_assoc($res)) {
                if (!empty($row['image'])) {
                    $path = '../uploads/' . $row['image'];
                    if (file_exists($path)) safe_unlink_image($path);
                }
            }
        }
        
        $updated = mysqli_query($conn, "UPDATE categories SET name='$name', name_en='$name_en', name_rw='$name', parent_id=$parent_id $imageUpdate WHERE id=$cat_id");
        if (!$updated) {
            header("Location: categories.php?error=" . urlencode("Category update failed: " . mysqli_error($conn)));
            exit;
        }
        header("Location: categories.php?msg=" . urlencode("Category updated."));
        exit;
    }

    if ($action === 'delete_category') {
        $cat_id = (int)($_POST['category_id'] ?? 0);
        if ($cat_id <= 0) {
            header("Location: categories.php?error=" . urlencode("Invalid category."));
            exit;
        }
        if (!trash_archive_category($conn, $cat_id)) {
            header("Location: categories.php?error=" . urlencode("Category could not be moved to Trash."));
            exit;
        }
        log_activity($conn, 'category_trashed', "Moved category #$cat_id to Trash", [
            'entity_type' => 'category',
            'entity_id' => $cat_id,
            'entity_ref' => 'Category #' . $cat_id
        ]);
        header("Location: categories.php?msg=" . urlencode("Category moved to Trash."));
        exit;
    }

    if ($action === 'update_product_inventory') {
        $product_id = (int)$_POST['product_id'];
        $color_name = clean_input($conn, $_POST['color_name']);
        
        $sizeNames = $_POST['size_names'] ?? [];
        $sizeStocks = $_POST['size_stocks'] ?? [];
        
        // Delete existing inventory for this color
        $del_stmt = $conn->prepare("DELETE FROM product_inventory WHERE product_id = ? AND color_name = ?");
        $del_stmt->bind_param("is", $product_id, $color_name);
        $del_stmt->execute();
        
        // Insert new
        $sizesList = [];
        for ($i=0; $i<count($sizeNames); $i++) {
            $sName = clean_input($conn, $sizeNames[$i]);
            $sStockRaw = $sizeStocks[$i] ?? '';
            $sStock = (int)$sStockRaw;
            if ($sName !== '' || $sStockRaw !== '') {
                $sizesList[] = ['size' => $sName, 'stock' => $sStock];
                $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, stock) VALUES (?, ?, ?, ?)");
                $inv_stmt->bind_param("issi", $product_id, $color_name, $sName, $sStock);
                $inv_stmt->execute();
            }
        }
        
        // Update product_images sizes column for legacy UI
        $sizesJson = json_encode($sizesList);
        $upd_img = $conn->prepare("UPDATE product_images SET sizes = ? WHERE product_id = ? AND color_name = ?");
        $upd_img->bind_param("sis", $sizesJson, $product_id, $color_name);
        $upd_img->execute();
        
        // Recalculate total product stock
        $sum_query = mysqli_query($conn, "SELECT SUM(stock) as total_stock FROM product_inventory WHERE product_id = $product_id");
        $total_stock = (int)mysqli_fetch_assoc($sum_query)['total_stock'];
        $statusUpdate = $total_stock <= 0 ? ", status = 'draft'" : "";
        mysqli_query($conn, "UPDATE products SET stock = $total_stock$statusUpdate WHERE id = $product_id");
        
        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Stock updated successfully."));
        exit;
    }

    if ($action === 'add_product_color') {
        $product_id = (int)$_POST['product_id'];
        $is_gallery = (isset($_POST['is_gallery']) && $_POST['is_gallery'] == '1') ? 1 : 0;
        $color_name = $is_gallery ? 'Gallery' : clean_input($conn, $_POST['color_name']);
        $var_price = (!empty($_POST['price']) && (float)$_POST['price'] > 0) ? (float)$_POST['price'] : 'NULL';
        $var_stock = (isset($_POST['stock']) && $_POST['stock'] !== '') ? (int)$_POST['stock'] : 'NULL';
        
        $prod_res = mysqli_query($conn, "SELECT name, price FROM products WHERE id = $product_id");
        $prod_data = ($prod_res && mysqli_num_rows($prod_res) > 0) ? mysqli_fetch_assoc($prod_res) : ['name' => 'product', 'price' => 0];
        $prod_name = $prod_data['name'];
        
        $sizeNames = $_POST['size_names'] ?? [];
        $sizeStocks = $_POST['size_stocks'] ?? [];
        
        // Keep sizes as comma separated string for backward compat
        $sizes = '';
        if (!empty($sizeNames)) {
            $cleanSizes = array_map(function($s) use ($conn) { return clean_input($conn, $s); }, $sizeNames);
            $sizes = implode(', ', array_filter($cleanSizes));
        } elseif (!empty($_POST['sizes'])) {
            $sizes = clean_input($conn, $_POST['sizes']);
        }
        
        $imagesUploaded = false;
        
        if (isset($_FILES['images']) && is_array($_FILES['images']['name'])) {
            $total_images = count($_FILES['images']['name']);
            for ($i = 0; $i < $total_images; $i++) {
                if ($_FILES['images']['error'][$i] == 0) {
                    $ext = pathinfo($_FILES['images']['name'][$i], PATHINFO_EXTENSION);
                    $imageName = generate_product_image_name($prod_name . '-' . $color_name, $ext);
                    if (optimize_and_save_uploaded_image($_FILES['images']['tmp_name'][$i], '../uploads/' . $imageName)) {
                        $price_val = $var_price !== 'NULL' ? $var_price : 'NULL';
                        $stock_val = $var_stock !== 'NULL' ? $var_stock : 'NULL';
                        mysqli_query($conn, "INSERT INTO product_images (product_id, color_name, image_path, sizes, price, stock, is_gallery) VALUES ($product_id, '$color_name', '$imageName', '$sizes', $price_val, $stock_val, $is_gallery)");
                        $imagesUploaded = true;
                    }
                }
            }
            
            if ($imagesUploaded) {
                if (!$is_gallery) {
                    if (!empty($sizeNames)) {
                        for ($s = 0; $s < count($sizeNames); $s++) {
                            $sName = clean_input($conn, $sizeNames[$s]);
                            $sStockRaw = $sizeStocks[$s] ?? '';
                            $sStock = (int)$sStockRaw;
                            if ($sName !== '' || $sStockRaw !== '') {
                                $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, ?, ?, ?)");
                                $p_val = $var_price !== 'NULL' ? (float)$var_price : (float)$prod_data['price'];
                                $inv_stmt->bind_param("issdi", $product_id, $color_name, $sName, $p_val, $sStock);
                                $inv_stmt->execute();
                                $inv_stmt->close();
                            }
                        }
                    } elseif ($var_stock !== 'NULL') {
                        $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, price, stock) VALUES (?, ?, '', ?, ?)");
                        $p_val = $var_price !== 'NULL' ? (float)$var_price : (float)$prod_data['price'];
                        $s_val = (int)$var_stock;
                        $inv_stmt->bind_param("isdi", $product_id, $color_name, $p_val, $s_val);
                        $inv_stmt->execute();
                        $inv_stmt->close();
                    }
                    
                    $stock_res = mysqli_query($conn, "SELECT SUM(stock) as t_stock FROM product_inventory WHERE product_id = $product_id");
                    if ($stock_res && $stk_row = mysqli_fetch_assoc($stock_res)) {
                        if ($stk_row['t_stock'] !== null) {
                            $t_stock = (int)$stk_row['t_stock'];
                            $variation_status = $t_stock <= 0 ? ", status = 'draft'" : "";
                            mysqli_query($conn, "UPDATE products SET stock = $t_stock$variation_status WHERE id = $product_id");
                        }
                    }
                }
                
                header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Variation and images added."));
                exit;
            }
        }
        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&error=" . urlencode("Failed to upload images."));
        exit;
    }

    if ($action === 'delete_product_image') {
        $image_id = (int)$_POST['image_id'];
        $product_id = (int)$_POST['product_id'];
        
        $res = mysqli_query($conn, "SELECT image_path FROM product_images WHERE id = $image_id");
        if ($row = mysqli_fetch_assoc($res)) {
            $path = '../uploads/' . $row['image_path'];
            if (file_exists($path)) {
                safe_unlink_image($path);
            }
        }
        mysqli_query($conn, "DELETE FROM product_images WHERE id = $image_id");
        
        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Image deleted."));
        exit;
    }

    if ($action === 'delete_product_variation') {
        $product_id = (int)$_POST['product_id'];
        $color_name = clean_input($conn, $_POST['color_name']);
        
        // Delete all images for this color
        $res = mysqli_query($conn, "SELECT image_path FROM product_images WHERE product_id = $product_id AND color_name = '$color_name'");
        while ($row = mysqli_fetch_assoc($res)) {
            $path = '../uploads/' . $row['image_path'];
            if (file_exists($path)) {
                safe_unlink_image($path);
            }
        }
        mysqli_query($conn, "DELETE FROM product_images WHERE product_id = $product_id AND color_name = '$color_name'");
        
        // Delete inventory for this color
        mysqli_query($conn, "DELETE FROM product_inventory WHERE product_id = $product_id AND color_name = '$color_name'");
        
        // Update product stock (Base Stock + Remaining Variations Stock)
        $p_base_res = mysqli_query($conn, "SELECT COALESCE(base_stock, stock, 0) as b_stock FROM products WHERE id = $product_id");
        $b_stock = (int)(mysqli_fetch_assoc($p_base_res)['b_stock'] ?? 0);
        $stock_res = mysqli_query($conn, "SELECT SUM(COALESCE(stock, 0)) as t_stock FROM product_images WHERE product_id = $product_id AND is_gallery = 0");
        $t_stock = (int)(mysqli_fetch_assoc($stock_res)['t_stock'] ?? 0);
        $combined_stock = $b_stock + $t_stock;
        $combined_status = $combined_stock <= 0 ? ", status = 'draft'" : "";
        mysqli_query($conn, "UPDATE products SET stock = $combined_stock$combined_status WHERE id = $product_id");

        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Variation deleted."));
        exit;
    }

    if ($action === 'update_color_inventory') {
        $product_id = (int)$_POST['product_id'];
        $color_name = clean_input($conn, $_POST['color_name']);
        $sizeNames = $_POST['size_names'] ?? [];
        $sizeStocks = $_POST['size_stocks'] ?? [];

        // First, clear existing inventory for this color
        $del_stmt = $conn->prepare("DELETE FROM product_inventory WHERE product_id = ? AND color_name = ?");
        $del_stmt->bind_param("is", $product_id, $color_name);
        $del_stmt->execute();
        $del_stmt->close();

        // Now insert the updated inventory
        for ($s = 0; $s < count($sizeNames); $s++) {
            $sName = clean_input($conn, $sizeNames[$s]);
            $sStockRaw = $sizeStocks[$s] ?? '';
            $sStock = (int)$sStockRaw;
            if ($sName !== '' || $sStockRaw !== '') {
                $inv_stmt = $conn->prepare("INSERT INTO product_inventory (product_id, color_name, size_name, stock) VALUES (?, ?, ?, ?)");
                $inv_stmt->bind_param("issi", $product_id, $color_name, $sName, $sStock);
                $inv_stmt->execute();
                $inv_stmt->close();
            }
        }

        $p_base_res = mysqli_query($conn, "SELECT COALESCE(base_stock, stock, 0) as b_stock FROM products WHERE id = $product_id");
        $b_stock = (int)(mysqli_fetch_assoc($p_base_res)['b_stock'] ?? 0);
        $stock_res = mysqli_query($conn, "SELECT SUM(COALESCE(stock, 0)) as t_stock FROM product_images WHERE product_id = $product_id AND is_gallery = 0");
        $t_stock = (int)(mysqli_fetch_assoc($stock_res)['t_stock'] ?? 0);
        $combined_stock = $b_stock + $t_stock;
        $combined_status = $combined_stock <= 0 ? ", status = 'draft'" : "";
        mysqli_query($conn, "UPDATE products SET stock = $combined_stock$combined_status WHERE id = $product_id");

        header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)) . "&msg=" . urlencode("Stock updated successfully."));
        exit;
    }

    // --- New Modules Actions --- //

    if ($action === 'update_stock') {
        $product_id = (int)$_POST['product_id'];
        $stock = (int)$_POST['stock'];
        $statusUpdate = $stock <= 0 ? ", status = 'draft'" : "";
        mysqli_query($conn, "UPDATE products SET stock = $stock$statusUpdate WHERE id = $product_id");
        echo "Success";
        exit;
    }

    if ($action === 'add_coupon') {
        $code = strtoupper(trim(clean_input($conn, $_POST['code'] ?? '')));
        $type = clean_input($conn, $_POST['discount_type'] ?? 'percentage');
        $val = (float)($_POST['discount_value'] ?? 0);
        $applies_to = clean_input($conn, $_POST['applies_to'] ?? 'all');
        $product_id_val = !empty($_POST['product_id']) ? (int)$_POST['product_id'] : 0;
        $product_id = ($applies_to === 'product' && $product_id_val > 0) ? $product_id_val : 'NULL';
        $exp_raw = trim($_POST['expiry_date'] ?? '');
        $exp_norm = normalize_discount_expiry($exp_raw, true);
        if ($exp_norm !== null && strtotime($exp_norm) <= time()) {
            header("Location: discounts.php?error=" . urlencode("Expiry date/time must be in the future (current Kigali time: " . date('M d, Y H:i') . ")."));
            exit;
        }
        $exp = $exp_norm === null ? 'NULL' : "'" . clean_input($conn, $exp_norm) . "'";

        if (empty($code)) {
            header("Location: discounts.php?error=" . urlencode("Coupon code cannot be empty."));
            exit;
        }

        if ($val <= 0) {
            header("Location: discounts.php?error=" . urlencode("Discount value must be greater than zero."));
            exit;
        }

        if ($type === 'percentage' && $val > 100) {
            header("Location: discounts.php?error=" . urlencode("Percentage discount cannot exceed 100%."));
            exit;
        }

        if ($applies_to === 'product' && $product_id === 'NULL') {
            header("Location: discounts.php?error=" . urlencode("Please select a specific product for this coupon."));
            exit;
        }

        // Duplicate code check (case-insensitive)
        $code_escaped = mysqli_real_escape_string($conn, $code);
        $dup_res = mysqli_query($conn, "SELECT id FROM coupons WHERE LOWER(code) = LOWER('$code_escaped') LIMIT 1");
        if ($dup_res && mysqli_num_rows($dup_res) > 0) {
            header("Location: discounts.php?error=" . urlencode("A coupon with the name '$code' already exists. Duplicate coupon names are not allowed."));
            exit;
        }

        $insert_res = mysqli_query($conn, "INSERT INTO coupons (product_id, code, discount_type, discount_value, expiry_date) VALUES ($product_id, '$code_escaped', '$type', $val, $exp)");
        if (!$insert_res) {
            header("Location: discounts.php?error=" . urlencode("Failed to create coupon: " . mysqli_error($conn)));
            exit;
        }
        log_activity($conn, 'coupon_created', "Created coupon '$code' ($val " . ($type === 'percentage' ? '%' : 'RWF') . ")", [
            'entity_type' => 'coupon',
            'entity_id' => (int)mysqli_insert_id($conn),
            'entity_ref' => $code
        ]);

        header("Location: discounts.php?msg=" . urlencode("Coupon '$code' created successfully."));
        exit;
    }

    if ($action === 'edit_coupon') {
        $id = (int)($_POST['id'] ?? 0);
        $code = strtoupper(trim(clean_input($conn, $_POST['code'] ?? '')));
        $type = clean_input($conn, $_POST['discount_type'] ?? 'percentage');
        $val = (float)($_POST['discount_value'] ?? 0);
        $applies_to = clean_input($conn, $_POST['applies_to'] ?? 'all');
        $product_id_val = !empty($_POST['product_id']) ? (int)$_POST['product_id'] : 0;
        $product_id = ($applies_to === 'product' && $product_id_val > 0) ? $product_id_val : 'NULL';
        $exp_raw = trim($_POST['expiry_date'] ?? '');
        $exp_norm = normalize_discount_expiry($exp_raw, true);
        if ($exp_norm !== null && strtotime($exp_norm) <= time()) {
            header("Location: discounts.php?error=" . urlencode("Expiry date/time must be in the future (current Kigali time: " . date('M d, Y H:i') . ")."));
            exit;
        }
        $exp = $exp_norm === null ? 'NULL' : "'" . clean_input($conn, $exp_norm) . "'";

        if ($id <= 0) {
            header("Location: discounts.php?error=" . urlencode("Invalid coupon specified."));
            exit;
        }

        $chk_res = mysqli_query($conn, "SELECT id FROM coupons WHERE id = $id LIMIT 1");
        if (!$chk_res || mysqli_num_rows($chk_res) === 0) {
            header("Location: discounts.php?error=" . urlencode("Coupon not found."));
            exit;
        }

        if (empty($code)) {
            header("Location: discounts.php?error=" . urlencode("Coupon code cannot be empty."));
            exit;
        }

        if ($val <= 0) {
            header("Location: discounts.php?error=" . urlencode("Discount value must be greater than zero."));
            exit;
        }

        if ($type === 'percentage' && $val > 100) {
            header("Location: discounts.php?error=" . urlencode("Percentage discount cannot exceed 100%."));
            exit;
        }

        if ($applies_to === 'product' && $product_id === 'NULL') {
            header("Location: discounts.php?error=" . urlencode("Please select a specific product for this coupon."));
            exit;
        }

        // Duplicate code check excluding current coupon (case-insensitive)
        $code_escaped = mysqli_real_escape_string($conn, $code);
        $dup_res = mysqli_query($conn, "SELECT id FROM coupons WHERE LOWER(code) = LOWER('$code_escaped') AND id != $id LIMIT 1");
        if ($dup_res && mysqli_num_rows($dup_res) > 0) {
            header("Location: discounts.php?error=" . urlencode("Another coupon with the name '$code' already exists. Duplicate coupon names are not allowed."));
            exit;
        }

        $upd_res = mysqli_query($conn, "UPDATE coupons SET code = '$code_escaped', product_id = $product_id, discount_type = '$type', discount_value = $val, expiry_date = $exp WHERE id = $id");
        if (!$upd_res) {
            header("Location: discounts.php?error=" . urlencode("Failed to update coupon: " . mysqli_error($conn)));
            exit;
        }
        log_activity($conn, 'coupon_updated', "Updated coupon '$code'", [
            'entity_type' => 'coupon',
            'entity_id' => $id,
            'entity_ref' => $code
        ]);

        header("Location: discounts.php?msg=" . urlencode("Coupon '$code' updated successfully."));
        exit;
    }

    if ($action === 'toggle_coupon') {
        $id = (int)$_POST['id'];
        $status = (int)$_POST['status'];
        mysqli_query($conn, "UPDATE coupons SET is_active = $status WHERE id = $id");
        log_activity($conn, 'coupon_toggled', ($status ? 'Enabled' : 'Disabled') . " coupon #$id", [
            'entity_type' => 'coupon',
            'entity_id' => $id,
            'entity_ref' => 'Coupon #' . $id
        ]);
        header("Location: discounts.php?msg=" . urlencode("Coupon status updated."));
        exit;
    }

    if ($action === 'delete_coupon') {
        $id = (int)$_POST['id'];
        trash_archive_coupon($conn, $id);
        log_activity($conn, 'coupon_trashed', "Moved coupon #$id to Trash", [
            'entity_type' => 'coupon',
            'entity_id' => $id,
            'entity_ref' => 'Coupon #' . $id
        ]);
        header("Location: discounts.php?msg=" . urlencode("Coupon moved to Trash."));
        exit;
    }

    if ($action === 'delete_customer') {
        header("Location: customers.php?error=" . urlencode("Admin deletion of customer accounts is disabled. Only customers can delete their own accounts."));
        exit;
    }

    if ($action === 'admin_change_customer_password') {
        $customer_id = (int)($_POST['customer_id'] ?? 0);
        $new_password = $_POST['new_password'] ?? '';
        
        if ($customer_id <= 0 || empty($new_password)) {
            header("Location: customers.php?error=" . urlencode("Invalid customer or password provided."));
            exit;
        }
        
        if (strlen($new_password) < 6) {
            header("Location: customers.php?error=" . urlencode("Password must be at least 6 characters long."));
            exit;
        }
        
        // Check user exists and is a customer ('user')
        $chk = mysqli_query($conn, "SELECT id, first_name, last_name FROM users WHERE id = $customer_id AND role = 'user'");
        if (!$chk || mysqli_num_rows($chk) == 0) {
            header("Location: customers.php?error=" . urlencode("Customer not found or invalid role."));
            exit;
        }
        $customer = mysqli_fetch_assoc($chk);
        $cust_name = trim($customer['first_name'] . ' ' . $customer['last_name']);
        
        $hash = password_hash($new_password, PASSWORD_DEFAULT);
        $update = mysqli_query($conn, "UPDATE users SET password = '$hash' WHERE id = $customer_id AND role = 'user'");
        
        if ($update) {
            header("Location: customers.php?msg=" . urlencode("Password for customer " . $cust_name . " has been successfully updated."));
        } else {
            header("Location: customers.php?error=" . urlencode("Failed to update customer password."));
        }
        exit;
    }

    if ($action === 'update_ticket') {
        $id = (int)$_POST['id'];
        $status = clean_input($conn, $_POST['status']);
        mysqli_query($conn, "UPDATE support_tickets SET status = '$status' WHERE id = $id");
        header("Location: support.php?msg=" . urlencode("Ticket status updated."));
        exit;
    }

    if ($action === 'delete_ticket') {
        $id = (int)$_POST['id'];
        trash_archive_ticket($conn, $id);
        header("Location: support.php?msg=" . urlencode("Ticket moved to Trash."));
        exit;
    }

    if ($action === 'add_admin') {
        $fname = clean_input($conn, $_POST['first_name']);
        $lname = clean_input($conn, $_POST['last_name']);
        $email = clean_input($conn, $_POST['email']);
        $pass = password_hash($_POST['password'], PASSWORD_DEFAULT);
        mysqli_query($conn, "INSERT INTO users (first_name, last_name, email, password, role) VALUES ('$fname', '$lname', '$email', '$pass', 'admin')");
        header("Location: roles.php?msg=" . urlencode("Admin user added."));
        exit;
    }

    if ($action === 'add_staff') {
        if ($_SESSION['role'] !== 'admin') {
            header("Location: roles.php?error=" . urlencode("Only administrators can add staff."));
            exit;
        }
        if (function_exists('ensure_users_role_enum')) {
            ensure_users_role_enum($conn);
        }
        $fname = clean_input($conn, $_POST['first_name'] ?? '');
        $lname = clean_input($conn, $_POST['last_name'] ?? '');
        $email = clean_input($conn, $_POST['email'] ?? '');
        $phone = clean_input($conn, $_POST['phone'] ?? '');
        $role = in_array($_POST['role'] ?? '', ['admin', 'store_manager', 'data_entry'], true) ? $_POST['role'] : 'store_manager';
        $raw_password = $_POST['password'] ?? '';
        if ($fname === '' || $lname === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($raw_password) < 6) {
            header("Location: roles.php?error=" . urlencode("Please provide valid staff details and a password of at least 6 characters."));
            exit;
        }
        $hash = password_hash($raw_password, PASSWORD_DEFAULT);
        try {
            $stmt = $conn->prepare("INSERT INTO users (first_name, last_name, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("ssssss", $fname, $lname, $email, $phone, $hash, $role);
            $ok = $stmt->execute();
            $new_staff_id = (int)$stmt->insert_id;
            $stmt->close();
        } catch (Throwable $e) {
            error_log('add_staff failed: ' . $e->getMessage());
            $ok = false;
            $new_staff_id = 0;
        }
        if (!$ok) {
            header("Location: roles.php?error=" . urlencode("Unable to create staff account. The email may already be in use."));
            exit;
        }
        log_activity($conn, 'staff_added', "Added staff account $fname $lname ($role)", [
            'entity_type' => 'user',
            'entity_id' => $new_staff_id,
            'entity_ref' => $email
        ]);
        header("Location: roles.php?msg=" . urlencode("Staff account added successfully."));
        exit;
    }

    if ($action === 'update_staff') {
        if (function_exists('ensure_users_role_enum')) {
            ensure_users_role_enum($conn);
        }
        $id = (int)($_POST['id'] ?? 0);
        $fname = clean_input($conn, $_POST['first_name'] ?? '');
        $lname = clean_input($conn, $_POST['last_name'] ?? '');
        $email = clean_input($conn, $_POST['email'] ?? '');
        $phone = clean_input($conn, $_POST['phone'] ?? '');
        $raw_password = $_POST['password'] ?? '';
        $role = in_array($_POST['role'] ?? '', ['admin', 'store_manager', 'data_entry'], true) ? $_POST['role'] : null;

        // Check target user
        $u_check = mysqli_query($conn, "SELECT id, role FROM users WHERE id = $id");
        $u_data = $u_check ? mysqli_fetch_assoc($u_check) : null;
        if (!$u_data) {
            header("Location: roles.php?error=" . urlencode("User not found."));
            exit;
        }

        $is_rider = ($u_data['role'] === 'rider');
        $redirect = $is_rider ? 'riders.php' : 'roles.php';

        if (!$is_rider && $_SESSION['role'] !== 'admin') {
            header("Location: roles.php?error=" . urlencode("Only administrators can edit staff roles."));
            exit;
        }

        if ($id <= 0 || $fname === '' || $lname === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            header("Location: " . $redirect . "?error=" . urlencode("Invalid details provided."));
            exit;
        }
        if ($raw_password !== '' && strlen($raw_password) < 6) {
            header("Location: " . $redirect . "?error=" . urlencode("Password must be at least 6 characters long."));
            exit;
        }

        $target_role = $is_rider ? 'rider' : ($role ?: $u_data['role']);

        try {
            if ($raw_password !== '') {
                $hash = password_hash($raw_password, PASSWORD_DEFAULT);
                $stmt = $conn->prepare("UPDATE users SET first_name = ?, last_name = ?, email = ?, phone = ?, password = ?, role = ? WHERE id = ?");
                $stmt->bind_param("ssssssi", $fname, $lname, $email, $phone, $hash, $target_role, $id);
            } else {
                $stmt = $conn->prepare("UPDATE users SET first_name = ?, last_name = ?, email = ?, phone = ?, role = ? WHERE id = ?");
                $stmt->bind_param("sssssi", $fname, $lname, $email, $phone, $target_role, $id);
            }
            $ok = $stmt->execute();
            $stmt->close();
        } catch (Throwable $e) {
            error_log('update_staff failed: ' . $e->getMessage());
            $ok = false;
        }

        if (!$ok) {
            header("Location: " . $redirect . "?error=" . urlencode("Unable to update account. The email may already be in use."));
            exit;
        }

        if ($id === (int)($_SESSION['user_id'] ?? 0)) {
            $_SESSION['first_name'] = $fname;
            $_SESSION['role'] = $target_role;
        }

        log_activity($conn, $is_rider ? 'rider_updated' : 'staff_updated', "Updated " . ($is_rider ? "rider" : "staff") . " account $fname $lname ($target_role)", [
            'entity_type' => 'user',
            'entity_id' => $id,
            'entity_ref' => $email
        ]);

        header("Location: " . $redirect . "?msg=" . urlencode(($is_rider ? "Rider" : "Staff") . " details updated successfully."));
        exit;
    }

    if ($action === 'revoke_staff' || $action === 'revoke_admin') {
        if ($_SESSION['role'] !== 'admin') {
            header("Location: roles.php?error=" . urlencode("Only administrators can revoke staff access."));
            exit;
        }
        $id = (int)$_POST['id'];
        if ($id === (int)$_SESSION['user_id']) {
            header("Location: roles.php?error=" . urlencode("You cannot delete your own account."));
            exit;
        }
        trash_archive_user($conn, $id, ['admin', 'store_manager', 'data_entry']);
        log_activity($conn, 'staff_revoked', "Moved staff account #$id to Trash", [
            'entity_type' => 'user',
            'entity_id' => $id,
            'entity_ref' => 'User #' . $id
        ]);
        header("Location: roles.php?msg=" . urlencode("Staff access revoked and moved to Trash."));
        exit;
    }

    if ($action === 'add_page') {
        $title = clean_input($conn, $_POST['title']);
        $slug = clean_input($conn, $_POST['slug']);
        $content = clean_input($conn, $_POST['content']); // simple escape
        mysqli_query($conn, "INSERT INTO pages (title, slug, content) VALUES ('$title', '$slug', '$content')");
        header("Location: content.php?msg=" . urlencode("Page created."));
        exit;
    }

    if ($action === 'update_page') {
        $id = (int)$_POST['id'];
        $title = clean_input($conn, $_POST['title']);
        $slug = clean_input($conn, $_POST['slug']);
        $content = clean_input($conn, $_POST['content']);
        mysqli_query($conn, "UPDATE pages SET title='$title', slug='$slug', content='$content' WHERE id=$id");
        header("Location: content.php?msg=" . urlencode("Page updated."));
        exit;
    }

    if ($action === 'delete_page') {
        $id = (int)$_POST['id'];
        trash_archive_page($conn, $id);
        header("Location: content.php?msg=" . urlencode("Page moved to Trash."));
        exit;
    }

    if ($action === 'clear_notifications') {
        mysqli_query($conn, "TRUNCATE TABLE admin_notifications");
        header("Location: notifications.php?msg=" . urlencode("Notifications cleared."));
        exit;
    }

    if ($action === 'update_settings') {
        $posted_settings = $_POST['settings'] ?? [];
        if (isset($posted_settings['logo_christmas_hat_expiry'])) {
            $hat_flag = (string)($posted_settings['logo_christmas_hat'] ?? '0');
            $header_holiday_flag = (string)($posted_settings['header_holiday_enabled'] ?? '0');
            $hero_holiday_flag = (string)($posted_settings['hero_holiday_enabled'] ?? '0');
            $footer_holiday_flag = (string)($posted_settings['footer_holiday_enabled'] ?? '0');
            $posted_settings['logo_christmas_hat'] = $hat_flag === '1' ? '1' : '0';
            $posted_settings['header_holiday_enabled'] = $header_holiday_flag === '1' ? '1' : '0';
            $posted_settings['hero_holiday_enabled'] = $hero_holiday_flag === '1' ? '1' : '0';
            $posted_settings['footer_holiday_enabled'] = $footer_holiday_flag === '1' ? '1' : '0';

            if ($posted_settings['logo_christmas_hat'] !== '1' && $posted_settings['header_holiday_enabled'] !== '1' && $posted_settings['hero_holiday_enabled'] !== '1' && $posted_settings['footer_holiday_enabled'] !== '1') {
                $posted_settings['logo_christmas_hat_expiry'] = '';
            } else {
                $norm_hat_exp = normalize_discount_expiry($posted_settings['logo_christmas_hat_expiry']);
                if ($norm_hat_exp !== null && strtotime($norm_hat_exp) <= time()) {
                    $posted_settings['logo_christmas_hat'] = '0';
                    $posted_settings['header_holiday_enabled'] = '0';
                    $posted_settings['hero_holiday_enabled'] = '0';
                    $posted_settings['footer_holiday_enabled'] = '0';
                    $posted_settings['logo_christmas_hat_expiry'] = '';
                } else {
                    $posted_settings['logo_christmas_hat_expiry'] = $norm_hat_exp ?? '';
                }
            }
        }
        foreach ($posted_settings as $key => $val) {
            $k = clean_input($conn, $key);
            if (strpos($k, 'page_') === 0) {
                $v = mysqli_real_escape_string($conn, trim($val));
            } else {
                $v = clean_input($conn, $val);
            }
            // Insert or update (since setting_key is UNIQUE)
            mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('$k', '$v') ON DUPLICATE KEY UPDATE setting_value = '$v'");
        }
        log_activity($conn, 'settings_updated', "Updated site settings", ['entity_type' => 'settings']);
        header("Location: settings.php?msg=" . urlencode("Settings updated successfully."));
        exit;
    }

    if ($action === 'update_order_settings') {
        foreach($_POST['settings'] as $key => $val) {
            $k = clean_input($conn, $key);
            $v = clean_input($conn, $val);
            // Insert or update (since setting_key is UNIQUE)
            mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('$k', '$v') ON DUPLICATE KEY UPDATE setting_value = '$v'");
        }
        log_activity($conn, 'order_settings_updated', "Updated order automation & availability settings", ['entity_type' => 'settings']);
        header("Location: orders.php?msg=" . urlencode("Order settings updated successfully."));
        exit;
    }

    if ($action === 'update_appearance') {
        $font = clean_input($conn, $_POST['font_family']);
        mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('site_font_family', '$font') ON DUPLICATE KEY UPDATE setting_value = '$font'");

        if (isset($_FILES['bg_image']) && $_FILES['bg_image']['error'] == 0) {
            $ext = strtolower(pathinfo($_FILES['bg_image']['name'], PATHINFO_EXTENSION));
            if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
                $imageName = 'hero_background_image.' . $ext;
                $destPath = '../uploads/' . $imageName;
                $res = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'site_background_image'");
                $oldBg = ($res && ($row = mysqli_fetch_assoc($res))) ? ($row['setting_value'] ?? '') : '';

                if (optimize_and_save_uploaded_image($_FILES['bg_image']['tmp_name'], $destPath, 1920, 86)) {
                    if (!empty($oldBg) && $oldBg !== $imageName && file_exists('../uploads/' . $oldBg)) {
                        safe_unlink_image('../uploads/' . $oldBg);
                    }
                    $imageNameEsc = mysqli_real_escape_string($conn, $imageName);
                    mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('site_background_image', '$imageNameEsc') ON DUPLICATE KEY UPDATE setting_value = '$imageNameEsc'");
                }
            }
        }
        
        if (isset($_FILES['logo_image']) && $_FILES['logo_image']['error'] == 0) {
            $logoName = 'logo.png';
            optimize_and_save_uploaded_image($_FILES['logo_image']['tmp_name'], '../uploads/' . $logoName, 800, 90);
        }

        log_activity($conn, 'settings_updated', "Updated site appearance (background/logo/font)", ['entity_type' => 'settings']);
        header("Location: roles.php?msg=" . urlencode("Site appearance updated successfully."));
        exit;
    }
}
