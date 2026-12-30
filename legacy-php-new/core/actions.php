<?php
require_once 'config.php';

function posted_product_id(): ?int
{
    $code = $_POST['product_code'] ?? '';
    return is_string($code) ? decode_id($code) : null;
}

function redirect_to_product(int $productId, string $parameter, string $message): void
{
    $url = product_url($productId);
    if ($url === '') {
        http_response_code(500);
        exit('Product URL is temporarily unavailable.');
    }

    header('Location: ' . $url . '?' . http_build_query([$parameter => $message]));
    exit;
}

function invalid_product_code_response(bool $json = false): void
{
    http_response_code(400);
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['status' => 'error', 'message' => 'invalid_product']);
    } else {
        echo 'Invalid product request.';
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    if ($action === 'register') {
        $first_name = clean_input($conn, $_POST['first_name']);
        $last_name = clean_input($conn, $_POST['last_name']);
        $email = clean_input($conn, $_POST['email']);
        $raw_password = $_POST['password'] ?? '';
        $confirm_password = $_POST['confirm_password'] ?? '';
        
        if ($raw_password !== $confirm_password) {
            if (isset($_POST['ajax'])) {
                echo json_encode(['status' => 'error', 'message' => 'Passwords do not match.']);
                exit;
            }
            header("Location: ../index.php?error=" . urlencode("Passwords do not match."));
            exit;
        }
        
        if (!preg_match('/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/', $raw_password)) {
            if (isset($_POST['ajax'])) {
                echo json_encode(['status' => 'error', 'message' => 'Password must be at least 8 characters long, and contain at least 1 uppercase letter, 1 number, and 1 special character.']);
                exit;
            }
            header("Location: ../index.php?error=" . urlencode("Weak password provided."));
            exit;
        }

        $password = password_hash($raw_password, PASSWORD_DEFAULT);

        // Check if email exists
        $check = mysqli_query($conn, "SELECT id FROM users WHERE email = '$email'");
        if (mysqli_num_rows($check) > 0) {
            if (isset($_POST['ajax'])) {
                echo json_encode(['status' => 'error', 'message' => 'Email already exists.']);
                exit;
            }
            header("Location: ../index.php?error=" . urlencode("Email already exists."));
            exit;
        }

        $sql = "INSERT INTO users (first_name, last_name, email, password) VALUES ('$first_name', '$last_name', '$email', '$password')";
        if (mysqli_query($conn, $sql)) {
            $new_uid = (int)mysqli_insert_id($conn);
            $_SESSION['user_id'] = $new_uid;
            $_SESSION['first_name'] = $first_name;
            $_SESSION['role'] = 'user';
            
            log_activity($conn, 'user_registered', "New customer registered: $first_name $last_name ($email)", [
                'actor_id' => $new_uid,
                'actor_name' => trim("$first_name $last_name"),
                'actor_role' => 'user',
                'entity_type' => 'user',
                'entity_id' => $new_uid,
                'entity_ref' => $email
            ]);

            $notif_msg = clean_input($conn, "New user registered: $first_name $last_name ($email)");
            mysqli_query($conn, "INSERT INTO admin_notifications (message, link) VALUES ('$notif_msg', 'customers.php')");
            
            // Send welcome email
            require_once 'mailer.php';
            $account_url = BASE_URL . "user_panel.php";
            
            $subject = "Welcome to Zora Online Shopping Rwanda!";
            $welcome_body = "<p>Your account has been successfully created. We're thrilled to welcome you to Rwanda's favorite fashion and lifestyle store.</p>
            <p>You can now explore trending arrivals, enjoy fast delivery across Rwanda, save favorite items to your wishlist, and track your orders in real-time.</p>";
            $html = build_branded_email_template("Welcome to Zora", "$first_name $last_name", $welcome_body, "Visit My Account", $account_url, "Security tip: Keep your login credentials safe. Zora will never ask for your password.");
            sendMail($email, "$first_name $last_name", $subject, $html);
            
            if (isset($_POST['ajax'])) {
                echo json_encode(['status' => 'success', 'message' => 'Registration successful.', 'role' => 'user', 'redirect' => BASE_URL . 'user_panel.php']);
                exit;
            }
            header("Location: ../user_panel.php?msg=" . urlencode("Registration successful."));
        } else {
            if (isset($_POST['ajax'])) {
                echo json_encode(['status' => 'error', 'message' => 'Registration failed.']);
                exit;
            }
            header("Location: ../index.php?error=" . urlencode("Registration failed."));
        }
        exit;
    }

    if ($action === 'login') {
        $email = clean_input($conn, $_POST['email']);
        $password = $_POST['password'];

        $sql = "SELECT id, first_name, last_name, password, role FROM users WHERE email = '$email'";
        $result = mysqli_query($conn, $sql);
        if ($user = mysqli_fetch_assoc($result)) {
            if (password_verify($password, $user['password'])) {
                $_SESSION['user_id'] = $user['id'];
                $_SESSION['first_name'] = $user['first_name'];
                $_SESSION['role'] = $user['role'];

                $full_login_name = trim(($user['first_name'] ?? '') . ' ' . ($user['last_name'] ?? ''));
                log_activity($conn, 'user_login', ($full_login_name ?: $email) . " signed in (" . ($user['role'] ?? 'user') . ")", [
                    'actor_id' => (int)$user['id'],
                    'actor_name' => $full_login_name ?: $email,
                    'actor_role' => strtolower(trim((string)($user['role'] ?? 'user'))),
                    'entity_type' => 'user',
                    'entity_id' => (int)$user['id'],
                    'entity_ref' => $email
                ]);
                
                $user_role = strtolower(trim($user['role'] ?? ''));
                if (in_array($user_role, ['admin', 'store_manager'])) {
                    $redirect_url = BASE_URL . 'admin/index.php';
                    $ajax_redirect = BASE_URL . 'admin/index.php';
                } elseif ($user_role === 'data_entry') {
                    $redirect_url = BASE_URL . 'admin/products.php';
                    $ajax_redirect = BASE_URL . 'admin/products.php';
                } elseif ($user_role === 'rider') {
                    $redirect_url = BASE_URL . 'admin/rider_dashboard.php';
                    $ajax_redirect = BASE_URL . 'admin/rider_dashboard.php';
                } else {
                    $redirect_url = BASE_URL . 'user_panel.php';
                    $ajax_redirect = BASE_URL . 'user_panel.php';
                }
                
                if (isset($_POST['ajax'])) {
                    echo json_encode([
                        'status' => 'success', 
                        'message' => 'Login successful.', 
                        'role' => $user['role'],
                        'redirect' => $ajax_redirect
                    ]);
                    exit;
                }
                
                header("Location: $redirect_url");
                exit;
            }
        }
        
        if (isset($_POST['ajax'])) {
            echo json_encode(['status' => 'error', 'message' => 'Invalid email or password.']);
            exit;
        }
        header("Location: ../index.php?error=" . urlencode("Invalid email or password."));
        exit;
    }

    if ($action === 'forgot_password') {
        $email = clean_input($conn, $_POST['email']);
        
        $sql = "SELECT id, first_name FROM users WHERE email = '$email'";
        $result = mysqli_query($conn, $sql);
        if ($user = mysqli_fetch_assoc($result)) {
            $token = bin2hex(random_bytes(32));
            $expires = date('Y-m-d H:i:s', strtotime('+1 hour'));
            mysqli_query($conn, "UPDATE users SET reset_token = '$token', reset_expires = '$expires' WHERE id = " . $user['id']);
            
            require_once 'mailer.php';
            $reset_link = get_site_base_url() . "reset_password.php?token=" . $token;
            $subject = "Password Reset Request";
            
            require_once 'mailer.php';
            $reset_body = "<p>We received a request to reset your Zora account password.</p>
            <p>Click the button below to choose a new password. For your security, this password reset link is valid for <strong>1 hour</strong> only.</p>";
            $html = build_branded_email_template("Password Reset Request", $user['first_name'], $reset_body, "Reset Password", $reset_link, "If you did not request this password reset, please ignore this email. Your account remains completely secure.");
            
            sendMail($email, $user['first_name'], $subject, $html);
            if (isset($_POST['ajax']) && $_POST['ajax'] == '1') {
                echo json_encode(['status' => 'success', 'message' => 'A password reset link has been sent to your email.']);
                exit;
            }
            header("Location: ../forgot_password.php?msg=" . urlencode("A password reset link has been sent to your email."));
        } else {
            if (isset($_POST['ajax']) && $_POST['ajax'] == '1') {
                echo json_encode(['status' => 'error', 'message' => 'Email does not exist.']);
                exit;
            }
            header("Location: ../forgot_password.php?error=" . urlencode("Email does not exist."));
        }
        exit;
    }

    if ($action === 'reset_password') {
        $token = clean_input($conn, $_POST['token']);
        $raw_password = $_POST['password'] ?? '';
        $confirm_password = $_POST['confirm_password'] ?? '';
        
        if ($raw_password !== $confirm_password) {
            header("Location: ../reset_password.php?token=$token&error=" . urlencode("Passwords do not match."));
            exit;
        }
        
        if (!preg_match('/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/', $raw_password)) {
            header("Location: ../reset_password.php?token=$token&error=" . urlencode("Weak password provided."));
            exit;
        }

        $query = mysqli_query($conn, "SELECT id, email, first_name FROM users WHERE reset_token = '$token' AND reset_expires > NOW()");
        if ($user = mysqli_fetch_assoc($query)) {
            $password = password_hash($raw_password, PASSWORD_DEFAULT);
            mysqli_query($conn, "UPDATE users SET password = '$password', reset_token = NULL, reset_expires = NULL WHERE id = " . $user['id']);
            
            require_once 'mailer.php';
            $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' || $_SERVER['SERVER_PORT'] == 443) ? "https://" : "http://";
            $base_path = str_replace('/core/actions.php', '', parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
            $subject = "Your Password Has Been Reset";
            $login_url = $protocol . $_SERVER['HTTP_HOST'] . $base_path . "/index.php";
            
            require_once 'mailer.php';
            $success_body = "<p>Your password has been successfully updated. You can now log into your Zora account using your new credentials.</p>";
            $html = build_branded_email_template("Password Reset Successful", $user['first_name'], $success_body, "Login Now", $login_url, "If you did not make this change, please contact customer support immediately at zorarwanda@gmail.com.");
            sendMail($user['email'], $user['first_name'], $subject, $html);
            
            header("Location: ../index.php?msg=" . urlencode("Password reset successful. Please log in."));
        } else {
            header("Location: ../reset_password.php?token=$token&error=" . urlencode("Invalid or expired reset token."));
        }
        exit;
    }

    if ($action === 'update_profile') {
        if (!isset($_SESSION['user_id'])) {
            header("Location: ../index.php?error=" . urlencode("Unauthorized."));
            exit;
        }
        
        $user_id = (int)$_SESSION['user_id'];
        $first_name = clean_input($conn, $_POST['first_name']);
        $last_name = clean_input($conn, $_POST['last_name']);
        $new_password = $_POST['new_password'] ?? '';
        
        $update_parts = ["first_name = '$first_name'", "last_name = '$last_name'"];
        
        if (!empty($new_password)) {
            if (!preg_match('/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/', $new_password)) {
                header("Location: ../user_panel.php?error=" . urlencode("Weak password provided."));
                exit;
            }
            $hash = password_hash($new_password, PASSWORD_DEFAULT);
            $update_parts[] = "password = '$hash'";
        }
        
        if (isset($_FILES['profile_picture']) && $_FILES['profile_picture']['error'] == 0) {
            $ext = pathinfo($_FILES['profile_picture']['name'], PATHINFO_EXTENSION);
            $filename = 'profile_' . $user_id . '_' . time() . '.' . $ext;
            if (move_uploaded_file($_FILES['profile_picture']['tmp_name'], '../uploads/' . $filename)) {
                $update_parts[] = "profile_picture = '$filename'";
                
                // delete old profile pic if exists
                $res = mysqli_query($conn, "SELECT profile_picture FROM users WHERE id = $user_id");
                if ($row = mysqli_fetch_assoc($res)) {
                    if (!empty($row['profile_picture']) && file_exists('../uploads/' . $row['profile_picture'])) {
                        unlink('../uploads/' . $row['profile_picture']);
                    }
                }
            }
        }
        
        $sql = "UPDATE users SET " . implode(', ', $update_parts) . " WHERE id = $user_id";
        if (mysqli_query($conn, $sql)) {
            $_SESSION['first_name'] = $first_name; // update session name
            header("Location: ../user_panel.php?msg=" . urlencode("Profile updated successfully."));
        } else {
            header("Location: ../user_panel.php?error=" . urlencode("Failed to update profile."));
        }
        exit;
    }

    if ($action === 'delete_account') {
        if (!isset($_SESSION['user_id'])) {
            header("Location: ../index.php?error=" . urlencode("Unauthorized access."));
            exit;
        }

        $user_id = (int)$_SESSION['user_id'];
        $confirm_password = $_POST['confirm_password'] ?? '';

        // Fetch customer record
        $user_q = mysqli_query($conn, "SELECT * FROM users WHERE id = $user_id AND role = 'user'");
        if (!$user_q || mysqli_num_rows($user_q) == 0) {
            header("Location: ../user_panel.php?error=" . urlencode("User account not found or cannot be deleted."));
            exit;
        }
        $user = mysqli_fetch_assoc($user_q);

        // Verify password
        if (empty($confirm_password) || !password_verify($confirm_password, $user['password'])) {
            header("Location: ../user_panel.php?error=" . urlencode("Incorrect password. Account deletion cancelled."));
            exit;
        }

        // 1. Ensure order history is preserved in admin dashboard:
        // Populate shipping_name and guest_email on the user's orders if missing, so admin always knows who placed it
        $customer_name = mysqli_real_escape_string($conn, trim($user['first_name'] . ' ' . $user['last_name']));
        $customer_email = mysqli_real_escape_string($conn, $user['email']);

        mysqli_query($conn, "UPDATE orders SET 
            shipping_name = IF(shipping_name IS NULL OR shipping_name = '' OR shipping_name = 'N/A', '$customer_name', shipping_name),
            guest_email = IF(guest_email IS NULL OR guest_email = '', '$customer_email', guest_email)
            WHERE user_id = $user_id");

        // 2. Disassociate user_id so orders remain safe from any cascading deletes
        mysqli_query($conn, "UPDATE orders SET user_id = NULL WHERE user_id = $user_id");

        // 3. Preserve support tickets
        mysqli_query($conn, "UPDATE support_tickets SET user_id = NULL WHERE user_id = $user_id");

        // 4. Clean up user personal records (wishlist, user notifications)
        mysqli_query($conn, "DELETE FROM wishlist WHERE user_id = $user_id");
        mysqli_query($conn, "DELETE FROM user_notifications WHERE user_id = $user_id");

        // 5. Delete profile picture file if exists
        if (!empty($user['profile_picture']) && file_exists('../uploads/' . $user['profile_picture'])) {
            @unlink('../uploads/' . $user['profile_picture']);
        }

        // 6. Delete user account from users table
        mysqli_query($conn, "DELETE FROM users WHERE id = $user_id");

        // 7. Clear user session
        $_SESSION = [];
        if (ini_get("session.use_cookies")) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000,
                $params["path"], $params["domain"],
                $params["secure"], $params["httponly"]
            );
        }
        session_destroy();

        header("Location: ../index.php?msg=" . urlencode("Your account has been deleted successfully. Your past order history is preserved for store records."));
        exit;
    }

    if ($action === 'add_to_cart' || $action === 'buy_now') {
        $product_id = posted_product_id();
        if ($product_id === null) {
            invalid_product_code_response();
        }

        // Check global order status
        $status_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_status'");
        $order_status = ($status_q && mysqli_num_rows($status_q) > 0) ? mysqli_fetch_assoc($status_q)['setting_value'] : 'enable';
        
        if ($order_status === 'disable') {
            $msg_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_message'");
            $disable_msg = ($msg_q && mysqli_num_rows($msg_q) > 0) ? mysqli_fetch_assoc($msg_q)['setting_value'] : 'Ordering is temporarily disabled.';
            redirect_to_product($product_id, 'error', $disable_msg);
        }

        $quantity = isset($_POST['quantity']) ? (int)$_POST['quantity'] : 1;
        $variant_name = isset($_POST['variant_name']) ? clean_input($conn, $_POST['variant_name']) : '';
        $color = isset($_POST['color']) ? clean_input($conn, $_POST['color']) : '';
        $size = isset($_POST['size']) ? clean_input($conn, $_POST['size']) : '';
        $selected_image = isset($_POST['selected_image']) ? clean_input($conn, $_POST['selected_image']) : '';

        // Enforce mandatory selection if product has real colors or sizes
        $has_colors = false;
        $p_colors_q = mysqli_query($conn, "SELECT colors FROM products WHERE id = $product_id");
        if ($p_colors_q && mysqli_num_rows($p_colors_q) > 0) {
            $raw_p_colors = trim(mysqli_fetch_assoc($p_colors_q)['colors'] ?? '');
            if (!empty($raw_p_colors) && $raw_p_colors !== '[]' && $raw_p_colors !== '""') {
                $has_colors = true;
            }
        }
        if (!$has_colors) {
            $has_colors_q = mysqli_query($conn, "SELECT COUNT(*) as c FROM product_images WHERE product_id = $product_id AND color_name IS NOT NULL AND TRIM(color_name) != '' AND LOWER(TRIM(color_name)) NOT IN ('gallery', 'default', 'base')");
            $has_colors = ($has_colors_q && (int)mysqli_fetch_assoc($has_colors_q)['c'] > 0);
        }

        $p_info_q = mysqli_query($conn, "SELECT sizes FROM products WHERE id = $product_id");
        $raw_p_sizes = ($p_info_q && mysqli_num_rows($p_info_q) > 0) ? trim(mysqli_fetch_assoc($p_info_q)['sizes'] ?? '') : '';
        $has_sizes = (!empty($raw_p_sizes) && $raw_p_sizes !== '[]' && $raw_p_sizes !== '""');
        if (!$has_sizes) {
            $has_inv_sizes_q = mysqli_query($conn, "SELECT COUNT(*) as c FROM product_inventory WHERE product_id = $product_id AND size_name IS NOT NULL AND TRIM(size_name) != ''");
            $has_sizes = ($has_inv_sizes_q && (int)mysqli_fetch_assoc($has_inv_sizes_q)['c'] > 0);
        }
        if (!$has_sizes) {
            $has_img_sizes_q = mysqli_query($conn, "SELECT COUNT(*) as c FROM product_images WHERE product_id = $product_id AND sizes IS NOT NULL AND TRIM(sizes) != '' AND sizes != '[]'");
            $has_sizes = ($has_img_sizes_q && (int)mysqli_fetch_assoc($has_img_sizes_q)['c'] > 0);
        }

        if ($has_colors && empty($color)) {
            redirect_to_product($product_id, 'error', 'Please choose a color before adding to cart or buying.');
        }
        if ($has_sizes && empty($size)) {
            redirect_to_product($product_id, 'error', 'Please choose a size before adding to cart or buying.');
        }

        if (!isset($_SESSION['cart']) || $action === 'buy_now') {
            $_SESSION['cart'] = [];
        } else {
            // Upgrade old cart format if necessary
            $first_key = array_key_first($_SESSION['cart']);
            if ($first_key !== null && !is_array($_SESSION['cart'][$first_key])) {
                $_SESSION['cart'] = [];
            }
        }

        $cart_key = $product_id . ($variant_name !== '' ? '_' . $variant_name : '') . ($color !== '' ? '_' . $color : '') . ($size !== '' ? '_' . $size : '');
        
        $current_cart_qty = isset($_SESSION['cart'][$cart_key]) ? (int)$_SESSION['cart'][$cart_key]['quantity'] : 0;
        $requested_qty = $current_cart_qty + $quantity;
        
        // Validate stock and variation price
        $available_stock = 0;
        $custom_price = null;
        
        $v_row = null;
        if ($variant_name !== '' && $color !== '') {
            $vnEsc = mysqli_real_escape_string($conn, $variant_name);
            $cEsc = mysqli_real_escape_string($conn, $color);
            $var_q = mysqli_query($conn, "SELECT price, stock, sizes, variant_name, color_name FROM product_images WHERE product_id = $product_id AND variant_name = '$vnEsc' AND color_name = '$cEsc' AND is_gallery = 0 LIMIT 1");
            if ($var_q && mysqli_num_rows($var_q) > 0) {
                $v_row = mysqli_fetch_assoc($var_q);
            }
        }
        if (!$v_row && $variant_name !== '') {
            $vnEsc = mysqli_real_escape_string($conn, $variant_name);
            $var_q = mysqli_query($conn, "SELECT price, stock, sizes, variant_name, color_name FROM product_images WHERE product_id = $product_id AND variant_name = '$vnEsc' AND is_gallery = 0 LIMIT 1");
            if ($var_q && mysqli_num_rows($var_q) > 0) {
                $v_row = mysqli_fetch_assoc($var_q);
            }
        }
        if (!$v_row && $color !== '') {
            $cEsc = mysqli_real_escape_string($conn, $color);
            $var_q = mysqli_query($conn, "SELECT price, stock, sizes, variant_name, color_name FROM product_images WHERE product_id = $product_id AND color_name = '$cEsc' AND is_gallery = 0 LIMIT 1");
            if ($var_q && mysqli_num_rows($var_q) > 0) {
                $v_row = mysqli_fetch_assoc($var_q);
            }
        }
        if (!$v_row && $selected_image !== '') {
            $imgEsc = mysqli_real_escape_string($conn, $selected_image);
            $var_q = mysqli_query($conn, "SELECT price, stock, sizes, variant_name, color_name FROM product_images WHERE product_id = $product_id AND image_path = '$imgEsc' AND is_gallery = 0 LIMIT 1");
            if ($var_q && mysqli_num_rows($var_q) > 0) {
                $v_row = mysqli_fetch_assoc($var_q);
            }
        }

        if ($v_row) {
            if ($size !== '') {
                $variationSizes = json_decode((string)($v_row['sizes'] ?? ''), true);
                if (!is_array($variationSizes)) {
                    $variationSizes = array_filter(array_map('trim', explode(',', (string)($v_row['sizes'] ?? ''))));
                }
                $variationSizes = array_map(function ($entry) {
                    return strtolower(trim(is_array($entry) ? ($entry['size'] ?? '') : (string)$entry));
                }, $variationSizes);
                if (!in_array(strtolower($size), $variationSizes, true)) {
                    redirect_to_product($product_id, 'error', 'The selected color and size combination is not available.');
                }
            }
            if (!empty($v_row['price']) && (float)$v_row['price'] > 0) {
                $custom_price = (float)$v_row['price'];
            }
            if ($v_row['stock'] !== null && $v_row['stock'] !== '') {
                $available_stock = (int)$v_row['stock'];
            }
            if (empty($variant_name) && !empty($v_row['variant_name'])) {
                $variant_name = $v_row['variant_name'];
            }
        }

        if ($custom_price === null && !empty($_POST['custom_price']) && (float)$_POST['custom_price'] > 0) {
            $custom_price = (float)$_POST['custom_price'];
        }

        if ($size !== '') {
            $sName = $size;
            $sEsc = mysqli_real_escape_string($conn, $sName);
            $inv_found = false;

            if ($variant_name !== '' && $color !== '') {
                $cCombEsc = mysqli_real_escape_string($conn, $variant_name . ' - ' . $color);
                $inv_q = mysqli_query($conn, "SELECT stock, price FROM product_inventory WHERE product_id = $product_id AND color_name = '$cCombEsc' AND size_name = '$sEsc'");
                if ($inv_q && mysqli_num_rows($inv_q) > 0) {
                    $inv_row = mysqli_fetch_assoc($inv_q);
                    $available_stock = (int)$inv_row['stock'];
                    if (!empty($inv_row['price']) && (float)$inv_row['price'] > 0 && $custom_price === null) {
                        $custom_price = (float)$inv_row['price'];
                    }
                    $inv_found = true;
                }
            }

            if (!$inv_found && $color !== '') {
                $cEsc = mysqli_real_escape_string($conn, $color);
                $inv_q = mysqli_query($conn, "SELECT stock, price FROM product_inventory WHERE product_id = $product_id AND color_name = '$cEsc' AND size_name = '$sEsc'");
                if ($inv_q && mysqli_num_rows($inv_q) > 0) {
                    $inv_row = mysqli_fetch_assoc($inv_q);
                    $available_stock = (int)$inv_row['stock'];
                    if (!empty($inv_row['price']) && (float)$inv_row['price'] > 0 && $custom_price === null) {
                        $custom_price = (float)$inv_row['price'];
                    }
                    $inv_found = true;
                }
            }

            if (!$inv_found && $variant_name !== '') {
                $vnEsc = mysqli_real_escape_string($conn, $variant_name);
                $inv_q = mysqli_query($conn, "SELECT stock, price FROM product_inventory WHERE product_id = $product_id AND color_name = '$vnEsc' AND size_name = '$sEsc'");
                if ($inv_q && mysqli_num_rows($inv_q) > 0) {
                    $inv_row = mysqli_fetch_assoc($inv_q);
                    $available_stock = (int)$inv_row['stock'];
                    if (!empty($inv_row['price']) && (float)$inv_row['price'] > 0 && $custom_price === null) {
                        $custom_price = (float)$inv_row['price'];
                    }
                    $inv_found = true;
                }
            }

            if (!$inv_found) {
                $p_q = mysqli_query($conn, "SELECT stock FROM products WHERE id = $product_id");
                if ($p_q && mysqli_num_rows($p_q) > 0) $available_stock = (int)mysqli_fetch_assoc($p_q)['stock'];
            }
        } elseif ($available_stock === 0) {
            $p_q = mysqli_query($conn, "SELECT stock FROM products WHERE id = $product_id");
            if ($p_q && mysqli_num_rows($p_q) > 0) $available_stock = (int)mysqli_fetch_assoc($p_q)['stock'];
        }
        
        if ($requested_qty > $available_stock) {
            redirect_to_product($product_id, 'error', 'Not enough stock available.');
        }

        if (isset($_SESSION['cart'][$cart_key])) {
            $_SESSION['cart'][$cart_key]['quantity'] += $quantity;
            if (!empty($selected_image)) {
                $_SESSION['cart'][$cart_key]['selected_image'] = $selected_image;
            }
            if (!empty($variant_name)) {
                $_SESSION['cart'][$cart_key]['variant_name'] = $variant_name;
            }
            if ($custom_price !== null) {
                $_SESSION['cart'][$cart_key]['custom_price'] = $custom_price;
            }
        } else {
            $_SESSION['cart'][$cart_key] = [
                'product_id' => $product_id,
                'quantity' => $quantity,
                'variant_name' => $variant_name,
                'color' => $color,
                'size' => $size,
                'selected_image' => $selected_image,
                'custom_price' => $custom_price
            ];
        }

        if ($action === 'buy_now') {
            header("Location: ../checkout.php");
        } else {
            header("Location: ../cart_view.php?msg=" . urlencode("Product added to cart."));
        }
        exit;
    }

    if ($action === 'cancel_order_user') {
        if (!isset($_SESSION['user_id'])) {
            header("Location: ../index.php?error=" . urlencode("Unauthorized."));
            exit;
        }
        $user_id = (int)$_SESSION['user_id'];
        $order_id = (int)$_POST['order_id'];

        $actor = resolve_activity_actor($conn);
        $cust_name = $actor['name'];
        $cust_name_esc = mysqli_real_escape_string($conn, $cust_name);
        $ord_info_q = mysqli_query($conn, "SELECT order_number, total_amount FROM orders WHERE id = $order_id AND user_id = $user_id LIMIT 1");
        $ord_info = $ord_info_q ? mysqli_fetch_assoc($ord_info_q) : null;
        $ord_ref = !empty($ord_info['order_number']) ? $ord_info['order_number'] : ('#' . $order_id);
        $posted_reason = mb_substr(trim((string)($_POST['cancel_reason'] ?? '')), 0, 255);
        if ($posted_reason === '') {
            header("Location: ../user_panel.php?error=" . urlencode("Please enter a reason why you are cancelling this order."));
            exit;
        }
        $cancel_reason_text = $posted_reason;
        $cancel_reason_esc = mysqli_real_escape_string($conn, $cancel_reason_text);
        
        $sql = "UPDATE orders SET status = 'Cancelled', cancel_reason = '$cancel_reason_esc', cancelled_at = NOW(), cancelled_by = $user_id, cancelled_by_name = '$cust_name_esc', cancelled_by_role = 'user' WHERE id = $order_id AND user_id = $user_id AND status = 'Pending'";
        if (mysqli_query($conn, $sql) && mysqli_affected_rows($conn) > 0) {
            restock_order_items($conn, $order_id);
            log_activity($conn, 'order_cancelled', "Order #$ord_ref cancelled by customer $cust_name", [
                'actor_id' => $user_id,
                'actor_name' => $cust_name,
                'actor_role' => 'user',
                'entity_type' => 'order',
                'entity_id' => $order_id,
                'entity_ref' => (string)$ord_ref,
                'metadata' => ['reason' => $cancel_reason_text, 'previous_status' => 'Pending', 'new_status' => 'Cancelled']
            ]);
            header("Location: ../user_panel.php?msg=" . urlencode("Order cancelled successfully."));
        } else {
            header("Location: ../user_panel.php?error=" . urlencode("Failed to cancel order."));
        }
        exit;
    }

    if ($action === 'update_order_location') {
        if (!isset($_SESSION['user_id'])) {
            header("Location: ../index.php?error=" . urlencode("Unauthorized."));
            exit;
        }
        $user_id = $_SESSION['user_id'];
        $order_id = (int)$_POST['order_id'];
        $shipping_province = (int)($_POST['shipping_province'] ?? 0);
        $shipping_district = (int)($_POST['shipping_district'] ?? 0);
        $shipping_sector = (int)($_POST['shipping_sector'] ?? 0);
        $shipping_cell = (int)($_POST['shipping_cell'] ?? 0);
        $shipping_village = (int)($_POST['shipping_village'] ?? 0);

        if (!$shipping_village) {
            header("Location: ../user_panel.php?error=" . urlencode("Please select the complete delivery location, down to the specific village."));
            exit;
        }

        $order_q = mysqli_query($conn, "SELECT o.total_amount, o.shipping_province, o.shipping_district, o.shipping_sector, o.shipping_cell, o.shipping_village, o.order_number, o.shipping_name, u.email, u.first_name FROM orders o LEFT JOIN users u ON o.user_id = u.id WHERE o.id = $order_id AND o.user_id = $user_id AND o.status = 'Pending'");
        if (!$order_q || mysqli_num_rows($order_q) == 0) {
            header("Location: ../user_panel.php?error=" . urlencode("Failed to update location or order is no longer pending."));
            exit;
        }
        $order_row = mysqli_fetch_assoc($order_q);

        function getLocationFee($conn, $locs) {
            $cost = 0;
            foreach ($locs as $loc_id) {
                if ($loc_id > 0) {
                    $q = mysqli_query($conn, "SELECT delivery_fee FROM rwanda_locations WHERE id = $loc_id");
                    if ($q && mysqli_num_rows($q) > 0) {
                        $row = mysqli_fetch_assoc($q);
                        $fee = (float)$row['delivery_fee'];
                        if ($fee > 0 && $cost == 0) {
                            $cost = $fee;
                        }
                    }
                }
            }
            return $cost;
        }

        $old_locs = [
            (int)$order_row['shipping_village'],
            (int)$order_row['shipping_cell'],
            (int)$order_row['shipping_sector'],
            (int)$order_row['shipping_district'],
            (int)$order_row['shipping_province']
        ];
        $old_fee = getLocationFee($conn, $old_locs);

        $location_chain = [
            $shipping_village,
            $shipping_cell,
            $shipping_sector,
            $shipping_district,
            $shipping_province
        ];
        
        $loc_names = [0=>'', 1=>'', 2=>'', 3=>'', 4=>''];
        $new_fee = 0;
        foreach ($location_chain as $idx => $loc_id) {
            if ($loc_id > 0) {
                $loc_q = mysqli_query($conn, "SELECT name, delivery_fee FROM rwanda_locations WHERE id = $loc_id");
                if ($loc_q && mysqli_num_rows($loc_q) > 0) {
                    $loc_row = mysqli_fetch_assoc($loc_q);
                    $loc_names[$idx] = clean_input($conn, $loc_row['name']);
                    $fee = (float)$loc_row['delivery_fee'];
                    if ($fee > 0 && $new_fee == 0) {
                        $new_fee = $fee;
                    }
                }
            }
        }
        
        $shipping_address = ltrim(trim($loc_names[0] . ', ' . $loc_names[1], ' ,'), ','); // village, cell
        $shipping_city = ltrim(trim($loc_names[2] . ', ' . $loc_names[3], ' ,'), ',');    // sector, district
        $shipping_state = $loc_names[4];                          // province

        $new_total = (float)$order_row['total_amount'] - $old_fee + $new_fee;

        $sql = "UPDATE orders SET total_amount = '$new_total', shipping_address = '$shipping_address', shipping_city = '$shipping_city', shipping_state = '$shipping_state', shipping_province = $shipping_province, shipping_district = $shipping_district, shipping_sector = $shipping_sector, shipping_cell = $shipping_cell, shipping_village = $shipping_village WHERE id = $order_id";
        if (mysqli_query($conn, $sql)) {
            $to = $order_row['email'] ?? '';
            if (!empty($to)) {
                require_once __DIR__ . '/mailer.php';
                $order_num = !empty($order_row['order_number']) ? $order_row['order_number'] : $order_id;
                $name = !empty($order_row['first_name']) ? $order_row['first_name'] : $order_row['shipping_name'];
                
                $subject = "Delivery Location Updated - " . $order_num;
                $track_link = get_site_base_url() . "order_track.php?order_number=" . urlencode($order_num);
                
                $embedded_images = [];
                $items_rows_html = zora_build_order_email_items_rows($conn, $order_id, $embedded_images);
                $items_block_html = '';
                if ($items_rows_html !== '') {
                    $items_block_html = "<div style='background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; margin: 20px 0;'>
                        <div style='font-weight: 700; font-size: 14px; color: #0f172a; padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0;'>Ordered Products</div>
                        <table width='100%' cellpadding='0' cellspacing='0' style='border-collapse: collapse; font-size: 14px;'>{$items_rows_html}</table>
                    </div>";
                }

                $loc_body = "<p>Your delivery location for order <strong>" . htmlspecialchars($order_num) . "</strong> has been successfully updated.</p>
                <div style='background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 18px 20px; border-radius: 10px; margin: 20px 0;'>
                    <div style='color: #64748b; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 5px;'>New Delivery Location</div>
                    <div style='color: #0f172a; font-size: 16px; font-weight: 600;'>" . htmlspecialchars($shipping_address . ', ' . $shipping_city . ', ' . $shipping_state) . "</div>
                </div>";
                if ($new_fee != $old_fee) {
                    $loc_body .= "<p>Your updated total including the adjusted delivery fee is <strong>" . number_format($new_total, 0) . " RWF</strong>.</p>";
                }
                $loc_body .= $items_block_html;
                $loc_body .= "<p>Click below to track your order live:</p>";
                
                $html = build_branded_email_template("Delivery Location Updated", $name, $loc_body, "Track Your Order", $track_link);
                sendMail($to, $name, $subject, $html, $embedded_images);
            }
            header("Location: ../user_panel.php?msg=" . urlencode("Location updated successfully. Total price adjusted."));
        } else {
            header("Location: ../user_panel.php?error=" . urlencode("Failed to update location."));
        }
        exit;
    }

    if ($action === 'delete_order_history') {
        if (!isset($_SESSION['user_id'])) {
            header("Location: ../index.php");
            exit;
        }
        $user_id = $_SESSION['user_id'];
        $order_id = (int)$_POST['order_id'];
        
        $sql = "UPDATE orders SET user_id = NULL WHERE id = $order_id AND user_id = $user_id AND status IN ('Delivered', 'Cancelled')";
        if (mysqli_query($conn, $sql)) {
            header("Location: ../user_panel.php?msg=" . urlencode("Order removed from history."));
        } else {
            header("Location: ../user_panel.php?error=" . urlencode("Failed to remove order."));
        }
        exit;
    }

    if ($action === 'toggle_wishlist') {
        if (!isset($_SESSION['user_id'])) {
            echo json_encode(['status' => 'error', 'message' => 'unauthorized']);
            exit;
        }
        $user_id = $_SESSION['user_id'];
        $product_id = posted_product_id();
        if ($product_id === null) {
            invalid_product_code_response(true);
        }

        $check = mysqli_query($conn, "SELECT id FROM wishlist WHERE user_id = $user_id AND product_id = $product_id");
        if (mysqli_num_rows($check) > 0) {
            mysqli_query($conn, "DELETE FROM wishlist WHERE user_id = $user_id AND product_id = $product_id");
            echo json_encode(['status' => 'success', 'action' => 'removed']);
        } else {
            mysqli_query($conn, "INSERT INTO wishlist (user_id, product_id) VALUES ($user_id, $product_id)");
            echo json_encode(['status' => 'success', 'action' => 'added']);
        }
        exit;
    }

    if ($action === 'submit_review') {
        $product_id = posted_product_id();
        if ($product_id === null) {
            invalid_product_code_response();
        }
        if (!isset($_SESSION['user_id'])) {
            redirect_to_product($product_id, 'error', 'You must be logged in to leave a review.');
        }
        $user_id = $_SESSION['user_id'];
        $rating = (int)$_POST['rating'];
        $comment = clean_input($conn, $_POST['comment'] ?? '');

        if ($rating < 1 || $rating > 5) {
            redirect_to_product($product_id, 'error', 'Invalid rating.');
        }

        $sql = "INSERT INTO product_reviews (product_id, user_id, rating, comment) VALUES ($product_id, $user_id, $rating, '$comment')";
        if (mysqli_query($conn, $sql)) {
            // Recalculate average rating
            $avg_res = mysqli_query($conn, "SELECT AVG(rating) as avg_rating FROM product_reviews WHERE product_id = $product_id");
            if ($row = mysqli_fetch_assoc($avg_res)) {
                $new_avg = round($row['avg_rating'], 1);
                mysqli_query($conn, "UPDATE products SET rating = $new_avg WHERE id = $product_id");
            }
            log_activity($conn, 'review_submitted', "Submitted a {$rating}-star review on product #$product_id", [
                'entity_type' => 'product',
                'entity_id' => (int)$product_id,
                'entity_ref' => 'Product #' . (int)$product_id,
                'metadata' => ['rating' => $rating]
            ]);
            redirect_to_product($product_id, 'msg', 'Review submitted successfully.');
        } else {
            redirect_to_product($product_id, 'error', 'Failed to submit review.');
        }
    }
}

// GET actions
if (isset($_GET['action'])) {
    if ($_GET['action'] === 'logout' || $_GET['action'] === 'admin_logout') {
        if (isset($_SESSION['user_id'])) {
            $actor = resolve_activity_actor($conn);
            log_activity($conn, 'user_logout', $actor['name'] . " signed out (" . $actor['role'] . ")", [
                'actor_id' => $actor['id'],
                'actor_name' => $actor['name'],
                'actor_role' => $actor['role'],
                'entity_type' => 'user',
                'entity_id' => $actor['id'],
                'entity_ref' => $actor['name']
            ]);
        }
        session_destroy();
        header("Location: ../?msg=" . urlencode("Logged out successfully."));
        exit;
    }
}
?>
