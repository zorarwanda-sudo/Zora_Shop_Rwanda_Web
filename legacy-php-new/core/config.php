<?php
// config.php
date_default_timezone_set('Africa/Kigali');
require_once __DIR__ . '/error_handler.php';
configure_site_error_handling();

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Load .env configuration
if (!function_exists('load_env')) {
    function load_env($filePath) {
        if (!file_exists($filePath)) return false;
        $lines = file($filePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        foreach ($lines as $line) {
            $line = trim($line);
            if (empty($line) || str_starts_with($line, '#')) continue;
            if (strpos($line, '=') !== false) {
                list($key, $val) = explode('=', $line, 2);
                $key = trim($key);
                $val = trim($val);
                if ((str_starts_with($val, '"') && str_ends_with($val, '"')) || (str_starts_with($val, "'") && str_ends_with($val, "'"))) {
                    $val = substr($val, 1, -1);
                }
                if (!array_key_exists($key, $_ENV)) {
                    $_ENV[$key] = $val;
                    $_SERVER[$key] = $val;
                    putenv("$key=$val");
                }
            }
        }
        return true;
    }
}
load_env(__DIR__ . '/../.env');
require_once __DIR__ . '/id_codec.php';

// Base URL Configuration (Production domain: https://zorarwanda.com/)
$http_host = $_SERVER['HTTP_HOST'] ?? '';
$is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') 
    || (isset($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443)
    || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
$proto = $is_https ? 'https://' : 'http://';

$env_base_url = trim($_ENV['BASE_URL'] ?? '');

if (!empty($http_host)) {
    // If on live zorarwanda.com domain or any production domain
    if (stripos($http_host, 'zorarwanda.com') !== false) {
        $final_base_url = 'https://zorarwanda.com/';
    } elseif (stripos($http_host, 'localhost') === false && stripos($http_host, '127.0.0.1') === false) {
        // Other live production domain/server
        $script_dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
        $script_dir = ($script_dir === '/' || $script_dir === '.') ? '' : rtrim($script_dir, '/');
        $script_dir = preg_replace('#/(core|admin|includes)$#i', '', $script_dir);
        $final_base_url = (!empty($env_base_url) && stripos($env_base_url, 'localhost') === false)
            ? rtrim($env_base_url, '/') . '/' 
            : $proto . $http_host . ($script_dir ? $script_dir : '') . '/';
    } else {
        // Localhost development
        if (!empty($env_base_url) && stripos($env_base_url, 'localhost') !== false) {
            $final_base_url = rtrim($env_base_url, '/') . '/';
        } else {
            $script_dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
            $script_dir = ($script_dir === '/' || $script_dir === '.') ? '' : rtrim($script_dir, '/');
            $script_dir = preg_replace('#/(core|admin|includes)$#i', '', $script_dir);
            $final_base_url = $proto . $http_host . ($script_dir ? $script_dir : '') . '/';
        }
    }
} else {
    // CLI, cron, or fallback
    $final_base_url = (!empty($env_base_url) && stripos($env_base_url, 'localhost') === false) 
        ? rtrim($env_base_url, '/') . '/' 
        : 'https://zorarwanda.com/';
}

if (!defined('BASE_URL')) {
    define('BASE_URL', $final_base_url);
}
$host = BASE_URL;

$db_host = $_ENV['DB_HOST'] ?? 'localhost';
$db_user = $_ENV['DB_USER'] ?? 'root';
$db_pass = $_ENV['DB_PASS'] ?? '';
$db_name = $_ENV['DB_NAME'] ?? 'zora_shop';

// Create connection without database first to check/create it
$conn = mysqli_connect($db_host, $db_user, $db_pass, $db_name);

if (!$conn) {
    error_log('Database connection failed: ' . mysqli_connect_error());
    render_site_error_page(503);
}

mysqli_set_charset($conn, "utf8mb4");
@mysqli_query($conn, "SET NAMES 'utf8mb4' COLLATE 'utf8mb4_unicode_ci'");
@mysqli_query($conn, "SET time_zone = '" . date('P') . "'");

// Helper function to resolve optimized WebP image URL with graceful fallback
if (!function_exists('product_image_url')) {
    function product_image_url($filename, $prefix = '') {
        if (empty($filename)) return '';
        $clean_file = ltrim($filename, '/');
        $webp_name = preg_replace('/\.(jpe?g|png)$/i', '.webp', $clean_file);
        
        static $webp_cache = [];
        if (!isset($webp_cache[$clean_file])) {
            $root_dir = is_dir(__DIR__ . '/../uploads') ? realpath(__DIR__ . '/..') : (is_dir(__DIR__ . '/uploads') ? realpath(__DIR__) : dirname(__DIR__));
            $webp_path = $root_dir . '/uploads/' . $webp_name;
            $webp_cache[$clean_file] = ($webp_name !== $clean_file && file_exists($webp_path)) ? $webp_name : $clean_file;
        }
        
        return $prefix . 'uploads/' . $webp_cache[$clean_file];
    }
}

// Function to sanitize inputs for database queries while safely allowing special characters (like '&', quotes, etc.)
if (!function_exists('clean_input')) {
    function clean_input($conn, $data) {
        if (!is_string($data)) {
            return $data;
        }
        $data = trim($data);
        // Preserve special characters (like '&', '-', '/', quotes) in database without converting to &amp;
        return mysqli_real_escape_string($conn, $data);
    }
}

// Function to decode and normalize sizes from Tagify JSON, comma-separated strings, or single values
if (!function_exists('parse_clean_sizes')) {
    function parse_clean_sizes($vSize) {
        $sizes_arr = [];
        if (!empty($vSize)) {
            $raw = stripslashes(html_entity_decode((string)$vSize));
            $d = json_decode($raw, true);
            if (is_array($d)) {
                foreach ($d as $item) {
                    $val = trim(is_array($item) ? ($item['value'] ?? '') : $item);
                    if ($val !== '') $sizes_arr[] = $val;
                }

            } else {
                $parts = explode(',', $raw);
                foreach ($parts as $p) {
                    $p = trim($p);
                    if ($p !== '') $sizes_arr[] = $p;
                }
            }
        }
        $sizes_arr = array_values(array_unique($sizes_arr));
        return [$sizes_arr, implode(', ', $sizes_arr)];
    }
}

if (!function_exists('public_available_stock_sql')) {
    function public_available_stock_sql($alias = 'p') {
        $alias = preg_replace('/[^a-zA-Z0-9_]/', '', $alias);
        return "($alias.stock > 0 OR EXISTS (SELECT 1 FROM product_images pi_stock WHERE pi_stock.product_id = $alias.id AND COALESCE(pi_stock.stock, 0) > 0) OR EXISTS (SELECT 1 FROM product_inventory inv_stock WHERE inv_stock.product_id = $alias.id AND COALESCE(inv_stock.stock, 0) > 0))";
    }
}

// Language system
if (isset($_GET['lang'])) {
    $allowed_langs = ['en', 'rw'];
    if (in_array($_GET['lang'], $allowed_langs)) {
        $_SESSION['lang'] = $_GET['lang'];
    }
}
$lang = isset($_SESSION['lang']) ? $_SESSION['lang'] : 'en';
$is_rw = ($lang === 'rw');

// Load translations
$translations = [];
$lang_file = __DIR__ . '/../includes/lang/' . $lang . '.php';
if (file_exists($lang_file)) {
    $translations = require $lang_file;
} else {
    $lang_file_en = __DIR__ . '/../includes/lang/en.php';
    if (file_exists($lang_file_en)) {
        $translations = require $lang_file_en;
    }
}

if (!function_exists('category_label')) {
    function category_label(array $category): string {
        global $lang;
        $localized = $lang === 'rw'
            ? ($category['name_rw'] ?? $category['cat_name_rw'] ?? '')
            : ($category['name_en'] ?? $category['cat_name_en'] ?? '');
        $fallback = $category['name'] ?? $category['cat_name'] ?? '';
        return trim((string)$localized) !== '' ? (string)$localized : (string)$fallback;
    }
}

if (!function_exists('__')) {
    function __($key, $replacements = [], $default = null) {
        global $translations;
        
        // Allow passing default fallback string as second parameter: __('key', 'Default text')
        if (is_string($replacements)) {
            $default = $replacements;
            $replacements = [];
        }
        
        $text = isset($translations[$key]) ? $translations[$key] : ($default !== null ? $default : $key);
        
        if (is_array($replacements) && !empty($replacements)) {
            foreach ($replacements as $k => $v) {
                $text = str_replace(':' . $k, (string)$v, $text);
            }
        }
        return $text;
    }
}

// Run schema initialization and table checks once (skipped on normal page loads for maximum performance)
if (!file_exists(__DIR__ . '/.db_installed') || isset($_GET['init_db'])) {
    $tables = [
    "CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        first_name VARCHAR(50) NOT NULL,
        last_name VARCHAR(50) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role ENUM('user', 'admin', 'store_manager', 'rider') DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )",
    "CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        icon VARCHAR(50) DEFAULT 'fas fa-box'
    )",
    "CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        image VARCHAR(255) DEFAULT 'default_product.jpg',
        stock INT DEFAULT 0,
        rating DECIMAL(3,1) DEFAULT 0.0,
        is_featured TINYINT(1) DEFAULT 0,
        is_new TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    )",
    "CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_number VARCHAR(50) UNIQUE,
        user_id INT,
        total_amount DECIMAL(10,2) NOT NULL,
        shipping_name VARCHAR(100),
        shipping_address TEXT,
        shipping_city VARCHAR(100),
        shipping_state VARCHAR(100),
        shipping_zip VARCHAR(20),
        shipping_country VARCHAR(100),
        shipping_method VARCHAR(50),
        payment_method VARCHAR(50),
        status ENUM('Pending', 'Processing', 'Shipped', 'Delivery Requested', 'Delivered', 'Cancelled', 'Declined', 'Failed') DEFAULT 'Pending',
        delivery_deadline DATETIME DEFAULT NULL,
        restocked TINYINT(1) DEFAULT 0,
        stock_deducted TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )",
    "CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT,
        product_id INT,
        color VARCHAR(50),
        quantity INT NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    )",
    "CREATE TABLE IF NOT EXISTS product_images (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT,
        color_name VARCHAR(150) NULL DEFAULT NULL,
        image_path VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )",
    "CREATE TABLE IF NOT EXISTS wishlist (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        UNIQUE KEY user_product (user_id, product_id)
    )",
    "CREATE TABLE IF NOT EXISTS product_reviews (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        user_id INT NOT NULL,
        rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
        comment TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )",
    "CREATE TABLE IF NOT EXISTS rwanda_locations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        type ENUM('province', 'district', 'sector', 'cell', 'village') NOT NULL,
        parent_id INT DEFAULT NULL,
        name VARCHAR(100) NOT NULL,
        delivery_fee DECIMAL(10,2) DEFAULT 0.00,
        FOREIGN KEY (parent_id) REFERENCES rwanda_locations(id) ON DELETE CASCADE
    )",
    "CREATE TABLE IF NOT EXISTS delivery_methods (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )",
    "CREATE TABLE IF NOT EXISTS coupons (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NULL DEFAULT NULL,
        code VARCHAR(50) NOT NULL UNIQUE,
        discount_type ENUM('percentage', 'fixed') DEFAULT 'percentage',
        discount_value DECIMAL(10,2) NOT NULL,
        expiry_date DATE,
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )",
    "CREATE TABLE IF NOT EXISTS support_tickets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        customer_name VARCHAR(100) NOT NULL,
        customer_email VARCHAR(100) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        status ENUM('open', 'in_progress', 'closed') DEFAULT 'open',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )",
    "CREATE TABLE IF NOT EXISTS pages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NOT NULL UNIQUE,
        content TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )",
    "CREATE TABLE IF NOT EXISTS admin_notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        message VARCHAR(255) NOT NULL,
        link VARCHAR(255) DEFAULT '#',
        is_read TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )",
    "CREATE TABLE IF NOT EXISTS settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        setting_key VARCHAR(100) NOT NULL UNIQUE,
        setting_value TEXT
    )",
    "CREATE TABLE IF NOT EXISTS user_notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        message VARCHAR(255) NOT NULL,
        link VARCHAR(255) DEFAULT '#',
        is_read TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )",
    "CREATE TABLE IF NOT EXISTS payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        user_id INT NULL,
        amount DECIMAL(10,2) NOT NULL,
        payment_method VARCHAR(100) NOT NULL DEFAULT 'Cash on Delivery',
        transaction_id VARCHAR(100) NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'Paid',
        payment_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY (order_id),
        KEY (user_id)
    )"
];

foreach ($tables as $sql) {
    mysqli_query($conn, $sql);
}

// Add order_notes column if it doesn't exist
$check_col = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'order_notes'");
if (mysqli_num_rows($check_col) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN order_notes TEXT");
}

// Add new shipping location columns
$check_phone = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'shipping_phone'");
if (mysqli_num_rows($check_phone) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_phone VARCHAR(20) AFTER total_amount");
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_province INT");
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_district INT");
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_sector INT");
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_cell INT");
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_village INT");
}

$check_dm = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'delivery_method_id'");
if (mysqli_num_rows($check_dm) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN delivery_method_id INT AFTER shipping_method");
}

$check_guest = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'guest_email'");
if (mysqli_num_rows($check_guest) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN guest_email VARCHAR(100) AFTER user_id");
}

// Check if delivery methods are empty, if so insert defaults
$dm_check = mysqli_query($conn, "SELECT id FROM delivery_methods LIMIT 1");
if ($dm_check && mysqli_num_rows($dm_check) == 0) {
    mysqli_query($conn, "INSERT INTO delivery_methods (name, price) VALUES ('Fee Delivery', 2000), ('Express Delivery', 5000), ('Pick Up In Store', 0)");
}

// clean_input is defined globally above

// Check if an admin exists, if not create default admin
$admin_check = mysqli_query($conn, "SELECT id FROM users WHERE role = 'admin' LIMIT 1");
if (mysqli_num_rows($admin_check) == 0) {
    $admin_pass = password_hash('admin123', PASSWORD_DEFAULT);
    mysqli_query($conn, "INSERT INTO users (first_name, last_name, email, password, role) VALUES ('Admin', 'User', 'admin@luxemarket.com', '$admin_pass', 'admin')");
}

// Removed default categories insertion to allow empty database as requested

// Add parent_id to categories
$check_parent = mysqli_query($conn, "SHOW COLUMNS FROM categories LIKE 'parent_id'");
if (mysqli_num_rows($check_parent) == 0) {
    mysqli_query($conn, "ALTER TABLE categories ADD COLUMN parent_id INT DEFAULT NULL AFTER id");
    mysqli_query($conn, "ALTER TABLE categories ADD FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE CASCADE");
}

// Add sizes and colors to products
$check_sizes = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'sizes'");
if (mysqli_num_rows($check_sizes) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN sizes VARCHAR(255) DEFAULT NULL AFTER is_new");
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN colors VARCHAR(255) DEFAULT NULL AFTER sizes");
}

// Add size to order_items
$check_order_size = mysqli_query($conn, "SHOW COLUMNS FROM order_items LIKE 'size'");
if (mysqli_num_rows($check_order_size) == 0) {
    mysqli_query($conn, "ALTER TABLE order_items ADD COLUMN size VARCHAR(50) DEFAULT NULL AFTER product_id");
}

// Add product_id to coupons
$check_coupon_prod = mysqli_query($conn, "SHOW COLUMNS FROM coupons LIKE 'product_id'");
if (mysqli_num_rows($check_coupon_prod) == 0) {
    mysqli_query($conn, "ALTER TABLE coupons ADD COLUMN product_id INT NULL DEFAULT NULL AFTER id");
    mysqli_query($conn, "ALTER TABLE coupons ADD FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE");
}

// Add image to categories
$check_cat_image = mysqli_query($conn, "SHOW COLUMNS FROM categories LIKE 'image'");
if (mysqli_num_rows($check_cat_image) == 0) {
    mysqli_query($conn, "ALTER TABLE categories ADD COLUMN image VARCHAR(255) DEFAULT NULL AFTER icon");
}

// Store both storefront languages without changing the category identifier used by products.
$check_cat_name_en = mysqli_query($conn, "SHOW COLUMNS FROM categories LIKE 'name_en'");
if ($check_cat_name_en && mysqli_num_rows($check_cat_name_en) == 0) {
    mysqli_query($conn, "ALTER TABLE categories ADD COLUMN name_en VARCHAR(255) NULL AFTER name");
}
$check_cat_name_rw = mysqli_query($conn, "SHOW COLUMNS FROM categories LIKE 'name_rw'");
if ($check_cat_name_rw && mysqli_num_rows($check_cat_name_rw) == 0) {
    mysqli_query($conn, "ALTER TABLE categories ADD COLUMN name_rw VARCHAR(255) NULL AFTER name_en");
}

// Seed the storefront category structure once, leaving images empty for admin uploads.
$storefront_categories = [
    'Abana' => 'Children',
    'Amasaha' => 'Watches',
    'Amatara' => 'Lighting',
    'Books' => 'Books',
    'Ibikapu' => 'Bags',
    'Ibindi' => 'Other',
    'Ibinyabiziga' => 'Vehicles',
    'Ibya siporo' => 'Sports',
    'Ibyo mu gikoni' => 'Kitchen',
    'Ibyo mu rugo' => 'Home',
    'Ikoranabuhanga' => 'Technology',
    'Imiringa' => 'Tubes',
    'Imisatsi' => 'Hair',
    'Imitako' => 'Jewelry',
    'Imyambaro' => 'Clothing',
    'Inkweto' => 'Shoes',
    'Ubuzima' => 'Health',
    'Ubwiza' => 'Beauty'
];
foreach ($storefront_categories as $category_name => $category_name_en) {
    $category_escaped = mysqli_real_escape_string($conn, $category_name);
    $category_en_escaped = mysqli_real_escape_string($conn, $category_name_en);
    mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, icon, image) SELECT '$category_escaped', '$category_en_escaped', '$category_escaped', 'fas fa-box', NULL FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = '$category_escaped' AND parent_id IS NULL)");
    mysqli_query($conn, "UPDATE categories SET name_en = '$category_en_escaped', name_rw = '$category_escaped' WHERE name = '$category_escaped' AND parent_id IS NULL");
}
$home_category_q = mysqli_query($conn, "SELECT id FROM categories WHERE name = 'Ibyo mu rugo' AND parent_id IS NULL LIMIT 1");
if ($home_category_q && ($home_category_row = mysqli_fetch_assoc($home_category_q))) {
    $home_category_id = (int)$home_category_row['id'];
    $home_subcategories = [
        'ibikoresho' => 'Household Items',
        'imikino' => 'Games',
        'mubwogero' => 'Bathroom',
        'mucyumba' => 'Living Room',
        'muri saloon' => 'Salon'
    ];
    foreach ($home_subcategories as $subcategory_name => $subcategory_name_en) {
        $subcategory_escaped = mysqli_real_escape_string($conn, $subcategory_name);
        $subcategory_en_escaped = mysqli_real_escape_string($conn, $subcategory_name_en);
        mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, parent_id, icon, image) SELECT '$subcategory_escaped', '$subcategory_en_escaped', '$subcategory_escaped', $home_category_id, 'fas fa-box', NULL FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = '$subcategory_escaped' AND parent_id = $home_category_id)");
        mysqli_query($conn, "UPDATE categories SET name_en = '$subcategory_en_escaped', name_rw = '$subcategory_escaped' WHERE name = '$subcategory_escaped' AND parent_id = $home_category_id");
    }
}
$vehicle_category_q = mysqli_query($conn, "SELECT id FROM categories WHERE name = 'Ibinyabiziga' AND parent_id IS NULL LIMIT 1");
if ($vehicle_category_q && ($vehicle_category_row = mysqli_fetch_assoc($vehicle_category_q))) {
    $vehicle_category_id = (int)$vehicle_category_row['id'];
    mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, parent_id, icon, image) SELECT 'imodoka', 'Cars', 'imodoka', $vehicle_category_id, 'fas fa-box', NULL FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'imodoka' AND parent_id = $vehicle_category_id)");
}

mysqli_query($conn, "UPDATE categories SET name_en = COALESCE(NULLIF(name_en, ''), name), name_rw = COALESCE(NULLIF(name_rw, ''), name)");

// Add discount_expiry to products
$check_discount_expiry = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'discount_expiry'");
if (mysqli_num_rows($check_discount_expiry) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN discount_expiry DATETIME DEFAULT NULL AFTER price");
}

// Product management fields and many-to-many category support
$check_product_status = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'status'");
if ($check_product_status && mysqli_num_rows($check_product_status) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN status ENUM('draft', 'active') NOT NULL DEFAULT 'active' AFTER is_new");
}
$check_product_tags = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'tags'");
if ($check_product_tags && mysqli_num_rows($check_product_tags) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN tags TEXT NULL AFTER status");
}
$check_base_stock = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'base_stock'");
if ($check_base_stock && mysqli_num_rows($check_base_stock) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN base_stock INT NULL DEFAULT NULL AFTER stock");
}
mysqli_query($conn, "CREATE TABLE IF NOT EXISTS product_categories (
    product_id INT NOT NULL,
    category_id INT NOT NULL,
    PRIMARY KEY (product_id, category_id),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
)");

// Add delivery_deadline to orders
$check_delivery_deadline = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'delivery_deadline'");
if (mysqli_num_rows($check_delivery_deadline) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN delivery_deadline DATETIME DEFAULT NULL AFTER status");
}

// Add restocked column if not exists
$check_restocked = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'restocked'");
if ($check_restocked && mysqli_num_rows($check_restocked) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN restocked TINYINT(1) DEFAULT 0");
}

// Apply expired discount cleanup
mysqli_query($conn, "UPDATE products SET discount_price = NULL, discount_expiry = NULL WHERE discount_expiry IS NOT NULL AND discount_expiry < NOW()");

// Add expires_at to user_notifications
$check_notif_expiry = mysqli_query($conn, "SHOW COLUMNS FROM user_notifications LIKE 'expires_at'");
if (mysqli_num_rows($check_notif_expiry) == 0) {
    mysqli_query($conn, "ALTER TABLE user_notifications ADD COLUMN expires_at DATETIME DEFAULT NULL AFTER link");
}

// Cleanup expired notifications
mysqli_query($conn, "DELETE FROM user_notifications WHERE expires_at IS NOT NULL AND expires_at <= NOW()");

// Migration: Add cancel_reason and cancelled_at columns to orders
$check_cancel_reason = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'cancel_reason'");
if (mysqli_num_rows($check_cancel_reason) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN cancel_reason VARCHAR(255) DEFAULT NULL");
}
$check_cancelled_at = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'cancelled_at'");
if (mysqli_num_rows($check_cancelled_at) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN cancelled_at DATETIME DEFAULT NULL");
}

// Migration: Add stock_deducted column if not exists
$check_sdeduct = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'stock_deducted'");
if (mysqli_num_rows($check_sdeduct) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN stock_deducted TINYINT(1) DEFAULT 0 AFTER restocked");
}

// Ensure the enum is updated for Delivery Requested
mysqli_query($conn, "ALTER TABLE orders MODIFY COLUMN status ENUM('Pending', 'Processing', 'Shipped', 'Delivery Requested', 'Delivered', 'Cancelled', 'Declined', 'Failed') DEFAULT 'Pending'");

// Add Rider system updates
$check_rider = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'rider_id'");
if (mysqli_num_rows($check_rider) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN rider_id INT NULL");
    mysqli_query($conn, "ALTER TABLE orders ADD CONSTRAINT fk_rider FOREIGN KEY (rider_id) REFERENCES users(id) ON DELETE SET NULL");
}

// Add Delivered By column
$check_del_by = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'delivered_by'");
if (mysqli_num_rows($check_del_by) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN delivered_by INT NULL");
    mysqli_query($conn, "ALTER TABLE orders ADD CONSTRAINT fk_del_by FOREIGN KEY (delivered_by) REFERENCES users(id) ON DELETE SET NULL");
}

// Add other missing columns safely
$check_deleted = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'deleted_at'");
if (mysqli_num_rows($check_deleted) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN deleted_at DATETIME NULL DEFAULT NULL");
}
$check_gate = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'shipping_gate'");
if (mysqli_num_rows($check_gate) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN shipping_gate VARCHAR(50) NULL DEFAULT NULL AFTER shipping_village");
}
$check_proof = mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'delivery_proof'");
if (mysqli_num_rows($check_proof) == 0) {
    mysqli_query($conn, "ALTER TABLE orders ADD COLUMN delivery_proof VARCHAR(255) NULL DEFAULT NULL");
}

// Ensure product_images has variation support columns
$check_pi_price = mysqli_query($conn, "SHOW COLUMNS FROM product_images LIKE 'price'");
if ($check_pi_price && mysqli_num_rows($check_pi_price) == 0) {
    mysqli_query($conn, "ALTER TABLE product_images ADD COLUMN price DECIMAL(10,2) NULL DEFAULT NULL AFTER image_path");
}
$check_pi_stock = mysqli_query($conn, "SHOW COLUMNS FROM product_images LIKE 'stock'");
if ($check_pi_stock && mysqli_num_rows($check_pi_stock) == 0) {
    mysqli_query($conn, "ALTER TABLE product_images ADD COLUMN stock INT NULL DEFAULT NULL AFTER price");
}
$check_pi_gallery = mysqli_query($conn, "SHOW COLUMNS FROM product_images LIKE 'is_gallery'");
if ($check_pi_gallery && mysqli_num_rows($check_pi_gallery) == 0) {
    mysqli_query($conn, "ALTER TABLE product_images ADD COLUMN is_gallery TINYINT(1) DEFAULT 0 AFTER stock");
}
$check_pi_vname = mysqli_query($conn, "SHOW COLUMNS FROM product_images LIKE 'variant_name'");
if ($check_pi_vname && mysqli_num_rows($check_pi_vname) == 0) {
    mysqli_query($conn, "ALTER TABLE product_images ADD COLUMN variant_name VARCHAR(255) NULL DEFAULT NULL AFTER product_id");
}
mysqli_query($conn, "ALTER TABLE product_images MODIFY COLUMN color_name VARCHAR(150) NULL DEFAULT NULL");
@mysqli_query($conn, "ALTER TABLE order_items CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
@mysqli_query($conn, "ALTER TABLE product_inventory CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
@mysqli_query($conn, "ALTER TABLE product_images CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
@mysqli_query($conn, "ALTER TABLE products CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
@mysqli_query($conn, "UPDATE product_images pi_extra JOIN product_images pi_main ON pi_extra.product_id = pi_main.product_id AND pi_main.is_gallery = 0 AND ((pi_extra.variant_name IS NOT NULL AND pi_extra.variant_name != '' AND pi_extra.variant_name = pi_main.variant_name) OR (pi_extra.color_name IS NOT NULL AND pi_extra.color_name != '' AND LOWER(pi_extra.color_name) != 'gallery' AND pi_extra.color_name = pi_main.color_name)) SET pi_extra.stock = pi_main.stock WHERE pi_extra.is_gallery = 1 AND (pi_extra.stock IS NULL OR pi_extra.stock = 0)");

    @touch(__DIR__ . '/.db_installed');
}

// Keep bilingual category fields and the reference category tree available on existing installs.
$check_cat_name_en_runtime = mysqli_query($conn, "SHOW COLUMNS FROM categories LIKE 'name_en'");
if ($check_cat_name_en_runtime && mysqli_num_rows($check_cat_name_en_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE categories ADD COLUMN name_en VARCHAR(255) NULL AFTER name");
}
$check_cat_name_rw_runtime = mysqli_query($conn, "SHOW COLUMNS FROM categories LIKE 'name_rw'");
if ($check_cat_name_rw_runtime && mysqli_num_rows($check_cat_name_rw_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE categories ADD COLUMN name_rw VARCHAR(255) NULL AFTER name_en");
}
$category_seed_check = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'category_defaults_seeded' LIMIT 1");
if ($category_seed_check === false) {
    error_log('Unable to check category defaults migration: ' . mysqli_error($conn));
} elseif (mysqli_num_rows($category_seed_check) === 0) {
    $category_seed_success = true;
    $runtime_categories = [
        'Abana' => 'Children', 'Amasaha' => 'Watches', 'Amatara' => 'Lighting',
        'Books' => 'Books', 'Ibikapu' => 'Bags', 'Ibindi' => 'Other',
        'Ibinyabiziga' => 'Vehicles', 'Ibya siporo' => 'Sports',
        'Ibyo mu gikoni' => 'Kitchen', 'Ibyo mu rugo' => 'Home',
        'Ikoranabuhanga' => 'Technology', 'Imiringa' => 'Necklace',
        'Imisatsi' => 'Hair', 'Imitako' => 'Jewelry', 'Imyambaro' => 'Clothing',
        'Inkweto' => 'Shoes', 'Ubuzima' => 'Health', 'Ubwiza' => 'Beauty'
    ];
    foreach ($runtime_categories as $rw_name => $en_name) {
        $rw = mysqli_real_escape_string($conn, $rw_name);
        $en = mysqli_real_escape_string($conn, $en_name);
        if (!mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, icon, image) SELECT '$rw', '$en', '$rw', 'fas fa-box', NULL FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE parent_id IS NULL AND (name='$rw' OR name_en='$en' OR name_rw='$rw'))")) {
            $category_seed_success = false;
        }
    }
    $runtime_parent_q = mysqli_query($conn, "SELECT id FROM categories WHERE parent_id IS NULL AND (name='Ibyo mu rugo' OR name_en='Home' OR name_rw='Ibyo mu rugo') LIMIT 1");
    if ($runtime_parent_q === false) {
        $category_seed_success = false;
    }
    if ($runtime_parent_q && ($runtime_parent = mysqli_fetch_assoc($runtime_parent_q))) {
        $runtime_parent_id = (int)$runtime_parent['id'];
        $runtime_children = [
            'ibikoresho' => 'Household Items', 'imikino' => 'Games',
            'mubwogero' => 'Bathroom', 'mucyumba' => 'Living Room', 'muri saloon' => 'Salon'
        ];
        foreach ($runtime_children as $rw_name => $en_name) {
            $rw = mysqli_real_escape_string($conn, $rw_name);
            $en = mysqli_real_escape_string($conn, $en_name);
            if (!mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, parent_id, icon, image) SELECT '$rw', '$en', '$rw', $runtime_parent_id, 'fas fa-box', NULL FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE parent_id=$runtime_parent_id AND (name='$rw' OR name_en='$en' OR name_rw='$rw'))")) {
                $category_seed_success = false;
            }
        }
    }
    $runtime_vehicle_q = mysqli_query($conn, "SELECT id FROM categories WHERE parent_id IS NULL AND (name='Ibinyabiziga' OR name_en='Vehicles' OR name_rw='Ibinyabiziga') LIMIT 1");
    if ($runtime_vehicle_q === false) {
        $category_seed_success = false;
    }
    if ($runtime_vehicle_q && ($runtime_vehicle = mysqli_fetch_assoc($runtime_vehicle_q))) {
        $runtime_vehicle_id = (int)$runtime_vehicle['id'];
        if (!mysqli_query($conn, "INSERT INTO categories (name, name_en, name_rw, parent_id, icon, image) SELECT 'imodoka', 'Cars', 'imodoka', $runtime_vehicle_id, 'fas fa-box', NULL FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE parent_id=$runtime_vehicle_id AND (name='imodoka' OR name_en='Cars' OR name_rw='imodoka'))")) {
            $category_seed_success = false;
        }
    }
    if ($category_seed_success) {
        if (!mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('category_defaults_seeded', '1') ON DUPLICATE KEY UPDATE setting_value = '1'")) {
            error_log('Unable to record category defaults migration: ' . mysqli_error($conn));
        }
    } else {
        error_log('Unable to seed one or more default categories: ' . mysqli_error($conn));
    }
}

// Run product-management migrations on existing installations as well as fresh installs.
$check_product_status_runtime = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'status'");
if ($check_product_status_runtime && mysqli_num_rows($check_product_status_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN status ENUM('draft', 'active') NOT NULL DEFAULT 'active' AFTER is_new");
}
$check_product_tags_runtime = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'tags'");
if ($check_product_tags_runtime && mysqli_num_rows($check_product_tags_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN tags TEXT NULL AFTER status");
}
$check_product_brand_runtime = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'brand'");
if ($check_product_brand_runtime && mysqli_num_rows($check_product_brand_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN brand VARCHAR(150) NULL AFTER name");
}
$check_product_sku_runtime = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'sku'");
if ($check_product_sku_runtime && mysqli_num_rows($check_product_sku_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN sku VARCHAR(100) NULL AFTER brand");
}
$check_short_description_runtime = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'short_description'");
if ($check_short_description_runtime && mysqli_num_rows($check_short_description_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN short_description VARCHAR(500) NULL AFTER name");
}
$check_base_stock_runtime = mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'base_stock'");
if ($check_base_stock_runtime && mysqli_num_rows($check_base_stock_runtime) == 0) {
    mysqli_query($conn, "ALTER TABLE products ADD COLUMN base_stock INT NULL DEFAULT NULL AFTER stock");
}
mysqli_query($conn, "CREATE TABLE IF NOT EXISTS product_categories (
    product_id INT NOT NULL,
    category_id INT NOT NULL,
    PRIMARY KEY (product_id, category_id),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
)");

// Global settings cache: load all key-value settings in one single query
$settings = [];
$settings_query = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings");
if ($settings_query) {
    while ($s_row = mysqli_fetch_assoc($settings_query)) {
        $settings[$s_row['setting_key']] = $s_row['setting_value'];
    }
}

if (!function_exists('get_setting')) {
    function get_setting($key, $default = '') {
        global $settings;
        return htmlspecialchars($settings[$key] ?? $default);
    }
}

if (!function_exists('get_setting_raw')) {
    function get_setting_raw($key, $default = '') {
        global $settings;
        return $settings[$key] ?? $default;
    }
}

// Helper function: Ensure payment record exists for Delivered orders only
if (!function_exists('sync_order_payment')) {
    function sync_order_payment($conn, $order_id, $status = null) {
        $order_id = (int)$order_id;
        if ($order_id <= 0) return;

        if ($status === null) {
            $q = mysqli_query($conn, "SELECT status FROM orders WHERE id = $order_id");
            if ($q && $r = mysqli_fetch_assoc($q)) {
                $status = $r['status'];
            }
        }

        if (strtolower((string)$status) === 'delivered') {
            // Check if payment already recorded for this order
            $chk = mysqli_query($conn, "SELECT id FROM payments WHERE order_id = $order_id");
            if ($chk && mysqli_num_rows($chk) == 0) {
                $ord_res = mysqli_query($conn, "SELECT user_id, total_amount, payment_method, order_number, created_at FROM orders WHERE id = $order_id");
                if ($ord_row = mysqli_fetch_assoc($ord_res)) {
                    $uid = !empty($ord_row['user_id']) ? (int)$ord_row['user_id'] : "NULL";
                    $amt = (float)$ord_row['total_amount'];
                    $pm = clean_input($conn, !empty($ord_row['payment_method']) ? $ord_row['payment_method'] : 'Cash on Delivery');
                    $order_num = !empty($ord_row['order_number']) ? $ord_row['order_number'] : str_pad($order_id, 5, '0', STR_PAD_LEFT);
                    $tx = 'TXN-' . $order_num;
                    $pay_date = date('Y-m-d H:i:s');
                    
                    $sql = "INSERT INTO payments (order_id, user_id, amount, payment_method, transaction_id, status, payment_date, created_at) 
                            VALUES ($order_id, $uid, $amt, '$pm', '$tx', 'Paid', '$pay_date', NOW())";
                    mysqli_query($conn, $sql);
                }
            }
        } else {
            // Order is not delivered: remove from payments table so payments contains delivered orders only
            mysqli_query($conn, "DELETE FROM payments WHERE order_id = $order_id");
        }
    }
}

// Helper function to iteratively cascade delivery fee updates to all child tiers
if (!function_exists('cascade_delivery_fee_update')) {
    function cascade_delivery_fee_update($conn, $loc_ids, $fee) {
        if (!is_array($loc_ids)) {
            $loc_ids = [(int)$loc_ids];
        }
        $loc_ids = array_filter(array_map('intval', $loc_ids));
        if (empty($loc_ids)) return 0;
        
        $fee = (float)$fee;
        $total_updated = 0;
        
        // Update root targets
        $in = implode(',', $loc_ids);
        mysqli_query($conn, "UPDATE rwanda_locations SET delivery_fee = $fee WHERE id IN ($in)");
        $total_updated += mysqli_affected_rows($conn);
        
        // Iteratively update children up to 5 tiers deep (province -> district -> sector -> cell -> village)
        $current_parents = $loc_ids;
        for ($depth = 0; $depth < 5; $depth++) {
            if (empty($current_parents)) break;
            $parent_in = implode(',', $current_parents);
            $res = mysqli_query($conn, "SELECT id FROM rwanda_locations WHERE parent_id IN ($parent_in)");
            $child_ids = [];
            while ($r = mysqli_fetch_assoc($res)) {
                $child_ids[] = (int)$r['id'];
            }
            if (empty($child_ids)) break;
            
            $child_in = implode(',', $child_ids);
            mysqli_query($conn, "UPDATE rwanda_locations SET delivery_fee = $fee WHERE id IN ($child_in)");
            $total_updated += mysqli_affected_rows($conn);
            $current_parents = $child_ids;
        }
        
        return $total_updated;
    }
}

// Helper function to restore stock when an order is cancelled
if (!function_exists('restock_order_items')) {
    function sync_product_stock_status($conn, $product_id) {
        $product_id = (int)$product_id;
        if ($product_id <= 0) return false;

        $stock_q = mysqli_query($conn, "SELECT stock FROM products WHERE id = $product_id LIMIT 1");
        if (!$stock_q || mysqli_num_rows($stock_q) === 0) return false;
        $stock_row = mysqli_fetch_assoc($stock_q);
        $total_stock = (int)($stock_row['stock'] ?? 0);

        if ($total_stock <= 0) {
            $updated = (bool)mysqli_query($conn, "UPDATE products SET status = 'draft' WHERE id = $product_id");
            $link = function_exists('product_url') ? mysqli_real_escape_string($conn, product_url($product_id)) : mysqli_real_escape_string($conn, 'product.php?id=' . $product_id);
            mysqli_query($conn, "DELETE FROM user_notifications WHERE link = '$link' AND message LIKE 'Special Offer:%'");
            return $updated;
        }

        return true;
    }

    function sync_all_out_of_stock_product_statuses($conn) {
        $sql = "UPDATE products p SET p.status = 'draft'
                WHERE p.status = 'active'
                AND COALESCE(p.stock, 0) <= 0
                AND NOT EXISTS (
                    SELECT 1 FROM product_images pi
                    WHERE pi.product_id = p.id
                      AND pi.is_gallery = 0
                      AND COALESCE(pi.stock, 0) > 0
                )
                AND NOT EXISTS (
                    SELECT 1 FROM product_inventory inv
                    WHERE inv.product_id = p.id
                      AND COALESCE(inv.stock, 0) > 0
                )";
        return (bool)mysqli_query($conn, $sql);
    }

    function restock_order_items($conn, $order_id) {
        $order_id = (int)$order_id;
        if ($order_id <= 0) return false;
        
        $chk = mysqli_query($conn, "SELECT restocked, stock_deducted FROM orders WHERE id = $order_id");
        if (!$chk || mysqli_num_rows($chk) == 0) return false;
        
        $order_row = mysqli_fetch_assoc($chk);
        // Only restock once to prevent duplicate stock inflation
        if ((int)($order_row['restocked'] ?? 0) === 1) {
            return false;
        }

        $items_res = mysqli_query($conn, "SELECT product_id, color, quantity, size FROM order_items WHERE order_id = $order_id");
        if ($items_res) {
            while ($itm = mysqli_fetch_assoc($items_res)) {
                $pid = (int)$itm['product_id'];
                $qty = (int)$itm['quantity'];
                if ($qty <= 0) continue;
                $color = clean_input($conn, trim($itm['color'] ?? ''));
                $size = clean_input($conn, trim($itm['size'] ?? ''));

                // 1. Restore product base/total stock
                mysqli_query($conn, "UPDATE products SET stock = stock + $qty WHERE id = $pid");

                // 2. Restore product_inventory stock
                if (!empty($color) && !empty($size)) {
                    mysqli_query($conn, "UPDATE product_inventory SET stock = stock + $qty WHERE product_id = $pid AND color_name = '$color' AND size_name = '$size'");
                } elseif (!empty($color)) {
                    mysqli_query($conn, "UPDATE product_inventory SET stock = stock + $qty WHERE product_id = $pid AND color_name = '$color'");
                } elseif (!empty($size)) {
                    mysqli_query($conn, "UPDATE product_inventory SET stock = stock + $qty WHERE product_id = $pid AND size_name = '$size'");
                }

                // 3. Restore product_images stock for variation image
                if (!empty($color)) {
                    mysqli_query($conn, "UPDATE product_images SET stock = stock + $qty WHERE product_id = $pid AND color_name = '$color' AND is_gallery = 0");
                } elseif (!empty($size)) {
                    $sEsc = mysqli_real_escape_string($conn, $size);
                    mysqli_query($conn, "UPDATE product_images SET stock = stock + $qty WHERE product_id = $pid AND (sizes LIKE '%$sEsc%' OR sizes = '$sEsc') AND is_gallery = 0");
                }
            }
        }

        $restocked_products_q = mysqli_query($conn, "SELECT DISTINCT product_id FROM order_items WHERE order_id = $order_id");
        if ($restocked_products_q) {
            while ($restocked_product = mysqli_fetch_assoc($restocked_products_q)) {
                $restocked_pid = (int)$restocked_product['product_id'];
                if ($restocked_pid <= 0) continue;
                $available_q = mysqli_query($conn,
                    "SELECT 1 FROM products p
                     WHERE p.id = $restocked_pid
                       AND (
                            COALESCE(p.stock, 0) > 0
                            OR EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND pi.is_gallery = 0 AND COALESCE(pi.stock, 0) > 0)
                            OR EXISTS (SELECT 1 FROM product_inventory inv WHERE inv.product_id = p.id AND COALESCE(inv.stock, 0) > 0)
                       ) LIMIT 1"
                );
                if ($available_q && mysqli_num_rows($available_q) > 0) {
                    mysqli_query($conn, "UPDATE products SET status = 'active' WHERE id = $restocked_pid");
                }
            }
        }
        
        mysqli_query($conn, "UPDATE orders SET restocked = 1 WHERE id = $order_id");
        return true;
    }
}

// Helper function to deduct stock when an order is placed
if (!function_exists('deduct_order_stock')) {
    function delete_out_of_stock_product($conn, $product_id) {
        $product_id = (int)$product_id;
        if ($product_id <= 0) return false;

        $stock_q = mysqli_query($conn, "SELECT stock FROM products WHERE id = $product_id LIMIT 1");
        $product_stock = ($stock_q && mysqli_num_rows($stock_q) > 0)
            ? (int)(mysqli_fetch_assoc($stock_q)['stock'] ?? 0)
            : 0;
        $variation_stock = 0;
        $variation_q = mysqli_query($conn, "SELECT COALESCE(SUM(GREATEST(stock, 0)), 0) AS total_stock FROM product_images WHERE product_id = $product_id AND is_gallery = 0");
        if ($variation_q) {
            $variation_stock = (int)(mysqli_fetch_assoc($variation_q)['total_stock'] ?? 0);
        }
        $inventory_stock = 0;
        $inventory_q = mysqli_query($conn, "SELECT COALESCE(SUM(GREATEST(stock, 0)), 0) AS total_stock FROM product_inventory WHERE product_id = $product_id");
        if ($inventory_q) {
            $inventory_stock = (int)(mysqli_fetch_assoc($inventory_q)['total_stock'] ?? 0);
        }

        if ($product_stock > 0 || $variation_stock > 0 || $inventory_stock > 0) {
            return false;
        }
        return sync_product_stock_status($conn, $product_id);
    }

    function deduct_order_stock($conn, $order_id) {
        $order_id = (int)$order_id;
        if ($order_id <= 0) return false;

        $chk = mysqli_query($conn, "SELECT stock_deducted FROM orders WHERE id = $order_id");
        if (!$chk || mysqli_num_rows($chk) == 0) return false;
        
        $order_row = mysqli_fetch_assoc($chk);
        // Only deduct once
        if ((int)($order_row['stock_deducted'] ?? 0) === 1) {
            return false;
        }

        $items_res = mysqli_query($conn, "SELECT product_id, color, quantity, size FROM order_items WHERE order_id = $order_id");
        if ($items_res) {
            while ($itm = mysqli_fetch_assoc($items_res)) {
                $pid = (int)$itm['product_id'];
                $qty = (int)$itm['quantity'];
                if ($qty <= 0) continue;
                $color = clean_input($conn, trim($itm['color'] ?? ''));
                $size = clean_input($conn, trim($itm['size'] ?? ''));

                // 1. Deduct product base/total stock
                mysqli_query($conn, "UPDATE products SET stock = GREATEST(0, stock - $qty) WHERE id = $pid");

                // 2. Deduct product_inventory stock
                if (!empty($color) && !empty($size)) {
                    mysqli_query($conn, "UPDATE product_inventory SET stock = GREATEST(0, stock - $qty) WHERE product_id = $pid AND color_name = '$color' AND size_name = '$size'");
                } elseif (!empty($color)) {
                    mysqli_query($conn, "UPDATE product_inventory SET stock = GREATEST(0, stock - $qty) WHERE product_id = $pid AND color_name = '$color'");
                } elseif (!empty($size)) {
                    mysqli_query($conn, "UPDATE product_inventory SET stock = GREATEST(0, stock - $qty) WHERE product_id = $pid AND size_name = '$size'");
                }

                // 3. Deduct product_images stock for variation image
                if (!empty($color)) {
                    mysqli_query($conn, "UPDATE product_images SET stock = GREATEST(0, stock - $qty) WHERE product_id = $pid AND color_name = '$color' AND is_gallery = 0");
                } elseif (!empty($size)) {
                    $sEsc = mysqli_real_escape_string($conn, $size);
                    mysqli_query($conn, "UPDATE product_images SET stock = GREATEST(0, stock - $qty) WHERE product_id = $pid AND (sizes LIKE '%$sEsc%' OR sizes = '$sEsc') AND is_gallery = 0");
                }
                delete_out_of_stock_product($conn, $pid);
            }
        }

        mysqli_query($conn, "UPDATE orders SET stock_deducted = 1 WHERE id = $order_id");
        return true;
    }
}

// Function to automatically cancel pending orders whose expiration time limit has passed and restore stock
if (!function_exists('process_expired_orders')) {
    function process_expired_orders($conn) {
        $expired_orders_res = mysqli_query($conn, "SELECT id, order_number, user_id, delivery_deadline FROM orders WHERE status = 'Pending' AND delivery_deadline IS NOT NULL AND delivery_deadline <= NOW()");
        if ($expired_orders_res && mysqli_num_rows($expired_orders_res) > 0) {
            while ($exp = mysqli_fetch_assoc($expired_orders_res)) {
                $order_id = (int)$exp['id'];
                $order_number = !empty($exp['order_number']) ? $exp['order_number'] : ('ORD-' . $order_id);
                $user_id = $exp['user_id'];

                $cancel_reason = "Order was automatically cancelled because the confirmation/payment time limit expired.";
                $esc_reason = clean_input($conn, $cancel_reason);

                // Update order status, cancel reason, cancelled timestamp, and system attribution
                mysqli_query($conn, "UPDATE orders SET status = 'Cancelled', cancel_reason = '$esc_reason', cancelled_at = NOW(), cancelled_by = NULL, cancelled_by_name = 'System (Auto-Cancel)', cancelled_by_role = 'system' WHERE id = $order_id AND status = 'Pending'");

                // Restore stock
                restock_order_items($conn, $order_id);

                if (function_exists('log_activity')) {
                    log_activity($conn, 'order_auto_cancelled', "Order #$order_number was automatically cancelled because the pending deadline expired.", [
                        'actor_id' => null,
                        'actor_name' => 'System (Auto-Cancel)',
                        'actor_role' => 'system',
                        'entity_type' => 'order',
                        'entity_id' => $order_id,
                        'entity_ref' => (string)$order_number,
                        'metadata' => ['reason' => $cancel_reason]
                    ]);
                }

                // Notify User
                if (!empty($user_id) && is_numeric($user_id)) {
                    $u_msg = clean_input($conn, "Your order #$order_number was automatically cancelled because the allowed time expired. Ordered items were returned to stock.");
                    mysqli_query($conn, "INSERT INTO user_notifications (user_id, message, link) VALUES ($user_id, '$u_msg', 'order_track.php?order_number=" . urlencode($order_number) . "')");
                }

                // Notify Admin
                $a_msg = clean_input($conn, "Order #$order_number was automatically cancelled due to expiration time. Stock has been restored.");
                mysqli_query($conn, "INSERT INTO admin_notifications (message, link) VALUES ('$a_msg', 'orders.php')");
            }
        }
    }
}

// Helper function to parse size strings, comma lists, or JSON into clean lowercase array
if (!function_exists('parse_sizes_to_array')) {
    function parse_sizes_to_array($raw_sizes) {
        $sizes = [];
        if (!empty($raw_sizes)) {
            $decoded = json_decode(html_entity_decode($raw_sizes), true);
            if (is_array($decoded)) {
                foreach ($decoded as $item) {
                    $val = trim(is_array($item) ? ($item['value'] ?? '') : $item);
                    if ($val !== '') $sizes[] = strtolower($val);
                }
            } else {
                $parts = explode(',', $raw_sizes);
                foreach ($parts as $p) {
                    $val = strtolower(trim($p));
                    if ($val !== '') $sizes[] = $val;
                }
            }
        }
        return empty($sizes) ? [''] : array_unique($sizes);
    }
}

// Validation function to check if a product with the exact same (Variation Name, Color, Size) already exists in DB or within the form.
// Rules:
// 1) Different variation names CAN share the same color and size (e.g. Base 'white 30' and 'gym white 30' are both allowed).
// 2) Under the same variation name, the SAME color CAN have multiple DIFFERENT sizes (e.g. gym 'white 30' and gym 'white 40').
// 3) Under the same variation name, DIFFERENT colors CAN have the SAME size (e.g. gym 'black 30' and gym 'white 30').
// 4) Only exact duplicate combinations of (Variation Name + Color + Size) on the same product are forbidden.
if (!function_exists('check_product_variant_duplicate')) {
    function check_product_variant_duplicate($conn, $product_name = '', $product_id = 0, $variations = []) {
        $product_name_clean = trim($product_name ?? '');
        $product_id = (int)$product_id;
        if (!is_array($variations)) {
            $variations = [];
        }

        $base_name_lower = strtolower($product_name_clean);

        // Helper to compute 3-part uniqueness key: (Variation Name + Color + Size)
        $get_key = function($variant_title, $color, $size) {
            $vt = strtolower(trim($variant_title ?? ''));
            $c = strtolower(trim($color ?? ''));
            $sz = strtolower(trim($size ?? ''));
            return $vt . '|||' . $c . '|||' . $sz;
        };

        // 1. Intra-form duplicate check
        $seen_combos = [];
        foreach ($variations as $idx => $v) {
            $vt = trim($v['variant_title'] ?? $v['variant_name'] ?? '');
            $c = trim($v['color'] ?? $v['color_name'] ?? '');
            $raw_sizes = trim($v['size'] ?? $v['sizes'] ?? '');

            // Skip completely empty variation cards
            if ($c === '' && $raw_sizes === '' && $vt === '') {
                continue;
            }

            $sizes = parse_sizes_to_array($raw_sizes);

            foreach ($sizes as $sz) {
                $combo_key = $get_key($vt, $c, $sz);

                if (isset($seen_combos[$combo_key])) {
                    $name_disp = !empty($vt) ? $vt : ($product_name_clean ?: 'Base Product');
                    $c_disp = trim($c);
                    $s_disp = trim($sz);
                    $desc = [];
                    if (!empty($c_disp)) $desc[] = "Color '{$c_disp}'";
                    if (!empty($s_disp)) $desc[] = "Size '{$s_disp}'";
                    $desc_str = !empty($desc) ? " with " . implode(" and ", $desc) : "";
                    return [
                        'duplicate' => true,
                        'type' => 'form_internal',
                        'message' => "Duplicate variation in form: Variation '{$name_disp}'{$desc_str} is added more than once. Different variation names can have the same color and size, but exact duplicate combinations are not allowed."
                    ];
                }
                $seen_combos[$combo_key] = true;
            }
        }

        // 2. Check against database for ANOTHER product with the same name
        if (!empty($product_name_clean)) {
            $name_esc = mysqli_real_escape_string($conn, $product_name_clean);
            $exclude_sql = ($product_id > 0) ? "AND id != $product_id" : "";
            $p_query = mysqli_query($conn, "SELECT id, name FROM products WHERE LOWER(TRIM(name)) = LOWER(TRIM('$name_esc')) $exclude_sql LIMIT 1");

            if ($p_query && mysqli_num_rows($p_query) > 0) {
                $existing_prod = mysqli_fetch_assoc($p_query);
                $matched_pid = (int)$existing_prod['id'];
                $existing_name = $existing_prod['name'];
                $matched_base_lower = strtolower(trim($existing_name));

                $db_combos = [];

                // Images/variants table (excluding gallery photos)
                $img_q = mysqli_query($conn, "SELECT variant_name, color_name, sizes FROM product_images WHERE product_id = $matched_pid AND is_gallery = 0 AND (color_name IS NULL OR LOWER(TRIM(color_name)) != 'gallery')");
                if ($img_q) {
                    while ($im = mysqli_fetch_assoc($img_q)) {
                        $im_vt = strtolower(trim($im['variant_name'] ?? ''));
                        $ic = strtolower(trim($im['color_name'] ?? ''));
                        $raw_sz = trim($im['sizes'] ?? '');
                        $sz_list = parse_sizes_to_array($raw_sz);
                        foreach ($sz_list as $sz) {
                            $db_combos[$im_vt . '|||' . $ic . '|||' . $sz] = true;
                            if ($im_vt === $matched_base_lower) {
                                $db_combos['|||' . $ic . '|||' . $sz] = true;
                            }
                        }
                    }
                }

                if (!empty($variations)) {
                    foreach ($variations as $v) {
                        $vt = trim($v['variant_title'] ?? $v['variant_name'] ?? '');
                        $c = trim($v['color'] ?? $v['color_name'] ?? '');
                        $raw_sizes = trim($v['size'] ?? $v['sizes'] ?? '');
                        if ($c === '' && $raw_sizes === '' && $vt === '') continue;

                        $sizes = parse_sizes_to_array($raw_sizes);

                        foreach ($sizes as $sz) {
                            $check_key = $get_key($vt, $c, $sz);
                            $is_dup = isset($db_combos[$check_key]);
                            if (!$is_dup && strtolower($vt) === $matched_base_lower) {
                                $is_dup = isset($db_combos['|||' . strtolower(trim($c)) . '|||' . strtolower(trim($sz))]);
                            }

                            if ($is_dup) {
                                $name_disp = !empty($vt) ? $vt : $existing_name;
                                $c_disp = trim($c);
                                $s_disp = trim($sz);
                                $desc = [];
                                if (!empty($c_disp)) $desc[] = "Color '{$c_disp}'";
                                if (!empty($s_disp)) $desc[] = "Size '{$s_disp}'";
                                $desc_str = !empty($desc) ? " with " . implode(" and ", $desc) : "";
                                return [
                                    'duplicate' => true,
                                    'type' => 'db_existing',
                                    'message' => "A product named '{$existing_name}' with Variation '{$name_disp}'{$desc_str} already exists in the database. Exact duplicate combinations are not allowed."
                                ];
                            }
                        }
                    }
                } else if ($product_id === 0) {
                    return [
                        'duplicate' => true,
                        'type' => 'db_existing_product',
                        'message' => "A product named '{$existing_name}' already exists in the database."
                    ];
                }
            }
        }

        // 3. When updating an existing product ($product_id > 0):
        // Check if newly added variations duplicate an existing variation on THIS product that was not in the form
        if ($product_id > 0 && !empty($variations)) {
            $this_db_combos = [];
            $submitted_var_ids = [];
            foreach ($variations as $v) {
                if (!empty($v['variant_id'])) {
                    $submitted_var_ids[] = (int)$v['variant_id'];
                }
            }
            $exclude_var_sql = !empty($submitted_var_ids) ? "AND id NOT IN (" . implode(',', $submitted_var_ids) . ")" : "";

            $img_q = mysqli_query($conn, "SELECT variant_name, color_name, sizes FROM product_images WHERE product_id = $product_id AND is_gallery = 0 AND (color_name IS NULL OR LOWER(TRIM(color_name)) != 'gallery') $exclude_var_sql");
            if ($img_q) {
                while ($im = mysqli_fetch_assoc($img_q)) {
                    $im_vt = strtolower(trim($im['variant_name'] ?? ''));
                    $ic = strtolower(trim($im['color_name'] ?? ''));
                    $raw_sz = trim($im['sizes'] ?? '');
                    $sz_list = parse_sizes_to_array($raw_sz);
                    foreach ($sz_list as $sz) {
                        $this_db_combos[$im_vt . '|||' . $ic . '|||' . $sz] = true;
                        if ($im_vt === $base_name_lower) {
                            $this_db_combos['|||' . $ic . '|||' . $sz] = true;
                        }
                    }
                }
            }

            foreach ($variations as $v) {
                // Existing variations already stored in DB are handled by intra-form check
                if (!empty($v['is_existing'])) continue;

                $vt = trim($v['variant_title'] ?? $v['variant_name'] ?? '');
                $c = trim($v['color'] ?? $v['color_name'] ?? '');
                $raw_sizes = trim($v['size'] ?? $v['sizes'] ?? '');

                if ($c === '' && $raw_sizes === '' && $vt === '') continue;

                $sizes = parse_sizes_to_array($raw_sizes);

                foreach ($sizes as $sz) {
                    $check_key = $get_key($vt, $c, $sz);
                    if (isset($this_db_combos[$check_key])) {
                        $name_disp = !empty($vt) ? $vt : ($product_name_clean ?: 'Base Product');
                        $c_disp = trim($c);
                        $s_disp = trim($sz);
                        $desc = [];
                        if (!empty($c_disp)) $desc[] = "Color '{$c_disp}'";
                        if (!empty($s_disp)) $desc[] = "Size '{$s_disp}'";
                        $desc_str = !empty($desc) ? " with " . implode(" and ", $desc) : "";
                        return [
                            'duplicate' => true,
                            'type' => 'this_product_duplicate',
                            'message' => "This product already has Variation '{$name_disp}'{$desc_str}. Exact duplicate combinations are not allowed."
                        ];
                    }
                }
            }
        }

        return ['duplicate' => false];
    }
}

// Automatically process expired orders and discounts on request lifecycles
if (!function_exists('is_discount_active')) {
    function is_discount_active($product_row) {
        $dp = (float)($product_row['discount_price'] ?? 0);
        if ($dp <= 0) return false;
        $exp = trim((string)($product_row['discount_expiry'] ?? ''));
        if ($exp !== '' && $exp !== '0000-00-00 00:00:00') {
            $ts = strtotime($exp);
            if ($ts !== false && $ts <= time()) return false;
        }
        return true;
    }
}

if (!function_exists('process_expired_discounts')) {
    function process_expired_discounts($conn) {
        global $settings;
        if (!isset($settings['coupons_datetime_migrated'])) {
            $col_q = @mysqli_query($conn, "SHOW COLUMNS FROM coupons LIKE 'expiry_date'");
            if ($col_q && ($col_row = mysqli_fetch_assoc($col_q))) {
                if (stripos((string)($col_row['Type'] ?? ''), 'datetime') === false) {
                    if (@mysqli_query($conn, "ALTER TABLE coupons MODIFY COLUMN expiry_date DATETIME NULL DEFAULT NULL")) {
                        @mysqli_query($conn, "UPDATE coupons SET expiry_date = CONCAT(DATE(expiry_date), ' 23:59:59') WHERE expiry_date IS NOT NULL AND TIME(expiry_date) = '00:00:00'");
                    }
                }
            }
            @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('coupons_datetime_migrated', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
            $settings['coupons_datetime_migrated'] = '1';
        }
        $now_esc = mysqli_real_escape_string($conn, date('Y-m-d H:i:s'));
        $exp_res = mysqli_query($conn, "SELECT id FROM products WHERE discount_expiry IS NOT NULL AND discount_expiry > '1970-01-01 00:00:00' AND discount_expiry <= '$now_esc'");
        if ($exp_res && mysqli_num_rows($exp_res) > 0) {
            while ($ep = mysqli_fetch_assoc($exp_res)) {
                $pid = (int)$ep['id'];
                if ($pid > 0) {
                    $links_to_delete = ["product.php?id=$pid"];
                    if (function_exists('product_url')) {
                        $purl = product_url($pid);
                        if ($purl !== '') $links_to_delete[] = $purl;
                    }
                    if (function_exists('encode_id')) {
                        $code = encode_id($pid);
                        if ($code !== '') {
                            $links_to_delete[] = '/products/' . $code;
                            $links_to_delete[] = 'products/' . $code;
                        }
                    }
                    $in_links = implode(',', array_map(fn($l) => "'" . mysqli_real_escape_string($conn, $l) . "'", array_unique($links_to_delete)));
                    @mysqli_query($conn, "DELETE FROM user_notifications WHERE link IN ($in_links) AND message LIKE 'Special Offer:%'");
                }
            }
            mysqli_query($conn, "UPDATE products SET discount_price = NULL, discount_expiry = NULL WHERE discount_expiry IS NOT NULL AND discount_expiry > '1970-01-01 00:00:00' AND discount_expiry <= '$now_esc'");
        }
        @mysqli_query($conn, "DELETE FROM user_notifications WHERE expires_at IS NOT NULL AND expires_at <= '$now_esc'");
        @mysqli_query($conn, "UPDATE coupons SET is_active = 0 WHERE is_active = 1 AND expiry_date IS NOT NULL AND expiry_date > '1970-01-01 00:00:00' AND expiry_date <= '$now_esc'");
    }
}

if (!function_exists('process_expired_christmas_hat')) {
    function process_expired_christmas_hat($conn) {
        global $settings;
        $hat_on = $settings['logo_christmas_hat'] ?? '1';
        $header_on = $settings['header_holiday_enabled'] ?? '1';
        $hero_on = $settings['hero_holiday_enabled'] ?? '1';
        $footer_on = $settings['footer_holiday_enabled'] ?? '1';
        $exp_raw = trim((string)($settings['logo_christmas_hat_expiry'] ?? ''));
        if (($hat_on === '1' || $header_on === '1' || $hero_on === '1' || $footer_on === '1') && $exp_raw !== '' && $exp_raw !== '0000-00-00 00:00:00') {
            $exp_ts = strtotime($exp_raw);
            if ($exp_ts !== false && $exp_ts <= time()) {
                @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('logo_christmas_hat', '0') ON DUPLICATE KEY UPDATE setting_value = '0'");
                @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('header_holiday_enabled', '0') ON DUPLICATE KEY UPDATE setting_value = '0'");
                @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('hero_holiday_enabled', '0') ON DUPLICATE KEY UPDATE setting_value = '0'");
                @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('footer_holiday_enabled', '0') ON DUPLICATE KEY UPDATE setting_value = '0'");
                @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('logo_christmas_hat_expiry', '') ON DUPLICATE KEY UPDATE setting_value = ''");
                $settings['logo_christmas_hat'] = '0';
                $settings['header_holiday_enabled'] = '0';
                $settings['hero_holiday_enabled'] = '0';
                $settings['footer_holiday_enabled'] = '0';
                $settings['logo_christmas_hat_expiry'] = '';
            }
        }
    }
}

if (!function_exists('is_christmas_hat_active')) {
    function is_christmas_hat_active() {
        global $settings;
        $hat_on = $settings['logo_christmas_hat'] ?? '1';
        if ($hat_on !== '1') return false;
        $exp_raw = trim((string)($settings['logo_christmas_hat_expiry'] ?? ''));
        if ($exp_raw !== '' && $exp_raw !== '0000-00-00 00:00:00') {
            $exp_ts = strtotime($exp_raw);
            if ($exp_ts !== false && $exp_ts <= time()) return false;
        }
        return true;
    }
}

if (!function_exists('is_holiday_header_active')) {
    function is_holiday_header_active() {
        global $settings;
        $header_on = $settings['header_holiday_enabled'] ?? '1';
        if ($header_on !== '1') return false;
        $exp_raw = trim((string)($settings['logo_christmas_hat_expiry'] ?? ''));
        if ($exp_raw !== '' && $exp_raw !== '0000-00-00 00:00:00') {
            $exp_ts = strtotime($exp_raw);
            if ($exp_ts !== false && $exp_ts <= time()) return false;
        }
        return true;
    }
}

if (!function_exists('is_holiday_hero_active')) {
    function is_holiday_hero_active() {
        global $settings;
        $hero_on = $settings['hero_holiday_enabled'] ?? '1';
        if ($hero_on !== '1') return false;
        $exp_raw = trim((string)($settings['logo_christmas_hat_expiry'] ?? ''));
        if ($exp_raw !== '' && $exp_raw !== '0000-00-00 00:00:00') {
            $exp_ts = strtotime($exp_raw);
            if ($exp_ts !== false && $exp_ts <= time()) return false;
        }
        return true;
    }
}

if (!function_exists('is_holiday_footer_active')) {
    function is_holiday_footer_active() {
        global $settings;
        $footer_on = $settings['footer_holiday_enabled'] ?? '1';
        if ($footer_on !== '1') return false;
        $exp_raw = trim((string)($settings['logo_christmas_hat_expiry'] ?? ''));
        if ($exp_raw !== '' && $exp_raw !== '0000-00-00 00:00:00') {
            $exp_ts = strtotime($exp_raw);
            if ($exp_ts !== false && $exp_ts <= time()) return false;
        }
        return true;
    }
}

if (!function_exists('zora_holiday_footer_style')) {
    function zora_holiday_footer_style() {
        global $settings;
        $style = trim((string)($settings['footer_holiday_style'] ?? 'christmas'));
        $allowed = ['christmas', 'winter', 'new_year'];
        return in_array($style, $allowed, true) ? $style : 'christmas';
    }
}

if (!function_exists('zora_christmas_hat_expiry_ms')) {
    function zora_christmas_hat_expiry_ms() {
        global $settings;
        if (!is_christmas_hat_active() && !is_holiday_header_active() && !is_holiday_hero_active() && !is_holiday_footer_active()) return null;
        $exp_raw = trim((string)($settings['logo_christmas_hat_expiry'] ?? ''));
        if ($exp_raw === '' || $exp_raw === '0000-00-00 00:00:00') return null;
        $exp_ts = strtotime($exp_raw);
        return $exp_ts !== false ? ($exp_ts * 1000) : null;
    }
}

if (!function_exists('zora_render_logo')) {
    function zora_render_logo($src = 'uploads/logo.png', $alt = 'ZORA', $img_style = 'height: 40px; width: auto; object-fit: contain;', $img_class = '', $extra_img_attrs = '', $size_preset = 'md') {
        $hat_active = is_christmas_hat_active();
        $exp_ms = zora_christmas_hat_expiry_ms();
        $presets = [
            'sm' => 'top:-8px; left:-6px; width:21px; height:18px;',
            'md' => 'top:-11px; left:-8px; width:28px; height:24px;',
            'lg' => 'top:-13px; left:-9px; width:32px; height:27px;',
        ];
        $hat_pos = $presets[$size_preset] ?? $presets['md'];
        $wrap_style = 'position:relative; display:inline-flex; align-items:center; overflow:visible;';
        $hat_html = '';
        if ($hat_active) {
            $exp_attr = $exp_ms !== null ? ' data-christmas-hat-expiry-ms="' . htmlspecialchars((string)$exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '';
            $hat_html = '<svg class="zora-santa-hat"' . $exp_attr . ' viewBox="0 0 64 54" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute; ' . $hat_pos . ' pointer-events:none; transform:rotate(-16deg); filter:drop-shadow(0 2px 3px rgba(0,0,0,0.25)); z-index:5;">'
                . '<path d="M12 36C14 17 28 7 45 10C52 11 57 16 58 22C50 18 43 22 41 34L12 36Z" fill="#DC2626"/>'
                . '<path d="M22 14C30 9 40 9 48 12C40 12 31 15 24 22L22 14Z" fill="#EF4444" opacity="0.7"/>'
                . '<circle cx="57" cy="24" r="6" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>'
                . '<rect x="7" y="33" width="38" height="11" rx="5.5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>'
                . '</svg>';
        }
        $class_attr = $img_class !== '' ? ' class="' . htmlspecialchars($img_class, ENT_QUOTES, 'UTF-8') . '"' : '';
        $style_attr = $img_style !== '' ? ' style="' . htmlspecialchars($img_style, ENT_QUOTES, 'UTF-8') . '"' : '';
        $extra_attr = $extra_img_attrs !== '' ? (' ' . trim($extra_img_attrs)) : '';
        return '<span class="nav-brand-logo-wrap" style="' . $wrap_style . '">'
            . $hat_html
            . '<img src="' . htmlspecialchars($src, ENT_QUOTES, 'UTF-8') . '" alt="' . htmlspecialchars($alt, ENT_QUOTES, 'UTF-8') . '"' . $class_attr . $style_attr . $extra_attr . '>'
            . '</span>';
    }
}

if (!function_exists('zora_render_favicons')) {
    function zora_render_favicons($base_prefix = '', $variant = 'store') {
        $root_dir = realpath(__DIR__ . '/..') ?: dirname(__DIR__);
        $asset_url = function ($rel_path) use ($root_dir, $base_prefix) {
            $full = $root_dir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel_path);
            $ver = file_exists($full) ? ('?v=' . filemtime($full)) : '';
            return $base_prefix . $rel_path . $ver;
        };
        $has_file = function ($rel_path) use ($root_dir) {
            return file_exists($root_dir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel_path));
        };

        $hat_active = is_christmas_hat_active();
        $exp_ms = zora_christmas_hat_expiry_ms();

        $ico_normal   = $has_file('favicon.ico') ? $asset_url('favicon.ico') : '';
        $f48_normal   = $has_file('uploads/favicon-48.png') ? $asset_url('uploads/favicon-48.png') : $asset_url('uploads/icon.png');
        $f96_normal   = $has_file('uploads/favicon-96.png') ? $asset_url('uploads/favicon-96.png') : $asset_url('uploads/icon.png');
        $icon_normal  = $asset_url('uploads/icon.png');
        $webp_normal  = $has_file('uploads/icon.webp') ? $asset_url('uploads/icon.webp') : '';
        $apple_normal = $has_file('uploads/apple-touch-icon.png') ? $asset_url('uploads/apple-touch-icon.png') : $f96_normal;

        $ico_hat   = $has_file('favicon-hat.ico') ? $asset_url('favicon-hat.ico') : $ico_normal;
        $f48_hat   = $has_file('uploads/favicon-hat-48.png') ? $asset_url('uploads/favicon-hat-48.png') : $f48_normal;
        $f96_hat   = $has_file('uploads/favicon-hat-96.png') ? $asset_url('uploads/favicon-hat-96.png') : $f96_normal;
        $icon_hat  = $has_file('uploads/icon-hat.png') ? $asset_url('uploads/icon-hat.png') : $icon_normal;
        $webp_hat  = $has_file('uploads/icon-hat.webp') ? $asset_url('uploads/icon-hat.webp') : $webp_normal;
        $apple_hat = $has_file('uploads/apple-touch-icon-hat.png') ? $asset_url('uploads/apple-touch-icon-hat.png') : $apple_normal;

        $link_tag = function ($attrs, $normal_href, $hat_href) use ($hat_active, $exp_ms) {
            $href = $hat_active ? $hat_href : $normal_href;
            if ($href === '') return '';
            $extra = '';
            if ($hat_active && $exp_ms !== null && $hat_href !== $normal_href && $normal_href !== '') {
                $extra = ' data-christmas-hat-favicon="1" data-christmas-hat-expiry-ms="' . htmlspecialchars((string)$exp_ms, ENT_QUOTES, 'UTF-8') . '"'
                    . ' data-normal-href="' . htmlspecialchars($normal_href, ENT_QUOTES, 'UTF-8') . '"';
            }
            return '<link ' . $attrs . ' href="' . htmlspecialchars($href, ENT_QUOTES, 'UTF-8') . '"' . $extra . ">\n";
        };

        $out = '';
        if ($variant === 'store') {
            $out .= $link_tag('rel="icon" type="image/png" sizes="96x96"', $f96_normal, $f96_hat);
            $out .= $link_tag('rel="icon" type="image/png" sizes="48x48"', $f48_normal, $f48_hat);
            if ($ico_normal !== '') {
                $out .= $link_tag('rel="icon" sizes="48x48"', $ico_normal, $ico_hat);
                $out .= $link_tag('rel="shortcut icon"', $ico_normal, $ico_hat);
            }
            $out .= $link_tag('rel="apple-touch-icon" sizes="180x180"', $apple_normal, $apple_hat);
        } else {
            $out .= $link_tag('rel="icon" type="image/png" sizes="128x128"', $icon_normal, $icon_hat);
            $out .= $link_tag('rel="shortcut icon" type="image/png"', $icon_normal, $icon_hat);
            if ($webp_normal !== '') {
                $out .= $link_tag('rel="icon" type="image/webp"', $webp_normal, $webp_hat);
            }
            $out .= $link_tag('rel="apple-touch-icon" sizes="180x180"', $apple_normal, $apple_hat);
        }
        return $out;
    }
}

if (!function_exists('ensure_activity_log_schema')) {
    function ensure_activity_log_schema($conn) {
        global $settings;
        if (isset($settings['activity_logs_v1_migrated'])) {
            return;
        }
        @mysqli_query($conn, "CREATE TABLE IF NOT EXISTS activity_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            actor_id INT NULL DEFAULT NULL,
            actor_name VARCHAR(150) NULL DEFAULT NULL,
            actor_role VARCHAR(50) NOT NULL DEFAULT 'guest',
            action_type VARCHAR(80) NOT NULL,
            entity_type VARCHAR(50) NULL DEFAULT NULL,
            entity_id INT NULL DEFAULT NULL,
            entity_ref VARCHAR(120) NULL DEFAULT NULL,
            description TEXT NOT NULL,
            metadata TEXT NULL,
            ip_address VARCHAR(45) NULL DEFAULT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY idx_actor_id (actor_id),
            KEY idx_action_type (action_type),
            KEY idx_entity (entity_type, entity_id),
            KEY idx_created_at (created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $col_cb = @mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'cancelled_by'");
        if ($col_cb && mysqli_num_rows($col_cb) === 0) {
            @mysqli_query($conn, "ALTER TABLE orders ADD COLUMN cancelled_by INT NULL DEFAULT NULL AFTER cancelled_at");
        }
        $col_cbn = @mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'cancelled_by_name'");
        if ($col_cbn && mysqli_num_rows($col_cbn) === 0) {
            @mysqli_query($conn, "ALTER TABLE orders ADD COLUMN cancelled_by_name VARCHAR(150) NULL DEFAULT NULL AFTER cancelled_by");
        }
        $col_cbr = @mysqli_query($conn, "SHOW COLUMNS FROM orders LIKE 'cancelled_by_role'");
        if ($col_cbr && mysqli_num_rows($col_cbr) === 0) {
            @mysqli_query($conn, "ALTER TABLE orders ADD COLUMN cancelled_by_role VARCHAR(50) NULL DEFAULT NULL AFTER cancelled_by_name");
        }

        @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('activity_logs_v1_migrated', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
        $settings['activity_logs_v1_migrated'] = '1';
    }
}

if (!function_exists('resolve_activity_actor')) {
    function resolve_activity_actor($conn) {
        static $cached_actor = null;
        $sess_uid = isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : 0;
        $sess_role = strtolower(trim((string)($_SESSION['role'] ?? '')));
        if ($cached_actor !== null && ($cached_actor['id'] ?? 0) === $sess_uid) {
            return $cached_actor;
        }
        if ($sess_uid > 0) {
            $name = trim((string)($_SESSION['first_name'] ?? ''));
            $role = $sess_role !== '' ? $sess_role : 'user';
            $uq = @mysqli_query($conn, "SELECT first_name, last_name, email, role FROM users WHERE id = $sess_uid LIMIT 1");
            if ($uq && ($ur = mysqli_fetch_assoc($uq))) {
                $full = trim(($ur['first_name'] ?? '') . ' ' . ($ur['last_name'] ?? ''));
                $name = $full !== '' ? $full : ($ur['email'] ?? $name);
                if (!empty($ur['role'])) {
                    $role = strtolower(trim((string)$ur['role']));
                }
            }
            $cached_actor = ['id' => $sess_uid, 'name' => $name !== '' ? $name : ('User #' . $sess_uid), 'role' => $role];
            return $cached_actor;
        }
        $cached_actor = ['id' => null, 'name' => 'Guest Visitor', 'role' => 'guest'];
        return $cached_actor;
    }
}

if (!function_exists('log_activity')) {
    function log_activity($conn, $action_type, $description, $options = []) {
        if (!$conn) return false;
        ensure_activity_log_schema($conn);

        $actor = resolve_activity_actor($conn);
        $actor_id = array_key_exists('actor_id', $options) ? ($options['actor_id'] !== null ? (int)$options['actor_id'] : null) : $actor['id'];
        $actor_name = trim((string)($options['actor_name'] ?? $actor['name']));
        $actor_role = strtolower(trim((string)($options['actor_role'] ?? $actor['role'])));
        if ($actor_role === '') $actor_role = 'guest';
        if ($actor_name === '') $actor_name = ($actor_id ? 'User #' . $actor_id : ucfirst($actor_role));

        $entity_type = isset($options['entity_type']) && $options['entity_type'] !== '' ? (string)$options['entity_type'] : null;
        $entity_id = isset($options['entity_id']) && $options['entity_id'] !== null ? (int)$options['entity_id'] : null;
        $entity_ref = isset($options['entity_ref']) && $options['entity_ref'] !== '' ? mb_substr((string)$options['entity_ref'], 0, 120) : null;
        $metadata = null;
        if (isset($options['metadata'])) {
            $metadata = is_string($options['metadata']) ? $options['metadata'] : json_encode($options['metadata'], JSON_UNESCAPED_UNICODE);
        }
        $ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '';
        if (strpos($ip, ',') !== false) {
            $ip = trim(explode(',', $ip)[0]);
        }
        $ip = mb_substr(trim((string)$ip), 0, 45);
        $created_at = date('Y-m-d H:i:s');

        $actor_id_sql = $actor_id !== null ? (string)$actor_id : "NULL";
        $actor_name_sql = "'" . mysqli_real_escape_string($conn, mb_substr($actor_name, 0, 150)) . "'";
        $actor_role_sql = "'" . mysqli_real_escape_string($conn, mb_substr($actor_role, 0, 50)) . "'";
        $action_sql = "'" . mysqli_real_escape_string($conn, mb_substr((string)$action_type, 0, 80)) . "'";
        $entity_type_sql = $entity_type !== null ? "'" . mysqli_real_escape_string($conn, mb_substr($entity_type, 0, 50)) . "'" : "NULL";
        $entity_id_sql = $entity_id !== null ? (string)$entity_id : "NULL";
        $entity_ref_sql = $entity_ref !== null ? "'" . mysqli_real_escape_string($conn, $entity_ref) . "'" : "NULL";
        $desc_sql = "'" . mysqli_real_escape_string($conn, (string)$description) . "'";
        $meta_sql = $metadata !== null ? "'" . mysqli_real_escape_string($conn, $metadata) . "'" : "NULL";
        $ip_sql = $ip !== '' ? "'" . mysqli_real_escape_string($conn, $ip) . "'" : "NULL";
        $created_sql = "'" . mysqli_real_escape_string($conn, $created_at) . "'";

        return @mysqli_query($conn, "INSERT INTO activity_logs (actor_id, actor_name, actor_role, action_type, entity_type, entity_id, entity_ref, description, metadata, ip_address, created_at) VALUES ($actor_id_sql, $actor_name_sql, $actor_role_sql, $action_sql, $entity_type_sql, $entity_id_sql, $entity_ref_sql, $desc_sql, $meta_sql, $ip_sql, $created_sql)");
    }
}

if (!function_exists('ensure_users_role_enum')) {
    function ensure_users_role_enum($conn) {
        global $settings;
        if (!$conn || isset($settings['users_role_enum_v2_migrated'])) {
            return;
        }
        $col_res = @mysqli_query($conn, "SHOW COLUMNS FROM users LIKE 'role'");
        if ($col_res && ($col_row = mysqli_fetch_assoc($col_res))) {
            $type_str = strtolower((string)($col_row['Type'] ?? ''));
            if (strpos($type_str, "'data_entry'") === false) {
                @mysqli_query($conn, "ALTER TABLE users MODIFY COLUMN role ENUM('user','admin','store_manager','rider','data_entry') NULL DEFAULT 'user'");
            }
        }
        @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('users_role_enum_v2_migrated', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
        $settings['users_role_enum_v2_migrated'] = '1';
    }
}

if (!function_exists('ensure_products_creator_schema')) {
    function ensure_products_creator_schema($conn) {
        global $settings;
        if (!$conn || isset($settings['products_created_by_v1_migrated'])) {
            return;
        }
        $col_res = @mysqli_query($conn, "SHOW COLUMNS FROM products LIKE 'created_by'");
        if ($col_res && mysqli_num_rows($col_res) === 0) {
            @mysqli_query($conn, "ALTER TABLE products ADD COLUMN created_by INT NULL DEFAULT NULL AFTER status, ADD INDEX idx_products_created_by (created_by)");
        }
        @mysqli_query($conn, "INSERT INTO settings (setting_key, setting_value) VALUES ('products_created_by_v1_migrated', '1') ON DUPLICATE KEY UPDATE setting_value = '1'");
        $settings['products_created_by_v1_migrated'] = '1';
    }
}

require_once __DIR__ . '/trash_helpers.php';
ensure_trash_schema($conn);
ensure_activity_log_schema($conn);
ensure_users_role_enum($conn);
ensure_products_creator_schema($conn);
process_expired_discounts($conn);
process_expired_christmas_hat($conn);
process_expired_orders($conn);

?>
