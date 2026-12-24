<?php
require_once __DIR__ . '/core/config.php';

// Determine the base URL for URLs in sitemap
// If BASE_URL is defined, use it for sitemap; otherwise fallback to zorarwanda.com
if (defined('BASE_URL') && !empty(BASE_URL)) {
    $base_url = rtrim(BASE_URL, '/') . '/';
} else {
    $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' || (isset($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443)) ? "https://" : "http://";
    $host = $_SERVER['HTTP_HOST'] ?? 'zorarwanda.com';
    $script_dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
    $script_dir = ($script_dir === '/' || $script_dir === '.') ? '' : rtrim($script_dir, '/');
    $base_url = ($host === 'zorarwanda.com') ? 'https://zorarwanda.com/' : ($protocol . $host . ($script_dir ? $script_dir : '') . '/');
}

ob_start();
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<?xml-stylesheet type="text/xsl" href="' . htmlspecialchars($base_url . 'sitemap.xsl') . '"?>' . "\n";
?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
    <!-- Main Core Pages -->
    <url>
        <loc><?= htmlspecialchars($base_url) ?></loc>
        <changefreq>daily</changefreq>
        <priority>1.0</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'shop') ?></loc>
        <changefreq>daily</changefreq>
        <priority>0.9</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'about') ?></loc>
        <changefreq>monthly</changefreq>
        <priority>0.7</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'contact') ?></loc>
        <changefreq>monthly</changefreq>
        <priority>0.7</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'how_to_order') ?></loc>
        <changefreq>monthly</changefreq>
        <priority>0.6</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'delivery_info') ?></loc>
        <changefreq>monthly</changefreq>
        <priority>0.6</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'privacy') ?></loc>
        <changefreq>yearly</changefreq>
        <priority>0.3</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'terms') ?></loc>
        <changefreq>yearly</changefreq>
        <priority>0.3</priority>
    </url>
    <url>
        <loc><?= htmlspecialchars($base_url . 'returns') ?></loc>
        <changefreq>yearly</changefreq>
        <priority>0.4</priority>
    </url>

    <!-- Categories (only active categories that have active in-stock products) -->
    <?php
    $prod_cols = [];
    $pc_res = @mysqli_query($conn, "SHOW COLUMNS FROM products");
    if ($pc_res) {
        while ($c = mysqli_fetch_assoc($pc_res)) $prod_cols[$c['Field']] = true;
    }
    $prod_not_deleted_sql = isset($prod_cols['deleted_at']) ? " AND p.deleted_at IS NULL" : "";
    $prod_active_sql = isset($prod_cols['status']) ? " AND p.status = 'active'" : "";

    $cat_cols = [];
    $cc_res = @mysqli_query($conn, "SHOW COLUMNS FROM categories");
    if ($cc_res) {
        while ($c = mysqli_fetch_assoc($cc_res)) $cat_cols[$c['Field']] = true;
    }
    $cat_not_deleted_sql = isset($cat_cols['deleted_at']) ? " AND c.deleted_at IS NULL" : "";

    $has_trash = false;
    $tr_res = @mysqli_query($conn, "SHOW TABLES LIKE 'trash'");
    if ($tr_res && mysqli_num_rows($tr_res) > 0) $has_trash = true;
    $cat_trash_sql = $has_trash ? " AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.item_type = 'category' AND t.item_id = c.id)" : "";
    $prod_trash_sql = $has_trash ? " AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.item_type = 'product' AND t.item_id = p.id)" : "";

    $has_pc = false;
    $pc_tbl = @mysqli_query($conn, "SHOW TABLES LIKE 'product_categories'");
    if ($pc_tbl && mysqli_num_rows($pc_tbl) > 0) $has_pc = true;

    $cat_match_sql = $has_pc
        ? "(p.category_id = c.id OR EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = p.id AND pc.category_id = c.id))"
        : "p.category_id = c.id";

    $cat_sql = "SELECT DISTINCT c.id, c.name
                FROM categories c
                INNER JOIN products p ON {$cat_match_sql}
                WHERE p.stock > 0{$prod_active_sql}{$prod_not_deleted_sql}{$cat_not_deleted_sql}{$cat_trash_sql}{$prod_trash_sql}
                ORDER BY c.name ASC";
    $cat_res = mysqli_query($conn, $cat_sql);
    if ($cat_res) {
        while ($cat = mysqli_fetch_assoc($cat_res)) {
            $cat_url = $base_url . 'shop?category=' . rawurlencode(encode_id((int) $cat['id']));
            ?>
    <url>
        <loc><?= htmlspecialchars($cat_url) ?></loc>
        <changefreq>weekly</changefreq>
        <priority>0.8</priority>
    </url>
            <?php
        }
    }
    ?>

    <!-- Products (active, non-deleted, in-stock only) -->
    <?php
    $prod_sql = "SELECT p.id, p.name, p.price, p.image, p.created_at
                 FROM products p
                 WHERE p.stock > 0{$prod_active_sql}{$prod_not_deleted_sql}{$prod_trash_sql}
                 ORDER BY p.id DESC LIMIT 500";
    $prod_res = mysqli_query($conn, $prod_sql);
    if ($prod_res) {
        while ($prod = mysqli_fetch_assoc($prod_res)) {
            $prod_url = product_absolute_url((int) $prod['id']);
            if ($prod_url === '') continue;
            $lastmod = !empty($prod['created_at']) ? date('Y-m-d', strtotime($prod['created_at'])) : date('Y-m-d');
            ?>
    <url>
        <loc><?= htmlspecialchars($prod_url) ?></loc>
        <lastmod><?= $lastmod ?></lastmod>
        <changefreq>weekly</changefreq>
        <priority>0.85</priority>
        <?php if (!empty($prod['image'])): ?>
        <image:image>
            <image:loc><?= htmlspecialchars($base_url . product_image_url($prod['image'])) ?></image:loc>
            <image:title><?= htmlspecialchars($prod['name']) ?></image:title>
            <image:caption><?= htmlspecialchars($prod['name'] . ((float)($prod['price'] ?? 0) > 0 ? ' - ' . number_format((float)$prod['price'], 0) . ' RWF at Zora Online Shopping Rwanda' : ' - Zora Online Shopping Rwanda')) ?></image:caption>
        </image:image>
        <?php endif; ?>
    </url>
            <?php
        }
    }
    ?>
</urlset>
<?php
$xml_content = ob_get_clean();

// If accessed via web browser, send headers and stream XML content
if (PHP_SAPI !== 'cli') {
    if (!headers_sent()) {
        header("Content-Type: application/xml; charset=utf-8");
    }
    echo $xml_content;
} else {
    echo $xml_content;
}
