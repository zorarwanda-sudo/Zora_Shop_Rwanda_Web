<?php
// header.php
date_default_timezone_set('Africa/Kigali');
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
require_once 'core/config.php';

/* ---------- Helpers ---------- */

// One helper replaces six copy-pasted "SELECT setting_value FROM settings ..." blocks.
if (!function_exists('header_get_setting')) {
    function header_get_setting($conn, $key, $default = '') {
        $key = mysqli_real_escape_string($conn, $key);
        $res = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = '$key'");
        if ($res && mysqli_num_rows($res) > 0) {
            return mysqli_fetch_assoc($res)['setting_value'];
        }
        return $default;
    }
}

/* ---------- Request / user state (computed once) ---------- */

$is_rw         = !empty($is_rw);
$is_rw_lang    = (($lang ?? 'en') === 'rw');
$is_logged_in  = isset($_SESSION['user_id']);
$uid           = $is_logged_in ? (int)$_SESSION['user_id'] : 0;

$role_key      = strtolower(trim($_SESSION['role'] ?? ''));
$is_rider      = ($role_key === 'rider');
$is_admin_user = in_array($role_key, ['admin', 'store_manager']);
$is_staff      = $is_admin_user || $is_rider;
$panel_url     = $is_rider ? 'admin/rider_dashboard.php' : 'admin/index.php';
$panel_icon    = $is_rider ? 'fa-motorcycle' : 'fa-tachometer-alt';
$badge_color   = $is_rider ? '#059669' : '#2563eb';

$cart_count = isset($_SESSION['cart']) ? count($_SESSION['cart']) : 0;
$wishlist_count = 0;
$user_profile_pic = '';
$notifications_count = 0;
$user_notifications = [];

if ($is_logged_in) {
    $w_count_res = mysqli_query($conn, "SELECT COUNT(*) as c FROM wishlist WHERE user_id = $uid");
    if ($w_count_row = mysqli_fetch_assoc($w_count_res)) {
        $wishlist_count = $w_count_row['c'];
    }
    $u_res = mysqli_query($conn, "SELECT profile_picture FROM users WHERE id = $uid");
    if ($u_row = mysqli_fetch_assoc($u_res)) {
        $user_profile_pic = $u_row['profile_picture'];
    }

    // Notifications are available only to authenticated users and remain visible until expiry (or three days).
    $notifications_query = "SELECT un.id, un.message, un.link, un.is_read, un.expires_at, un.created_at
        FROM user_notifications un
        WHERE (un.link LIKE '/products/%' OR un.link LIKE 'product.php?id=%')
          AND (un.user_id = $uid OR un.user_id IS NULL)
          AND un.created_at >= DATE_SUB(NOW(), INTERVAL 3 DAY)
          AND (un.expires_at IS NULL OR un.expires_at > NOW())
          AND NOT EXISTS (
              SELECT 1
              FROM user_notifications newer
              WHERE newer.link = un.link
                AND (newer.user_id = $uid OR newer.user_id IS NULL)
                AND (newer.expires_at IS NULL OR newer.expires_at > NOW())
                AND (
                    newer.created_at > un.created_at
                    OR (newer.created_at = un.created_at AND newer.id > un.id)
                )
          )
        ORDER BY un.created_at DESC LIMIT 5";
    $notifications_result = mysqli_query($conn, $notifications_query);
    if ($notifications_result) {
        while ($notif_row = mysqli_fetch_assoc($notifications_result)) {
            if ($notif_row['is_read'] == 0) $notifications_count++;
            $user_notifications[] = $notif_row;
        }
    }
}

/* ---------- Site settings (banner, background, font) ---------- */

$store_order_status  = header_get_setting($conn, 'store_order_status', 'enable');
$store_order_message = header_get_setting($conn, $is_rw ? 'store_order_message_rw' : 'store_order_message');
if (empty($store_order_message) && $is_rw) {
    $store_order_message = header_get_setting($conn, 'store_order_message');
}
$store_order_problem = header_get_setting($conn, 'store_order_problem_faced');
$site_bg_image       = header_get_setting($conn, 'site_background_image');
$site_font           = htmlspecialchars_decode(header_get_setting($conn, 'site_font_family'));

$promo_bar_enabled   = header_get_setting($conn, 'promo_bar_enabled', '1');
$promo_bar_mode      = header_get_setting($conn, 'promo_bar_mode', 'auto');
$promo_bar_text_en   = header_get_setting($conn, 'promo_bar_text', '');
$promo_bar_text_rw   = header_get_setting($conn, 'promo_bar_text_rw', '');
$promo_bar_link      = header_get_setting($conn, 'promo_bar_link', 'shop.php?deals=1');
$promo_bar_btn_text  = header_get_setting($conn, 'promo_bar_btn_text', $is_rw ? 'Reba Ibicuruzwa' : 'Shop Offer');

$promo_display_link  = $promo_bar_link ?: 'shop.php?deals=1';
$promo_display_btn   = $promo_bar_btn_text ?: ($is_rw ? 'Reba Ibicuruzwa' : 'Shop Offer');
$promo_default_badge = $is_rw ? 'Igabanyirizwa' : 'Special Offer';
$promo_slides        = [];

if ($promo_bar_enabled === '1') {
    $promo_custom_msg = $is_rw && $promo_bar_text_rw !== '' ? $promo_bar_text_rw : $promo_bar_text_en;
    if ($promo_bar_mode === 'auto') {
        $disc_sql = "SELECT id, name, price, discount_price, discount_expiry
                     FROM products
                     WHERE status = 'active'
                       AND " . public_available_stock_sql('products') . "
                       AND discount_price IS NOT NULL
                       AND discount_price > 0
                       AND (discount_expiry IS NULL OR discount_expiry > NOW())
                     ORDER BY (discount_expiry IS NOT NULL) DESC, discount_expiry ASC, id DESC
                     LIMIT 25";
        $disc_res = @mysqli_query($conn, $disc_sql);
        if ($disc_res) {
            while ($d_row = mysqli_fetch_assoc($disc_res)) {
                $save_pct = ((float)$d_row['price'] > 0) ? (int)round((1 - ((float)$d_row['discount_price'] / (float)$d_row['price'])) * 100) : 0;
                $badge = $save_pct > 0 ? ('-' . $save_pct . '% ' . ($is_rw ? 'Igabanyirizwa' : 'OFF')) : $promo_default_badge;
                $txt = $d_row['name'] . ' — ' . number_format((float)$d_row['discount_price'], 0) . ' RWF';
                if ((float)$d_row['price'] > (float)$d_row['discount_price']) {
                    $txt .= ' (was ' . number_format((float)$d_row['price'], 0) . ' RWF)';
                }
                $exp_ms = null;
                if (!empty($d_row['discount_expiry']) && $d_row['discount_expiry'] !== '0000-00-00 00:00:00') {
                    $exp_ts = strtotime($d_row['discount_expiry']);
                    if ($exp_ts !== false) {
                        $txt .= ' • Ends ' . date('M d, H:i', $exp_ts);
                        $exp_ms = $exp_ts * 1000;
                    }
                }
                $promo_slides[] = [
                    'badge' => $badge,
                    'text' => $txt,
                    'link' => product_url((int)$d_row['id']),
                    'btn' => $promo_display_btn,
                    'expiry_ms' => $exp_ms
                ];
            }
        }
        if (empty($promo_slides) && $promo_custom_msg !== '') {
            $promo_slides[] = [
                'badge' => $promo_default_badge,
                'text' => $promo_custom_msg,
                'link' => $promo_display_link,
                'btn' => $promo_display_btn,
                'expiry_ms' => null
            ];
        }
    } elseif ($promo_custom_msg !== '') {
        $promo_slides[] = [
            'badge' => $promo_default_badge,
            'text' => $promo_custom_msg,
            'link' => $promo_display_link,
            'btn' => $promo_display_btn,
            'expiry_ms' => null
        ];
    }
}

/* ---------- SEO defaults (if not set before including header.php) ---------- */

$site_name  = 'Zora Rwanda';
$site_root  = 'https://zorarwanda.com/';
$page_title    = isset($page_title) ? $page_title : "Zora Rwanda | Fashion & Fast Delivery";
$meta_desc     = isset($meta_desc) ? $meta_desc : "Shop the best fashion, clothes, and accessories online at Zora Online Shopping in Rwanda. Fast delivery and premium quality in Kigali.";
$meta_keywords = isset($meta_keywords) ? $meta_keywords : "Online shopping Rwanda, Buy clothes online Kigali, Fashion store Rwanda, Zora shop, Express delivery Rwanda, eCommerce Kigali";
$protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' || (isset($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443)) ? "https://" : "http://";
$host = $_SERVER['HTTP_HOST'] ?? 'zorarwanda.com';
$script_dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
$script_dir = ($script_dir === '/' || $script_dir === '.') ? '' : rtrim($script_dir, '/');
if (defined('BASE_URL') && !empty(BASE_URL)) {
    $base_site_url = rtrim(BASE_URL, '/') . '/';
} else {
    $base_site_url = ($host === 'zorarwanda.com') ? $site_root : ($protocol . $host . ($script_dir ? $script_dir : '') . '/');
}
$req_uri = explode('?', $_SERVER['REQUEST_URI'] ?? '', 2)[0];
$current_page = basename($_SERVER['PHP_SELF']);
$is_home = ($current_page === 'index.php' || $req_uri === '/' || $req_uri === '/index.php');
$canonical_url = isset($canonical_url) ? $canonical_url : (
    $is_home ? $site_root : $base_site_url . ltrim($req_uri, '/')
);
$default_logo = $base_site_url . 'uploads/logo.png';
$og_image = isset($og_image) ? $og_image : $default_logo;
$og_type = isset($og_type) ? $og_type : "website";

// Escaped once, reused in <title>, description, Open Graph and Twitter tags.
$e_title     = htmlspecialchars($page_title);
$e_desc      = htmlspecialchars($meta_desc);
$e_canonical = htmlspecialchars($canonical_url);
$e_og_image  = htmlspecialchars($og_image);
?>
<!DOCTYPE html>
<html lang="<?= htmlspecialchars($lang ?? 'en') ?>" <?= $is_rw_lang ? 'class="notranslate" translate="no"' : '' ?>>
<head>
<meta charset="UTF-8">
 <meta name="google-site-verification" content="_46X17xoZlHGvPPYUNOzj0nGTEFNUAfnQcnQdsR0Ufg" />
<?php if ($is_rw_lang): ?>
<meta name="google" content="notranslate">
<?php endif; ?>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">

<title><?= $e_title ?></title>
<base href="<?= htmlspecialchars($base_site_url, ENT_QUOTES, 'UTF-8') ?>">
<meta name="description" content="<?= $e_desc ?>">
<meta name="keywords" content="<?= htmlspecialchars($meta_keywords) ?>">
<link rel="canonical" href="<?= $e_canonical ?>">

<!-- Open Graph / Social Media Meta Tags -->
<meta property="og:type" content="<?= htmlspecialchars($og_type) ?>">
<meta property="og:title" content="<?= $e_title ?>">
<meta property="og:description" content="<?= $e_desc ?>">
<meta property="og:url" content="<?= $e_canonical ?>">
<meta property="og:image" content="<?= $e_og_image ?>">
<?php if (!empty($og_image_alt)): ?>
<meta property="og:image:alt" content="<?= htmlspecialchars($og_image_alt, ENT_QUOTES, 'UTF-8') ?>">
<?php endif; ?>
<?php if ($og_type === 'product' && !empty($product_meta_price)): ?>
<meta property="product:price:amount" content="<?= htmlspecialchars($product_meta_price, ENT_QUOTES, 'UTF-8') ?>">
<meta property="product:price:currency" content="RWF">
<meta property="product:availability" content="<?= htmlspecialchars($product_meta_availability ?? 'in stock', ENT_QUOTES, 'UTF-8') ?>">
<?php endif; ?>
<meta property="og:site_name" content="<?= $site_name ?>">
<meta property="og:locale" content="<?= $is_rw_lang ? 'rw_RW' : 'en_US' ?>">

<!-- Twitter Cards -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="<?= $e_title ?>">
<meta name="twitter:description" content="<?= $e_desc ?>">
<meta name="twitter:image" content="<?= $e_og_image ?>">
<?php if (!empty($og_image_alt)): ?>
<meta name="twitter:image:alt" content="<?= htmlspecialchars($og_image_alt, ENT_QUOTES, 'UTF-8') ?>">
<?php endif; ?>

<!-- Schema.org JSON-LD Structured Data for Google Search -->
<?php if ($is_home):
$schema = [
  '@context' => 'https://schema.org',
  '@graph' => [
    [
      '@type' => 'WebSite',
      '@id' => $base_site_url . '#website',
      'url' => $base_site_url,
      'name' => $site_name,
      'alternateName' => ['Zora Shop Rwanda', 'ZoraRwanda'],
      'potentialAction' => [
        '@type' => 'SearchAction',
        'target' => ['@type' => 'EntryPoint', 'urlTemplate' => $base_site_url . 'shop.php?search={search_term_string}'],
        'query-input' => 'required name=search_term_string'
      ]
    ],
    [
      '@type' => 'OnlineStore',
      '@id' => $base_site_url . '#store',
      'name' => $site_name,
      'url' => $base_site_url,
      'logo' => $default_logo,
      'telephone' => '+250791746046',
      'email' => 'zora@gmail.com',
      'address' => ['@type' => 'PostalAddress', 'addressLocality' => 'Kigali', 'addressCountry' => 'RW'],
      // This is the store-wide policy published at /returns.php. Do not add a
      // fixed shipping rate here: checkout prices delivery by destination.
      'hasMerchantReturnPolicy' => [
        '@type' => 'MerchantReturnPolicy',
        'applicableCountry' => 'RW',
        'returnPolicyCountry' => 'RW',
        'returnPolicyCategory' => 'https://schema.org/MerchantReturnFiniteReturnWindow',
        'merchantReturnDays' => 7,
        'merchantReturnLink' => $base_site_url . 'returns.php'
      ],
      'sameAs' => [
        'https://www.instagram.com/zora_shop_rwanda',
        'https://www.tiktok.com/@zora_shoprwanda'
      ]
    ]
  ]
];
?>
<script type="application/ld+json"><?= json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?></script>
<?php endif; ?>
<?= zora_render_favicons($base_site_url, 'store') ?>
<link href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/css/bootstrap.min.css" rel="stylesheet">
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700;900&family=DM+Sans:wght@300;400;500;600;700&family=Roboto:wght@300;400;500;700&family=Open+Sans:wght@300;400;600;700&family=Montserrat:wght@300;400;500;600;700&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link href="assets/style.css?v=<?= time() ?>" rel="stylesheet">
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-NXLM6CWLZW"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-NXLM6CWLZW');
</script>
    <!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-TX44LV2X');</script>
<!-- End Google Tag Manager -->
<style>
@media (max-width: 991px) {
    .mobile-bottom-nav {
        display: flex !important;
        position: fixed !important;
        bottom: 0 !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        height: 60px !important;
        background: #ffffff !important;
        border-top: 1px solid #e2e8f0 !important;
        z-index: 999999 !important;
        align-items: center !important;
        justify-content: space-around !important;
        padding: 4px 0 !important;
        box-shadow: 0 -4px 16px rgba(0,0,0,0.08) !important;
    }
    .mobile-nav-item {
        flex: 1 !important;
        text-align: center !important;
        color: #64748b !important;
        text-decoration: none !important;
        font-size: 0.72rem !important;
        font-weight: 600 !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 2px !important;
    }
    .mobile-nav-item i {
        font-size: 1.25rem !important;
        line-height: 1.2 !important;
    }
    .mobile-nav-item.active, .mobile-nav-item:hover {
        color: #2563eb !important;
    }
    [data-theme="dark"] .mobile-bottom-nav {
        background: #0f172a !important;
        border-top-color: #334155 !important;
    }
    [data-theme="dark"] .mobile-nav-item {
        color: #94a3b8 !important;
    }
    [data-theme="dark"] .mobile-nav-item.active,
    [data-theme="dark"] .mobile-nav-item:hover {
        color: #3b82f6 !important;
    }
    body {
        padding-bottom: 75px !important;
    }
}

@keyframes popAnimation {
    0% { transform: scale(1) rotate(0deg); }
    20% { transform: scale(1.2) rotate(10deg); }
    40% { transform: scale(1.2) rotate(-10deg); }
    60% { transform: scale(1.2) rotate(10deg); }
    80% { transform: scale(1.2) rotate(-10deg); }
    100% { transform: scale(1) rotate(0deg); }
}
.bell-pop {
    animation: popAnimation 2s infinite ease-in-out;
    display: inline-block;
}

<?php if ($is_rw): ?>
    .btn-add-cart { font-size: 0.7rem !important; text-transform: none !important; padding: 0.4rem 0.8rem !important; }
    .btn-add-cart-lg { font-size: 0.75rem !important; text-transform: none !important; padding: 0.7rem 1.5rem !important; }
    .hero-mini-card .name { font-size: 0.65rem !important; }
    .nav-link-custom { font-size: 0.75rem !important; padding: 0.4rem 0.4rem !important; }
    .navbar-main .btn { font-size: 0.75rem !important; padding: 4px 10px !important; }
    .nav-search-box { width: 205px !important; }
<?php endif; ?>
<?php if (!empty($site_bg_image)):
    $resolved_hero_bg = product_image_url($site_bg_image);
    if (!file_exists(__DIR__ . '/../' . $resolved_hero_bg)) {
        if (file_exists(__DIR__ . '/../uploads/hero_background_image.webp')) {
            $resolved_hero_bg = 'uploads/hero_background_image.webp';
        } elseif (file_exists(__DIR__ . '/../uploads/hero_background_image.png')) {
            $resolved_hero_bg = 'uploads/hero_background_image.png';
        }
    }
    $hero_bg_ver = file_exists(__DIR__ . '/../' . $resolved_hero_bg) ? ('?v=' . filemtime(__DIR__ . '/../' . $resolved_hero_bg)) : '';
?>
    .hero {
        background-image: 
            linear-gradient(90deg, rgba(8, 12, 22, 0.88) 0%, rgba(15, 23, 42, 0.48) 50%, rgba(15, 23, 42, 0.12) 100%),
            url('<?= htmlspecialchars($resolved_hero_bg . $hero_bg_ver, ENT_QUOTES, 'UTF-8') ?>') !important;
        background-size: cover !important;
        background-position: center right !important;
        background-repeat: no-repeat !important;
        animation: none !important;
    }
<?php endif; ?>
<?php if (!empty($site_font)): ?>
    *:not(.fa):not(.fas):not(.fab):not(.far):not(.fal):not(.fad):not(.fi) {
        font-family: <?= $site_font ?> !important;
    }
<?php endif; ?>
</style>
<link href="https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.0.0/css/flag-icons.min.css" rel="stylesheet">
<link href="https://unpkg.com/aos@2.3.1/dist/aos.css" rel="stylesheet">
<script>
    // Single place that syncs the moon/sun icons with the current theme.
    function applyDarkModeIcons(isDark) {
        document.querySelectorAll('.darkModeIcon').forEach(icon => {
            icon.classList.toggle('fa-sun', isDark);
            icon.classList.toggle('fa-moon', !isDark);
        });
    }

    function toggleDarkMode() {
        const html = document.documentElement;
        const goingDark = html.getAttribute('data-theme') !== 'dark';

        if (goingDark) {
            html.setAttribute('data-theme', 'dark');
        } else {
            html.removeAttribute('data-theme');
        }
        localStorage.setItem('theme', goingDark ? 'dark' : 'light');
        applyDarkModeIcons(goingDark);
    }

    if (localStorage.getItem('theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }

    document.addEventListener('DOMContentLoaded', () => {
        applyDarkModeIcons(document.documentElement.getAttribute('data-theme') === 'dark');
    });
</script>
    <!-- SweetAlert2 -->
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <style>
    .zora-swal-popup {
        border-radius: 18px !important;
        padding: 26px 22px !important;
        font-family: inherit !important;
        background: var(--bg1, #ffffff) !important;
        color: var(--text, #1e293b) !important;
        border: 1px solid var(--border, #e2e8f0) !important;
        box-shadow: 0 20px 45px -10px rgba(0, 0, 0, 0.28) !important;
    }
    .zora-swal-title {
        font-size: 1.25rem !important;
        font-weight: 700 !important;
        color: var(--text, #0f172a) !important;
        margin-bottom: 8px !important;
        letter-spacing: -0.2px;
    }
    .zora-swal-html {
        font-size: 0.95rem !important;
        color: var(--text3, #64748b) !important;
        line-height: 1.6 !important;
        margin-top: 6px !important;
    }
    .zora-swal-confirm-btn {
        border-radius: 10px !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
        padding: 10px 24px !important;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15) !important;
        transition: all 0.2s ease !important;
        border: none !important;
    }
    .zora-swal-cancel-btn {
        border-radius: 10px !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
        padding: 10px 22px !important;
        background: var(--bg3, #f1f5f9) !important;
        color: var(--text, #334155) !important;
        border: 1px solid var(--border, #cbd5e1) !important;
        transition: all 0.2s ease !important;
    }
    .zora-swal-cancel-btn:hover {
        background: var(--bg2, #e2e8f0) !important;
        color: var(--text, #0f172a) !important;
    }
    </style>
    <script>
    // Shared by showConfirmModal() and customAlert().
    const ZORA_SWAL_CLASSES = {
        popup: 'zora-swal-popup',
        title: 'zora-swal-title',
        htmlContainer: 'zora-swal-html',
        confirmButton: 'zora-swal-confirm-btn',
        cancelButton: 'zora-swal-cancel-btn'
    };

    function showConfirmModal(message, options = {}) {
        const isDelete = options.isDelete !== undefined 
            ? options.isDelete 
            : /delete|remove|clear|cancel|trash|permanently/i.test(message);
        
        const defaultTitle = isDelete ? 'Confirm Action' : (/logout|sign out/i.test(message) ? 'Confirm Logout' : 'Please Confirm');
        const defaultConfirmText = isDelete ? 'Yes, Confirm' : 'Yes, Proceed';
        const confirmColor = isDelete ? '#dc3545' : '#2563eb';
        
        return Swal.fire({
            title: options.title || defaultTitle,
            html: options.html || message,
            icon: options.icon || (isDelete ? 'warning' : 'question'),
            showCancelButton: true,
            confirmButtonText: options.confirmText || defaultConfirmText,
            cancelButtonText: options.cancelText || 'Cancel',
            confirmButtonColor: confirmColor,
            reverseButtons: true,
            focusCancel: isDelete,
            customClass: ZORA_SWAL_CLASSES
        });
    }

    function customConfirm(event, message, options = {}) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const target = event ? (event.target || event.srcElement) : null;
        const form = target ? (target.tagName === 'FORM' ? target : target.closest('form')) : null;
        const link = target ? (target.tagName === 'A' ? target : target.closest('a')) : null;
        
        showConfirmModal(message, options).then((result) => {
            if (result.isConfirmed) {
                if (form) {
                    form.onsubmit = null;
                    form.submit();
                } else if (link && link.href) {
                    window.location.href = link.href;
                }
            }
        });
        return false;
    }

    function customAlert(message, title = 'Notice', icon = 'info') {
        return Swal.fire({
            title: title,
            html: message,
            icon: icon,
            confirmButtonText: 'OK',
            confirmButtonColor: '#2563eb',
            customClass: ZORA_SWAL_CLASSES
        });
    }

    window.alert = function(msg) {
        customAlert(msg, 'Notice', 'warning');
    };
    </script>
</head>
<body class="page-fade-up">
<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-TX44LV2X"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->

<header class="fixed-top" id="siteFixedHeader" style="z-index: 1050; background: var(--bg); margin: 0; padding: 0;">
<?php if ($promo_bar_enabled === '1' && !empty($promo_slides)): ?>
<div id="topOfferBanner" class="top-offer-bar" aria-label="Special Offer">
    <div class="container">
        <div class="top-offer-stage" id="topOfferStage">
            <?php foreach ($promo_slides as $sIdx => $slide): ?>
            <div class="top-offer-slide<?= $sIdx === 0 ? ' is-active' : '' ?>"<?= !empty($slide['expiry_ms']) ? ' data-discount-banner-expiry-ms="' . htmlspecialchars((string)$slide['expiry_ms'], ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
                <span class="top-offer-pill"><i class="fas fa-tag"></i> <?= htmlspecialchars($slide['badge']) ?></span>
                <span class="top-offer-msg"><?= htmlspecialchars($slide['text']) ?></span>
                <a href="<?= htmlspecialchars($slide['link'], ENT_QUOTES, 'UTF-8') ?>" class="top-offer-cta">
                    <?= htmlspecialchars($slide['btn']) ?> <i class="fas fa-arrow-right"></i>
                </a>
            </div>
            <?php endforeach; ?>
        </div>
    </div>
</div>
<script>
(function() {
    let rotateTimer = null;
    let currentIdx = 0;

    function getSlides() {
        return Array.from(document.querySelectorAll('#topOfferStage .top-offer-slide'));
    }

    function showSlide(nextIdx) {
        const slides = getSlides();
        const banner = document.getElementById('topOfferBanner');
        if (!banner) return;
        if (!slides.length) {
            banner.remove();
            if (typeof window.syncFixedHeaderOffset === 'function') window.syncFixedHeaderOffset();
            return;
        }
        const safeIdx = ((nextIdx % slides.length) + slides.length) % slides.length;
        const prevActive = slides.find(function(el) { return el.classList.contains('is-active'); });
        const nextSlide = slides[safeIdx];

        if (prevActive && prevActive !== nextSlide) {
            prevActive.classList.remove('is-active');
            prevActive.classList.add('is-leaving');
            setTimeout(function() {
                prevActive.classList.remove('is-leaving');
                if (nextSlide) {
                    nextSlide.classList.remove('is-leaving');
                    nextSlide.classList.add('is-active');
                }
            }, 420);
        } else {
            slides.forEach(function(el, i) {
                el.classList.remove('is-leaving');
                el.classList.toggle('is-active', i === safeIdx);
            });
        }
        currentIdx = safeIdx;
    }

    function startOfferRotation() {
        if (rotateTimer) clearInterval(rotateTimer);
        const slides = getSlides();
        if (slides.length <= 1) return;
        rotateTimer = setInterval(function() {
            const banner = document.getElementById('topOfferBanner');
            if (banner && (banner.matches(':hover') || banner.contains(document.activeElement))) return;
            showSlide(currentIdx + 1);
        }, 8000);
    }

    window.syncTopOfferSlides = function() {
        const slides = getSlides();
        if (!slides.length) {
            document.getElementById('topOfferBanner')?.remove();
            if (rotateTimer) clearInterval(rotateTimer);
            return;
        }
        if (!slides.some(s => s.classList.contains('is-active'))) {
            showSlide(0);
        }
        startOfferRotation();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startOfferRotation);
    } else {
        startOfferRotation();
    }
})();
</script>
<?php endif; ?>

<?php if ($store_order_status !== 'enable' && (!empty($store_order_message) || !empty($store_order_problem))): ?>
    <div style="background: <?= $store_order_status === 'disable' ? 'var(--accent)' : '#f59e0b' ?>; color: white; text-align: center; padding: 10px 15px; font-size: 0.9rem; font-weight: 600; width: 100%; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <i class="fas <?= $store_order_status === 'disable' ? 'fa-ban' : 'fa-clock' ?> me-2"></i>
        <?= htmlspecialchars($store_order_message) ?> 
        <?php if(!empty($store_order_problem)): ?>
            <span style="opacity: 0.85; margin-left: 10px; font-weight: normal;">(<?= htmlspecialchars($store_order_problem) ?>)</span>
        <?php endif; ?>
    </div>
<?php endif; ?>

<script>
    function initializeSearchSuggestions() {
    document.querySelectorAll('.search-autocomplete-form').forEach(function (form) {
        const input = form.querySelector('input[name="search"]');
        const suggestions = form.querySelector('.search-suggestions');
        let requestController;
        if (!input || !suggestions) return;
        input.addEventListener('input', function () {
            const term = input.value.trim();
            suggestions.innerHTML = '';
            suggestions.style.display = 'none';
            if (requestController) requestController.abort();
            if (term.length < 2) return;
            requestController = new AbortController();
            fetch('search_suggestions.php?q=' + encodeURIComponent(term), { signal: requestController.signal })
                .then(function (response) { return response.ok ? response.json() : []; })
                .then(function (items) {
                    if (!items.length || input.value.trim() !== term) return;
                    suggestions.innerHTML = items.map(function (item) {
                        return '<a class="search-suggestion" role="option" href="' + item.url + '">' +
                            (item.image ? '<img src="uploads/' + encodeURIComponent(item.image) + '" alt="">' : '<i class="fas fa-box"></i>') +
                            '<span>' + escapeSearchText(item.name) + '</span></a>';
                    }).join('');
                    suggestions.style.display = 'block';
                })
                .catch(function (error) {
                    if (error.name !== 'AbortError') console.error('Search suggestions failed:', error);
                });
        });
        input.addEventListener('focus', function () {
            if (suggestions.children.length) suggestions.style.display = 'block';
        });
        document.addEventListener('click', function (event) {
            if (!form.contains(event.target)) suggestions.style.display = 'none';
        });
    });
    }
    function escapeSearchText(value) {
        return String(value).replace(/[&<>"']/g, function (character) {
            return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[character];
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            initializeSearchSuggestions();
        });
    } else {
        initializeSearchSuggestions();
    }
</script>

<!-- ===== TOP STAFF QUICKBAR ===== -->
<?php if ($is_logged_in && $is_staff): ?>
    <?php $panel_text = $is_rider ? 'Rider Portal' : 'Admin Panel'; ?>
    <div class="py-1 px-3 d-flex justify-content-between align-items-center" style="background: #0f172a; color: #94a3b8; font-size: 0.76rem; border-bottom: 1px solid #1e293b; z-index: 1040; position: relative;">
        <div class="d-flex align-items-center gap-2">
            <span class="badge" style="background: <?= $badge_color ?>; font-size: 0.65rem; font-weight: 700; text-transform: uppercase; padding: 3px 6px; border-radius: 4px;"><?= htmlspecialchars(ucfirst($_SESSION['role'])) ?></span>
            <span class="d-none d-sm-inline">Logged in as <strong><?= htmlspecialchars($_SESSION['first_name'] ?? '') ?></strong></span>
        </div>
        <div class="d-flex align-items-center gap-2">
            <a href="<?= $panel_url ?>" class="text-white text-decoration-none fw-bold d-inline-flex align-items-center gap-1" style="background: <?= $badge_color ?>; padding: 2px 10px; border-radius: 4px; font-size: 0.72rem; transition: opacity 0.2s;">
                <i class="fas <?= $panel_icon ?>"></i> <?= $panel_text ?>
            </a>
            <a href="core/actions.php?action=logout" class="customer-logout-link text-decoration-none" title="Logout">
                <span class="d-none d-sm-inline">Logout</span>
            </a>
        </div>
    </div>
<?php endif; ?>

<!-- ===== NAVBAR ===== -->
<?php
$header_holiday_on = function_exists('is_holiday_header_active') && is_holiday_header_active();
$header_holiday_style = function_exists('zora_holiday_footer_style') ? zora_holiday_footer_style() : 'christmas';
$header_holiday_exp_ms = ($header_holiday_on && function_exists('zora_christmas_hat_expiry_ms')) ? zora_christmas_hat_expiry_ms() : null;
$navbar_classes = 'navbar-main' . ($header_holiday_on ? (' navbar-holiday navbar-holiday-' . $header_holiday_style) : '');
?>
<nav class="<?= htmlspecialchars($navbar_classes, ENT_QUOTES, 'UTF-8') ?>"<?= $header_holiday_exp_ms !== null ? ' data-holiday-header-expiry-ms="' . htmlspecialchars((string)$header_holiday_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
  <div class="container">
    <div class="d-flex align-items-center justify-content-between gap-1 gap-lg-2">
      <a href="./" class="nav-brand flex-shrink-0">
        <?= zora_render_logo('uploads/logo.png', 'ZORA', 'height: 40px; width: auto; object-fit: contain;', 'notranslate', '', 'md') ?>
      </a>
      <div class="d-none d-md-flex align-items-center gap-1">
        <a href="./" class="nav-link-custom <?= $current_page == 'index.php' ? 'active' : '' ?>"><?= __('home') ?></a>
        <a href="shop.php" class="nav-link-custom <?= in_array($current_page, ['shop.php', 'product.php', 'category.php']) ? 'active' : '' ?>"><?= __('shop') ?></a>
        <a href="about.php" class="nav-link-custom <?= $current_page == 'about.php' ? 'active' : '' ?>"><?= __('about') ?></a>
        <a href="contact.php" class="nav-link-custom <?= $current_page == 'contact.php' ? 'active' : '' ?>"><?= __('contact') ?></a>
      </div>
      <div class="d-flex align-items-center gap-1 gap-lg-2">
        <div class="d-flex align-items-center gap-1 gap-lg-2">
            <form action="shop.php" method="GET" class="m-0 p-0 d-none d-md-block search-autocomplete-form" data-auto-search>
                <div class="nav-search-box">
                    <input type="search" name="search" class="search-bar" placeholder="<?= __('search_placeholder') ?>" value="<?= htmlspecialchars($_GET['search'] ?? '') ?>" autocomplete="off">
                    <button type="submit" class="search-bar-btn" title="Search" aria-label="Search">
                        <i class="fas fa-search"></i>
                    </button>
                </div>
                <div class="search-suggestions" role="listbox"></div>
            </form>
            
            <button class="btn btn-sm d-md-none nav-mobile-search-btn" type="button" data-bs-toggle="collapse" data-bs-target="#mobileSearchBox" aria-expanded="false" aria-controls="mobileSearchBox" style="color: var(--text); padding: 0 4px; box-shadow: none;" title="Search">
                <i class="fas fa-search"></i>
            </button>
            
            <div class="d-flex align-items-center mx-1 gap-1 nav-util-pill" style="background: var(--bg3); padding: 4px 6px; border-radius: 50px; border: 1px solid var(--border);">
                <button onclick="toggleDarkMode()" class="btn btn-sm" style="color: var(--text); padding: 0 4px; box-shadow: none;" title="Toggle Dark Mode">
                    <i class="fas fa-moon darkModeIcon"></i>
                </button>
                <?php
                // [code => [title, flag-icons code, label]] – one loop instead of two copy-pasted links
                $languages = [
                    'en' => ['English',     'us', 'EN'],
                    'rw' => ['Kinyarwanda', 'rw', 'RW'],
                ];
                foreach ($languages as $code => [$lang_title, $flag, $short]):
                    $lang_url = '?' . http_build_query(array_merge($_GET, ['lang' => $code]));
                ?>
                <div style="width: 1px; height: 14px; background: var(--border);"></div>
                <a href="<?= htmlspecialchars($lang_url) ?>" class="text-decoration-none d-flex align-items-center gap-1" title="<?= $lang_title ?>" style="transition: all 0.2s; color: var(--text);">
                    <span class="fi fi-<?= $flag ?>" style="border-radius: 50%; width: 14px; height: 14px; background-size: cover; background-position: center; border: 1px solid var(--border);"></span> <span style="font-size: 0.75rem; font-weight: 700;"><?= $short ?></span>
                </a>
                <?php endforeach; ?>
            </div>
            <a href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV" target="_blank" class="social-btn tiktok text-decoration-none mx-1 d-none d-md-inline-flex align-items-center justify-content-center" style="width: 32px; height: 32px;"><i class="fab fa-tiktok"></i></a>
            <a href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw" target="_blank" class="social-btn instagram text-decoration-none mx-1 d-none d-md-inline-flex align-items-center justify-content-center" style="width: 32px; height: 32px;"><i class="fab fa-instagram"></i></a>
            
            <div class="dropdown d-inline-block me-1">
                <?php if ($is_logged_in): ?>
                <button class="btn-nav-cart dropdown-toggle" type="button" id="notificationDropdown" data-bs-toggle="dropdown" aria-expanded="false" style="position: relative;">
                    <i class="fas fa-bell <?= $notifications_count > 0 ? 'bell-pop text-danger' : '' ?>"></i>
                    <?php if ($notifications_count > 0): ?>
                        <span class="cart-badge bg-danger" style="background: red !important; border-radius: 50%; padding: 2px 5px; font-size: 0.6rem; position: absolute; top: -5px; right: -5px;"><?= $notifications_count ?></span>
                    <?php endif; ?>
                </button>
                <ul class="dropdown-menu dropdown-menu-end shadow-sm" id="notificationDropdownMenu" aria-labelledby="notificationDropdown" style="width: 320px; padding: 0;">
                    <li class="dropdown-header fw-bold" style="background: var(--bg2); padding: 10px 15px; border-bottom: 1px solid var(--border);">Notifications</li>
                    <?php if (!empty($user_notifications)): ?>
                        <?php foreach ($user_notifications as $notif): ?>
                            <?php $n_exp_ts = (!empty($notif['expires_at']) && $notif['expires_at'] !== '0000-00-00 00:00:00') ? strtotime($notif['expires_at']) : false; ?>
                            <li class="zora-notif-item" data-notif-link="<?= htmlspecialchars($notif['link'], ENT_QUOTES, 'UTF-8') ?>" data-notif-unread="<?= $notif['is_read'] ? '0' : '1' ?>"<?= $n_exp_ts !== false ? ' data-notif-expiry-ms="' . ($n_exp_ts * 1000) . '"' : '' ?> style="border-bottom: 1px solid var(--border);">
                                <a class="dropdown-item d-flex align-items-center gap-2 py-2 <?= $notif['is_read'] ? '' : 'bg-light' ?>" href="<?= htmlspecialchars($notif['link']) ?>" style="white-space: normal;">
                                    <div style="width: 28px; height: 28px; border-radius: 7px; background: var(--accent); color: white; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 0.75rem;">
                                        <i class="fas fa-bullhorn"></i>
                                    </div>
                                    <div style="flex: 1; min-width: 0; line-height: 1.2;">
                                        <span class="d-block text-truncate" style="font-size: 0.78rem; color: var(--text);"><?= htmlspecialchars(strip_tags(html_entity_decode($notif['message']))) ?></span>
                                        <small class="text-muted" style="font-size: 0.65rem;"><?= date('M d, H:i', strtotime($notif['created_at'])) ?></small>
                                    </div>
                                </a>
                            </li>
                        <?php endforeach; ?>
                        <li id="notificationDropdownViewAll"><a href="user_panel.php?tab=notifications" class="dropdown-item text-center text-primary py-2 fw-bold" style="font-size: 0.85rem;">View All Notifications</a></li>
                    <?php else: ?>
                        <li id="notificationEmptyPlaceholder"><div class="dropdown-item text-muted text-center py-3" style="font-size: 0.85rem;">No notifications yet.</div></li>
                    <?php endif; ?>
                </ul>
                <?php else: ?>
                <button class="btn-nav-cart" type="button" onclick="openAuthModal();" style="position: relative;" title="<?= __('notifications') ?>">
                    <i class="fas fa-bell"></i>
                </button>
                <?php endif; ?>
            </div>

            <button class="btn-nav-cart d-none d-md-inline-block me-1" onclick="window.location.href='favorites.php'" title="<?= __('wishlist') ?>">
              <i class="fas fa-heart"></i>
              <span class="cart-badge" id="wishlistCount"><?= $wishlist_count ?></span>
            </button>
            <button class="btn-nav-cart d-none d-md-inline-block" onclick="window.location.href='cart_view.php'">
              <i class="fas fa-shopping-bag me-1"></i> <span class="d-none d-lg-inline" <?= $is_rw ? 'style="font-size: 0.75rem;"' : '' ?>><?= __('cart') ?></span>
              <span class="cart-badge" id="cartCount"><?= $cart_count ?></span>
            </button>
                <?php if ($is_logged_in): ?>

                    <?php if ($is_staff): ?>
                        <a href="<?= $panel_url ?>" class="btn btn-sm d-inline-flex align-items-center gap-1 text-white shadow-sm ms-1" style="background: <?= $is_rider ? $badge_color : 'linear-gradient(135deg, #02387e, #0284c7)' ?>; border: none; font-size: 0.78rem; font-weight: 700; padding: 5px 12px; border-radius: 50px; text-decoration: none;" title="<?= $is_rider ? 'Rider Portal' : 'Admin Dashboard' ?>">
                            <i class="fas <?= $is_rider ? 'fa-motorcycle' : 'fa-shield-alt text-warning' ?>"></i>
                            <span class="d-none d-sm-inline"><?= $is_rider ? 'Rider' : 'Admin' ?></span>
                        </a>
                    <?php endif; ?>

                    <div class="dropdown d-none d-md-inline-block ms-1">
                        <a href="#" class="btn-nav-cart text-decoration-none d-inline-flex p-0" data-bs-toggle="dropdown" aria-expanded="false" style="width: 38px; height: 38px; overflow: hidden; border-radius: 50%; align-items: center; justify-content: center;" title="User Menu">
                            <?php if(!empty($user_profile_pic)): ?>
                                <img src="uploads/<?= htmlspecialchars($user_profile_pic) ?>" style="width: 100%; height: 100%; object-fit: cover;">
                            <?php else: ?>
                                <i class="fas fa-user"></i>
                            <?php endif; ?>
                        </a>
                        <ul class="dropdown-menu dropdown-menu-end shadow border-0" style="border-radius: 8px; margin-top: 10px; min-width: 210px;">
                            <?php if ($is_staff): ?>
                                <li><a class="dropdown-item fw-bold <?= $is_rider ? 'text-success' : 'text-primary' ?> py-2" href="<?= $panel_url ?>"><i class="fas <?= $panel_icon ?> me-2"></i> <?= $is_rider ? 'Rider' : 'Admin' ?> Dashboard</a></li>
                            <?php else: ?>
                                <li><a class="dropdown-item py-2" href="user_panel.php"><i class="fas fa-user-circle me-2 text-muted"></i> Account</a></li>
                            <?php endif; ?>
                            <li><hr class="dropdown-divider my-1"></li>
                            <li><a class="dropdown-item customer-dropdown-logout" href="core/actions.php?action=logout">Logout</a></li>
                        </ul>
                    </div>
            <?php else: ?>
                <button type="button" class="btn ms-1 fw-bold d-none d-lg-inline-block text-nowrap" onclick="openAuthModal()" style="background-color: var(--accent2); color: white; border: none; border-radius: 6px; padding: 6px 14px; white-space: nowrap; font-size: 0.82rem; cursor: pointer; position: relative; z-index: 1060;"><?= __('sign_in') ?></button>
            <?php endif; ?>
        </div>
      </div>
    </div>
    
    <!-- Mobile Search Box (Collapsible) -->
    <div class="collapse d-md-none" id="mobileSearchBox">
        <div class="container py-2 pb-3">
            <form action="shop.php" method="GET" class="m-0 p-0 d-flex gap-2 search-autocomplete-form" data-auto-search>
                <input type="search" name="search" class="form-control form-control-sm border-0 shadow-sm" placeholder="<?= __('search_placeholder') ?>" autocomplete="off" style="border-radius: 8px;">
                <button type="submit" class="btn btn-sm btn-primary" style="border-radius: 8px;"><i class="fas fa-search"></i></button>
                <div class="search-suggestions" role="listbox"></div>
            </form>
        </div>
    </div>
</nav>
</header>
<script>
(function() {
    let lastScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    let hiddenPx = 0;

    function applyBannerOffset(banner, px, bannerHeight) {
        if (!banner) return;
        const clamped = Math.max(0, Math.min(bannerHeight, px));
        hiddenPx = clamped;
        banner.style.marginTop = clamped > 0 ? ('-' + clamped + 'px') : '0px';
        if (bannerHeight > 0 && clamped >= bannerHeight) {
            banner.classList.add('is-fully-hidden');
        } else {
            banner.classList.remove('is-fully-hidden');
        }
    }

    function updateOfferBannerScroll() {
        const banner = document.getElementById('topOfferBanner');
        if (!banner) return;
        const bannerHeight = banner.offsetHeight || 0;
        if (bannerHeight <= 0) return;

        const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
        const delta = y - lastScrollY;
        lastScrollY = y;

        if (y <= 0) {
            applyBannerOffset(banner, 0, bannerHeight);
            return;
        }
        let nextHidden = hiddenPx + delta;
        if (y < bannerHeight && nextHidden > y) {
            nextHidden = y;
        }
        applyBannerOffset(banner, nextHidden, bannerHeight);
    }

    function syncFixedHeaderOffset() {
        const hdr = document.getElementById('siteFixedHeader');
        if (!hdr || !document.body) return;
        const banner = document.getElementById('topOfferBanner');
        const bannerHeight = banner ? (banner.offsetHeight || 0) : 0;

        let nonBannerHeight = 0;
        Array.from(hdr.children).forEach(function(child) {
            if (child.tagName === 'SCRIPT' || child.id === 'topOfferBanner') return;
            nonBannerHeight += child.offsetHeight || 0;
        });

        document.body.style.paddingTop = (nonBannerHeight + bannerHeight) + 'px';
        document.documentElement.style.setProperty('--zora-header-height', (nonBannerHeight + Math.max(0, bannerHeight - hiddenPx)) + 'px');
        if (banner && hiddenPx > bannerHeight) {
            applyBannerOffset(banner, bannerHeight, bannerHeight);
        }
    }
    window.syncFixedHeaderOffset = syncFixedHeaderOffset;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            syncFixedHeaderOffset();
            const banner = document.getElementById('topOfferBanner');
            const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
            if (banner && y > 0) {
                const bh = banner.offsetHeight || 0;
                applyBannerOffset(banner, Math.min(y, bh), bh);
            }
        });
    } else {
        syncFixedHeaderOffset();
        updateOfferBannerScroll();
    }
    window.addEventListener('scroll', updateOfferBannerScroll, { passive: true });
    window.addEventListener('resize', syncFixedHeaderOffset, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
        const hdr = document.getElementById('siteFixedHeader');
        if (hdr) new ResizeObserver(syncFixedHeaderOffset).observe(hdr);
    }
})();
</script>

<!-- ===== TOAST CONTAINER ===== -->
<div class="toast-container position-fixed bottom-0 end-0 p-3" id="toastContainer" style="z-index: 1055;">
    <?php if ($notifications_count > 0): ?>
    <div id="newProductToast" class="toast align-items-center text-white border-0" style="background-color: var(--accent);" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="d-flex">
            <div class="toast-body">
                <i class="fas fa-bell me-2"></i> You have <?= $notifications_count ?> unread notification(s)! Click the bell icon to view them.
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
    </div>
      <script>
      document.addEventListener("DOMContentLoaded", function() {
          let latestNotifId = "<?= !empty($user_notifications) ? $user_notifications[0]['id'] : 0 ?>";
          let seenNotifId = localStorage.getItem('seenNotifId');
          
          if(latestNotifId != 0 && seenNotifId !== latestNotifId) {
              if(typeof bootstrap !== 'undefined') {
                  var toastEl = document.getElementById('newProductToast');
                  var toast = new bootstrap.Toast(toastEl, { autohide: true, delay: 5000 });
                  toast.show();
                  localStorage.setItem('seenNotifId', latestNotifId);
              }
          }
      });
      </script>
    <?php endif; ?>
</div>
