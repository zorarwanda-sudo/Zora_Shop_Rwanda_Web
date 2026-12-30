<?php
require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    if ($action === 'update_quantity') {
        $cart_key = clean_input($conn, $_POST['cart_key'] ?? '');
        $change = (int)($_POST['change'] ?? 0);
        if (isset($_SESSION['cart'][$cart_key]) && in_array($change, [-1, 1], true)) {
            $new_quantity = (int)$_SESSION['cart'][$cart_key]['quantity'] + $change;
            if ($new_quantity <= 0) {
                unset($_SESSION['cart'][$cart_key]);
            } else {
                $_SESSION['cart'][$cart_key]['quantity'] = $new_quantity;
            }
        }
        header('Location: ../cart_view.php');
        exit;
    }

    if ($action === 'remove_item') {
        $cart_key = clean_input($conn, $_POST['cart_key']);
        if (isset($_SESSION['cart'][$cart_key])) {
            unset($_SESSION['cart'][$cart_key]);
        }
        header("Location: ../cart_view.php?msg=" . urlencode("Item removed from cart."));
        exit;
    }

    if ($action === 'checkout') {
        // Check global order status
        $status_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_status'");
        $order_status = ($status_q && mysqli_num_rows($status_q) > 0) ? mysqli_fetch_assoc($status_q)['setting_value'] : 'enable';
        
        if ($order_status === 'disable') {
            $msg_q = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'store_order_message'");
            $disable_msg = ($msg_q && mysqli_num_rows($msg_q) > 0) ? mysqli_fetch_assoc($msg_q)['setting_value'] : 'Ordering is temporarily disabled.';
            header("Location: ../cart_view.php?error=" . urlencode($disable_msg));
            exit;
        }

        if (empty($_SESSION['cart'])) {
            header("Location: ../index.php");
            exit;
        }

        $user_id = isset($_SESSION['user_id']) ? $_SESSION['user_id'] : 'NULL';
        
        $shipping_name = clean_input($conn, $_POST['shipping_name'] ?? '');
        $guest_email = clean_input($conn, $_POST['guest_email'] ?? '');
        
        $country_code = clean_input($conn, $_POST['country_code'] ?? '+250');
        $phone_number = clean_input($conn, $_POST['shipping_phone'] ?? '');
        $shipping_phone = $country_code . ' ' . $phone_number;
        
        $shipping_province = (int)($_POST['shipping_province'] ?? 0);
        $shipping_district = (int)($_POST['shipping_district'] ?? 0);
        $shipping_sector = (int)($_POST['shipping_sector'] ?? 0);
        $shipping_cell = (int)($_POST['shipping_cell'] ?? 0);
        $shipping_village = (int)($_POST['shipping_village'] ?? 0);
        $shipping_gate = clean_input($conn, $_POST['shipping_gate'] ?? '');
        
        $delivery_location_type = $_POST['delivery_location_type'] ?? 'code';
        $location_code = clean_input($conn, $_POST['location_code'] ?? '');
        
        $delivery_method_id = (int)($_POST['delivery_method_id'] ?? 0);
        $applied_coupon_code = clean_input($conn, $_POST['applied_coupon'] ?? '');

        $payment_method = clean_input($conn, $_POST['payment_method'] ?? 'Cash on Delivery');
        $order_notes = isset($_POST['order_notes']) ? clean_input($conn, $_POST['order_notes']) : '';

        // Calculate shipping fee from the selected location chain (fallback)
        $shipping_cost = 0;
        
        $location_chain = [
            $shipping_village,
            $shipping_cell,
            $shipping_sector,
            $shipping_district,
            $shipping_province
        ];
        
        $loc_names = [0=>'', 1=>'', 2=>'', 3=>'', 4=>''];
        
        foreach ($location_chain as $idx => $loc_id) {
            if ($loc_id > 0) {
                $loc_q = mysqli_query($conn, "SELECT name, delivery_fee FROM rwanda_locations WHERE id = $loc_id");
                if ($loc_q && mysqli_num_rows($loc_q) > 0) {
                    $loc_row = mysqli_fetch_assoc($loc_q);
                    $loc_names[$idx] = $loc_row['name'];
                    $fee = (float)$loc_row['delivery_fee'];
                    if ($fee > 0 && $shipping_cost == 0) {
                        $shipping_cost = $fee;
                    }
                }
            }
        }
        
        $shipping_address = '';
        $shipping_city = '';
        $shipping_state = '';
        $shipping_country = 'Rwanda';

        if ($delivery_location_type === 'code') {
            $shipping_address = $location_code;
            $shipping_city = 'N/A';
            $shipping_state = 'N/A';
        } else {
            // location_chain is [village, cell, sector, district, province]
            $shipping_address = ltrim(trim($loc_names[0] . ', ' . $loc_names[1], ' ,'), ','); // village, cell
            $shipping_city = ltrim(trim($loc_names[2] . ', ' . $loc_names[3], ' ,'), ',');    // sector, district
            $shipping_state = $loc_names[4];                          // province
        }

        // Add delivery method extra cost
        $shipping_method_name = 'Fee Delivery';
        if ($delivery_method_id > 0) {
            $dm_q = mysqli_query($conn, "SELECT name, price FROM delivery_methods WHERE id = $delivery_method_id");
            if ($dm_q && mysqli_num_rows($dm_q) > 0) {
                $dm_row = mysqli_fetch_assoc($dm_q);
                $shipping_cost += (float)$dm_row['price'];
                $shipping_method_name = $dm_row['name'];
            }
        }

        // Calculate total
        $total = 0;
        $product_ids = array_unique(array_column($_SESSION['cart'], 'product_id'));
        $ids = empty($product_ids) ? '0' : implode(',', array_map('intval', $product_ids));
        $result = mysqli_query($conn, "SELECT id, price, discount_price, name FROM products WHERE id IN ($ids)");
        $products_data = [];
        while ($row = mysqli_fetch_assoc($result)) {
            $products_data[$row['id']] = $row;
        }

        $color_prices = [];
        $img_res = mysqli_query($conn, "SELECT product_id, color_name, price FROM product_images WHERE product_id IN ($ids)");
        if ($img_res) {
            while ($img_row = mysqli_fetch_assoc($img_res)) {
                if (!empty($img_row['price']) && (float)$img_row['price'] > 0) {
                    $color_prices[$img_row['product_id']][$img_row['color_name']] = (float)$img_row['price'];
                }
            }
        }

        $cart_items = [];
        foreach ($_SESSION['cart'] as $item) {
            $pid = $item['product_id'];
            if (isset($products_data[$pid])) {
                $qty = $item['quantity'];
                $cName = $item['color'] ?? '';
                if (!empty($item['custom_price']) && (float)$item['custom_price'] > 0) {
                    $actual_price = (float)$item['custom_price'];
                } elseif (!empty($cName) && isset($color_prices[$pid][$cName])) {
                    $actual_price = $color_prices[$pid][$cName];
                } else {
                    $actual_price = (!empty($products_data[$pid]['discount_price']) && $products_data[$pid]['discount_price'] > 0) ? $products_data[$pid]['discount_price'] : $products_data[$pid]['price'];
                }
                $name = $products_data[$pid]['name'];
                $color = isset($item['color']) ? $item['color'] : '';
                $size = isset($item['size']) ? $item['size'] : '';
                $total += $qty * $actual_price;
                $cart_items[] = ['id' => $pid, 'qty' => $qty, 'price' => $actual_price, 'name' => $name, 'color' => $color, 'size' => $size];
            }
        }

        // Calculate discount
        $discount = 0;
        if (!empty($applied_coupon_code)) {
            $coupon_q = mysqli_query($conn, "SELECT discount_type, discount_value, expiry_date, product_id FROM coupons WHERE code = '$applied_coupon_code' AND is_active = 1");
            if ($coupon_q && mysqli_num_rows($coupon_q) > 0) {
                $coupon_row = mysqli_fetch_assoc($coupon_q);
                $is_coupon_valid = true;
                if (!empty($coupon_row['expiry_date']) && $coupon_row['expiry_date'] !== '0000-00-00 00:00:00') {
                    $exp_ts = strtotime($coupon_row['expiry_date']);
                    if ($exp_ts !== false && time() >= $exp_ts) {
                        $is_coupon_valid = false;
                    }
                }
                if ($is_coupon_valid) {
                    
                    $eligible_subtotal = $total;
                    $c_pid = $coupon_row['product_id'];
                    
                    if (!empty($c_pid)) {
                        $eligible_subtotal = 0;
                        foreach ($cart_items as $itm) {
                            if ($itm['id'] == $c_pid) {
                                $eligible_subtotal += $itm['qty'] * $itm['price'];
                            }
                        }
                    }
                    
                    if ($eligible_subtotal > 0) {
                        if ($coupon_row['discount_type'] === 'percentage') {
                            $discount = $eligible_subtotal * ((float)$coupon_row['discount_value'] / 100);
                        } else {
                            $discount = min((float)$coupon_row['discount_value'], $eligible_subtotal);
                        }
                    }
                }
            }
        }
        
        if ($discount > $total) {
            $discount = $total;
        }

        $final_total = $total + $shipping_cost - $discount;

        // Generate a unique order number (e.g. Ord-878-FG67)
        $order_number = 'Ord-' . mt_rand(100, 999) . '-' . strtoupper(bin2hex(random_bytes(2)));

        // Get auto cancel time setting
        $res = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'global_delivery_days'");
        $auto_cancel_val = 0;
        if ($res && $row = mysqli_fetch_assoc($res)) {
            $auto_cancel_val = (int)$row['setting_value'];
        }
        $unit_res = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'auto_cancel_unit'");
        $auto_cancel_unit = 'days';
        if ($unit_res && $unit_row = mysqli_fetch_assoc($unit_res)) {
            $auto_cancel_unit = strtolower($unit_row['setting_value']);
        }

        $delivery_deadline_sql = "NULL";
        if ($auto_cancel_val > 0) {
            if ($auto_cancel_unit === 'minutes') {
                $delivery_deadline_sql = "DATE_ADD(NOW(), INTERVAL $auto_cancel_val MINUTE)";
            } elseif ($auto_cancel_unit === 'hours') {
                $delivery_deadline_sql = "DATE_ADD(NOW(), INTERVAL $auto_cancel_val HOUR)";
            } else {
                $delivery_deadline_sql = "DATE_ADD(NOW(), INTERVAL $auto_cancel_val DAY)";
            }
        }

        // Insert Order
        $sql = "INSERT INTO orders (order_number, user_id, total_amount, shipping_name, guest_email, shipping_phone, shipping_address, shipping_city, shipping_state, shipping_country, shipping_province, shipping_district, shipping_sector, shipping_cell, shipping_village, shipping_gate, shipping_method, delivery_method_id, payment_method, order_notes, delivery_deadline) 
                VALUES ('$order_number', $user_id, '$final_total', '$shipping_name', '$guest_email', '$shipping_phone', '$shipping_address', '$shipping_city', '$shipping_state', '$shipping_country', '$shipping_province', '$shipping_district', '$shipping_sector', '$shipping_cell', '$shipping_village', '$shipping_gate', '$shipping_method_name', '$delivery_method_id', '$payment_method', '$order_notes', $delivery_deadline_sql)";
        
        if (mysqli_query($conn, $sql)) {
            $order_id = mysqli_insert_id($conn);
            $_SESSION['last_order_id'] = $order_id;
            
            // Insert Items
            foreach ($cart_items as $item) {
                $pid = $item['id'];
                $qty = $item['qty'];
                $price = $item['price'];
                $color = clean_input($conn, $item['color']);
                $size = clean_input($conn, $item['size']);
                mysqli_query($conn, "INSERT INTO order_items (order_id, product_id, color, size, quantity, price) VALUES ('$order_id', '$pid', '$color', '$size', '$qty', '$price')");
            }

            // Deduct stock for ordered items
            deduct_order_stock($conn, $order_id);

            // Clear Cart
            unset($_SESSION['cart']);
            
            $notif_name = !empty($first_name) ? $first_name : $shipping_name;
            $notif_msg = clean_input($conn, "New order placed by $notif_name ($order_number) for " . number_format($final_total, 0) . " RWF");
            mysqli_query($conn, "INSERT INTO admin_notifications (message, link) VALUES ('$notif_msg', 'orders.php')");
            log_activity($conn, 'order_placed', "Order #$order_number placed by $notif_name for " . number_format($final_total, 0) . " RWF (" . $payment_method . ")", [
                'actor_id' => ($user_id !== 'NULL' ? (int)$user_id : null),
                'actor_name' => $notif_name,
                'actor_role' => ($user_id !== 'NULL' ? 'user' : 'guest'),
                'entity_type' => 'order',
                'entity_id' => (int)$order_id,
                'entity_ref' => $order_number,
                'metadata' => ['total_amount' => $final_total, 'payment_method' => $payment_method, 'items_count' => count($cart_items)]
            ]);

            // Send Email Confirmation
            $to = '';
            $first_name = '';
            
            if ($user_id !== 'NULL') {
                $user_query = mysqli_query($conn, "SELECT email, first_name FROM users WHERE id = $user_id");
                if ($user_query && mysqli_num_rows($user_query) > 0) {
                    $u_row = mysqli_fetch_assoc($user_query);
                    $to = $u_row['email'];
                    $first_name = $u_row['first_name'];
                }
            } else {
                $to = $guest_email;
                $first_name = $shipping_name;
            }

            if (!empty($to)) {
                require_once __DIR__ . '/mailer.php';

                $subject = "Order Confirmation - " . $order_number;
                $track_link = get_site_base_url() . "order_track.php?order_number=" . urlencode($order_number);

                $order_body = "<p>Thank you for your purchase! We have received your order <strong>#" . htmlspecialchars($order_number) . "</strong> and our team is preparing it for delivery.</p>
                <div style='background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 20px 0;'>
                    <div style='border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 15px;'>
                        <table width='100%'><tr>
                            <td style='font-weight: 700; font-size: 15px; color: #0f172a;'>Order Summary</td>
                            <td style='text-align: right;'><span style='background: #fef3c7; color: #92400e; padding: 3px 10px; border-radius: 20px; font-size: 12px; font-weight: 700;'>Pending</span></td>
                        </tr></table>
                    </div>
                    <table width='100%' cellpadding='0' cellspacing='0' style='border-collapse: collapse; font-size: 14px;'>";

                $embedded_images = [];
                $items_rows_html = zora_build_order_email_items_rows($conn, $order_id, $embedded_images);
                if ($items_rows_html !== '') {
                    $order_body .= $items_rows_html;
                } else {
                    foreach ($cart_items as $itm) {
                        $details = [];
                        if (!empty($itm['color'])) $details[] = "Color: " . htmlspecialchars($itm['color']);
                        if (!empty($itm['size'])) $details[] = "Size: " . htmlspecialchars($itm['size']);
                        $detail_str = !empty($details) ? "<br><small style='color:#64748b; font-size: 12px;'>" . implode(" &bull; ", $details) . "</small>" : "";
                        
                        $order_body .= "<tr>
                            <td style='padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #1e293b;'>
                                <strong>" . htmlspecialchars($itm['name']) . "</strong>" . $detail_str . "<br>
                                <span style='color: #64748b; font-size: 12px;'>Qty: " . (int)$itm['qty'] . " &times; " . number_format($itm['price'], 0) . " RWF</span>
                            </td>
                            <td style='padding: 10px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a;'>
                                " . number_format($itm['qty'] * $itm['price'], 0) . " RWF
                            </td>
                        </tr>";
                    }
                }

                $order_body .= "</table>
                    <table width='100%' cellpadding='0' cellspacing='0' style='margin-top: 15px; font-size: 14px;'>";

                if ($discount > 0) {
                    $order_body .= "<tr><td style='padding: 4px 0; color: #64748b;'>Discount</td><td style='text-align: right; color: #16a34a; font-weight: 600;'>-" . number_format($discount, 0) . " RWF</td></tr>";
                }
                $order_body .= "<tr><td style='padding: 4px 0; color: #64748b;'>Fee Delivery</td><td style='text-align: right; color: #0f172a; font-weight: 600;'>" . number_format($shipping_cost, 0) . " RWF</td></tr>";
                $order_body .= "<tr>
                    <td style='padding-top: 12px; font-size: 16px; font-weight: 800; color: #0f172a; border-top: 1px solid #e2e8f0;'>Total Amount</td>
                    <td style='padding-top: 12px; text-align: right; font-size: 18px; font-weight: 800; color: #02387e; border-top: 1px solid #e2e8f0;'>" . number_format($final_total, 0) . " RWF</td>
                </tr>";
                $order_body .= "</table></div>";

                $order_body .= "<div style='font-size: 14px; line-height: 1.6; color: #475569; margin: 20px 0;'>
                    <p style='margin: 4px 0;'><strong>Destination:</strong> " . htmlspecialchars($shipping_address . ', ' . $shipping_city . ', ' . $shipping_state) . "</p>
                    <p style='margin: 4px 0;'><strong>Delivery Method:</strong> " . htmlspecialchars($shipping_method_name) . "</p>
                    <p style='margin: 4px 0;'><strong>Payment Method:</strong> " . htmlspecialchars($payment_method) . "</p>
                </div>";

                $html = build_branded_email_template("Order Confirmation #" . $order_number, $first_name, $order_body, "Track Your Order", $track_link);

                // Send email with embedded product thumbnails
                sendMail($to, $first_name, $subject, $html, $embedded_images);
            }

            if (isset($_POST['ajax'])) {
                ob_clean(); // Ensure no output before json
                echo json_encode([
                    'status' => 'success',
                    'order_id' => $order_id,
                    'order_number' => $order_number,
                    'email' => $shipping_email,
                    'order_status' => 'Awaiting Payment',
                    'subtotal' => $total_amount - $delivery_fee + $discount,
                    'shipping' => $delivery_fee,
                    'total' => $total_amount,
                    'payment_method' => $payment_method
                ]);
                exit;
            }

            if ($user_id !== 'NULL') {
                header("Location: ../" . order_success_url((int) $order_id));
            } else {
                header("Location: ../" . order_success_url((int) $order_id));
            }
            exit;
        } else {
            if (isset($_POST['ajax'])) {
                ob_clean();
                echo json_encode(['status' => 'error', 'message' => 'Order failed to place.']);
                exit;
            }
            header("Location: ../checkout.php?error=" . urlencode("Order failed to place."));
            exit;
        }
    }
}
