<?php
require_once 'core/config.php';

// Preserve existing external links while making the UUID-style URL canonical.
if (isset($_GET['id'])) {
    $legacyId = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($legacyId !== false && $legacyId !== null) {
        $location = product_url((int) $legacyId);
        if ($location !== '') {
            header('Location: ' . $location, true, 301);
            exit;
        }
    }
}

$code = $_GET['code'] ?? '';
$id = is_string($code) ? decode_id($code) : null;
$result = false;
if ($id !== null) {
    $sql = 'SELECT p.*, c.name as cat_name, c.name_en as cat_name_en, c.name_rw as cat_name_rw '
        . 'FROM products p LEFT JOIN categories c ON p.category_id = c.id '
        . 'WHERE p.id = ? AND p.status = \'active\' AND ' . public_available_stock_sql();
    $stmt = mysqli_prepare($conn, $sql);
    if ($stmt) {
        mysqli_stmt_bind_param($stmt, 'i', $id);
        mysqli_stmt_execute($stmt);
        $result = mysqli_stmt_get_result($stmt);
    }
}

if (!$result || mysqli_num_rows($result) === 0) {
    http_response_code(404);
    $page_title = "Product Not Found";
    require_once 'includes/header.php';
    echo "<main class='container py-5 text-center'><h1>" . __('product_not_found') . "</h1><p class='text-muted-custom'>The product link is invalid or this product is no longer available.</p><a href='shop' class='btn-hero'>" . __('back_to_shop') . "</a></main>";
    require_once 'includes/footer.php';
    exit;
}

$p = mysqli_fetch_assoc($result);

$seo_base_url = defined('BASE_URL') && !empty(BASE_URL) ? rtrim(BASE_URL, '/') : 'https://zorarwanda.com';
$seo_display_price = is_discount_active($p) ? (float)$p['discount_price'] : (float)$p['price'];
$seo_raw_desc = trim(strip_tags((string)(!empty($p['short_description']) ? $p['short_description'] : ($p['description'] ?? ''))));
if ($seo_raw_desc === '') {
    $seo_raw_desc = 'Buy ' . $p['name']
        . (!empty($p['cat_name']) ? (' in ' . $p['cat_name']) : '')
        . ' at Zora Online Shopping Rwanda'
        . ($seo_display_price > 0 ? (' for ' . number_format($seo_display_price, 0) . ' RWF') : '')
        . '. Fast delivery in Kigali.';
}
$page_title = $p['name'] . " | Zora Shop Rwanda";
$meta_desc = mb_strlen($seo_raw_desc) > 158 ? (mb_substr($seo_raw_desc, 0, 155) . "...") : $seo_raw_desc;
$kw_parts = array_filter([
    $p['name'] ?? '',
    $p['brand'] ?? '',
    $p['cat_name'] ?? '',
    $p['tags'] ?? '',
    'buy online Rwanda',
    'Kigali shopping'
]);
$meta_keywords = implode(', ', $kw_parts);
$canonical_url = product_absolute_url($id);
$og_type = 'product';
$og_image = !empty($p['image']) ? ($seo_base_url . '/' . product_image_url($p['image'])) : ($seo_base_url . '/uploads/logo.png');
$og_image_alt = $p['name'] . (!empty($p['cat_name']) ? (' — ' . $p['cat_name']) : '');
$product_meta_price = $seo_display_price > 0 ? number_format($seo_display_price, 2, '.', '') : '';
$product_meta_availability = ((int)($p['stock'] ?? 0) > 0) ? 'in stock' : 'out of stock';

// Only real reviews submitted on this product page are exposed in structured data.
// Keeping this data in one place also prevents the page and Google schema drifting apart.
$review_stats = ['review_count' => 0, 'rating_value' => 0.0];
$review_stats_stmt = mysqli_prepare($conn, 'SELECT COUNT(*) AS review_count, AVG(rating) AS rating_value FROM product_reviews WHERE product_id = ?');
if ($review_stats_stmt) {
    mysqli_stmt_bind_param($review_stats_stmt, 'i', $id);
    mysqli_stmt_execute($review_stats_stmt);
    $review_stats_result = mysqli_stmt_get_result($review_stats_stmt);
    $review_stats = mysqli_fetch_assoc($review_stats_result) ?: $review_stats;
    mysqli_stmt_close($review_stats_stmt);
}
$review_count = (int)($review_stats['review_count'] ?? 0);
$rating = (float)($review_stats['rating_value'] ?? 0);

$schema_reviews = [];
$schema_reviews_stmt = mysqli_prepare($conn, 'SELECT pr.rating, pr.comment, pr.created_at, u.first_name, u.last_name FROM product_reviews pr INNER JOIN users u ON u.id = pr.user_id WHERE pr.product_id = ? AND TRIM(COALESCE(pr.comment, \'\')) != \'\' ORDER BY pr.created_at DESC LIMIT 20');
if ($schema_reviews_stmt) {
    mysqli_stmt_bind_param($schema_reviews_stmt, 'i', $id);
    mysqli_stmt_execute($schema_reviews_stmt);
    $schema_reviews_result = mysqli_stmt_get_result($schema_reviews_stmt);
    while ($review = mysqli_fetch_assoc($schema_reviews_result)) {
        $schema_reviews[] = [
            '@type' => 'Review',
            'author' => ['@type' => 'Person', 'name' => trim($review['first_name'] . ' ' . $review['last_name'])],
            'datePublished' => date('Y-m-d', strtotime($review['created_at'])),
            'reviewBody' => trim($review['comment']),
            'reviewRating' => ['@type' => 'Rating', 'ratingValue' => (int)$review['rating'], 'bestRating' => 5, 'worstRating' => 1]
        ];
    }
    mysqli_stmt_close($schema_reviews_stmt);
}

$schema_images = [];
if (!empty($p['image'])) {
    $schema_images[] = $seo_base_url . '/' . product_image_url($p['image']);
}
$schema_img_q = @mysqli_query($conn, "SELECT image_path FROM product_images WHERE product_id = $id ORDER BY is_gallery ASC, id ASC LIMIT 8");
if ($schema_img_q) {
    while ($s_img = mysqli_fetch_assoc($schema_img_q)) {
        if (!empty($s_img['image_path'])) {
            $u = $seo_base_url . '/' . product_image_url($s_img['image_path']);
            if (!in_array($u, $schema_images, true)) {
                $schema_images[] = $u;
            }
        }
    }
}

require_once 'includes/header.php';
?>
<!-- Product Schema -->
<?php
$offer_schema = [
    '@type' => 'Offer',
    'url' => $canonical_url,
    'priceCurrency' => 'RWF',
    'price' => $seo_display_price > 0 ? $seo_display_price : (float)$p['price'],
    'availability' => $p['stock'] > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    'itemCondition' => 'https://schema.org/NewCondition'
];
if (is_discount_active($p) && !empty($p['discount_expiry']) && $p['discount_expiry'] !== '0000-00-00 00:00:00') {
    $exp_ts = strtotime($p['discount_expiry']);
    if ($exp_ts !== false) {
        $offer_schema['priceValidUntil'] = date('Y-m-d', $exp_ts);
    }
}
$product_schema = [
    '@context' => 'https://schema.org/',
    '@type' => 'Product',
    'name' => $p['name'],
    'image' => !empty($schema_images) ? $schema_images : [$og_image],
    'description' => $seo_raw_desc,
    'sku' => !empty($p['sku']) ? $p['sku'] : ('ZORA-' . $id),
    'brand' => ['@type' => 'Brand', 'name' => !empty($p['brand']) ? $p['brand'] : 'Zora Shop'],
    'offers' => $offer_schema
];
if (!empty($p['cat_name'])) {
    $product_schema['category'] = $p['cat_name'];
}
if ($review_count > 0) {
    $product_schema['aggregateRating'] = [
        '@type' => 'AggregateRating',
        'ratingValue' => round($rating, 1),
        'reviewCount' => $review_count,
        'bestRating' => 5,
        'worstRating' => 1
    ];
}
if (!empty($schema_reviews)) {
    $product_schema['review'] = $schema_reviews;
}
?>
<script type="application/ld+json"><?= json_encode($product_schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?></script>
<?php
// Load Trust & Delivery Badges settings
$trust_query = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'trust_badge_%'");
$trust_settings = [];
if ($trust_query) {
    while ($t_row = mysqli_fetch_assoc($trust_query)) {
        $trust_settings[$t_row['setting_key']] = $t_row['setting_value'];
    }
}
$current_lang = $_SESSION['lang'] ?? 'en';
if (!function_exists('get_trust_badge_val')) {
function get_trust_badge_val($key, $default = '', $rw_default = '') {
    global $trust_settings, $current_lang;
    if ($current_lang === 'rw') {
        $rw_key = $key . '_rw';
        if (!empty($trust_settings[$rw_key])) {
            return htmlspecialchars($trust_settings[$rw_key]);
        }
        if (!empty($rw_default)) {
            return htmlspecialchars($rw_default);
        }
    }
    return !empty($trust_settings[$key]) ? htmlspecialchars($trust_settings[$key]) : $default;
}
}

if (!function_exists('parse_sizes_json')) {
function parse_sizes_json($sizes_string) {
    if (empty($sizes_string)) return [];
    $sizes_string = html_entity_decode($sizes_string);
    $decoded = json_decode($sizes_string, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        $decoded = json_decode(stripslashes($sizes_string), true);
    }
    $sizes = [];
    if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
        foreach($decoded as $item) {
            if (is_array($item) && isset($item['value'])) {
                $sizes[] = $item['value'];
            } else {
                $sizes[] = $item;
            }
        }
    } else {
        $sizes = array_filter(array_map('trim', explode(',', $sizes_string)));
    }
    return $sizes;
}
}

$base_name = $p['name'];
$base_price = (float)$p['price'];
$base_price_was_missing = $base_price <= 0;
$base_discount = is_discount_active($p) ? (float)$p['discount_price'] : 0;
$base_display_price = $base_discount > 0 ? $base_discount : $base_price;
$base_stock = (isset($p['base_stock']) && $p['base_stock'] !== null) ? (int)$p['base_stock'] : (int)$p['stock'];
$base_image = !empty($p['image']) ? $p['image'] : '';

$parsed_sizes = parse_sizes_json($p['sizes'] ?? '');

$parsed_colors = [];
if (!empty($p['colors'])) {
    $decoded = json_decode($p['colors'], true);
    if (is_array($decoded)) {
        foreach($decoded as $item) $parsed_colors[] = $item['value'];
    } else {
        $parsed_colors = array_filter(array_map('trim', explode(',', $p['colors'])));
    }
}

// Fetch images, gallery photos, and variations
$images_query = mysqli_query($conn, "SELECT id, variant_name, color_name, image_path, sizes, price, stock, is_gallery FROM product_images WHERE product_id = $id ORDER BY id ASC");

$gallery_images = [];
$variations = [];

if ($images_query) {
    while ($img_row = mysqli_fetch_assoc($images_query)) {
        $cName = trim($img_row['color_name'] ?? '');
        $is_gal = ((int)($img_row['is_gallery'] ?? 0) === 1) || (strtolower($cName) === 'gallery');

        // Parse variation sizes if defined
        $v_sizes = [];
        if (!empty($img_row['sizes'])) {
            $v_sizes = parse_sizes_json($img_row['sizes']);
        }
        $img_row['parsed_sizes'] = $v_sizes;

        if ($is_gal) {
            $gallery_images[] = $img_row;
        } else {
            $variations[] = $img_row;
        }
    }
}

if ($base_display_price <= 0 || $base_stock <= 0) {
    foreach ($variations as $variation) {
        if ($base_display_price <= 0 && isset($variation['price']) && (float)$variation['price'] > 0) {
            $base_price = (float)$variation['price'];
            $base_display_price = $base_price;
        }
        if ($base_stock <= 0 && isset($variation['stock']) && (int)$variation['stock'] > 0) {
            $base_stock = (int)$variation['stock'];
        }
        if ($base_display_price > 0 && $base_stock > 0) {
            break;
        }
    }
}

// Pre-process variations (is_gallery = 0)
$parsed_variations = [];
foreach ($variations as $v_idx => $v) {
    $v_variant_title = trim($v['variant_name'] ?? '');
    $v_color = trim($v['color_name'] ?? '');

    if (!empty($v_variant_title)) {
        $v_name = $v_variant_title;
        $v_display_name = $v_variant_title;
    } elseif (!empty($v_color)) {
        $v_name = $v_color;
        $v_display_name = $v_color;
    } else {
        $v_name = $base_name;
        $v_display_name = $base_name;
    }

    $v_price = (!empty($v['price']) && (float)$v['price'] > 0) ? (float)$v['price'] : $base_display_price;
    $v_stock = ($v['stock'] !== null && $v['stock'] !== '') ? (int)$v['stock'] : $base_stock;
    $v_img = !empty($v['image_path']) ? $v['image_path'] : $base_image;

    // Determine Size from variation sizes or inventory
    $v_size_text = '';
    $v_parsed_sizes = [];
    if (!empty($v['sizes'])) {
        $v_parsed_sizes = parse_sizes_json($v['sizes']);
        if (!empty($v_parsed_sizes)) {
            $v_size_text = implode(', ', $v_parsed_sizes);
        } else {
            $v_size_text = trim($v['sizes']);
            $v_parsed_sizes = [$v_size_text];
        }
    }

    if (empty($v_size_text) && !empty($v_color)) {
        $cEsc = mysqli_real_escape_string($conn, $v_color);
        $inv_res = mysqli_query($conn, "SELECT size_name FROM product_inventory WHERE product_id = $id AND color_name = '$cEsc' AND size_name != ''");
        if ($inv_res && mysqli_num_rows($inv_res) > 0) {
            $inv_s_list = [];
            while ($inv_r = mysqli_fetch_assoc($inv_res)) {
                $inv_s_list[] = $inv_r['size_name'];
            }
            if (!empty($inv_s_list)) {
                $v_parsed_sizes = $inv_s_list;
                $v_size_text = implode(', ', $inv_s_list);
            }
        }
    }

    // Check if color_name was formatted like "Color - Size" or "Color / Size" (e.g. "Red - 42")
    if (empty($v_size_text) && (strpos($v_color, ' - ') !== false || strpos($v_color, ' / ') !== false)) {
        $sep = (strpos($v_color, ' - ') !== false) ? ' - ' : ' / ';
        $parts = explode($sep, $v_color, 2);
        $v_color = trim($parts[0]);
        $v_size_text = trim($parts[1]);
        $v_parsed_sizes = [$v_size_text];
    }

    // Clean color (if 'gallery', treat as empty)
    if (strtolower($v_color) === 'gallery') $v_color = '';

    // Check if color or size exists
    $v_has_color = (!empty($v_color) && strtolower($v_color) !== 'gallery');
    $v_has_size = !empty($v_size_text);
    
    // Label showing ONLY Color and/or Size
    if ($v_has_color && $v_has_size) {
        $v_option_label = $v_color . ' / ' . $v_size_text;
    } elseif ($v_has_color) {
        $v_option_label = $v_color;
    } elseif ($v_has_size) {
        $v_option_label = $v_size_text;
    } else {
        $v_option_label = ''; // Neither color nor size
    }

    $parsed_variations[$v_idx] = [
        'raw' => $v,
        'name' => $v_name,
        'display_name' => $v_option_label,
        'option_name' => $v_option_label,
        'has_color_or_size' => ($v_has_color || $v_has_size),
        'variant_title' => $v_variant_title,
        'color' => $v_color,
        'color_name' => $v_color,
        'size_text' => $v_size_text,
        'parsed_sizes' => $v_parsed_sizes,
        'price' => $v_price,
        'stock' => $v_stock,
        'img' => $v_img
    ];
}

// Build unified slides array
$slides = [];
$seen_images = [];
$valid_option_slides = [];

// Collect base product's colors and sizes from products table AND any variation row sharing the base image
$base_colors = $parsed_colors;
$base_sizes = $parsed_sizes;

foreach ($parsed_variations as $pv) {
    $v_img = !empty($pv['img']) ? $pv['img'] : $base_image;
    if ($v_img === $base_image || empty($pv['img'])) {
        if (!empty($pv['color']) && strtolower($pv['color']) !== 'gallery' && !in_array($pv['color'], $base_colors)) {
            $base_colors[] = $pv['color'];
        }
        if (!empty($pv['parsed_sizes']) && is_array($pv['parsed_sizes'])) {
            foreach ($pv['parsed_sizes'] as $sz) {
                if (!empty($sz) && !in_array($sz, $base_sizes)) {
                    $base_sizes[] = $sz;
                }
            }
        } elseif (!empty($pv['size_text'])) {
            $parts = array_filter(array_map('trim', explode(',', $pv['size_text'])));
            foreach ($parts as $sz) {
                if (!empty($sz) && !in_array($sz, $base_sizes)) {
                    $base_sizes[] = $sz;
                }
            }
        }
    }
}
$base_colors = array_values(array_unique($base_colors));
$base_sizes = array_values(array_unique($base_sizes));

// 1. Base product slide (first) - Include base product's colors/sizes if it has them, else empty
if (!empty($base_image)) {
    $slides[] = [
        'global_index' => 0,
        'slide_type' => 'base',
        'is_variation' => false,
        'image' => $base_image,
        'image_url' => product_image_url($base_image),
        'name' => $base_name,
        'display_name' => $base_name,
        'option_name' => '',
        'variant_name' => '',
        'price' => $base_display_price,
        'price_formatted' => number_format($base_display_price, 0) . ' RWF',
        'has_discount' => ($base_discount > 0),
        'discount_price_formatted' => ($base_discount > 0) ? number_format($base_discount, 0) . ' RWF' : '',
        'regular_price_formatted' => number_format($base_price, 0) . ' RWF',
        'stock' => $base_stock,
        'color' => !empty($base_colors) ? $base_colors[0] : '',
        'color_name' => !empty($base_colors) ? $base_colors[0] : '',
        'size_text' => !empty($base_sizes) ? implode(', ', $base_sizes) : '',
        'variation_index' => -1,
        'colors' => $base_colors,
        'sizes' => $base_sizes
    ];
    $seen_images[$base_image] = 0;
}

// 2. Variations (all product variations retain unique name, price, stock, and attributes even if sharing base image)
foreach ($parsed_variations as $pv_idx => $pv) {
    $v_img = !empty($pv['img']) ? $pv['img'] : $base_image;
    $v_var_title = !empty($pv['variant_title']) ? $pv['variant_title'] : (!empty($pv['name']) && $pv['name'] !== $base_name ? $pv['name'] : (!empty($pv['option_name']) ? $pv['option_name'] : ''));
    $v_c_final = !empty($pv['color']) ? $pv['color'] : '';
    $is_valid_option = $pv['has_color_or_size'] || (!empty($v_var_title) && $v_var_title !== $base_name);
    
    // Check if this variation has a distinct, new image (avoid duplicating base image in slides/thumbnails)
    $has_distinct_image = (!empty($pv['img']) && $pv['img'] !== $base_image && !isset($seen_images[$pv['img']]));
    
    if ($has_distinct_image) {
        $slide_idx = count($slides);
        $v_slide_sizes = !empty($pv['parsed_sizes']) ? $pv['parsed_sizes'] : (!empty($pv['size_text']) ? array_filter(array_map('trim', explode(',', $pv['size_text']))) : []);
        $v_slide_colors = !empty($v_c_final) ? [$v_c_final] : [];
        $slides[] = [
            'global_index' => $slide_idx,
            'slide_type' => 'variation',
            'is_variation' => true,
            'image' => $pv['img'],
            'name' => !empty($v_var_title) ? $v_var_title : $base_name,
            'display_name' => !empty($v_var_title) ? $v_var_title : (!empty($pv['option_name']) ? $pv['option_name'] : $base_name),
            'option_name' => !empty($pv['option_name']) ? $pv['option_name'] : $v_var_title,
            'variant_name' => $v_var_title,
            'color' => $v_c_final,
            'color_name' => $v_c_final,
            'size_text' => !empty($v_slide_sizes) ? implode(', ', $v_slide_sizes) : '',
            'price' => $pv['price'],
            'price_formatted' => number_format($pv['price'], 0) . ' RWF',
            'has_discount' => false,
            'discount_price_formatted' => '',
            'regular_price_formatted' => number_format($pv['price'], 0) . ' RWF',
            'stock' => $pv['stock'],
            'variation_index' => $pv_idx,
            'colors' => $v_slide_colors,
            'sizes' => $v_slide_sizes
        ];
        $seen_images[$pv['img']] = $slide_idx;
    } else {
        // Variation without custom photo has NO slide of its own so non-variation picture is not treated as that variation
        $slide_idx = -1;
    }
    
    // Track valid options for swatch cards
    if ($is_valid_option) {
        $valid_option_slides[] = [
            'variation_index' => $pv_idx,
            'global_index' => $has_distinct_image ? $slide_idx : -1,
            'has_image' => $has_distinct_image,
            'display_name' => !empty($pv['option_name']) ? $pv['option_name'] : $v_var_title,
            'variant_name' => $v_var_title,
            'color' => $pv['color'],
            'size_text' => $pv['size_text'],
            'image' => !empty($pv['img']) ? $pv['img'] : '',
            'price' => $pv['price'],
            'price_formatted' => number_format($pv['price'], 0) . ' RWF',
            'stock' => $pv['stock'],
            'sizes' => !empty($pv['parsed_sizes']) ? $pv['parsed_sizes'] : (!empty($pv['size_text']) ? array_filter(array_map('trim', explode(',', $pv['size_text']))) : [])
        ];
    }
}

// 3. Additional gallery photos (is_gallery = 1: extra primary images OR extra variation photos)
foreach ($gallery_images as $gi) {
    if (empty($gi['image_path'])) continue;
    if (isset($seen_images[$gi['image_path']])) continue;

    $gi_price = (!empty($gi['price']) && (float)$gi['price'] > 0) ? (float)$gi['price'] : $base_display_price;
    $gi_v_name = !empty($gi['variant_name']) ? trim($gi['variant_name']) : '';
    $gi_c_name = (!empty($gi['color_name']) && strtolower(trim($gi['color_name'])) !== 'gallery') ? trim($gi['color_name']) : '';
    $gi_size = !empty($gi['sizes']) ? trim($gi['sizes']) : '';
    
    // Match all variation attributes present on the image to avoid using another
    // variation's price when different variations share a title or color.
    $matched_v_idx = -1;
    $matched_opt_name = '';
    $matched_var_title = '';
    if (!empty($gi_v_name) || !empty($gi_c_name)) {
        $gi_sizes = $gi_size !== '' ? array_map('strtolower', array_map('trim', parse_sizes_json($gi_size))) : [];
        sort($gi_sizes);
        foreach ($valid_option_slides as $vo) {
            $name_match = $gi_v_name === '' || (!empty($vo['variant_name']) && strcasecmp($vo['variant_name'], $gi_v_name) === 0);
            $color_match = $gi_c_name === '' || (
                (!empty($vo['color']) && strcasecmp($vo['color'], $gi_c_name) === 0) ||
                (empty($vo['color']) && !empty($vo['variant_name']) && strcasecmp($vo['variant_name'], $gi_c_name) === 0)
            );
            $variation_sizes = array_map('strtolower', array_map('trim', $vo['sizes'] ?? []));
            sort($variation_sizes);
            $sizes_match = empty($gi_sizes) || $variation_sizes === $gi_sizes;
            if ($name_match && $color_match && $sizes_match) {
                $matched_v_idx = $vo['variation_index'];
                $gi_price = $vo['price'];
                $gi_stock = $vo['stock']; // Inherit variation's real stock
                $matched_opt_name = $vo['display_name'];
                $matched_var_title = $vo['variant_name'];
                if (empty($gi_c_name) && !empty($vo['color'])) $gi_c_name = $vo['color'];
                if (empty($gi_size)) $gi_size = $vo['size_text'];
                break;
            }
        }
    }

    $is_gi_var = ($matched_v_idx !== -1);
    if (!$is_gi_var) {
        $gi_stock = ($gi['stock'] !== null && $gi['stock'] !== '' && (int)$gi['stock'] > 0) ? (int)$gi['stock'] : $base_stock;
    } else if (!isset($gi_stock)) {
        $gi_stock = ($gi['stock'] !== null && $gi['stock'] !== '') ? (int)$gi['stock'] : $base_stock;
    }

    $slide_idx = count($slides);
    $gi_slide_colors = ($is_gi_var && !empty($gi_c_name)) ? [$gi_c_name] : (!$is_gi_var ? $parsed_colors : []);
    $gi_slide_sizes = [];
    if (!empty($gi_size)) {
        $gi_slide_sizes = parse_sizes_json($gi_size);
    } elseif ($is_gi_var && $matched_v_idx !== -1 && !empty($valid_option_slides[$matched_v_idx]['sizes'])) {
        $gi_slide_sizes = $valid_option_slides[$matched_v_idx]['sizes'];
    } elseif (!$is_gi_var) {
        $gi_slide_sizes = $parsed_sizes;
    }

    $slides[] = [
        'global_index' => $slide_idx,
        'slide_type' => $is_gi_var ? 'variation' : 'gallery',
        'is_variation' => $is_gi_var,
        'image' => $gi['image_path'],
        'image_url' => product_image_url($gi['image_path']),
        'name' => $is_gi_var && !empty($matched_var_title) ? $matched_var_title : $base_name,
        'display_name' => $is_gi_var && !empty($matched_var_title) ? $matched_var_title : $base_name,
        'option_name' => $is_gi_var ? $matched_opt_name : '',
        'variant_name' => $is_gi_var ? $matched_var_title : '',
        'color' => $is_gi_var ? $gi_c_name : (!empty($parsed_colors) ? $parsed_colors[0] : ''),
        'color_name' => $is_gi_var ? $gi_c_name : (!empty($parsed_colors) ? $parsed_colors[0] : ''),
        'size_text' => !empty($gi_slide_sizes) ? implode(', ', $gi_slide_sizes) : '',
        'price' => $gi_price,
        'price_formatted' => number_format($gi_price, 0) . ' RWF',
        'has_discount' => ($gi_price == $base_display_price && $base_discount > 0),
        'discount_price_formatted' => ($base_discount > 0) ? number_format($base_discount, 0) . ' RWF' : '',
        'regular_price_formatted' => number_format($base_price, 0) . ' RWF',
        'stock' => $gi_stock,
        'variation_index' => $matched_v_idx,
        'colors' => $gi_slide_colors,
        'sizes' => $gi_slide_sizes
    ];
    $seen_images[$gi['image_path']] = $slide_idx;
}

// If completely empty
if (empty($slides)) {
    $slides[] = [
        'global_index' => 0,
        'slide_type' => 'base',
        'is_variation' => false,
        'image' => '',
        'name' => $base_name,
        'display_name' => $base_name,
        'option_name' => '',
        'price' => $base_display_price,
        'price_formatted' => number_format($base_display_price, 0) . ' RWF',
        'has_discount' => ($base_discount > 0),
        'discount_price_formatted' => ($base_discount > 0) ? number_format($base_discount, 0) . ' RWF' : '',
        'regular_price_formatted' => number_format($base_price, 0) . ' RWF',
        'stock' => $base_stock,
        'color' => !empty($base_colors) ? $base_colors[0] : '',
        'color_name' => !empty($base_colors) ? $base_colors[0] : '',
        'size_text' => !empty($base_sizes) ? implode(', ', $base_sizes) : '',
        'variation_index' => -1,
        'colors' => $base_colors,
        'sizes' => $base_sizes
    ];
}

// Collect distinct Colors (words only, NO image)
$available_colors = [];
$color_map = [];

// 1. From valid options variations (real colors only, mapped to global_index)
foreach ($valid_option_slides as $vo) {
    $c = trim($vo['color'] ?? '');
    if (!empty($c) && strtolower($c) !== 'gallery' && strtolower($c) !== 'default' && strtolower($c) !== 'base') {
        $key = strtolower($c);
        if (!isset($color_map[$key])) {
            $color_map[$key] = [
                'name' => $c,
                'slide_index' => $vo['global_index'],
                'price' => $vo['price'],
                'stock' => $vo['stock']
            ];
        }
    }
}

// 2. From slides that are variations (real colors only, strictly variation pictures)
foreach ($slides as $sIdx => $sl) {
    if (empty($sl['is_variation']) || ($sl['slide_type'] ?? '') !== 'variation') continue;
    $c = trim($sl['color'] ?? '');
    if (!empty($c) && strtolower($c) !== 'gallery' && strtolower($c) !== 'default' && strtolower($c) !== 'base') {
        $key = strtolower($c);
        if (!isset($color_map[$key])) {
            $color_map[$key] = [
                'name' => $c,
                'slide_index' => $sIdx,
                'price' => $sl['price'],
                'stock' => $sl['stock']
            ];
        }
    }
}

// 2. From $parsed_colors
foreach ($parsed_colors as $c) {
    $c = trim($c);
    if (!empty($c) && strtolower($c) !== 'gallery' && strtolower($c) !== 'default' && strtolower($c) !== 'base') {
        $key = strtolower($c);
        if (!isset($color_map[$key])) {
            $sMatch = -1;
            foreach ($slides as $sIdx => $sl) {
                if (empty($sl['is_variation']) || ($sl['slide_type'] ?? '') !== 'variation') continue;
                if (strtolower($sl['color'] ?? '') === $key) {
                    $sMatch = $sIdx;
                    break;
                }
            }
            $color_map[$key] = [
                'name' => $c,
                'slide_index' => $sMatch,
                'price' => $base_display_price,
                'stock' => $base_stock
            ];
        }
    }
}

// 3. From product_inventory table (only if real color, not a model variant title)
$inv_res = mysqli_query($conn, "SELECT color_name, size_name, price, stock FROM product_inventory WHERE product_id = $id");
$product_inventory_data = [];
if ($inv_res) {
    while ($inv = mysqli_fetch_assoc($inv_res)) {
        $product_inventory_data[] = $inv;
        $inv_c = trim($inv['color_name'] ?? '');
        $is_model = false;
        $color_part = $inv_c;

        if (strpos($inv_c, ' - ') !== false) {
            $parts = explode(' - ', $inv_c, 2);
            $model_part = trim($parts[0]);
            $color_part = trim($parts[1]);
            $is_model = true;
        } else {
            foreach ($parsed_variations as $pv_check) {
                $vt = trim($pv_check['variant_title'] ?? '');
                if (!empty($vt) && strcasecmp($vt, $inv_c) === 0) {
                    $is_model = true;
                    break;
                }
            }
            if (strcasecmp($color_part, $base_name) === 0 || strcasecmp($color_part, 'default') === 0) {
                $is_model = true;
            }
        }

        // If it had a valid color part (e.g. 'Black'), register that pure color into color_map
        if (!empty($color_part) && strtolower($color_part) !== 'gallery' && strtolower($color_part) !== 'default' && strtolower($color_part) !== 'base' && !$is_model) {
            $key = strtolower($color_part);
            if (!isset($color_map[$key])) {
                $sMatch = -1;
                foreach ($slides as $sIdx => $sl) {
                    if (empty($sl['is_variation']) || ($sl['slide_type'] ?? '') !== 'variation') continue;
                    if (strtolower($sl['color'] ?? '') === $key) {
                        $sMatch = $sIdx;
                        break;
                    }
                }
                $color_map[$key] = [
                    'name' => $color_part,
                    'slide_index' => $sMatch,
                    'price' => (!empty($inv['price']) && (float)$inv['price'] > 0) ? (float)$inv['price'] : $base_display_price,
                    'stock' => (int)$inv['stock']
                ];
            }
        }
    }
}

$available_colors = array_values($color_map);

// Collect distinct Sizes (words/numbers only)
$available_sizes = [];
$seen_sizes = [];

// 1. From $parsed_sizes
foreach ($parsed_sizes as $sz) {
    $sName = is_array($sz) ? ($sz['size'] ?? '') : trim($sz);
    if (!empty($sName) && !in_array(strtolower($sName), $seen_sizes)) {
        $seen_sizes[] = strtolower($sName);
        $available_sizes[] = ['name' => $sName];
    }
}

// 2. From variations sizes
foreach ($parsed_variations as $pv) {
    if (!empty($pv['parsed_sizes']) && is_array($pv['parsed_sizes'])) {
        foreach ($pv['parsed_sizes'] as $sz) {
            $sName = trim($sz);
            if (!empty($sName) && !in_array(strtolower($sName), $seen_sizes)) {
                $seen_sizes[] = strtolower($sName);
                $available_sizes[] = ['name' => $sName];
            }
        }
    }
    if (!empty($pv['size_text'])) {
        $parts = array_filter(array_map('trim', explode(',', $pv['size_text'])));
        foreach ($parts as $sName) {
            if (!empty($sName) && !in_array(strtolower($sName), $seen_sizes)) {
                $seen_sizes[] = strtolower($sName);
                $available_sizes[] = ['name' => $sName];
            }
        }
    }
}

// 3. From product_inventory size_name
foreach ($product_inventory_data as $inv) {
    $sName = trim($inv['size_name'] ?? '');
    if (!empty($sName) && !in_array(strtolower($sName), $seen_sizes)) {
        $seen_sizes[] = strtolower($sName);
        $available_sizes[] = ['name' => $sName];
    }
}

// Map each size to matching slide index for instant product switching
foreach ($available_sizes as &$sItem) {
    $sKey = strtolower($sItem['name']);
    $sMatch = -1;
    // Check valid_option_slides first
    foreach ($valid_option_slides as $vo) {
        if (!empty($vo['sizes']) && is_array($vo['sizes'])) {
            foreach ($vo['sizes'] as $sz) {
                $szStr = is_array($sz) ? ($sz['size'] ?? '') : trim($sz);
                if (strtolower($szStr) === $sKey) {
                    $sMatch = $vo['global_index'];
                    break 2;
                }
            }
        }
        if (!empty($vo['size_text'])) {
            $parts = array_filter(array_map('trim', explode(',', $vo['size_text'])));
            foreach ($parts as $pSz) {
                if (strtolower($pSz) === $sKey) {
                    $sMatch = $vo['global_index'];
                    break 2;
                }
            }
        }
        if (!empty($vo['variant_name']) && strtolower($vo['variant_name']) === $sKey) {
            $sMatch = $vo['global_index'];
            break;
        }
    }
    if ($sMatch === -1) {
        foreach ($slides as $sIdx => $sl) {
            if (empty($sl['is_variation'])) continue;
            if (!empty($sl['sizes']) && is_array($sl['sizes'])) {
                foreach ($sl['sizes'] as $sz) {
                    $szStr = is_array($sz) ? ($sz['size'] ?? '') : trim($sz);
                    if (strtolower($szStr) === $sKey) {
                        $sMatch = $sIdx;
                        break 2;
                    }
                }
            }
            if (!empty($sl['size_text'])) {
                $parts = array_filter(array_map('trim', explode(',', $sl['size_text'])));
                foreach ($parts as $pSz) {
                    if (strtolower($pSz) === $sKey) {
                        $sMatch = $sIdx;
                        break 2;
                    }
                }
            }
            if (!empty($sl['variant_name']) && strtolower($sl['variant_name']) === $sKey) {
                $sMatch = $sIdx;
                break;
            }
        }
    }
    if ($sMatch === -1) {
        foreach ($product_inventory_data as $inv) {
            if (strtolower(trim($inv['size_name'] ?? '')) === $sKey && !empty($inv['color_name'])) {
                $invColorKey = strtolower(trim($inv['color_name']));
                foreach ($valid_option_slides as $vo) {
                    if (strtolower(trim($vo['color'] ?? '')) === $invColorKey) {
                        $sMatch = $vo['global_index'];
                        break 2;
                    }
                }
                if ($sMatch === -1) {
                    foreach ($slides as $sIdx => $sl) {
                        if (empty($sl['is_variation'])) continue;
                        if (strtolower(trim($sl['color'] ?? '')) === $invColorKey) {
                            $sMatch = $sIdx;
                            break 2;
                        }
                    }
                }
            }
        }
    }
    $sItem['slide_index'] = ($sMatch !== -1) ? $sMatch : 0;
}
unset($sItem);

// Collect Option variations (where variant_name is unique and meaningful)
$available_models = [];
$seen_models = [];
$has_distinct_variant_names = false;

// Check valid_option_slides first (covers all variations even if sharing base image)
foreach ($valid_option_slides as $vo) {
    $vTitle = trim($vo['variant_name'] ?? '');
    if (!empty($vTitle) && strcasecmp($vTitle, $base_name) !== 0 && strcasecmp($vTitle, $vo['color'] ?? '') !== 0) {
        $has_distinct_variant_names = true;
        break;
    }
}
if (!$has_distinct_variant_names) {
    foreach ($slides as $sl) {
        if (empty($sl['is_variation'])) continue;
        $vTitle = trim($sl['variant_name'] ?? '');
        if (!empty($vTitle) && strcasecmp($vTitle, $base_name) !== 0 && strcasecmp($vTitle, $sl['color'] ?? '') !== 0) {
            $has_distinct_variant_names = true;
            break;
        }
    }
}

if ($has_distinct_variant_names) {
    // Add base product option as first pill
    $available_models[] = [
        'name' => $base_name,
        'price' => $base_display_price,
        'price_formatted' => number_format($base_display_price, 0) . ' RWF',
        'stock' => $base_stock,
        'slide_index' => 0,
        'color' => '',
        'size' => ''
    ];
    $seen_models[] = strtolower($base_name);

    foreach ($valid_option_slides as $vo) {
        $vTitle = trim($vo['variant_name'] ?? '');
        if (!empty($vTitle) && strcasecmp($vTitle, $vo['color'] ?? '') !== 0) {
            $key = strtolower($vTitle);
            if (!in_array($key, $seen_models)) {
                $seen_models[] = $key;
                $available_models[] = [
                    'name' => $vTitle,
                    'price' => $vo['price'],
                    'price_formatted' => $vo['price_formatted'],
                    'stock' => $vo['stock'],
                    'slide_index' => (int)($vo['global_index'] ?? -1),
                    'color' => $vo['color'] ?? '',
                    'size' => $vo['size_text'] ?? ''
                ];
            }
        }
    }
}


$wishlist_product_ids = [];
if (isset($_SESSION['user_id'])) {
    $uid = $_SESSION['user_id'];
    $w_res = mysqli_query($conn, "SELECT product_id FROM wishlist WHERE user_id = $uid");
    while ($w_row = mysqli_fetch_assoc($w_res)) {
        $wishlist_product_ids[] = $w_row['product_id'];
    }
}

if (!function_exists('render_product_card')) {
function render_product_card($p) {
    global $wishlist_product_ids, $store_order_status, $store_order_message;
    $is_fav = in_array($p['id'], $wishlist_product_ids ?? []);
    $fav_active = $is_fav ? 'active' : '';
    $btn_disabled = ($p['stock'] <= 0 || $store_order_status === 'disable') ? 'disabled' : '';
    $btn_text = ($store_order_status === 'disable') ? htmlspecialchars($store_order_message) : __('add_to_cart');
    ?>
    <div class="col-6 col-sm-6 col-md-4 col-lg-3">
        <div class="product-card h-100">
            <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="text-decoration-none">
            <div class="product-image">
              <?php 
              $p_img_src = product_image_url($p['image'] ?? '');
              if (!empty($p_img_src)): ?>
                  <img src="<?= htmlspecialchars($p_img_src) ?>" alt="<?= htmlspecialchars($p['name']) ?>" loading="lazy" decoding="async" width="300" height="300">
              <?php else: ?>
                  <i class="fas fa-box text-muted"></i>
              <?php endif; ?>
              <?php if($p['stock'] <= 0): ?>
                  <div class="product-badge sale bg-danger text-white"><?= __('out_of_stock') ?></div>
              <?php endif; ?>
              <?php if(isset($p['is_new']) && $p['is_new']): ?>
                  <div class="product-badge bg-success text-white" style="left:auto;right:12px;">NEW</div>
              <?php endif; ?>
              <div class="product-wishlist <?= $fav_active ?>" onclick="toggleWishlist('<?= encode_id((int) $p['id']) ?>', this); event.preventDefault(); event.stopPropagation();"><i class="fas fa-heart"></i></div>
            </div>
        </a>
        <div class="product-body">
          <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="text-decoration-none"><div class="product-name notranslate"><?= htmlspecialchars($p['name']) ?></div></a>

          <?php if (is_discount_active($p)): ?>
              <div class="product-price"<?= !empty($p['discount_expiry']) && $p['discount_expiry'] !== '0000-00-00 00:00:00' ? ' data-discount-expiry-ms="' . (strtotime($p['discount_expiry']) * 1000) . '" data-regular-price-html="' . htmlspecialchars(number_format($p['price'], 0) . ' RWF', ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
                  <span class="text-danger fw-bold"><?= number_format($p['discount_price'], 0) ?> RWF</span>
                  <del class="product-price-old"><?= number_format($p['price'], 0) ?> RWF</del>
              </div>
          <?php else: ?>
              <div class="product-price"><?= number_format($p['price'], 0) ?> RWF</div>
          <?php endif; ?>
          <?php if ($btn_disabled): ?>
              <button class="btn-add-cart" disabled><i class="fas fa-shopping-cart me-1"></i><?= $btn_text ?></button>
          <?php else: ?>
              <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="btn-add-cart text-decoration-none"><i class="fas fa-shopping-cart me-1"></i><?= $btn_text ?></a>
          <?php endif; ?>
        </div>
      </div>
    </div>
    <?php
}
}
?>

<div class="container py-5">
  <nav style="font-size:0.8rem;color:var(--text3);margin-bottom:1.5rem">
    <a href="./" class="text-decoration-none text-muted-custom"><?= __('home') ?></a> <span class="mx-2">/</span>
    <a href="shop.php" class="text-decoration-none text-muted-custom"><?= __('shop') ?></a> <span class="mx-2">/</span>
    <span class="gold notranslate"><?= htmlspecialchars($p['name']) ?></span>
  </nav>

  <div class="row g-4">
    <div class="col-md-6">
      <div class="product-detail-img" id="productDetailImgContainer" style="aspect-ratio: 1 / 1 !important; width: 100%; max-width: 440px; max-height: 440px; margin: 0 auto; position: relative; border-radius: 16px; overflow: hidden; background: var(--bg3); border: 1px solid var(--border); box-shadow: 0 4px 20px rgba(0,0,0,0.05); user-select: none;">
        
        <!-- Slide Counter Badge (Top-Left) -->
        <div id="slideCounterBadge" class="slide-badge-counter" style="<?= count($slides) > 1 ? 'display:inline-flex;' : 'display:none;' ?>">
          <i class="fas fa-images me-1 opacity-75"></i> <span id="slideCounterCurrent">1</span> / <span><?= count($slides) ?></span>
        </div>

        <!-- Variation Badge (Top-Right): ONLY visible when the picture actually has that variation! -->
        <div id="slideVariationBadge" style="display:none; position:absolute; top:14px; right:14px; z-index:15; background:var(--accent); color:#fff; font-size:0.75rem; font-weight:600; padding:4px 12px; border-radius:20px; box-shadow:0 2px 8px rgba(0,0,0,0.25); pointer-events:none;"></div>

        <?php 
        $main_img_src = product_image_url($p['image'] ?? '');
        if (!empty($main_img_src)): ?>
            <img id="mainProductImage" src="<?= htmlspecialchars($main_img_src) ?>" alt="<?= htmlspecialchars($og_image_alt ?? $p['name'], ENT_QUOTES, 'UTF-8') ?>" fetchpriority="high" loading="eager" decoding="async" draggable="false" role="button" tabindex="0" aria-label="View product image fullscreen" style="width:100% !important; height:100% !important; aspect-ratio: 1 / 1 !important; object-fit:cover !important; padding:0 !important; margin:0 !important; display:block; transition: opacity 0.2s ease-in-out; cursor: zoom-in;">
        <?php else: ?>
            <i id="mainProductImageFallback" class="fas fa-box text-muted" style="font-size: 5rem;"></i>
        <?php endif; ?>

        <?php if (count($slides) > 1): ?>
        <!-- Interactive < > Navigation Arrows (For products with multiple images) -->
        <button type="button" id="prevImageBtn" class="img-nav-btn img-nav-prev" onclick="navigateImage(-1)" aria-label="Previous Image" title="Previous Image">
            <i class="fas fa-chevron-left"></i>
        </button>
        <button type="button" id="nextImageBtn" class="img-nav-btn img-nav-next" onclick="navigateImage(1)" aria-label="Next Image" title="Next Image">
            <i class="fas fa-chevron-right"></i>
        </button>
        <?php endif; ?>
      </div>
      
      <!-- Interactive Thumbnails Strip -->
      <div id="productThumbnails" class="gap-2 mt-3 overflow-auto pb-2" style="white-space: nowrap; max-width: 440px; margin: 0 auto; <?= count($slides) > 1 ? 'display:flex;' : 'display:none;' ?>">
        <?php 
        $rendered_thumb_images = [];
        foreach ($slides as $sSlide): 
            if (empty($sSlide['image'])) continue;
            if (isset($rendered_thumb_images[$sSlide['image']])) continue;
            $rendered_thumb_images[$sSlide['image']] = true;
            // CRITICAL: Do NOT show variation on the picture which does NOT have that variation!
            $thumb_label = (!empty($sSlide['is_variation']) && !empty($sSlide['variant_name'])) ? $sSlide['variant_name'] : $base_name;
            $thumb_src = !empty($sSlide['image_url']) ? $sSlide['image_url'] : product_image_url($sSlide['image']);
        ?>
            <div class="thumb-card-wrapper <?= $sSlide['global_index'] === 0 ? 'active' : '' ?>" 
                 data-slide-index="<?= $sSlide['global_index'] ?>"
                 data-is-variation="<?= !empty($sSlide['is_variation']) ? '1' : '0' ?>"
                 data-image-name="<?= htmlspecialchars($sSlide['image']) ?>"
                 onclick="applySlide(<?= $sSlide['global_index'] ?>)"
                 title="<?= htmlspecialchars($thumb_label) ?>">
                <img src="<?= htmlspecialchars($thumb_src) ?>" 
                     class="thumbnail-img"
                     loading="lazy"
                     decoding="async"
                     alt="<?= htmlspecialchars($thumb_label) ?>"
                     style="width:68px;height:68px;aspect-ratio:1/1;object-fit:cover;border-radius:8px;display:block;">
            </div>
        <?php endforeach; ?>
      </div>
      
      <style>
      .slide-badge-counter {
          position: absolute;
          top: 14px;
          left: 14px;
          background: rgba(0, 0, 0, 0.65);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          color: #fff;
          font-size: 0.76rem;
          font-weight: 600;
          padding: 4px 10px;
          border-radius: 20px;
          z-index: 15;
          pointer-events: none;
          box-shadow: 0 2px 8px rgba(0,0,0,0.2);
          border: 1px solid rgba(255,255,255,0.15);
      }
      .slide-price-pill {
          position: absolute;
          bottom: 14px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(15, 23, 42, 0.85);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: #fff;
          padding: 6px 14px;
          border-radius: 30px;
          z-index: 15;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.82rem;
          box-shadow: 0 4px 16px rgba(0,0,0,0.3);
          border: 1px solid rgba(255, 255, 255, 0.2);
          transition: all 0.25s ease;
          pointer-events: none;
          white-space: nowrap;
      }
      .slide-price-pill-amount {
          font-weight: 700;
          color: #ffc107;
          letter-spacing: 0.3px;
      }
      .slide-stock-divider {
          opacity: 0.5;
          font-size: 0.7rem;
      }
      .slide-stock-pill-badge {
          font-weight: 600;
          font-size: 0.78rem;
      }
      .thumbnail-img { 
          border: 2px solid transparent; 
          opacity: 0.75; 
          transition: all 0.25s ease; 
      }
    .thumb-card-wrapper {
        box-sizing: border-box; /* Fixes layout sizing calculation issues */
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.2s ease;
        border-radius: 10px;
        padding: 2px;
        border: 2px solid transparent;
        flex-shrink: 0;
        background: var(--bg3);
        
        /* 👇 FORCES THIS ELEMENT TO SNAP FLUSH TO THE LEFT START 👇 */
        scroll-snap-align: start;
    }

    .thumb-card-wrapper:hover {
        transform: translateY(-2px);
        border-color: rgba(1, 42, 94, 0.35);
    }

    .thumb-card-wrapper:hover .thumbnail-img {
        opacity: 1;
    }

    .thumb-card-wrapper.active {
        border-color: var(--accent);
        box-shadow: 0 0 0 1px var(--accent);
    }

    .thumb-card-wrapper.active .thumbnail-img {
        opacity: 1;
    }

      
      .img-nav-btn {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          color: #012a5e;
          border: 1px solid rgba(0,0,0,0.08);
          width: 44px;
          height: 44px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 4px 14px rgba(0,0,0,0.18);
          z-index: 20;
          font-size: 1.15rem;
      }
      .img-nav-btn:hover {
          background: var(--accent);
          color: white;
          transform: translateY(-50%) scale(1.1);
          box-shadow: 0 6px 20px rgba(0,0,0,0.25);
      }
      .img-nav-btn:active {
          transform: translateY(-50%) scale(0.95);
      }
      .img-nav-prev { left: 12px; }
      .img-nav-next { right: 12px; }

      .product-image-viewer {
          position: fixed;
          inset: 0;
          z-index: 20000;
          display: none;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.96);
      }
      .product-image-viewer.is-open {
          display: flex;
      }
      .product-image-viewer-image {
          display: block;
          max-width: 100vw;
          max-height: 100vh;
          width: auto;
          height: auto;
          object-fit: contain;
          user-select: none;
      }
      .product-image-viewer-close,
      .product-image-viewer-nav {
          position: absolute;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 0;
          border-radius: 50%;
          color: #fff;
          background: rgba(60, 60, 60, 0.8);
          cursor: pointer;
          transition: background 0.2s ease, transform 0.2s ease;
      }
      .product-image-viewer-close:hover,
      .product-image-viewer-nav:hover {
          background: rgba(90, 90, 90, 0.95);
          transform: scale(1.06);
      }
      .product-image-viewer-close {
          top: 16px;
          right: 16px;
          width: 44px;
          height: 44px;
          font-size: 1.2rem;
      }
      .product-image-viewer-nav {
          top: 50%;
          width: 44px;
          height: 44px;
          transform: translateY(-50%);
          font-size: 1.1rem;
      }
      .product-image-viewer-nav:hover {
          transform: translateY(-50%) scale(1.06);
      }
      .product-image-viewer-prev { left: 24px; }
      .product-image-viewer-next { right: 24px; }
      .product-image-viewer-counter {
          position: absolute;
          bottom: 16px;
          left: 50%;
          transform: translateX(-50%);
          padding: 6px 14px;
          border-radius: 20px;
          color: #fff;
          background: rgba(60, 60, 60, 0.72);
          font-size: 0.9rem;
          font-weight: 600;
      }
      @media (max-width: 600px) {
          .product-image-viewer-nav { width: 40px; height: 40px; }
          .product-image-viewer-prev { left: 12px; }
          .product-image-viewer-next { right: 12px; }
      }
      
      [data-theme="dark"] .img-nav-btn {
          background: rgba(30, 41, 59, 0.88);
          color: #f8fafc;
          border-color: rgba(255,255,255,0.12);
      }
      [data-theme="dark"] .img-nav-btn:hover {
          background: var(--accent);
          color: white;
      }
      @keyframes priceFlash {
          0% { transform: scale(1); }
          50% { transform: scale(1.06); filter: brightness(1.2); }
          100% { transform: scale(1); }
      }
      .price-flash-anim {
          animation: priceFlash 0.35s ease;
      }
      .option-highlight-pulse {
          animation: highlightPulse 1.2s ease-in-out;
          border-radius: 8px;
          padding: 6px;
      }
      @keyframes highlightPulse {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
          50% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0.2); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
      }
      </style>

    </div>
    <div class="col-md-6">
      <div class="product-category mb-2"><?= htmlspecialchars(category_label($p) ?: 'Uncategorized') ?></div>
      <h1 class="detail-title mb-2 notranslate" id="detailProductName"><?= htmlspecialchars($p['name']) ?></h1>
      <?php if (!empty($p['short_description'])): ?>
          <p class="text-muted mb-3" style="line-height:1.55;"><?= htmlspecialchars($p['short_description']) ?></p>
      <?php endif; ?>

      <div id="detailPriceContainer" class="detail-price mb-2">
        <?php if ($base_discount > 0): ?>
            <span class="text-danger fw-bold"><?= number_format($base_discount, 0) ?> RWF</span>
            <del class="text-muted ms-3" style="font-size: 1.2rem;"><?= number_format($base_price, 0) ?> RWF</del>
        <?php else: ?>
            <span class="fw-bold"><?= number_format($base_display_price, 0) ?> RWF</span>
        <?php endif; ?>
      </div>

      <?php if ($base_discount > 0 && !empty($p['discount_expiry']) && $p['discount_expiry'] !== '0000-00-00 00:00:00'): ?>
          <?php
            $expiry_ts = strtotime($p['discount_expiry']);
            if ($expiry_ts !== false && $expiry_ts > time()):
                $rem_sec = $expiry_ts - time();
                $rem_d = intdiv($rem_sec, 86400);
                $rem_h = intdiv($rem_sec % 86400, 3600);
                $rem_m = intdiv($rem_sec % 3600, 60);
                $rem_s = $rem_sec % 60;
                $parts = [];
                if ($rem_d > 0) $parts[] = $rem_d . 'd';
                if ($rem_h > 0 || $rem_d > 0) $parts[] = $rem_h . 'h';
                $parts[] = str_pad((string)$rem_m, 2, '0', STR_PAD_LEFT) . 'm';
                $parts[] = str_pad((string)$rem_s, 2, '0', STR_PAD_LEFT) . 's';
                $expiry_display = date('M d, Y \a\t H:i', $expiry_ts);
          ?>
          <div id="discountCountdownAlert" class="d-inline-flex flex-wrap align-items-center gap-2 py-1 px-2 mb-2" style="border-radius: 8px; font-size: 0.82rem; background: rgba(239, 68, 68, 0.08); color: #b91c1c; border: 1px solid rgba(239, 68, 68, 0.22);" data-expiry-ms="<?= $expiry_ts * 1000 ?>" data-regular-price="<?= (float)$base_price ?>" data-regular-price-formatted="<?= htmlspecialchars(number_format($base_price, 0) . ' RWF', ENT_QUOTES, 'UTF-8') ?>" data-product-code="<?= htmlspecialchars(encode_id((int)$p['id']), ENT_QUOTES, 'UTF-8') ?>">
              <span><i class="far fa-clock me-1"></i> Discount ends <strong><?= htmlspecialchars($expiry_display) ?></strong></span>
              <span class="fw-bold">(<span id="discountCountdownText"><?= implode(' ', $parts) ?></span> left)</span>
          </div>
          <script>
          (function() {
              const alertEl = document.getElementById('discountCountdownAlert');
              const textEl = document.getElementById('discountCountdownText');
              if (!alertEl || !textEl) return;

              const expiryMs = parseInt(alertEl.getAttribute('data-expiry-ms'), 10);
              const regularPrice = parseFloat(alertEl.getAttribute('data-regular-price')) || 0;
              const regularPriceFormatted = alertEl.getAttribute('data-regular-price-formatted') || '';
              const productCode = alertEl.getAttribute('data-product-code') || '';
              const serverInitMs = <?= time() * 1000 ?>;
              const clientInitMs = Date.now();

              function getNowMs() {
                  return serverInitMs + (Date.now() - clientInitMs);
              }

              function expireDetailDiscount() {
                  alertEl.remove();

                  if (typeof productSlides !== 'undefined' && Array.isArray(productSlides)) {
                      productSlides.forEach(function(s) {
                          if (s && s.has_discount) {
                              s.has_discount = false;
                              s.price = regularPrice;
                              s.price_formatted = regularPriceFormatted;
                              s.discount_price_formatted = '';
                          }
                      });
                  }

                  const activeSlide = (typeof productSlides !== 'undefined' && typeof currentSlideIndex !== 'undefined') ? productSlides[currentSlideIndex] : null;
                  const showingBaseOrGalleryDiscount = !activeSlide || !activeSlide.is_variation;

                  if (showingBaseOrGalleryDiscount) {
                      const priceContainer = document.getElementById('detailPriceContainer');
                      if (priceContainer) {
                          priceContainer.innerHTML = '<span class="fw-bold">' + regularPriceFormatted + '</span>';
                      }
                      const slidePillAmount = document.getElementById('slidePricePillAmount');
                      if (slidePillAmount) {
                          slidePillAmount.textContent = regularPriceFormatted;
                      }
                      const customPriceInput = document.getElementById('selectedCustomPriceInput');
                      if (customPriceInput && customPriceInput.value) {
                          customPriceInput.value = regularPrice > 0 ? regularPrice : '';
                      }
                  }

                  if (typeof window.zoraCleanupExpiredNotifications === 'function') {
                      window.zoraCleanupExpiredNotifications(productCode);
                  }

                  // Trigger server-side cleanup so DB removes discount & customer notification right away
                  fetch('api_products.php?offset=0&limit=1', { cache: 'no-store' }).catch(function() {});
              }

              function tick() {
                  const diffMs = expiryMs - getNowMs();
                  if (diffMs <= 0) {
                      clearInterval(timer);
                      expireDetailDiscount();
                      return;
                  }
                  const totalSec = Math.floor(diffMs / 1000);
                  const d = Math.floor(totalSec / 86400);
                  const h = Math.floor((totalSec % 86400) / 3600);
                  const m = Math.floor((totalSec % 3600) / 60);
                  const s = totalSec % 60;
                  const parts = [];
                  if (d > 0) parts.push(d + 'd');
                  if (h > 0 || d > 0) parts.push(h + 'h');
                  parts.push(String(m).padStart(2, '0') + 'm');
                  parts.push(String(s).padStart(2, '0') + 's');
                  textEl.textContent = parts.join(' ');
              }

              const timer = setInterval(tick, 1000);
              tick();
          })();
          </script>
          <?php endif; ?>
      <?php endif; ?>

      <?php
      $full = min(5, (int)floor($rating));
      $half = $full < 5 && ($rating - $full) >= 0.5;
      $empty = max(0, 5 - $full - ($half ? 1 : 0));
      ?>
      <div id="ratingSummary" class="d-flex align-items-center mb-3 text-warning" style="font-size: 0.9rem;" aria-label="<?= htmlspecialchars(number_format($rating, 1) . ' out of 5, ' . $review_count . ' reviews') ?>">
          <?php for ($i = 0; $i < $full; $i++): ?><i class="fas fa-star"></i><?php endfor; ?>
          <?php if ($half): ?><i class="fas fa-star-half-alt"></i><?php endif; ?>
          <?php for ($i = 0; $i < $empty; $i++): ?><i class="far fa-star"></i><?php endfor; ?>
          <span class="ms-2 text-muted"><?= number_format($rating, 1) ?> (<?= $review_count ?> <?= __('reviews') ?>)</span>
      </div>
      
      <div id="activeAttributesContainer" class="d-flex gap-2 align-items-center mb-3 flex-wrap" style="display: none;">
          <span id="activeColorBadge" class="badge py-2 px-3 rounded-pill" style="display: none; background: var(--bg3); color: var(--text1); border: 1px solid var(--border); font-size: 0.82rem;">
              <i class="fas fa-palette text-accent me-1"></i> <span class="text-muted me-1"><?= __('color') ?>:</span> <strong id="activeColorText"></strong>
          </span>
          <span id="activeSizeBadge" class="badge py-2 px-3 rounded-pill" style="display: none; background: var(--bg3); color: var(--text1); border: 1px solid var(--border); font-size: 0.82rem;">
              <i class="fas fa-ruler text-accent me-1"></i> <span class="text-muted me-1"><?= __('size') ?>:</span> <strong id="activeSizeText"></strong>
          </span>
      </div>

      <!-- Color Section: Dynamically shown when the product/slide has color -->
      <div class="mb-4" id="colorSection" style="display: none;">
          <label class="form-label-custom mb-2">
              <span class="fw-bold"><?= __('color') ?>:</span> <span class="text-danger" title="Required">*</span>
              <span id="colorLabelText" class="text-accent fw-bold ms-1"></span>
          </label>
          <div class="d-flex gap-2 flex-wrap" id="colorSwatches"></div>
      </div>

      <!-- Size Section: Dynamically shown when the active picture has size -->
      <div class="mb-4" id="sizeSection" style="display: none;">
          <label class="form-label-custom mb-2">
              <span class="fw-bold"><?= __('size') ?>:</span> <span class="text-danger" title="Required">*</span>
              <span id="sizeLabelText" class="text-accent fw-bold ms-1"></span>
          </label>
          <div class="d-flex gap-2 flex-wrap" id="sizeSwatches"></div>
      </div>

      <form action="core/actions.php" method="POST" onsubmit="return validateProductSelection();">
          <input type="hidden" name="action" value="add_to_cart">
          <input type="hidden" name="product_code" value="<?= encode_id((int) $p['id']) ?>">
          <input type="hidden" name="variant_name" id="selectedVariantNameInput" value="">
          <input type="hidden" name="color" id="selectedColorInput" value="">
          <input type="hidden" name="size" id="selectedSizeInput" value="">
          <input type="hidden" name="custom_price" id="selectedCustomPriceInput" value="">
          <input type="hidden" name="selected_image" id="selectedImageInput" value="<?= htmlspecialchars($p['image'] ?? '') ?>">
          
          <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
            <div class="qty-input-group d-flex justify-content-between px-2" style="width: 100px; height: 38px; background: var(--bg3); border-radius: 30px; align-items: center;">
              <button type="button" class="qty-input-btn border-0 bg-transparent py-0 px-2" onclick="this.nextElementSibling.value=Math.max(1,parseInt(this.nextElementSibling.value)-1)">-</button>
              <?php $default_max_stock = isset($initial_max_stock) ? $initial_max_stock : $p['stock']; ?>
              <input type="number" name="quantity" value="<?= $p['stock'] > 0 ? 1 : 0 ?>" min="1" max="<?= $default_max_stock ?>" class="qty-input-val bg-transparent border-0 text-center p-0" style="width: 30px; color:var(--text1) !important; outline: none; font-weight: bold; -moz-appearance: textfield;" readonly>
              <button type="button" class="qty-input-btn border-0 bg-transparent py-0 px-2" onclick="this.previousElementSibling.value=Math.min(parseInt(this.previousElementSibling.getAttribute('max'))||99, parseInt(this.previousElementSibling.value)+1)">+</button>
            </div>
            <style>
            input[type=number]::-webkit-inner-spin-button, 
            input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
            </style>
            <?php
            global $store_order_status, $store_order_message;
            $btn_disabled = ($p['stock'] <= 0 || $store_order_status === 'disable') ? 'disabled' : '';
            if ($store_order_status === 'disable') {
                $btn_text = htmlspecialchars($store_order_message);
                $buy_now_text = __('disabled');
            } else {
                $btn_text = __('add_to_cart');
                $buy_now_text = __('buy_now');
            }
            ?>
            <button type="submit" id="btnAddToCart" class="btn-add-cart-lg flex-grow-1 notranslate" style="background: var(--primary) !important; padding: 10px 15px !important; font-size: 0.75rem !important;" <?= $btn_disabled ?> onclick="this.form.querySelector('input[name=\'action\']').value='add_to_cart';"><i class="fas fa-shopping-cart me-1"></i> <?= $btn_text ?></button>
            <button type="submit" id="btnBuyNow" class="btn-add-cart-lg flex-grow-1" style="background: rgb(255, 153, 0) !important; padding: 10px 15px !important; font-size: 0.85rem !important;" <?= $btn_disabled ?> onclick="this.form.querySelector('input[name=\'action\']').value='buy_now';"><i class="fas fa-bolt me-1"></i> <?= $buy_now_text ?></button>
          </div>
          
          <a id="whatsappOrderBtn" href="https://wa.me/250785242513?text=Hello,%20I%20am%20interested%20in%20buying%20<?= urlencode($p['name']) ?>%20(ID:%20<?= $p['id'] ?>,%20Price:%20<?= urlencode(number_format($base_display_price, 0) . ' RWF') ?>)" target="_blank" class="btn-add-cart-lg w-100 text-center d-block text-decoration-none" style="background: #25D366 !important; color: white !important; padding: 10px 15px !important; font-size: 0.85rem !important;">
              <i class="fab fa-whatsapp me-1"></i> <?= __('ask_whatsapp') ?>
          </a>
      </form>

      <!-- Trust & Delivery Badges Card -->
      <div class="product-trust-badges">
        <div class="row g-3">
          <!-- 1. Fast Delivery -->
          <div class="col-6">
            <div class="trust-badge-item">
              <div class="trust-badge-icon">
                <i class="<?= get_trust_badge_val('trust_badge_1_icon', 'fas fa-truck') ?>"></i>
              </div>
              <div class="trust-badge-content">
                <div class="trust-badge-title"><?= get_trust_badge_val('trust_badge_1_title', 'Fast Delivery', 'Kugezwaho Vuba') ?></div>
                <div class="trust-badge-subtitle"><?= get_trust_badge_val('trust_badge_1_subtitle', '40min – 1h (Kigali)', 'Iminota 40 – 1h (Kigali)') ?></div>
              </div>
            </div>
          </div>
          <!-- 2. Quality Guaranteed -->
          <div class="col-6">
            <div class="trust-badge-item">
              <div class="trust-badge-icon">
                <i class="<?= get_trust_badge_val('trust_badge_2_icon', 'fas fa-shield-alt') ?>"></i>
              </div>
              <div class="trust-badge-content">
                <div class="trust-badge-title"><?= get_trust_badge_val('trust_badge_2_title', 'Quality Guaranteed', 'Ibicuruzwa Byizewe') ?></div>
                <div class="trust-badge-subtitle"><?= get_trust_badge_val('trust_badge_2_subtitle', '100% authentic', '100% Umwimerere') ?></div>
              </div>
            </div>
          </div>
          <!-- 3. 7-Day Return -->
          <div class="col-6">
            <div class="trust-badge-item">
              <div class="trust-badge-icon">
                <i class="<?= get_trust_badge_val('trust_badge_3_icon', 'fas fa-undo') ?>"></i>
              </div>
              <div class="trust-badge-content">
                <div class="trust-badge-title"><?= get_trust_badge_val('trust_badge_3_title', '7-Day Return', 'Guhindura mu Minsi 7') ?></div>
                <div class="trust-badge-subtitle"><?= get_trust_badge_val('trust_badge_3_subtitle', 'Hassle free policy', 'Bikorewe ku buntu') ?></div>
              </div>
            </div>
          </div>
          <!-- 4. MoMo & Cash -->
          <div class="col-6">
            <div class="trust-badge-item">
              <div class="trust-badge-icon">
                <i class="<?= get_trust_badge_val('trust_badge_4_icon', 'fas fa-credit-card') ?>"></i>
              </div>
              <div class="trust-badge-content">
                <div class="trust-badge-title"><?= get_trust_badge_val('trust_badge_4_title', 'MoMo & Cash', 'Kwishyura kuri MoMo & Cash') ?></div>
                <div class="trust-badge-subtitle"><?= get_trust_badge_val('trust_badge_4_subtitle', 'Pay on delivery', 'Wishyura ubonye ibyo watumije') ?></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div id="productImageViewer" class="product-image-viewer" role="dialog" aria-modal="true" aria-label="Product image viewer" aria-hidden="true">
        <button type="button" id="closeProductImageViewer" class="product-image-viewer-close" aria-label="Close image viewer" title="Close">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
        <?php if (count($slides) > 1): ?>
        <button type="button" class="product-image-viewer-nav product-image-viewer-prev" onclick="navigateImage(-1)" aria-label="Previous image" title="Previous image">
          <i class="fas fa-chevron-left" aria-hidden="true"></i>
        </button>
        <?php endif; ?>
        <img id="productImageViewerImage" class="product-image-viewer-image" alt="<?= htmlspecialchars($p['name']) ?>">
        <?php if (count($slides) > 1): ?>
        <button type="button" class="product-image-viewer-nav product-image-viewer-next" onclick="navigateImage(1)" aria-label="Next image" title="Next image">
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <div id="productImageViewerCounter" class="product-image-viewer-counter" aria-live="polite"></div>
        <?php endif; ?>
      </div>

      <script>
      const productSlides = <?= json_encode($slides, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
      const productVariations = <?= json_encode($valid_option_slides, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
      const productInventoryData = <?= json_encode($product_inventory_data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
      const availableColorsList = <?= json_encode($available_colors, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
      const availableSizesList = <?= json_encode($available_sizes, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
      const availableModelsList = <?= json_encode($available_models, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;
      let currentSlideIndex = 0;
      const baseProductName = <?= json_encode($p['name']) ?>;
      const baseProductPriceWasMissing = <?= $base_price_was_missing ? 'true' : 'false' ?>;
      const productId = <?= (int)$p['id'] ?>;
      const storeOrderStatus = <?= json_encode($store_order_status ?? 'enable') ?>;
      const productHasVariations = productVariations.length > 0;
      const productRequiresColor = productVariations.some(v => String(v.color || '').trim() !== '');
      const productRequiresSize = productVariations.some(v => String(v.size_text || '').trim() !== '');
      let productImageViewerPreviousOverflow = '';

      // High-speed image preloader: loads all gallery & variant slides into memory for instant viewing
      if (Array.isArray(productSlides) && productSlides.length > 1) {
          const preloadProductGallery = () => {
              productSlides.forEach(s => {
                  const src = s.image_url || (s.image ? 'uploads/' + s.image : '');
                  if (src) {
                      const img = new Image();
                      img.src = src;
                  }
              });
          };
          if (document.readyState === 'complete') {
              preloadProductGallery();
          } else {
              window.addEventListener('load', preloadProductGallery, { passive: true });
          }
      }

      function applySlide(index, preserveOptionSelection = false) {
          if (!productSlides || productSlides.length === 0) return;
          if (index < 0) index = productSlides.length - 1;
          if (index >= productSlides.length) index = 0;
          currentSlideIndex = index;
          
          const slide = productSlides[index];
          if (!preserveOptionSelection) {
              ['selectedColorInput', 'selectedSizeInput', 'selectedVariantNameInput'].forEach(id => {
                  const input = document.getElementById(id);
                  if (input) input.value = '';
              });
              ['colorLabelText', 'sizeLabelText'].forEach(id => {
                  const label = document.getElementById(id);
                  if (label) label.textContent = '';
              });
              document.querySelectorAll('#colorSwatches .color-btn, #sizeSwatches .size-btn').forEach(button => {
                  button.classList.remove('active');
              });
          }
          const stock = parseInt(slide.stock, 10);
          const selectedColorForStock = (document.getElementById('selectedColorInput')?.value || '').trim();
          const selectedSizeForStock = (document.getElementById('selectedSizeInput')?.value || '').trim();
          const variationStockAvailable = productHasVariations && !selectedColorForStock && !selectedSizeForStock &&
              productVariations.some(v => parseInt(v.stock, 10) > 0);
          const inStock = variationStockAvailable || (!isNaN(stock) && stock > 0);
          const isVar = !!(slide && slide.is_variation && (slide.slide_type === 'variation' || (slide.slide_type === 'gallery' && slide.variant_name)));
          const varName = (slide.variant_name || '').trim();
          
          // 1. Update Main Product Image with subtle crossfade
          const imgEl = document.getElementById('mainProductImage');
          const fallbackEl = document.getElementById('mainProductImageFallback');
          if (slide.image && slide.image.trim() !== '') {
              if (imgEl) {
                  imgEl.style.opacity = '0.6';
                  setTimeout(() => {
                      imgEl.src = slide.image_url || ('uploads/' + slide.image);
                      imgEl.style.display = 'block';
                      imgEl.style.opacity = '1';
                  }, 40);
              }
              if (fallbackEl) fallbackEl.style.display = 'none';
          } else {
              if (imgEl) imgEl.style.display = 'none';
              if (fallbackEl) fallbackEl.style.display = 'flex';
          }
          const imageViewer = document.getElementById('productImageViewer');
          if (imageViewer && imageViewer.classList.contains('is-open')) {
              updateProductImageViewer();
          }
          
          // 2. On-Image Variation Badge (Top-Right): ONLY visible when the picture actually has that variation!
          const varBadge = document.getElementById('slideVariationBadge');
          if (varBadge) {
              if (isVar && varName) {
                  varBadge.textContent = varName;
                  varBadge.style.display = 'block';
              } else {
                  varBadge.textContent = '';
                  varBadge.style.display = 'none';
              }
          }
          
          // 3. Automatically update product title to variation name when picture has variation, or revert to base product name
          const prodTitleEl = document.getElementById('detailProductName');
          if (prodTitleEl) {
              if (isVar && varName && varName !== baseProductName) {
                  prodTitleEl.textContent = varName;
              } else {
                  prodTitleEl.textContent = baseProductName;
              }
          }
          
          // 4. Update On-Image Price & Stock Pill
          const slidePill = document.getElementById('slidePricePill');
          const slidePillAmount = document.getElementById('slidePricePillAmount');
          const slidePillStock = document.getElementById('slidePricePillStock');
          if (slidePillAmount) {
              slidePillAmount.textContent = slide.price_formatted;
          }
          if (slidePillStock) {
              if (inStock) {
                  slidePillStock.className = 'slide-stock-pill-badge text-success';
                  slidePillStock.textContent = stock + ' <?= __('available') ?>';
              } else {
                  slidePillStock.className = 'slide-stock-pill-badge text-danger';
                  slidePillStock.textContent = '<?= __('out_of_stock') ?>';
              }
          }
          
          // Update On-Image Slide Counter (1 / N)
          const slideCurrentEl = document.getElementById('slideCounterCurrent');
          if (slideCurrentEl) {
              slideCurrentEl.textContent = (index + 1);
          }
          
          // 5. Update Main Price Container in Details Column
          const priceContainer = document.getElementById('detailPriceContainer');
          if (priceContainer) {
              if (slide.has_discount) {
                  priceContainer.innerHTML = '<span class="text-danger fw-bold">' + slide.discount_price_formatted + '</span>' +
                      '<del class="text-muted ms-3" style="font-size: 1.2rem;">' + slide.regular_price_formatted + '</del>';
              } else {
                  priceContainer.innerHTML = '<span class="fw-bold">' + slide.price_formatted + '</span>';
              }
              priceContainer.classList.remove('price-flash-anim');
              void priceContainer.offsetWidth; // Reflow
              priceContainer.classList.add('price-flash-anim');
          }
          const discountCountdownAlert = document.getElementById('discountCountdownAlert');
          if (discountCountdownAlert) {
              if (slide.has_discount) {
                  discountCountdownAlert.classList.remove('d-none');
                  discountCountdownAlert.classList.add('d-inline-flex');
              } else {
                  discountCountdownAlert.classList.remove('d-inline-flex');
                  discountCountdownAlert.classList.add('d-none');
              }
          }
          if (slidePill) {
              slidePill.classList.remove('price-flash-anim');
              void slidePill.offsetWidth; // Reflow
              slidePill.classList.add('price-flash-anim');
          }
          
          // 6. Update Quantity Input Max and Values
          const qtyInput = document.querySelector('input[name="quantity"]');
          if (qtyInput) {
              const maxStk = inStock ? stock : 0;
              qtyInput.setAttribute('max', maxStk);
              if (parseInt(qtyInput.value) > maxStk && maxStk > 0) {
                  qtyInput.value = maxStk;
              } else if (maxStk === 0) {
                  qtyInput.value = 0;
              } else if (parseInt(qtyInput.value) < 1 && inStock) {
                  qtyInput.value = 1;
              }
          }
          
          // Disable or enable purchase buttons based on stock and store status
          const addCartBtn = document.getElementById('btnAddToCart');
          const buyNowBtn = document.getElementById('btnBuyNow');
          const isOrderDisabled = (storeOrderStatus === 'disable') || !inStock;
          if (addCartBtn) addCartBtn.disabled = isOrderDisabled;
          if (buyNowBtn) buyNowBtn.disabled = isOrderDisabled;
          
          // 8. Update Form Hidden Inputs
          const colorInput = document.getElementById('selectedColorInput');
          const variantNameInput = document.getElementById('selectedVariantNameInput');
          const imgInput = document.getElementById('selectedImageInput');
          const customPriceInput = document.getElementById('selectedCustomPriceInput');
          const sizeInput = document.getElementById('selectedSizeInput');
          
          if (imgInput) {
              imgInput.value = slide.image || '';
          }
          if (customPriceInput) {
              customPriceInput.value = (isVar || baseProductPriceWasMissing) ? slide.price : '';
          }
          if (variantNameInput) {
              variantNameInput.value = (isVar && varName) ? varName : '';
          }
          
          // 9. Update Gallery Thumbnails active state & auto-scroll
          document.querySelectorAll('.thumb-card-wrapper').forEach(wrapper => {
              const sIdx = parseInt(wrapper.getAttribute('data-slide-index'), 10);
              const imgEl = wrapper.querySelector('.thumbnail-img');
              const thumbSrc = imgEl ? (imgEl.getAttribute('src') || '') : '';
              const curImg = slide.image ? ('uploads/' + slide.image) : '';
              if (sIdx === index || (curImg && thumbSrc.endsWith(slide.image))) {
                  wrapper.classList.add('active');
                  wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
              } else {
                  wrapper.classList.remove('active');
              }
          });
          
          // 10. DYNAMIC COLOR & SIZE: Show all colors & sizes initially; filter sizes when a color is chosen
          const colorSection = document.getElementById('colorSection');
          const colorSwatches = document.getElementById('colorSwatches');
          const colorLabel = document.getElementById('colorLabelText');
          const sizeSection = document.getElementById('sizeSection');
          const sizeSwatches = document.getElementById('sizeSwatches');
          const sizeLabel = document.getElementById('sizeLabelText');

          if (productHasVariations) {
              renderVariationColors();
              if (!preserveOptionSelection) {
                  renderVariationSizes('');
              }
          } else {
              let slideColors = [];
              if (Array.isArray(slide.colors) && slide.colors.length > 0) {
                  slideColors = slide.colors.map(c => (typeof c === 'string' ? c : (c.name || '')).trim()).filter(c => c !== '' && c.toLowerCase() !== 'gallery');
              } else if (slide.color && slide.color.trim() !== '' && slide.color.toLowerCase() !== 'gallery') {
                  slideColors = [slide.color.trim()];
              }
              if (slideColors.length === 0 && Array.isArray(availableColorsList) && availableColorsList.length > 0) {
                  slideColors = availableColorsList.map(c => String((c && c.name) ? c.name : (c || '')).trim()).filter(c => c !== '' && c.toLowerCase() !== 'gallery');
              }

              if (slideColors.length > 0) {
                  if (colorSection) colorSection.style.display = 'block';
                  if (colorSwatches) {
                      colorSwatches.innerHTML = '';
                      if (!preserveOptionSelection) {
                          if (colorInput) colorInput.value = '';
                          if (colorLabel) colorLabel.innerText = '';
                      }
                      const activeCol = (colorInput?.value || '').trim().toLowerCase();
                      slideColors.forEach(c => {
                          const btn = document.createElement('button');
                          btn.type = 'button';
                          btn.className = 'color-btn' + (c.toLowerCase() === activeCol ? ' active' : '');
                          btn.setAttribute('data-color', c);
                          btn.textContent = c;
                          btn.onclick = function() { selectSlideColor(c); };
                          colorSwatches.appendChild(btn);
                      });
                  }
              } else {
                  if (colorSection) colorSection.style.display = 'none';
                  if (colorSwatches) colorSwatches.innerHTML = '';
                  if (colorLabel) colorLabel.innerText = '';
                  if (colorInput) colorInput.value = '';
              }

              let slideSizes = [];
              if (Array.isArray(slide.sizes) && slide.sizes.length > 0) {
                  slideSizes = slide.sizes.map(s => (typeof s === 'string' ? s : (s.size || '')).trim()).filter(s => s !== '');
              } else if (slide.size_text && slide.size_text.trim() !== '') {
                  slideSizes = slide.size_text.split(',').map(s => s.trim()).filter(s => s !== '');
              }
              if (slideSizes.length === 0) {
                  const pushFallbackSize = (sz) => {
                      const s = String(sz || '').trim();
                      if (s && !slideSizes.some(existing => existing.toLowerCase() === s.toLowerCase())) {
                          slideSizes.push(s);
                      }
                  };
                  if (Array.isArray(productInventoryData)) {
                      productInventoryData.forEach(inv => pushFallbackSize(inv.size_name));
                  }
                  if (Array.isArray(availableSizesList)) {
                      availableSizesList.forEach(s => pushFallbackSize((s && s.name) ? s.name : s));
                  }
              }

              if (slideSizes.length > 0) {
                  if (sizeSection) sizeSection.style.display = 'block';
                  if (sizeSwatches) {
                      sizeSwatches.innerHTML = '';
                      if (!preserveOptionSelection) {
                          if (sizeInput) sizeInput.value = '';
                          if (sizeLabel) sizeLabel.innerText = '';
                      }
                      const activeSz = (sizeInput?.value || '').trim().toLowerCase();
                      const curColForSize = (colorInput?.value || '').trim();
                      slideSizes.forEach(s => {
                          const isDisabled = getSizeAvailableStock(curColForSize, s) <= 0;
                          const btn = document.createElement('button');
                          btn.type = 'button';
                          btn.className = 'size-btn' + (!isDisabled && s.toLowerCase() === activeSz ? ' active' : '') + (isDisabled ? ' disabled' : '');
                          btn.setAttribute('data-size', s);
                          btn.textContent = s;
                          if (isDisabled) {
                              btn.disabled = true;
                              btn.setAttribute('aria-disabled', 'true');
                              btn.title = 'Out of stock';
                              if (s.toLowerCase() === activeSz) {
                                  if (sizeInput) sizeInput.value = '';
                                  if (sizeLabel) sizeLabel.innerText = '';
                              }
                          } else {
                              btn.onclick = function() { selectSlideSize(s); };
                          }
                          sizeSwatches.appendChild(btn);
                      });
                  }
              } else {
                  if (sizeSection) sizeSection.style.display = 'none';
                  if (sizeSwatches) sizeSwatches.innerHTML = '';
                  if (sizeLabel) sizeLabel.innerText = '';
                  if (sizeInput) sizeInput.value = '';
              }
          }

          // 11. Sync Inventory State & Badges
          syncInventoryState(slide);
          
          // 12. Update WhatsApp Order Link
          const waBtn = document.getElementById('whatsappOrderBtn');
          if (waBtn) {
              const curColor = colorInput ? colorInput.value : '';
              const curSize = sizeInput ? sizeInput.value : '';
              const curModel = variantNameInput ? variantNameInput.value : '';
              let waMsg = "Hello, I am interested in buying " + baseProductName + " (ID: " + productId;
              if (curModel) waMsg += ", Option: " + curModel;
              if (curColor && curColor !== curModel) waMsg += ", Color: " + curColor;
              if (curSize) waMsg += ", Size: " + curSize;
              waMsg += ", Price: " + slide.price_formatted + ")";
              waBtn.href = "https://wa.me/250785242513?text=" + encodeURIComponent(waMsg);
          }
      }

      function navigateImage(direction) {
          if (!productSlides || productSlides.length <= 1) return;
          applySlide(currentSlideIndex + direction);
      }

      function updateProductImageViewer() {
          const viewerImage = document.getElementById('productImageViewerImage');
          const viewerCounter = document.getElementById('productImageViewerCounter');
          const slide = productSlides[currentSlideIndex];
          if (!viewerImage || !slide || !slide.image) return;

          viewerImage.src = slide.image_url || ('uploads/' + slide.image);
          viewerImage.alt = slide.name || baseProductName;
          if (viewerCounter) {
              viewerCounter.textContent = (currentSlideIndex + 1) + ' / ' + productSlides.length;
          }
      }

      function openProductImageViewer() {
          const viewer = document.getElementById('productImageViewer');
          if (!viewer || !productSlides.length || !productSlides[currentSlideIndex].image) return;

          updateProductImageViewer();
          viewer.classList.add('is-open');
          viewer.setAttribute('aria-hidden', 'false');
          productImageViewerPreviousOverflow = document.body.style.overflow;
          document.body.style.overflow = 'hidden';
          document.getElementById('closeProductImageViewer').focus();
      }

      function closeProductImageViewer() {
          const viewer = document.getElementById('productImageViewer');
          if (!viewer) return;

          viewer.classList.remove('is-open');
          viewer.setAttribute('aria-hidden', 'true');
          document.body.style.overflow = productImageViewerPreviousOverflow;
          const mainImage = document.getElementById('mainProductImage');
          if (mainImage) mainImage.focus();
      }

      function selectSlideColor(colorName) {
          const colorInput = document.getElementById('selectedColorInput');
          const colorLabel = document.getElementById('colorLabelText');
          const selectedColor = String(colorName || '').trim();
          const currentColor = (colorInput?.value || '').trim();
          const isCurrentlyActive = currentColor !== '' && currentColor.toLowerCase() === selectedColor.toLowerCase();

          if (isCurrentlyActive) {
              // Unclick: clear color selection, restore base slide, and show all sizes again
              if (colorInput) colorInput.value = '';
              if (colorLabel) colorLabel.innerText = '';
              document.querySelectorAll('#colorSwatches .color-btn').forEach(btn => btn.classList.remove('active'));
              if (productHasVariations) {
                  renderVariationSizes('');
              }
              applySlide(0, true);
              syncInventoryState();
              return;
          }

          if (colorInput) colorInput.value = selectedColor;
          if (colorLabel) colorLabel.innerText = selectedColor;
          document.querySelectorAll('#colorSwatches .color-btn').forEach(btn => {
              btn.classList.toggle('active', (btn.getAttribute('data-color') || '').toLowerCase() === selectedColor.toLowerCase());
          });

          if (productHasVariations) {
              const matching = productVariations.filter(v => String(v.color || '').trim().toLowerCase() === selectedColor.toLowerCase());
              const imageVariation = matching.find(v => Number(v.global_index) >= 0);
              if (imageVariation) {
                  applySlide(Number(imageVariation.global_index), true);
              }
              document.querySelectorAll('#colorSwatches .color-btn').forEach(btn => {
                  btn.classList.toggle('active', (btn.getAttribute('data-color') || '').toLowerCase() === selectedColor.toLowerCase());
              });
              renderVariationSizes(selectedColor);
          }

          syncInventoryState();
      }

      function renderVariationColors() {
          if (!productHasVariations) return;
          const colorSection = document.getElementById('colorSection');
          const colorSwatches = document.getElementById('colorSwatches');
          const colors = [...new Map(productVariations
              .filter(v => String(v.color || '').trim() !== '')
              .map(v => [String(v.color).trim().toLowerCase(), String(v.color).trim()])).values()];
          if (!colorSection || !colorSwatches || colors.length === 0) return;
          colorSection.style.display = 'block';
          colorSwatches.innerHTML = '';
          const selectedColor = (document.getElementById('selectedColorInput')?.value || '').trim().toLowerCase();
          colors.forEach(color => {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'color-btn';
              btn.dataset.color = color;
              btn.textContent = color;
              if (color.toLowerCase() === selectedColor) btn.classList.add('active');
              btn.onclick = () => selectSlideColor(color);
              colorSwatches.appendChild(btn);
          });
      }

      function getSizeAvailableStock(colorName, sizeName) {
          const cFilter = String(colorName || '').trim().toLowerCase();
          const sFilter = String(sizeName || '').trim().toLowerCase();
          if (!sFilter) return 0;

          if (Array.isArray(productInventoryData) && productInventoryData.length > 0) {
              const invMatches = productInventoryData.filter(inv => {
                  const invS = String(inv.size_name || '').trim().toLowerCase();
                  if (invS !== sFilter) return false;
                  if (!cFilter) return true;
                  const invC = String(inv.color_name || '').trim().toLowerCase();
                  return invC === cFilter || invC.endsWith(' - ' + cFilter);
              });
              if (invMatches.length > 0) {
                  return invMatches.reduce((maxStock, inv) => {
                      const st = parseInt(inv.stock, 10);
                      return Math.max(maxStock, isNaN(st) ? 0 : st);
                  }, 0);
              }
          }

          if (Array.isArray(productVariations) && productVariations.length > 0) {
              const varMatches = productVariations.filter(v => {
                  const vColor = String(v.color || '').trim().toLowerCase();
                  if (cFilter && vColor !== cFilter) return false;
                  const hasSizeInArr = Array.isArray(v.sizes) && v.sizes.some(sz => {
                      const val = typeof sz === 'string' ? sz : (sz && sz.size ? sz.size : '');
                      return String(val || '').trim().toLowerCase() === sFilter;
                  });
                  const hasSizeInText = v.size_text && String(v.size_text).split(',').some(sz => sz.trim().toLowerCase() === sFilter);
                  return hasSizeInArr || hasSizeInText;
              });
              if (varMatches.length > 0) {
                  return varMatches.reduce((maxStock, v) => {
                      const st = parseInt(v.stock, 10);
                      return Math.max(maxStock, isNaN(st) ? 0 : st);
                  }, 0);
              }
          }

          const slide = productSlides && productSlides[currentSlideIndex] ? productSlides[currentSlideIndex] : null;
          if (slide && slide.stock !== undefined && slide.stock !== null) {
              const st = parseInt(slide.stock, 10);
              return isNaN(st) ? 0 : st;
          }
          return 0;
      }

      function renderVariationSizes(colorName) {
          const sizeSection = document.getElementById('sizeSection');
          const sizeSwatches = document.getElementById('sizeSwatches');
          const sizeInput = document.getElementById('selectedSizeInput');
          const sizeLabel = document.getElementById('sizeLabelText');
          if (!sizeSection || !sizeSwatches) return;

          const cFilter = String(colorName || '').trim().toLowerCase();
          const sizes = [];
          const pushSize = (sz) => {
              const s = String(sz || '').trim();
              if (s && !sizes.some(existing => existing.toLowerCase() === s.toLowerCase())) {
                  sizes.push(s);
              }
          };

          const sourceVariations = cFilter
              ? productVariations.filter(v => String(v.color || '').trim().toLowerCase() === cFilter)
              : productVariations;

          sourceVariations.forEach(v => {
              if (Array.isArray(v.sizes) && v.sizes.length > 0) {
                  v.sizes.forEach(pushSize);
              } else if (v.size_text) {
                  String(v.size_text).split(',').forEach(pushSize);
              }
          });

          // When no color is selected, also include any distinct sizes from productInventoryData / availableSizesList
          if (!cFilter) {
              if (Array.isArray(productInventoryData)) {
                  productInventoryData.forEach(inv => pushSize(inv.size_name));
              }
              if (Array.isArray(availableSizesList)) {
                  availableSizesList.forEach(s => pushSize(s.name || s));
              }
          } else if (Array.isArray(productInventoryData)) {
              productInventoryData
                  .filter(inv => String(inv.color_name || '').trim().toLowerCase() === cFilter)
                  .forEach(inv => pushSize(inv.size_name));
          }

          const prevSelected = (sizeInput?.value || '').trim();
          const keepSelected = prevSelected !== ''
              && sizes.some(s => s.toLowerCase() === prevSelected.toLowerCase())
              && getSizeAvailableStock(colorName, prevSelected) > 0;
          if (!keepSelected) {
              if (sizeInput) sizeInput.value = '';
              if (sizeLabel) sizeLabel.innerText = '';
          }

          sizeSwatches.innerHTML = '';
          sizeSection.style.display = sizes.length > 0 ? 'block' : 'none';
          sizes.forEach(size => {
              const isDisabled = getSizeAvailableStock(colorName, size) <= 0;
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'size-btn' + (isDisabled ? ' disabled' : '');
              btn.dataset.size = size;
              btn.textContent = size;
              if (isDisabled) {
                  btn.disabled = true;
                  btn.setAttribute('aria-disabled', 'true');
                  btn.title = 'Out of stock';
              } else {
                  if (keepSelected && size.toLowerCase() === prevSelected.toLowerCase()) {
                      btn.classList.add('active');
                  }
                  btn.onclick = () => selectSlideSize(size);
              }
              sizeSwatches.appendChild(btn);
          });
      }

      function selectSlideSize(sizeName) {
          const curColorForCheck = (document.getElementById('selectedColorInput')?.value || '').trim();
          if (getSizeAvailableStock(curColorForCheck, sizeName) <= 0) {
              return;
          }
          const sizeInput = document.getElementById('selectedSizeInput');
          const sizeLabel = document.getElementById('sizeLabelText');
          const curVal = (sizeInput?.value || '').trim();
          const isCurrentlyActive = (curVal.toLowerCase() === sizeName.toLowerCase());

          if (isCurrentlyActive) {
              // Unselect / toggle off
              if (sizeInput) sizeInput.value = '';
              if (sizeLabel) sizeLabel.innerText = '';
              document.querySelectorAll('#sizeSwatches .size-btn').forEach(btn => btn.classList.remove('active'));
              const curColor = (document.getElementById('selectedColorInput')?.value || '').trim();
              if (!curColor) {
                  applySlide(currentSlideIndex, true);
              }
          } else {
              // Select clicked size
              if (sizeInput) sizeInput.value = sizeName;
              if (sizeLabel) sizeLabel.innerText = sizeName;
              document.querySelectorAll('#sizeSwatches .size-btn').forEach(btn => {
                  if ((btn.getAttribute('data-size') || '').toLowerCase() === sizeName.toLowerCase()) {
                      btn.classList.add('active');
                  } else {
                      btn.classList.remove('active');
                  }
              });
          }

          syncInventoryState();
      }

      function selectProductColor(element, colorName, slideIndex) {
          selectSlideColor(colorName);
      }

      function selectProductSize(element, sizeName, slideIndex) {
          selectSlideSize(sizeName);
      }

      function selectProductOptionName(element, optName, slideIndex, price, stock, color, size) {
          if (slideIndex !== undefined && slideIndex >= 0 && typeof applySlide === 'function') {
              applySlide(slideIndex, true);
          }
      }

      function selectProductModel(element, modelName, slideIndex) {
          selectProductOptionName(element, modelName, slideIndex, 0, 0, '', '');
      }

      function syncInventoryState(slideObj) {
          const curSlide = slideObj || (productSlides && productSlides[currentSlideIndex] ? productSlides[currentSlideIndex] : null);
          const curColor = (document.getElementById('selectedColorInput')?.value || '').trim();
          const curSize = (document.getElementById('selectedSizeInput')?.value || '').trim();
          const curModel = (document.getElementById('selectedVariantNameInput')?.value || '').trim();
          const isVarSlide = !!(curSlide && curSlide.is_variation && (curSlide.slide_type === 'variation' || (curSlide.slide_type === 'gallery' && curSlide.variant_name)));
          
          // Keep product name synchronized with variation or base
          const prodTitleEl = document.getElementById('detailProductName');
          if (prodTitleEl) {
              if (curModel && curModel !== baseProductName) {
                  prodTitleEl.textContent = curModel;
              } else if (isVarSlide && curSlide.variant_name && curSlide.variant_name.trim() !== '') {
                  prodTitleEl.textContent = curSlide.variant_name;
              } else {
                  prodTitleEl.textContent = baseProductName;
              }
          }

          // On-image variation badge: MUST ONLY show when viewing an actual variation picture!
          const varBadge = document.getElementById('slideVariationBadge');
          if (varBadge) {
              if (isVarSlide && curSlide.variant_name && curSlide.variant_name.trim() !== '') {
                  varBadge.textContent = curSlide.variant_name;
                  varBadge.style.display = 'block';
              } else {
                  varBadge.textContent = '';
                  varBadge.style.display = 'none';
              }
          }

          // Update live attributes display
          const attrContainer = document.getElementById('activeAttributesContainer');
          const colorBadge = document.getElementById('activeColorBadge');
          const colorText = document.getElementById('activeColorText');
          const sizeBadge = document.getElementById('activeSizeBadge');
          const sizeText = document.getElementById('activeSizeText');
          
          let hasAttrs = false;

          if (curColor && colorBadge && colorText) {
              colorText.textContent = curColor;
              colorBadge.style.display = 'inline-flex';
              hasAttrs = true;
          } else if (colorBadge) {
              colorBadge.style.display = 'none';
          }
          
          if (curSize && sizeBadge && sizeText) {
              sizeText.textContent = curSize;
              sizeBadge.style.display = 'inline-flex';
              hasAttrs = true;
          } else if (sizeBadge) {
              sizeBadge.style.display = 'none';
          }
          
          if (attrContainer) {
              attrContainer.style.display = hasAttrs ? 'flex' : 'none';
          }
          
          // CRITICAL: If viewing a non-variation slide and neither color nor size is selected, DO NOT overwrite slide price!
          if (!isVarSlide && !curColor && !curSize) {
              return;
          }
          
          // Find matching inventory record or variation
          let matchedInv = null;
          if (productInventoryData && productInventoryData.length > 0) {
              const cLower = curColor ? curColor.toLowerCase() : '';
              const sLower = curSize ? curSize.toLowerCase() : '';
              const mLower = curModel ? curModel.toLowerCase() : '';

              // 1. If option model name is selected with color and size (e.g. "Holder - Black", "30")
              if (mLower && cLower && sLower) {
                  const comboKey = mLower + ' - ' + cLower;
                  matchedInv = productInventoryData.find(item => 
                      (item.color_name || '').toLowerCase() === comboKey &&
                      (item.size_name || '').toLowerCase() === sLower
                  );
              }
              // 2. If option model name is selected with size only (e.g. "Holder", "30")
              if (!matchedInv && mLower && sLower) {
                  matchedInv = productInventoryData.find(item => 
                      (item.color_name || '').toLowerCase().startsWith(mLower) &&
                      (item.size_name || '').toLowerCase() === sLower
                  );
              }
              // 3. Match pure color and size
              if (!matchedInv && cLower && sLower) {
                  matchedInv = productInventoryData.find(item => 
                      (item.color_name || '').toLowerCase() === cLower &&
                      (item.size_name || '').toLowerCase() === sLower
                  );
              }
              // 4. Fallback matching size only or color only
              if (!matchedInv && sLower) {
                  matchedInv = productInventoryData.find(item => 
                      (item.size_name || '').toLowerCase() === sLower
                  );
              }
              if (!matchedInv && cLower) {
                  matchedInv = productInventoryData.find(item => 
                      (item.color_name || '').toLowerCase() === cLower
                  );
              }
          }

          let matchedVar = null;
          if (!matchedInv && typeof productVariations !== 'undefined' && Array.isArray(productVariations)) {
              const cLower = curColor.toLowerCase();
              const sLower = curSize.toLowerCase();
              const mLower = curModel.toLowerCase();

              if (mLower) {
                  matchedVar = productVariations.find(v => {
                      const vName = (v.variant_name || v.display_name || '').toLowerCase();
                      if (vName !== mLower) return false;
                      if (cLower && v.color && v.color.toLowerCase() !== cLower) return false;
                      if (sLower) {
                          if (v.sizes && Array.isArray(v.sizes) && v.sizes.some(s => (typeof s === 'string' ? s.toLowerCase() : (s.size || '').toLowerCase()) === sLower)) return true;
                          if (v.size_text && v.size_text.toLowerCase().split(',').map(x => x.trim()).includes(sLower)) return true;
                          return false;
                      }
                      return true;
                  });
              }

              if (!matchedVar && curColor && curSize) {
                  matchedVar = productVariations.find(v => {
                      const cMatch = (v.color && v.color.toLowerCase() === cLower) || (v.variant_name && v.variant_name.toLowerCase() === cLower);
                      if (!cMatch) return false;
                      if (v.sizes && Array.isArray(v.sizes) && v.sizes.some(s => (typeof s === 'string' ? s.toLowerCase() : (s.size || '').toLowerCase()) === sLower)) return true;
                      if (v.size_text && v.size_text.toLowerCase().split(',').map(x => x.trim()).includes(sLower)) return true;
                      return false;
                  });
              }
              if (!matchedVar && curColor) {
                  matchedVar = productVariations.find(v => (v.color && v.color.toLowerCase() === cLower) || (v.variant_name && v.variant_name.toLowerCase() === cLower));
              }
              if (!matchedVar && curSize) {
                  matchedVar = productVariations.find(v => {
                      if (v.sizes && Array.isArray(v.sizes) && v.sizes.some(s => (typeof s === 'string' ? s.toLowerCase() : (s.size || '').toLowerCase()) === sLower)) return true;
                      if (v.size_text && v.size_text.toLowerCase().split(',').map(x => x.trim()).includes(sLower)) return true;
                      return false;
                  });
              }
          }

          const matchedRecord = matchedInv || matchedVar;
          if (matchedRecord) {
              const invStock = parseInt(matchedRecord.stock, 10);
              const invPrice = parseFloat(matchedRecord.price);
              
              if (matchedRecord.variant_name && matchedRecord.variant_name.trim() !== '') {
                  const titleEl = document.getElementById('detailProductName');
                  if (titleEl) titleEl.textContent = matchedRecord.variant_name;
                  const varNameInp = document.getElementById('selectedVariantNameInput');
                  if (varNameInp) varNameInp.value = matchedRecord.variant_name;
              }

              if (!isNaN(invPrice) && invPrice > 0) {
                  const priceContainer = document.getElementById('detailPriceContainer');
                  if (priceContainer) {
                      priceContainer.innerHTML = '<span class="fw-bold">' + Math.round(invPrice).toLocaleString() + ' RWF</span>';
                  }
                  const slidePillAmount = document.getElementById('slidePricePillAmount');
                  if (slidePillAmount) {
                      slidePillAmount.textContent = Math.round(invPrice).toLocaleString() + ' RWF';
                  }
                  const customPriceInput = document.getElementById('selectedCustomPriceInput');
                  if (customPriceInput) customPriceInput.value = invPrice;
              }
              
              if (!isNaN(invStock)) {
                  const qtyInput = document.querySelector('input[name="quantity"]');
                  if (qtyInput) {
                      qtyInput.setAttribute('max', invStock);
                      if (parseInt(qtyInput.value) > invStock && invStock > 0) {
                          qtyInput.value = invStock;
                      } else if (invStock === 0) {
                          qtyInput.value = 0;
                      }
                  }
                  const addCartBtn = document.getElementById('btnAddToCart');
                  const buyNowBtn = document.getElementById('btnBuyNow');
                  const allSizesDisabled = document.querySelectorAll('#sizeSwatches .size-btn').length > 0
                      && document.querySelectorAll('#sizeSwatches .size-btn:not(:disabled)').length === 0;
                  const isDis = (storeOrderStatus === 'disable') || (invStock <= 0) || allSizesDisabled;
                  if (addCartBtn) addCartBtn.disabled = isDis;
                  if (buyNowBtn) buyNowBtn.disabled = isDis;
              }
          }
      }

      function validateProductSelection() {
          const colorInput = document.getElementById('selectedColorInput');
          const colorSection = document.getElementById('colorSection');
          const sizeInput = document.getElementById('selectedSizeInput');
          const sizeSection = document.getElementById('sizeSection');

          // Check if color selection is required
          const hasColors = colorSection && colorSection.style.display !== 'none' && document.querySelectorAll('#colorSwatches .color-btn').length > 0;
          if (hasColors && (!colorInput || !colorInput.value.trim())) {
              if (typeof customAlert === 'function') {
                  customAlert('Please choose a color before adding to cart or buying.', 'Select a Color', 'warning');
              } else if (typeof Swal !== 'undefined') {
                  Swal.fire({
                      icon: 'warning',
                      title: 'Select a Color',
                      text: 'Please choose a color before adding to cart or buying.',
                      customClass: { popup: 'zora-swal-popup' }
                  });
              }
              colorSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
              colorSection.classList.add('option-highlight-pulse');
              setTimeout(() => colorSection.classList.remove('option-highlight-pulse'), 1500);
              return false;
          }

          // Check if size selection is required
          const hasSizes = sizeSection && sizeSection.style.display !== 'none' && document.querySelectorAll('#sizeSwatches .size-btn:not(:disabled)').length > 0;
          if (hasSizes && (!sizeInput || !sizeInput.value.trim())) {
              if (typeof customAlert === 'function') {
                  customAlert('Please choose a size before adding to cart or buying.', 'Select a Size', 'warning');
              } else if (typeof Swal !== 'undefined') {
                  Swal.fire({
                      icon: 'warning',
                      title: 'Select a Size',
                      text: 'Please choose a size before adding to cart or buying.',
                      customClass: { popup: 'zora-swal-popup' }
                  });
              }
              sizeSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
              sizeSection.classList.add('option-highlight-pulse');
              setTimeout(() => sizeSection.classList.remove('option-highlight-pulse'), 1500);
              return false;
          }

          return true;
      }

      document.addEventListener("DOMContentLoaded", function() {
          // 0. Initial slide and option selection: show all colors & all sizes right away
          if (productSlides && productSlides.length > 0) {
              applySlide(0, true);
          }
          if (productHasVariations) {
              renderVariationColors();
              renderVariationSizes('');
          }
          
          syncInventoryState();

          const mainImage = document.getElementById('mainProductImage');
          const imageViewer = document.getElementById('productImageViewer');
          const closeViewerButton = document.getElementById('closeProductImageViewer');
          if (mainImage && imageViewer && closeViewerButton) {
              mainImage.addEventListener('click', openProductImageViewer);
              mainImage.addEventListener('keydown', function(e) {
                  if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openProductImageViewer();
                  }
              });
              closeViewerButton.addEventListener('click', closeProductImageViewer);
              imageViewer.addEventListener('click', function(e) {
                  if (e.target === imageViewer) closeProductImageViewer();
              });
          }

          // 1. Enable keyboard navigation for image viewer
          document.addEventListener("keydown", function(e) {
              if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
              const viewerOpen = imageViewer && imageViewer.classList.contains('is-open');
              if (e.key === 'Escape' && viewerOpen) {
                  closeProductImageViewer();
              } else if (e.key === 'ArrowLeft') {
                  navigateImage(-1);
                  if (viewerOpen) e.preventDefault();
              } else if (e.key === 'ArrowRight') {
                  navigateImage(1);
                  if (viewerOpen) e.preventDefault();
              }
          });

          // 2. Enable touch gestures (swipe left / right) on image
          const imgContainer = document.getElementById('productDetailImgContainer');
          if (imgContainer) {
              let touchStartX = 0;
              let touchStartY = 0;
              let touchEndX = 0;
              let touchEndY = 0;

              imgContainer.addEventListener('touchstart', function(e) {
                  if (e.changedTouches && e.changedTouches[0]) {
                      touchStartX = e.changedTouches[0].clientX;
                      touchStartY = e.changedTouches[0].clientY;
                  }
              }, { passive: true });

              imgContainer.addEventListener('touchend', function(e) {
                  if (e.changedTouches && e.changedTouches[0]) {
                      touchEndX = e.changedTouches[0].clientX;
                      touchEndY = e.changedTouches[0].clientY;
                      const diffX = touchEndX - touchStartX;
                      const diffY = touchEndY - touchStartY;
                      // Check for clear horizontal swipe (> 35px)
                      if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 35) {
                          if (diffX < 0) {
                              navigateImage(1); // Swiped Left -> Next image
                          } else {
                              navigateImage(-1); // Swiped Right -> Prev image
                          }
                      }
                  }
              }, { passive: true });
          }
      });
      </script>
      <style>
      .variation-card {
          border: 2px solid var(--border);
          background: var(--bg3);
          cursor: pointer;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          user-select: none;
      }
      .variation-card:hover:not(.disabled) {
          border-color: var(--accent);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      }
      .variation-card.active {
          border-color: var(--accent) !important;
          background: rgba(var(--accent-rgb, 224, 168, 0), 0.12) !important;
          box-shadow: 0 0 0 1px var(--accent), 0 4px 14px rgba(0,0,0,0.15);
      }
      .variation-card.disabled {
          opacity: 0.55;
          filter: grayscale(40%);
      }
      .color-btn {
          background: var(--bg3);
          color: var(--text2);
          border: 1px solid var(--border);
          padding: 8px 16px;
          border-radius: 30px;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
      }
      .color-btn:hover {
          border-color: var(--accent);
          color: var(--text);
      }
      .color-btn.active, .size-btn.active, .model-btn.active {
          background: var(--accent);
          color: #fff;
          border-color: var(--accent);
      }
      .size-btn, .model-btn {
          background: var(--bg3);
          color: var(--text2);
          border: 1px solid var(--border);
          padding: 8px 16px;
          border-radius: 8px;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
      }
      .size-btn:hover, .model-btn:hover {
          border-color: var(--accent);
          color: var(--text);
      }
      .size-btn:disabled, .size-btn.disabled,
      .color-btn:disabled, .color-btn.disabled {
          opacity: 0.45;
          cursor: not-allowed;
          text-decoration: line-through;
          background: var(--bg2, var(--bg3));
          color: var(--text-muted, #888);
          border-color: var(--border);
      }
      .size-btn:disabled:hover, .size-btn.disabled:hover,
      .color-btn:disabled:hover, .color-btn.disabled:hover {
          border-color: var(--border);
          color: var(--text-muted, #888);
      }
      </style>
    </div>
  </div>

  <!-- Tabs Section -->
  <div class="mt-5" id="reviews-section">
      <?php
      $rev_count = $review_count;
      ?>
      <div class="d-inline-flex p-1 rounded mb-3" style="background: var(--bg3); border: 1px solid var(--border);">
          <button class="btn product-tab-btn active px-4 py-2 bg-white shadow-sm border-0" onclick="switchTab('description')" id="tab-btn-description" style="font-weight: 500; font-size: 0.95rem; color: var(--text); border-radius: 8px;"><?= __('description') ?></button>
          <button class="btn product-tab-btn px-4 py-2 border-0" onclick="switchTab('reviews')" id="tab-btn-reviews" style="font-weight: 500; font-size: 0.95rem; color: var(--text3); background: transparent; border-radius: 8px;"><?= __('reviews') ?> (<?= $rev_count ?>)</button>
      </div>

      <div class="product-tab-content border p-4" style="background: var(--card); border-color: var(--border) !important; border-radius: 12px;">
          <!-- Description Tab -->
          <div id="tab-description">
              <div class="product-description-content mb-4" style="color:var(--text2); line-height:1.8; font-size:1rem;"><?= html_entity_decode($p['description']) ?></div>
              <?php if(isset($p['image']) && $p['image'] && file_exists('uploads/' . $p['image'])): ?>
                  <div class="mb-4 text-center">
                      <img src="uploads/<?= htmlspecialchars($p['image']) ?>" alt="<?= htmlspecialchars($p['name']) ?> description" class="img-fluid rounded" style="max-height: 400px; object-fit: contain;">
                  </div>
              <?php endif; ?>
          </div>

          <!-- Reviews Tab -->
          <div id="tab-reviews" style="display: none;">
              <div class="row g-4">
                  <div class="col-md-7">
                      <?php
                      $rev_query = "SELECT pr.*, u.first_name, u.last_name FROM product_reviews pr JOIN users u ON pr.user_id = u.id WHERE pr.product_id = $id ORDER BY pr.created_at DESC";
                      $rev_result = @mysqli_query($conn, $rev_query);
                      if ($rev_result && mysqli_num_rows($rev_result) > 0):
                          while($rev = mysqli_fetch_assoc($rev_result)):
                      ?>
                          <div class="review-item mb-4 pb-4 border-bottom">
                              <div class="d-flex align-items-center mb-2">
                                  <div class="text-warning me-2">
                                      <?php
                                      for($i=1; $i<=5; $i++) {
                                          echo $i <= $rev['rating'] ? '<i class="fas fa-star"></i>' : '<i class="far fa-star"></i>';
                                      }
                                      ?>
                                  </div>
                                  <span class="fw-bold"><?= htmlspecialchars($rev['first_name'] . ' ' . $rev['last_name']) ?></span>
                                  <span class="text-muted ms-2" style="font-size: 0.85rem;"><?= date('M j, Y', strtotime($rev['created_at'])) ?></span>
                              </div>
                              <p class="mb-0 text-muted-custom"><?= nl2br(htmlspecialchars($rev['comment'])) ?></p>
                          </div>
                      <?php 
                          endwhile;
                      else:
                      ?>
                          <p class="text-muted"><?= __('no_reviews_yet') ?></p>
                      <?php endif; ?>
                  </div>
                  <div class="col-md-5">
                      <div class="p-4" style="background: var(--bg2); border-radius: 12px;">
                          <h4 class="mb-3" style="font-size: 1.2rem;"><?= __('leave_review') ?></h4>
                          <?php if(isset($_SESSION['user_id'])): ?>
                              <form action="core/actions.php" method="POST">
                                  <input type="hidden" name="action" value="submit_review">
                                  <input type="hidden" name="product_code" value="<?= encode_id($id) ?>">
                                  <div class="mb-3">
                                      <label class="form-label text-muted-custom"><?= __('rating') ?></label>
                                      <div class="star-rating-input d-flex align-items-center mb-2" style="font-size: 1.5rem; cursor: pointer; color: var(--text-muted);">
                                          <i class="far fa-star me-1" data-rating="1"></i>
                                          <i class="far fa-star me-1" data-rating="2"></i>
                                          <i class="far fa-star me-1" data-rating="3"></i>
                                          <i class="far fa-star me-1" data-rating="4"></i>
                                          <i class="far fa-star me-1" data-rating="5"></i>
                                      </div>
                                      <input type="hidden" name="rating" id="ratingInput" required>
                                  </div>
                                  <script>
                                  document.addEventListener('DOMContentLoaded', function() {
                                      const stars = document.querySelectorAll('.star-rating-input i');
                                      const ratingInput = document.getElementById('ratingInput');
                                      
                                      stars.forEach(star => {
                                          star.addEventListener('click', function() {
                                              let rating = this.getAttribute('data-rating');
                                              ratingInput.value = rating;
                                              updateStars(rating);
                                          });
                                          
                                          star.addEventListener('mouseenter', function() {
                                              let rating = this.getAttribute('data-rating');
                                              updateStars(rating, true);
                                          });
                                          
                                          star.addEventListener('mouseleave', function() {
                                              updateStars(ratingInput.value || 0);
                                          });
                                      });

                                      function updateStars(rating, isHover = false) {
                                          stars.forEach(s => {
                                              let sRating = parseInt(s.getAttribute('data-rating'));
                                              if (sRating <= rating) {
                                                  s.classList.remove('far', 'text-muted');
                                                  s.classList.add('fas', 'text-warning');
                                              } else {
                                                  s.classList.remove('fas', 'text-warning');
                                                  s.classList.add('far');
                                              }
                                          });
                                      }
                                  });
                                  </script>
                                  <div class="mb-3">
                                      <label class="form-label text-muted-custom"><?= __('comment_optional') ?></label>
                                      <textarea name="comment" rows="3" class="form-control" style="background: var(--bg3); border: 1px solid var(--border); color: var(--text);"></textarea>
                                  </div>
                                  <button type="submit" class="btn btn-primary w-100" style="background: var(--accent); border: none;"><?= __('submit_review') ?></button>
                              </form>
                          <?php else: ?>
                              <p class="text-muted-custom"><?= __('login_to_review') ?></p>
                          <?php endif; ?>
                      </div>
                  </div>
              </div>
          </div>
      </div>
  </div>

  <script>
  function switchTab(tabId) {
      document.getElementById('tab-description').style.display = 'none';
      document.getElementById('tab-reviews').style.display = 'none';
      
      const btnDesc = document.getElementById('tab-btn-description');
      btnDesc.classList.remove('active', 'bg-white', 'shadow-sm');
      btnDesc.style.color = 'var(--text3)';
      btnDesc.style.background = 'transparent';
      
      const btnRev = document.getElementById('tab-btn-reviews');
      btnRev.classList.remove('active', 'bg-white', 'shadow-sm');
      btnRev.style.color = 'var(--text3)';
      btnRev.style.background = 'transparent';
      
      document.getElementById('tab-' + tabId).style.display = 'block';
      
      const activeBtn = document.getElementById('tab-btn-' + tabId);
      activeBtn.classList.add('active', 'bg-white', 'shadow-sm');
      activeBtn.style.color = 'var(--text)';
      activeBtn.style.background = 'white';
  }
  
  document.addEventListener("DOMContentLoaded", function() {
      if(window.location.hash === '#reviews-section' || window.location.hash === '#reviews') {
          switchTab('reviews');
      }
  });
  </script>

  <!-- Related Products Section -->
  <?php
  $cat_id = $p['category_id'];
  $related_query = "SELECT p.*, c.name as cat_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.category_id = $cat_id AND p.id != $id AND " . public_available_stock_sql() . " AND p.status = 'active' LIMIT 4";
  $related_result = mysqli_query($conn, $related_query);
  if (mysqli_num_rows($related_result) > 0):
  ?>
  <div class="mt-5 pt-5 border-top">
      <div class="d-flex justify-content-between align-items-end mb-4">
          <div>
              <div class="section-eyebrow"><?= __('discover_more') ?></div>
              <h2 class="section-title mb-0"><?= __('related_products') ?></h2>
          </div>
      </div>
      <div class="row g-3 g-md-4">
          <?php while($rp = mysqli_fetch_assoc($related_result)) { render_product_card($rp); } ?>
      </div>
  </div>
  <?php endif; ?>
</div>

<?php require_once 'includes/footer.php'; ?>
