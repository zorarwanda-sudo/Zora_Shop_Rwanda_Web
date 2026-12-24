<?php
// Function to render table rows for products
if (!function_exists('render_products_table_rows')) {
    function render_products_table_rows($products_query, $is_data_entry = false) {
        $colspan = $is_data_entry ? 8 : 9;
        if (!$products_query || mysqli_num_rows($products_query) === 0) {
            $empty_sub = $is_data_entry ? 'Products you add will appear here' : 'Try adjusting your search terms or filters';
            return '<tr><td colspan="' . $colspan . '" class="text-center py-5 text-muted"><i class="fas fa-search fa-2x mb-3 d-block opacity-50"></i><div class="fw-semibold">No products found</div><div class="small">' . $empty_sub . '</div></td></tr>';
        }
        ob_start();
        $row_count = 1;
        mysqli_data_seek($products_query, 0);
        while($p = mysqli_fetch_assoc($products_query)):
            $total_stock = (int)$p['stock'];
            $var_stock = (int)($p['var_stock'] ?? 0);
            $base_stock = isset($p['base_stock']) && $p['base_stock'] !== null ? (int)$p['base_stock'] : max(0, $total_stock - $var_stock);
            $product_status = ($p['status'] ?? 'active') === 'draft' ? 'draft' : 'active';
            $creator_name = trim((string)(($p['creator_first_name'] ?? '') . ' ' . ($p['creator_last_name'] ?? '')));

            // Format category and subcategory hierarchy
            $cat_display = 'None';
            if (!empty($p['cat_name'])) {
                $sub_label = function_exists('category_label') 
                    ? category_label(['name' => $p['cat_name'], 'name_en' => $p['cat_name_en'] ?? '', 'name_rw' => $p['cat_name_rw'] ?? ''])
                    : ($p['cat_name_en'] ?? $p['cat_name']);
                if (!empty($p['parent_cat_name'])) {
                    $parent_label = function_exists('category_label')
                        ? category_label(['name' => $p['parent_cat_name'], 'name_en' => $p['parent_cat_name_en'] ?? '', 'name_rw' => $p['parent_cat_name_rw'] ?? ''])
                        : ($p['parent_cat_name_en'] ?? $p['parent_cat_name']);
                    $cat_display = htmlspecialchars($parent_label) . ' &rsaquo; ' . htmlspecialchars($sub_label);
                } else {
                    $cat_display = htmlspecialchars($sub_label);
                }
            }
        ?>
        <tr>
            <?php if (!$is_data_entry): ?>
            <td data-label="Select"><input type="checkbox" class="form-check-input row-checkbox" value="<?= (int)$p['id'] ?>"></td>
            <?php endif; ?>
            <td data-label="#"><?= $row_count++ ?></td>
            <td data-label="Image">
                <?php $p_edit_link = 'edit_product.php?code=' . urlencode(encode_id((int)$p['id'])); ?>
                <?php if (!$is_data_entry): ?><a href="<?= $p_edit_link ?>" class="d-inline-block text-decoration-none"><?php endif; ?>
                    <?php if(!empty($p['image']) && file_exists(__DIR__ . "/../uploads/" . $p['image'])): ?>
                        <img src="../uploads/<?= htmlspecialchars($p['image']) ?>" class="product-img-preview" alt="<?= htmlspecialchars($p['name']) ?>">
                    <?php else: ?>
                        <div class="product-img-preview d-flex align-items-center justify-content-center" style="background: var(--bg3); width:50px;height:50px;border-radius:8px"><i class="fas fa-box" style="color: var(--text3);"></i></div>
                    <?php endif; ?>
                <?php if (!$is_data_entry): ?></a><?php endif; ?>
            </td>
            <td class="fw-bold" data-label="Product">
                <?php if (!$is_data_entry): ?>
                <a href="<?= $p_edit_link ?>" class="text-reset text-decoration-none">
                    <?= htmlspecialchars($p['name']) ?>
                </a>
                <?php else: ?>
                <span><?= htmlspecialchars($p['name']) ?></span>
                <?php endif; ?>
                <?php if ($product_status === 'draft'): ?>
                    <span class="badge bg-warning text-dark ms-1">Draft</span>
                <?php endif; ?>
                <?php if (!$is_data_entry && $creator_name !== ''): ?>
                    <div class="text-muted fw-normal" style="font-size: 0.72rem; margin-top: 2px;">
                        <i class="fas fa-user-edit me-1 opacity-75"></i><?= htmlspecialchars($creator_name) ?>
                    </div>
                <?php endif; ?>
            </td>
            <td data-label="Category"><span class="badge" style="background: var(--bg3); color: var(--text); border: 1px solid var(--border);"><?= $cat_display ?></span></td>
            <td class="text-primary fw-bold" data-label="Price"><?= number_format($p['price'], 0) ?> RFW</td>
            <td data-label="Stock">
                <?php if($total_stock > 0): ?>
                    <span class="status-badge delivered"><?= $total_stock ?> in stock</span>
                    <?php if($var_stock > 0): ?>
                        <div class="text-muted" style="font-size: 0.75rem; margin-top: 3px;" title="Base: <?= $base_stock ?> | Variations: <?= $var_stock ?>">
                            Base: <strong><?= $base_stock ?></strong> &bull; Var: <strong><?= $var_stock ?></strong>
                        </div>
                    <?php endif; ?>
                <?php else: ?>
                    <span class="status-badge cancelled" title="Out of stock - Restock needed"><i class="fas fa-times-circle me-1"></i> Out of Stock (0)</span>
                <?php endif; ?>
            </td>
            <td data-label="Status">
                <span class="status-badge <?= $product_status === 'active' ? 'delivered' : 'pending' ?>"><?= ucfirst($product_status) ?></span>
            </td>
            <td data-label="Action">
                <?php if ($is_data_entry): ?>
                    <?php if ($product_status === 'active' && function_exists('product_url')): ?>
                        <a href="../<?= htmlspecialchars(product_url((int)$p['id']), ENT_QUOTES, 'UTF-8') ?>" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary" title="View on Storefront">
                            <i class="fas fa-external-link-alt me-1"></i> View
                        </a>
                    <?php else: ?>
                        <span class="badge bg-secondary-subtle text-secondary border" style="font-size: 0.7rem;">Added by you</span>
                    <?php endif; ?>
                <?php else: ?>
                <div class="dropdown">
                    <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Product Options">
                        <i class="fas fa-ellipsis-v"></i>
                    </button>
                    <ul class="dropdown-menu dropdown-menu-end shadow-sm" style="min-width: 180px; border-radius: 8px; font-size: 0.84rem;">
                        <li>
                            <a class="dropdown-item d-flex align-items-center gap-2 py-2" href="edit_product.php?code=<?= urlencode(encode_id((int) $p['id'])) ?>">
                                <i class="fas fa-edit text-primary" style="width: 16px;"></i> Edit Product
                            </a>
                        </li>
                        <li>
                            <?php if ($total_stock > 0): ?>
                                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Mark this product as out of stock?')">
                                    <input type="hidden" name="action" value="mark_out_of_stock">
                                    <input type="hidden" name="product_id" value="<?= (int)$p['id'] ?>">
                                    <button type="submit" class="dropdown-item d-flex align-items-center gap-2 py-2 text-warning">
                                        <i class="fas fa-ban text-warning" style="width: 16px;"></i> Mark as Out of Stock
                                    </button>
                                </form>
                            <?php else: ?>
                                <a class="dropdown-item d-flex align-items-center gap-2 py-2 text-success" href="edit_product.php?code=<?= urlencode(encode_id((int) $p['id'])) ?>">
                                    <i class="fas fa-boxes text-success" style="width: 16px;"></i> Restock Product
                                </a>
                            <?php endif; ?>
                        </li>
                        <li><hr class="dropdown-divider my-1"></li>
                        <li>
                            <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Move this product to Trash?')">
                                <input type="hidden" name="action" value="delete_product">
                                <input type="hidden" name="product_id" value="<?= (int)$p['id'] ?>">
                                <button type="submit" class="dropdown-item d-flex align-items-center gap-2 py-2 text-danger">
                                    <i class="fas fa-trash text-danger" style="width: 16px;"></i> Delete Product
                                </button>
                            </form>
                        </li>
                    </ul>
                </div>
                <?php endif; ?>
            </td>
        </tr>
        <?php
        endwhile;
        return ob_get_clean();
    }
}

// Function to find categories matching the search string
if (!function_exists('find_matching_categories')) {
    function find_matching_categories($conn, $search) {
        if (empty($search)) return [];
        $search_escaped = mysqli_real_escape_string($conn, $search);
        $q = mysqli_query($conn, "SELECT c.*, parent_c.name as parent_name, parent_c.name_en as parent_name_en, parent_c.name_rw as parent_name_rw 
            FROM categories c 
            LEFT JOIN categories parent_c ON c.parent_id = parent_c.id 
            WHERE c.name LIKE '%$search_escaped%' 
               OR c.name_en LIKE '%$search_escaped%' 
               OR c.name_rw LIKE '%$search_escaped%' 
            ORDER BY CASE WHEN c.parent_id IS NULL THEN 0 ELSE 1 END, c.name ASC 
            LIMIT 5");
        $cats = [];
        if ($q) {
            while ($row = mysqli_fetch_assoc($q)) {
                $cats[] = $row;
            }
        }
        return $cats;
    }
}

// Function to render category match banner on screen
if (!function_exists('render_category_match_banner')) {
    function render_category_match_banner($matched_categories, $total_products = 0) {
        if (empty($matched_categories)) return '';
        $badges = [];
        foreach ($matched_categories as $mc) {
            $cat_title = function_exists('category_label') 
                ? htmlspecialchars(category_label($mc))
                : htmlspecialchars($mc['name_en'] ?? $mc['name']);
            if (!empty($mc['name_en']) && !empty($mc['name']) && strcasecmp($mc['name'], $mc['name_en']) !== 0) {
                $cat_title .= ' (' . htmlspecialchars($mc['name_en']) . ')';
            }
            if (!empty($mc['parent_name'])) {
                $parent_title = function_exists('category_label') 
                    ? htmlspecialchars(category_label(['name' => $mc['parent_name'], 'name_en' => $mc['parent_name_en'] ?? '', 'name_rw' => $mc['parent_name_rw'] ?? '']))
                    : htmlspecialchars($mc['parent_name_en'] ?? $mc['parent_name']);
                $cat_title = $parent_title . ' &rsaquo; ' . $cat_title;
            }
            $badges[] = '<span class="badge bg-primary text-white px-2 py-0.5" style="font-size:0.75rem;"><i class="fas fa-tag me-1"></i>' . $cat_title . '</span>';
        }
        
        $output = '<div class="alert alert-info py-1 px-2.5 mb-2 rounded-2 d-flex align-items-center justify-content-between flex-wrap gap-1 shadow-xs" style="background: var(--bg3); border: 1px solid var(--border); color: var(--text); font-size: 0.8rem;">';
        $output .= '<div class="d-flex align-items-center flex-wrap gap-1">';
        $output .= '<i class="fas fa-folder-open text-primary me-1" style="font-size:0.85rem;"></i>';
        $output .= '<span class="fw-semibold">Match:</span>';
        $output .= implode(' ', $badges);
        $output .= '<span class="text-muted small" style="font-size:0.72rem;">&bull; Filtered by matched category</span>';
        $output .= '</div>';
        if ($total_products > 0) {
            $output .= '<span class="badge rounded-pill bg-light text-dark border py-0.5 px-2" style="font-size:0.72rem;">' . $total_products . ' product' . ($total_products === 1 ? '' : 's') . '</span>';
        }
        $output .= '</div>';
        return $output;
    }
}

// Function to fetch products according to search (including category & subcategory names) and filters
if (!function_exists('fetch_filtered_products')) {
    function fetch_filtered_products($conn, $search, $category_filter, $status_filter, $added_by_filter = 0) {
        $where_parts = [];
        if (!empty($search)) {
            $search_escaped = mysqli_real_escape_string($conn, $search);
            $where_parts[] = "(
                p.name LIKE '%$search_escaped%' 
                OR p.brand LIKE '%$search_escaped%' 
                OR p.sku LIKE '%$search_escaped%' 
                OR p.tags LIKE '%$search_escaped%'
                OR EXISTS (
                    SELECT 1 FROM categories c_match 
                    WHERE (
                        c_match.id = p.category_id 
                        OR EXISTS (SELECT 1 FROM product_categories pc_m WHERE pc_m.product_id = p.id AND pc_m.category_id = c_match.id)
                    )
                    AND (
                        c_match.name LIKE '%$search_escaped%' 
                        OR c_match.name_en LIKE '%$search_escaped%' 
                        OR c_match.name_rw LIKE '%$search_escaped%'
                        OR EXISTS (
                            SELECT 1 FROM categories parent_cat 
                            WHERE parent_cat.id = c_match.parent_id 
                            AND (parent_cat.name LIKE '%$search_escaped%' OR parent_cat.name_en LIKE '%$search_escaped%' OR parent_cat.name_rw LIKE '%$search_escaped%')
                        )
                        OR EXISTS (
                            SELECT 1 FROM categories child_cat 
                            WHERE child_cat.parent_id = c_match.id 
                            AND (child_cat.name LIKE '%$search_escaped%' OR child_cat.name_en LIKE '%$search_escaped%' OR child_cat.name_rw LIKE '%$search_escaped%')
                        )
                    )
                )
            )";
        }
        if ($category_filter > 0) {
            $where_parts[] = "(
                p.category_id = $category_filter 
                OR EXISTS (
                    SELECT 1 FROM categories cat_sub 
                    WHERE cat_sub.id = p.category_id AND cat_sub.parent_id = $category_filter
                )
                OR EXISTS (
                    SELECT 1 FROM product_categories pc_filter 
                    JOIN categories pc_cat ON pc_filter.category_id = pc_cat.id 
                    WHERE pc_filter.product_id = p.id 
                    AND (pc_cat.id = $category_filter OR pc_cat.parent_id = $category_filter)
                )
            )";
        }
        if ($status_filter !== '') {
            $status_escaped = mysqli_real_escape_string($conn, $status_filter);
            $where_parts[] = "p.status = '$status_escaped'";
        }
        if ($added_by_filter > 0) {
            $where_parts[] = "p.created_by = " . (int)$added_by_filter;
        }
        $whereClause = !empty($where_parts) ? 'WHERE ' . implode(' AND ', $where_parts) : '';
        return mysqli_query($conn, "SELECT p.*, 
            c.name as cat_name, 
            c.name_en as cat_name_en, 
            c.name_rw as cat_name_rw,
            parent_c.name as parent_cat_name, 
            parent_c.name_en as parent_cat_name_en, 
            parent_c.name_rw as parent_cat_name_rw,
            creator.first_name as creator_first_name,
            creator.last_name as creator_last_name,
            creator.role as creator_role,
            (SELECT SUM(oi.quantity) FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE oi.product_id = p.id AND o.status = 'delivered') as delivered_qty,
            (SELECT SUM(COALESCE(pi.stock, 0)) FROM product_images pi WHERE pi.product_id = p.id AND pi.is_gallery = 0) as var_stock 
            FROM products p 
            LEFT JOIN categories c ON p.category_id = c.id 
            LEFT JOIN categories parent_c ON c.parent_id = parent_c.id
            LEFT JOIN users creator ON p.created_by = creator.id
            $whereClause
            ORDER BY CASE WHEN p.status = 'active' THEN 0 ELSE 1 END, p.id DESC");
    }
}

// Handle AJAX auto-search request
if (isset($_GET['ajax']) && $_GET['ajax'] == '1') {
    require_once __DIR__ . '/../core/config.php';
    if (!isset($_SESSION['user_id']) || !in_array($_SESSION['role'] ?? '', ['admin', 'store_manager', 'data_entry'], true)) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }

    $is_data_entry = (($_SESSION['role'] ?? '') === 'data_entry');
    $current_uid = (int)($_SESSION['user_id'] ?? 0);
    $search = isset($_GET['search']) ? clean_input($conn, $_GET['search']) : '';
    $category_filter = isset($_GET['category']) ? (int)$_GET['category'] : 0;
    $status_filter = isset($_GET['status']) && in_array($_GET['status'], ['active', 'draft'], true) ? $_GET['status'] : '';
    $added_by_filter = $is_data_entry ? $current_uid : (isset($_GET['added_by']) ? (int)$_GET['added_by'] : 0);

    $products_query = fetch_filtered_products($conn, $search, $category_filter, $status_filter, $added_by_filter);
    $matched_categories = find_matching_categories($conn, $search);
    $total_count = $products_query ? mysqli_num_rows($products_query) : 0;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'rows' => render_products_table_rows($products_query, $is_data_entry),
        'category_banner' => render_category_match_banner($matched_categories, $total_count),
        'count' => $total_count
    ]);
    exit;
}

require_once 'includes/header.php';

$is_data_entry = (($_SESSION['role'] ?? '') === 'data_entry');
$current_uid = (int)($_SESSION['user_id'] ?? 0);
$search = isset($_GET['search']) ? clean_input($conn, $_GET['search']) : '';
$category_filter = isset($_GET['category']) ? (int)$_GET['category'] : 0;
$status_filter = isset($_GET['status']) && in_array($_GET['status'], ['active', 'draft'], true) ? $_GET['status'] : '';
$added_by_filter = $is_data_entry ? $current_uid : (isset($_GET['added_by']) ? (int)$_GET['added_by'] : 0);
$added_by_user = null;
if (!$is_data_entry && $added_by_filter > 0) {
    $ab_q = mysqli_query($conn, "SELECT id, first_name, last_name, role FROM users WHERE id = $added_by_filter LIMIT 1");
    if ($ab_q) $added_by_user = mysqli_fetch_assoc($ab_q);
}

$products_query = fetch_filtered_products($conn, $search, $category_filter, $status_filter, $added_by_filter);
$matched_categories = find_matching_categories($conn, $search);

// Fetch categories hierarchical for dropdown filter
$cats_query = mysqli_query($conn, "SELECT c.*, NULL as parent_name FROM categories c WHERE c.parent_id IS NULL ORDER BY c.name ASC");
$categories = [];
while ($c = mysqli_fetch_assoc($cats_query)) {
    $categories[] = $c;
}
?>
<?php if (isset($_GET['error'])): ?>
<div class="alert alert-danger border-0 shadow-sm rounded-3 mb-3"><i class="fas fa-exclamation-circle me-2"></i><?= htmlspecialchars($_GET['error']) ?></div>
<?php endif; ?>
<?php if (isset($_GET['msg'])): ?>
<div class="alert alert-success border-0 shadow-sm rounded-3 mb-3"><i class="fas fa-check-circle me-2"></i><?= htmlspecialchars($_GET['msg']) ?></div>
<script>
try {
    sessionStorage.removeItem('zora-admin-add-product-draft');
    localStorage.removeItem('zora-admin-add-product-draft');
} catch(e) {}
</script>
<?php endif; ?>
<?php if ($added_by_user): ?>
<div class="alert alert-info border-0 shadow-sm rounded-3 mb-3 py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2" style="background: var(--bg3); border: 1px solid var(--border) !important; color: var(--text); font-size: 0.82rem;">
    <div><i class="fas fa-user-check text-primary me-2"></i>Showing products added by <strong><?= htmlspecialchars(trim($added_by_user['first_name'] . ' ' . $added_by_user['last_name'])) ?></strong></div>
    <a href="products.php" class="btn btn-sm btn-outline-secondary py-0 px-2" style="font-size: 0.74rem;"><i class="fas fa-times me-1"></i>Clear User Filter</a>
</div>
<?php elseif ($is_data_entry): ?>
<div class="alert alert-info border-0 shadow-sm rounded-3 mb-3 py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2" style="background: var(--bg3); border: 1px solid var(--border) !important; color: var(--text); font-size: 0.82rem;">
    <div><i class="fas fa-user-tag text-primary me-2"></i>Showing only the products <strong>you added</strong>.</div>
</div>
<?php endif; ?>
<style>
.product-filters {
    display: grid;
    grid-template-columns: minmax(260px, 1.8fr) repeat(2, minmax(180px, 1fr));
    gap: 0.65rem;
    width: 100%;
    margin-bottom: 0.85rem;
}
.product-filter-control {
    width: 100%;
    height: 38px;
    min-height: 38px;
    font-size: 0.85rem;
    border: 1px solid var(--border);
    border-radius: 10px;
    background-color: var(--card);
    color: var(--text);
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
    outline: none;
}
.product-filter-control:hover {
    border-color: color-mix(in srgb, var(--primary) 35%, transparent);
}
.product-filter-control:focus {
    border-color: var(--primary);
    outline: none;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12), 0 3px 10px rgba(15, 23, 42, 0.06);
    background-color: var(--card);
}
.product-filter-search {
    position: relative;
    width: 100%;
}
.product-filter-search i.search-icon {
    position: absolute;
    top: 50%;
    left: 0.85rem;
    transform: translateY(-50%);
    color: var(--text3);
    font-size: 0.82rem;
    pointer-events: none;
}
.product-filter-search input {
    width: 100%;
    height: 38px;
    padding: 0.35rem 2rem 0.35rem 2.2rem;
    font-size: 0.85rem;
}
.product-filter-select {
    width: 100%;
    height: 38px;
    padding: 0.35rem 1.75rem 0.35rem 0.75rem;
    font-size: 0.84rem;
    cursor: pointer;
    appearance: none;
    background-image: linear-gradient(45deg, transparent 50%, var(--text3) 50%), linear-gradient(135deg, var(--text3) 50%, transparent 50%);
    background-position: calc(100% - 16px) 16px, calc(100% - 11px) 16px;
    background-size: 5px 5px, 5px 5px;
    background-repeat: no-repeat;
    padding-right: 2.2rem;
}
.product-filter-select option {
    padding: 0.55rem;
    color: var(--text);
    background: var(--card);
}
.product-custom-select { position: relative; }
.product-custom-select.is-open { z-index: 20; }
.product-custom-select-button {
    width: 100%; height: 38px; padding: 0 2.2rem 0 0.75rem; border: 1px solid var(--border);
    border-radius: 10px; background: var(--card); color: var(--text); text-align: left;
    font-size: 0.84rem; cursor: pointer; box-shadow: 0 2px 8px rgba(15,23,42,.05); position: relative;
}
.product-custom-select-button::after {
    content: ''; position: absolute; right: 0.85rem; top: 50%; width: 7px; height: 7px;
    border-right: 1.5px solid var(--text3); border-bottom: 1.5px solid var(--text3);
    transform: translateY(-65%) rotate(45deg); transition: transform .2s ease;
}
.product-custom-select.is-open .product-custom-select-button { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
.product-custom-select.is-open .product-custom-select-button::after { transform: translateY(-30%) rotate(225deg); }
.product-custom-select-menu {
    display: none; position: absolute; left: 0; right: 0; top: calc(100% + 6px); padding: 0.3rem;
    background: var(--card); border: 1px solid var(--border); border-radius: 10px;
    box-shadow: 0 12px 28px rgba(15,23,42,.14); max-height: 220px; overflow-y: auto;
}
.product-custom-select.is-open .product-custom-select-menu { display: block; }
.product-custom-select-option { padding: .5rem .65rem; border-radius: 7px; color: var(--text); font-size: .82rem; cursor: pointer; }
.product-custom-select-option:hover, .product-custom-select-option.is-selected { background: rgba(37,99,235,.1); color: var(--primary); font-weight: 600; }
.product-custom-select-native { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
@media (max-width: 767.98px) {
    .product-filters {
        grid-template-columns: 1fr 1fr;
    }
    .product-filter-search {
        grid-column: 1 / -1;
    }
}
.btn-action-dots {
    width: 30px;
    height: 30px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: var(--text2);
    background: var(--bg2);
    border: 1px solid var(--border);
    transition: all 0.15s ease;
}
.btn-action-dots:hover, .btn-action-dots:focus, .btn-action-dots[aria-expanded="true"] {
    color: var(--accent);
    background: var(--bg3);
    border-color: var(--accent);
}
.admin-table .dropdown-menu {
    border: 1px solid var(--border);
    background: var(--card);
    box-shadow: 0 4px 16px rgba(0,0,0,0.15);
    z-index: 1060;
}
.admin-table .dropdown-item {
    color: var(--text);
    transition: background 0.12s ease;
}
.admin-table .dropdown-item:hover {
    background: var(--bg3);
    color: var(--text);
}
.table-responsive {
    overflow-x: auto;
    overflow-y: visible;
}
</style>

<div class="d-flex justify-content-end align-items-center mb-2 gap-2">
    <a href="add_product.php" class="btn btn-sm btn-primary"><i class="fas fa-plus me-1"></i> Add Product</a>
</div>

<form id="productFilterForm" action="products.php" method="GET" class="product-filters" role="search" onsubmit="event.preventDefault();">
    <?php if (!$is_data_entry && $added_by_filter > 0): ?>
    <input type="hidden" name="added_by" id="productAddedByFilter" value="<?= (int)$added_by_filter ?>">
    <?php endif; ?>
    <div class="product-filter-search">
        <i class="fas fa-search search-icon" aria-hidden="true"></i>
        <input type="search" name="search" id="productSearchInput" class="product-filter-control" value="<?= htmlspecialchars($search) ?>" placeholder="Search products..." aria-label="Search products" autocomplete="off">
        <span class="spinner-border spinner-border-sm text-primary search-spinner d-none" role="status" aria-hidden="true" style="position: absolute; right: 0.75rem; top: calc(50% - 7px); pointer-events: none;"></span>
    </div>
    <select name="category" id="productCategoryFilter" class="form-select product-filter-control product-filter-select" aria-label="Filter by category">
        <option value="0">All Categories</option>
        <?php foreach ($categories as $category): ?>
            <?php 
            $is_sub = !empty($category['parent_id']);
            $cat_name_label = function_exists('category_label') ? category_label($category) : ($category['name_en'] ?? $category['name']);
            ?>
            <option value="<?= (int)$category['id'] ?>" <?= $category_filter === (int)$category['id'] ? 'selected' : '' ?>>
                <?= $is_sub ? '&nbsp;&nbsp;&nbsp;↳ ' : '' ?><?= htmlspecialchars($cat_name_label) ?>
            </option>
        <?php endforeach; ?>
    </select>
    <select name="status" id="productStatusFilter" class="form-select product-filter-control product-filter-select" aria-label="Filter by status">
        <option value="">All Statuses</option>
        <option value="active" <?= $status_filter === 'active' ? 'selected' : '' ?>>Active</option>
        <option value="draft" <?= $status_filter === 'draft' ? 'selected' : '' ?>>Draft</option>
    </select>
</form>

<?php if (!$is_data_entry): ?>
<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_products', 'Move all selected products to Trash?')">
            <i class="fas fa-trash-alt me-1"></i> Delete Selected
        </button>
    </div>
</div>
<?php endif; ?>

<div id="categoryMatchAlert">
    <?= render_category_match_banner($matched_categories, $products_query ? mysqli_num_rows($products_query) : 0) ?>
</div>

<div class="admin-card">
    <div class="table-page-flow border-0">
        <table class="table admin-table mb-0" id="productsTable">
            <thead><tr><?php if (!$is_data_entry): ?><th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th><?php endif; ?><th style="width:50px;">No</th><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Action</th></tr></thead>
            <tbody id="productsTableBody">
                <?= render_products_table_rows($products_query, $is_data_entry) ?>
            </tbody>
        </table>
    </div>
</div>

<script>
(() => {
    document.querySelectorAll('.product-filter-select').forEach((select) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'product-custom-select';
        select.parentNode.insertBefore(wrapper, select);
        wrapper.appendChild(select);
        select.classList.add('product-custom-select-native');

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'product-custom-select-button';
        const menu = document.createElement('div');
        menu.className = 'product-custom-select-menu';
        wrapper.append(button, menu);

        Array.from(select.options).forEach((option) => {
            const item = document.createElement('div');
            item.className = 'product-custom-select-option';
            item.textContent = option.textContent.trim();
            item.dataset.value = option.value;
            if (option.selected) item.classList.add('is-selected');
            item.addEventListener('click', () => {
                select.value = option.value;
                button.textContent = item.textContent;
                menu.querySelectorAll('.product-custom-select-option').forEach((entry) => entry.classList.remove('is-selected'));
                item.classList.add('is-selected');
                wrapper.classList.remove('is-open');
                select.dispatchEvent(new Event('change', { bubbles: true }));
            });
            menu.appendChild(item);
        });
        button.textContent = select.options[select.selectedIndex]?.textContent.trim() || '';
        button.addEventListener('click', () => {
            document.querySelectorAll('.product-custom-select.is-open').forEach((open) => { if (open !== wrapper) open.classList.remove('is-open'); });
            wrapper.classList.toggle('is-open');
        });
    });
    document.addEventListener('click', (event) => {
        if (!event.target.closest('.product-custom-select')) document.querySelectorAll('.product-custom-select.is-open').forEach((item) => item.classList.remove('is-open'));
    });

    const searchInput = document.getElementById('productSearchInput');
    const categorySelect = document.getElementById('productCategoryFilter');
    const statusSelect = document.getElementById('productStatusFilter');
    const tableBody = document.getElementById('productsTableBody');
    const categoryBannerContainer = document.getElementById('categoryMatchAlert');
    const filterForm = document.getElementById('productFilterForm');
    const searchSpinner = document.querySelector('.search-spinner');
    const selectAllCheckbox = document.querySelector('.select-all-checkbox');
    const bulkBar = document.querySelector('.bulk-action-bar');

    if (!searchInput || !tableBody) return;

    let debounceTimer = null;
    let currentController = null;

    function resetSelection() {
        if (selectAllCheckbox) {
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = false;
        }
        if (bulkBar) {
            bulkBar.classList.add('d-none');
            bulkBar.classList.remove('d-flex');
            const countSpans = bulkBar.querySelectorAll('.count-selected');
            countSpans.forEach(span => span.textContent = '0 selected');
        }
    }

    async function executeLiveSearch() {
        const query = searchInput.value.trim();
        const category = categorySelect ? categorySelect.value : '0';
        const status = statusSelect ? statusSelect.value : '';

        if (searchSpinner) searchSpinner.classList.remove('d-none');

        if (currentController) {
            currentController.abort();
        }
        currentController = new AbortController();

        try {
            const addedByInput = document.getElementById('productAddedByFilter');
            const addedByVal = addedByInput ? addedByInput.value : '';
            const params = new URLSearchParams();
            params.set('ajax', '1');
            if (query) params.set('search', query);
            if (category && category !== '0') params.set('category', category);
            if (status) params.set('status', status);
            if (addedByVal) params.set('added_by', addedByVal);

            const requestUrl = (window.location.pathname || 'products.php') + '?' + params.toString();
            const response = await fetch(requestUrl, {
                signal: currentController.signal,
                headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }
            });

            if (!response.ok) throw new Error('Search failed with status ' + response.status);

            const data = await response.json();
            tableBody.innerHTML = data.rows || '';
            if (categoryBannerContainer) {
                categoryBannerContainer.innerHTML = data.category_banner || '';
            }
            resetSelection();

            // Update browser URL without reloading
            const newUrl = new URL(window.location.href);
            if (query) newUrl.searchParams.set('search', query); else newUrl.searchParams.delete('search');
            if (category && category !== '0') newUrl.searchParams.set('category', category); else newUrl.searchParams.delete('category');
            if (status) newUrl.searchParams.set('status', status); else newUrl.searchParams.delete('status');
            newUrl.searchParams.delete('ajax');
            window.history.replaceState({}, '', newUrl.toString());

        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error('Auto search error:', err);
            }
        } finally {
            if (searchSpinner) searchSpinner.classList.add('d-none');
        }
    }

    // Trigger instant search on typing (debounced, without clicking or reload)
    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(executeLiveSearch, 250);
    });

    // Instant search when cleared (e.g. clicking 'x' in search field)
    searchInput.addEventListener('search', () => {
        clearTimeout(debounceTimer);
        executeLiveSearch();
    });

    // Dynamic filtering for category and status dropdowns
    if (categorySelect) {
        categorySelect.addEventListener('change', () => {
            clearTimeout(debounceTimer);
            executeLiveSearch();
        });
    }

    if (statusSelect) {
        statusSelect.addEventListener('change', () => {
            clearTimeout(debounceTimer);
            executeLiveSearch();
        });
    }

    // Prevent form submission reload
    if (filterForm) {
        filterForm.addEventListener('submit', (e) => {
            e.preventDefault();
            clearTimeout(debounceTimer);
            executeLiveSearch();
        });
    }
})();
</script>

<?php require_once 'includes/footer.php'; ?>
