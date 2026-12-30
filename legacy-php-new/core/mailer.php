<?php
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

// Only require autoload if it exists (Composer finished)
if (file_exists(__DIR__ . '/../vendor/autoload.php')) {
    require_once __DIR__ . '/../vendor/autoload.php';
}

function get_site_base_url() {
    if (defined('BASE_URL') && !empty(BASE_URL)) {
        return rtrim(BASE_URL, '/') . '/';
    }
    $proto = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://';
    $host = $_SERVER['HTTP_HOST'] ?? 'zorarwanda.com';
    return ($host === 'zorarwanda.com' || strpos($host, 'localhost') === false) ? 'https://zorarwanda.com/' : ($proto . $host . '/');
}

function build_branded_email_template($title, $greeting, $body_html, $cta_text = '', $cta_link = '', $sub_note = '') {
    $base_url = get_site_base_url();
    $shop_url = $base_url . 'shop.php';
    $track_url = $base_url . 'order_track.php';
    $contact_url = $base_url . 'contact.php';
    $year = date('Y');

    $button_html = '';
    if (!empty($cta_text) && !empty($cta_link)) {
        $button_html = "
        <div style='text-align: center; margin: 35px 0;'>
            <a href='" . htmlspecialchars($cta_link) . "' style='background: linear-gradient(135deg, #02387e 0%, #006d77 100%); color: #ffffff; padding: 14px 34px; text-decoration: none; border-radius: 50px; font-weight: 700; font-size: 15px; display: inline-block; box-shadow: 0 4px 12px rgba(2, 56, 126, 0.25); letter-spacing: 0.5px;'>
                " . htmlspecialchars($cta_text) . " &rarr;
            </a>
        </div>";
    }

    $sub_note_html = '';
    if (!empty($sub_note)) {
        $sub_note_html = "<div style='margin-top: 25px; padding: 12px 16px; background: #f1f5f9; border-left: 4px solid #02387e; border-radius: 4px; font-size: 13px; color: #475569;'>$sub_note</div>";
    }

    return "
<!DOCTYPE html>
<html>
<head>
<meta charset='utf-8'>
<meta name='viewport' content='width=device-width, initial-scale=1.0'>
<title>" . htmlspecialchars($title) . "</title>
</head>
<body style='margin: 0; padding: 0; background-color: #f4f6f9; font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; line-height: 1.6; color: #334155;'>
    <table role='presentation' width='100%' cellpadding='0' cellspacing='0' style='background-color: #f4f6f9; padding: 30px 15px;'>
        <tr>
            <td align='center'>
                <table role='presentation' width='100%' style='max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 8px 30px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;'>
                    <!-- Brand Header -->
                    <tr>
                        <td style='background: linear-gradient(135deg, #02387e 0%, #052652 100%); padding: 30px 25px 25px; text-align: center;'>
                            <a href='{$base_url}' style='text-decoration: none; display: inline-block;'>
                                <span style='display: inline-block; background-color: #ffffff; border-radius: 12px; padding: 10px 18px; box-shadow: 0 4px 12px rgba(0,0,0,0.18);'>
                                    <img src='cid:site_logo' alt='ZORA Rwanda' width='170' style='height: auto; max-height: 54px; max-width: 170px; width: auto; border: 0; display: block; margin: 0 auto;'>
                                </span>
                                <h2 style='margin: 14px 0 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: 1px;'>ZORA ONLINE SHOPPING</h2>
                            </a>
                            <div style='color: #94a3b8; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; margin-top: 4px;'>Kigali &bull; Rwanda</div>
                        </td>
                    </tr>
                    <!-- Title Bar -->
                    <tr>
                        <td style='background-color: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 14px 25px; text-align: center;'>
                            <span style='font-size: 14px; font-weight: 700; color: #02387e; text-transform: uppercase; letter-spacing: 1px;'>" . htmlspecialchars($title) . "</span>
                        </td>
                    </tr>
                    <!-- Content Body -->
                    <tr>
                        <td style='padding: 30px 30px 25px;'>
                            <p style='font-size: 16px; margin: 0 0 16px; color: #1e293b;'>Hello <strong>" . htmlspecialchars($greeting) . "</strong>,</p>
                            <div style='font-size: 15px; color: #475569;'>
                                {$body_html}
                            </div>
                            {$button_html}
                            {$sub_note_html}
                        </td>
                    </tr>
                    <!-- Customer Care Banner -->
                    <tr>
                        <td style='padding: 0 30px 25px;'>
                            <div style='background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 15px 20px; text-align: center;'>
                                <p style='margin: 0; font-size: 13px; color: #64748b;'>Have a question or need assistance? Reply directly to this email or reach us at <a href='mailto:zorarwanda@gmail.com' style='color: #02387e; font-weight: 600; text-decoration: none;'>zorarwanda@gmail.com</a>.</p>
                            </div>
                        </td>
                    </tr>
                    <!-- Footer Links -->
                    <tr>
                        <td style='background-color: #0f172a; color: #94a3b8; padding: 25px 20px; text-align: center; font-size: 13px;'>
                            <div style='margin-bottom: 14px;'>
                                <a href='{$base_url}' style='color: #cbd5e1; text-decoration: none; margin: 0 10px; font-weight: 600;'>Home</a> &bull;
                                <a href='{$shop_url}' style='color: #cbd5e1; text-decoration: none; margin: 0 10px; font-weight: 600;'>Shop</a> &bull;
                                <a href='{$track_url}' style='color: #cbd5e1; text-decoration: none; margin: 0 10px; font-weight: 600;'>Track Orders</a> &bull;
                                <a href='{$contact_url}' style='color: #cbd5e1; text-decoration: none; margin: 0 10px; font-weight: 600;'>Contact Us</a>
                            </div>
                            <p style='margin: 0; font-size: 11px; color: #64748b;'>&copy; {$year} Zora Online Shopping Rwanda. All rights reserved.<br>Delivering fashion and quality essentials across Rwanda.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>";
}

function zora_build_order_email_items_rows($conn, $order_id, &$embeddedImages = []) {
    $order_id = (int)$order_id;
    if (!$conn || $order_id <= 0) {
        return '';
    }
    if (!is_array($embeddedImages)) {
        $embeddedImages = [];
    }

    $q = "SELECT oi.product_id, COALESCE(p.name, CONCAT('Product #', oi.product_id)) AS name, p.image AS default_image, oi.color, oi.size, SUM(oi.quantity) AS quantity, oi.price,
          (SELECT image_path FROM product_images WHERE product_id = oi.product_id AND color_name = oi.color COLLATE utf8mb4_unicode_ci LIMIT 1) AS color_image
          FROM order_items oi
          LEFT JOIN products p ON oi.product_id = p.id
          WHERE oi.order_id = $order_id
          GROUP BY oi.product_id, oi.color, oi.size, oi.price, p.name, p.image";
    $res = mysqli_query($conn, $q);
    if (!$res || mysqli_num_rows($res) === 0) {
        return '';
    }

    $rows_html = '';
    while ($oi = mysqli_fetch_assoc($res)) {
        $qty = (int)($oi['quantity'] ?? 0);
        $unit_price = (float)($oi['price'] ?? 0);
        $line_total = $qty * $unit_price;
        $name = (string)($oi['name'] ?? 'Product');

        $disp_color = trim((string)($oi['color'] ?? ''));
        $disp_size = trim((string)($oi['size'] ?? ''));
        if ($disp_size === '' && $disp_color !== '') {
            if (strpos($disp_color, ' / ') !== false) {
                [$disp_color, $disp_size] = array_map('trim', explode(' / ', $disp_color, 2));
            } elseif (strpos($disp_color, ' - ') !== false) {
                [$disp_color, $disp_size] = array_map('trim', explode(' - ', $disp_color, 2));
            }
        }
        $details = [];
        if ($disp_color !== '') $details[] = 'Color: ' . htmlspecialchars($disp_color, ENT_QUOTES, 'UTF-8');
        if ($disp_size !== '') $details[] = 'Size: ' . htmlspecialchars($disp_size, ENT_QUOTES, 'UTF-8');
        $detail_str = !empty($details) ? "<br><small style='color:#64748b; font-size: 12px;'>" . implode(' &bull; ', $details) . "</small>" : '';

        $raw_img = !empty($oi['color_image']) ? (string)$oi['color_image'] : (string)($oi['default_image'] ?? '');
        $img_src_attr = '';
        if ($raw_img !== '') {
            if (preg_match('#^https?://#i', $raw_img)) {
                $img_src_attr = $raw_img;
            } else {
                $rel_path = function_exists('product_image_url') ? product_image_url($raw_img) : ('uploads/' . ltrim($raw_img, '/'));
                $abs_path = realpath(__DIR__ . '/../' . ltrim($rel_path, '/'));
                if ($abs_path && file_exists($abs_path)) {
                    $cid = 'order_prod_' . substr(md5($abs_path), 0, 12);
                    $embeddedImages[$cid] = $abs_path;
                    $img_src_attr = 'cid:' . $cid;
                }
            }
        }

        if ($img_src_attr !== '') {
            $thumb_html = "<img src='" . htmlspecialchars($img_src_attr, ENT_QUOTES, 'UTF-8') . "' alt='" . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . "' width='48' height='48' style='width: 48px; height: 48px; object-fit: cover; border-radius: 8px; display: block; border: 1px solid #e2e8f0; background: #ffffff;'>";
        } else {
            $thumb_html = "<div style='width: 48px; height: 48px; border-radius: 8px; border: 1px solid #e2e8f0; background: #e2e8f0; color: #64748b; font-size: 11px; font-weight: 700; line-height: 48px; text-align: center;'>IMG</div>";
        }

        $rows_html .= "<tr>
            <td width='58' style='padding: 10px 10px 10px 0; border-bottom: 1px solid #f1f5f9; vertical-align: middle; width: 58px;'>
                {$thumb_html}
            </td>
            <td style='padding: 10px 8px 10px 0; border-bottom: 1px solid #f1f5f9; color: #1e293b; vertical-align: middle;'>
                <strong>" . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . "</strong>" . $detail_str . "<br>
                <span style='color: #64748b; font-size: 12px;'>Qty: " . $qty . " &times; " . number_format($unit_price, 0) . " RWF</span>
            </td>
            <td style='padding: 10px 0; border-bottom: 1px solid #f1f5f9; text-align: right; font-weight: 600; color: #0f172a; vertical-align: middle; white-space: nowrap;'>
                " . number_format($line_total, 0) . " RWF
            </td>
        </tr>";
    }

    return $rows_html;
}

function sendMail($to, $toName, $subject, $htmlBody, $embeddedImages = []) {
    if (!class_exists('PHPMailer\PHPMailer\PHPMailer')) {
        error_log("PHPMailer is not installed. Run composer require phpmailer/phpmailer");
        return false;
    }

    $mail = new PHPMailer(true);
    
    try {
        // Server settings from .env
        $mail->isSMTP();
        $mail->Host       = $_ENV['SMTP_HOST'] ?? 'smtp.gmail.com';
        $mail->SMTPAuth   = ($_ENV['SMTP_AUTH'] ?? 'true') === 'true';
        $mail->Username   = $_ENV['SMTP_USER'] ?? 'zorarwanda@gmail.com';
        $mail->Password   = $_ENV['SMTP_PASS'] ?? 'haby gymy gprh zfky';
        $mail->SMTPSecure = (($_ENV['SMTP_SECURE'] ?? 'tls') === 'ssl') ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = (int)($_ENV['SMTP_PORT'] ?? 587);

        // Recipients
        $fromEmail = $_ENV['SMTP_FROM_EMAIL'] ?? 'zorarwanda@gmail.com';
        $fromName  = $_ENV['SMTP_FROM_NAME'] ?? 'Zora Online Shopping Rwanda';
        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($to, $toName);

        // Content
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body    = $htmlBody;
        $mail->AltBody = strip_tags(str_replace(['<br>', '<br/>', '</p>'], "\n", $htmlBody));

        // Automatically embed logo if available and not explicitly overridden
        if (!isset($embeddedImages['site_logo'])) {
            $logo_path = __DIR__ . '/../uploads/logo.png';
            if (file_exists($logo_path)) {
                $embeddedImages['site_logo'] = $logo_path;
            }
        }

        // Embedded Images
        foreach ($embeddedImages as $cid => $path) {
            if (file_exists($path)) {
                $mail->addEmbeddedImage($path, $cid);
            }
        }

        return $mail->send();
    } catch (Exception $e) {
        error_log("Mailer Error: {$mail->ErrorInfo}");
        return false;
    }
}
?>
