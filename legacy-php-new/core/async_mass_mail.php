<?php
ignore_user_abort(true);
set_time_limit(0);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/mailer.php';

$product_id = $_POST['product_id'] ?? 0;
$discount_price = $_POST['discount_price'] ?? 0;

if ($product_id > 0 && $discount_price > 0) {
    // Add a small delay to ensure the calling script has closed the connection
    sleep(1);
    
    // Fetch product details
    $p_query = mysqli_query($conn, "SELECT name, price, image, discount_expiry, stock FROM products WHERE id = " . (int)$product_id);
    if ($p_query && mysqli_num_rows($p_query) > 0) {
        $product = mysqli_fetch_assoc($p_query);
        $product_name = $product['name'];
        $original_price = $product['price'];
        $product_image = $product['image'] ? $product['image'] : 'default_product.jpg';
        $discount_expiry = $product['discount_expiry'];
        $stock = $product['stock'];
        
        $subject = "Special Offer: Discount on " . $product_name . "!";
        
        $product_link = product_absolute_url((int) $product_id);
        $image_path = __DIR__ . '/../uploads/' . $product_image;
        
        // Fetch all registered users
        $u_query = mysqli_query($conn, "SELECT email, first_name FROM users WHERE role = 'user'");
        if ($u_query && mysqli_num_rows($u_query) > 0) {
            while ($user = mysqli_fetch_assoc($u_query)) {
                $to = $user['email'];
                $first_name = $user['first_name'];
                
                $html = "<div style='font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #ddd; border-radius: 8px; overflow: hidden;'>";
                $html .= "<div style='background-color: #fb7c00; padding: 20px; text-align: center; color: white;'>";
                $html .= "<h1 style='margin: 0; font-size: 24px;'>Zora Online Shopping Rwanda</h1>";
                $html .= "</div>";
                $html .= "<div style='padding: 20px;'>";
                $html .= "<p>Hello <strong>" . htmlspecialchars($first_name) . "</strong>,</p>";
                $html .= "<p>We have an exciting new discount for you!</p>";
                
                $html .= "<div style='background-color: #f9f9f9; padding: 20px; text-align: center; border-radius: 6px; margin: 20px 0;'>";
                $html .= "<img src='cid:product_image_cid' alt='" . htmlspecialchars($product_name) . "' style='max-width: 200px; border-radius: 8px; margin-bottom: 15px;'>";
                $html .= "<h2 style='margin: 5px 0 10px; color: #333;'>" . htmlspecialchars($product_name) . "</h2>";
                $html .= "<p style='margin: 0; color: #666;'>Original Price: <del>" . number_format($original_price, 0) . " RFW</del></p>";
                $html .= "<p style='margin: 5px 0 10px; color: #fb7c00; font-weight: bold; font-size: 20px;'>Now Only: " . number_format($discount_price, 0) . " RFW</p>";
                
                if ($stock > 0) {
                    $html .= "<p style='margin: 0; color: #2e7d32; font-size: 14px; font-weight: bold;'><span style='background: #e8f5e9; padding: 4px 8px; border-radius: 4px;'>In Stock (" . (int)$stock . " available)</span></p>";
                }
                
                if (!empty($discount_expiry)) {
                    $html .= "<div style='margin-top: 15px; padding: 12px; background-color: #fff3cd; color: #856404; border: 1px solid #ffeeba; border-radius: 6px; font-size: 15px; font-weight: bold;'>";
                    $html .= "Expires at: " . date('F j, Y, g:i a', strtotime($discount_expiry));
                    $html .= "</div>";
                }
                
                $html .= "</div>";

                $html .= "<p>Hurry and grab this deal before it's gone!</p>";
                $html .= "<div style='text-align: center; margin-top: 30px;'>";
                $html .= "<a href='" . $product_link . "' style='background-color: #fb7c00; color: white; padding: 12px 25px; text-decoration: none; border-radius: 50px; font-weight: bold; display: inline-block;'>Shop Now</a>";
                $html .= "</div>";

                $html .= "</div>";
                $html .= "<div style='background-color: #f1f1f1; padding: 15px; text-align: center; color: #888; font-size: 12px;'>";
                $html .= "<p>&copy; 2026 Zora Online Shopping Rwanda. All rights reserved.</p>";
                $html .= "</div>";
                $html .= "</div>";

                sendMail($to, $first_name, $subject, $html, ['product_image_cid' => $image_path]);
                
                // Pause slightly to avoid rate limits
                usleep(100000); // 0.1s
            }
        }
    }
}
