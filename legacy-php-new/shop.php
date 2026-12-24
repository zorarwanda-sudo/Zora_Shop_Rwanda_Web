<?php
require_once 'core/config.php';
$search = isset($_GET['search']) ? trim($_GET['search']) : '';
$page_title = "Shop " . ($search ? "'" . htmlspecialchars($search) . "' - " : "- ") . "Zora Shop Rwanda";
$meta_desc = "Browse our extensive collection of fashion, clothes, and accessories. " . ($search ? "Search results for " . htmlspecialchars($search) : "Find exactly what you need at Zora Shop.");
$meta_keywords = "Shop online Rwanda, Buy fashion online Kigali, Zora Shop products";
require_once 'includes/header.php';

$wishlist_product_ids = [];
if (isset($_SESSION['user_id'])) {
    $uid = $_SESSION['user_id'];
    $w_res = mysqli_query($conn, "SELECT product_id FROM wishlist WHERE user_id = $uid");
    while ($w_row = mysqli_fetch_assoc($w_res)) {
        $wishlist_product_ids[] = $w_row['product_id'];
    }
}

$search = isset($_GET['search']) ? clean_input($conn, $_GET['search']) : '';
$deals_only = isset($_GET['deals']) && $_GET['deals'] === '1';
$cat_filter = isset($_GET['category']) ? (is_array($_GET['category']) ? $_GET['category'] : [$_GET['category']]) : [];
$cat_filter = array_values(array_filter(array_map(function ($category_token) {
    $decoded = decode_id((string)$category_token);
    return $decoded !== null ? $decoded : (ctype_digit((string)$category_token) ? (int)$category_token : 0);
}, $cat_filter)));
$sort = isset($_GET['sort']) ? clean_input($conn, $_GET['sort']) : '';

$query = "SELECT p.*, c.name as cat_name, c.name_en as cat_name_en, c.name_rw as cat_name_rw FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE " . public_available_stock_sql() . " AND p.status = 'active'";
if ($deals_only) {
    $query .= " AND p.discount_price IS NOT NULL AND p.discount_price > 0 AND (p.discount_expiry IS NULL OR p.discount_expiry > NOW())";
}
if ($search !== '') {
    $query .= " AND (
        p.name LIKE '%$search%' 
        OR p.tags LIKE '%$search%' 
        OR p.brand LIKE '%$search%'
        OR EXISTS (
            SELECT 1 FROM categories c_match 
            WHERE (
                c_match.id = p.category_id 
                OR EXISTS (SELECT 1 FROM product_categories pc_m WHERE pc_m.product_id = p.id AND pc_m.category_id = c_match.id)
            )
            AND (
                c_match.name LIKE '%$search%' 
                OR c_match.name_en LIKE '%$search%' 
                OR c_match.name_rw LIKE '%$search%'
                OR EXISTS (
                    SELECT 1 FROM categories parent_cat 
                    WHERE parent_cat.id = c_match.parent_id 
                    AND (parent_cat.name LIKE '%$search%' OR parent_cat.name_en LIKE '%$search%' OR parent_cat.name_rw LIKE '%$search%')
                )
                OR EXISTS (
                    SELECT 1 FROM categories child_cat 
                    WHERE child_cat.parent_id = c_match.id 
                    AND (child_cat.name LIKE '%$search%' OR child_cat.name_en LIKE '%$search%' OR child_cat.name_rw LIKE '%$search%')
                )
            )
        )
    )";
}
if (!empty($cat_filter) && $cat_filter[0] !== 0) {
    $cat_ids = implode(',', $cat_filter);
    $query .= " AND (
        p.category_id IN ($cat_ids) 
        OR EXISTS (SELECT 1 FROM categories cat_sub WHERE cat_sub.id = p.category_id AND cat_sub.parent_id IN ($cat_ids))
        OR EXISTS (SELECT 1 FROM product_categories pc_filter JOIN categories pc_cat ON pc_filter.category_id = pc_cat.id WHERE pc_filter.product_id = p.id AND (pc_cat.id IN ($cat_ids) OR pc_cat.parent_id IN ($cat_ids)))
    )";
}
if ($sort === 'price-asc') {
    $query .= " ORDER BY p.price ASC";
} elseif ($sort === 'price-desc') {
    $query .= " ORDER BY p.price DESC";
} elseif ($sort === 'newest') {
    $query .= " ORDER BY p.created_at DESC";
} else {
    $query .= " ORDER BY p.id DESC";
}

$result = mysqli_query($conn, $query);
$count = mysqli_num_rows($result);
$categories_expanded = true;
?>

<style>
.shop-listing-controls {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}
.shop-listing-controls .shop-search-form {
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
}
.shop-listing-controls .shop-search-group {
    width: 100%;
}
.shop-listing-controls #sortForm {
    flex: 0 0 auto;
}
.shop-listing-controls #sortForm select {
    max-width: 180px;
}
.shop-page {
    padding-top: 3rem;
}
.shop-filter-panel {
    border-radius: 12px;
}
.shop-filter-header {
    padding: 1rem 1.25rem !important;
    background: var(--bg2);
    border-bottom: 1px solid var(--border) !important;
}
.shop-filter-header .admin-card-title {
    color: var(--primary);
}
.shop-filter-body {
    padding: 1rem !important;
}
.shop-results-column {
    min-width: 0;
}
.category-filter-toggle {
    display: flex;
    margin-bottom: 0.75rem !important;
    color: var(--text);
}
.category-parent-row {
    margin-bottom: 0.65rem !important;
}
.category-toggle {
    border: 0;
    background: transparent;
    padding: 0.2rem 0.35rem;
    line-height: 1;
    cursor: pointer;
}
.category-toggle:hover {
    color: var(--accent) !important;
}
.category-children {
    border-left: 1px solid var(--border);
    padding-left: 0.7rem;
}
.category-children .form-check {
    margin-bottom: 0.45rem !important;
}
#categoriesCollapse {
    max-height: 380px;
    overflow-y: auto;
    overflow-x: hidden;
    padding-right: 6px;
    width: 100%;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border) transparent;
}
#categoriesCollapse::-webkit-scrollbar {
    width: 5px;
}
#categoriesCollapse::-webkit-scrollbar-track {
    background: transparent;
    border-radius: 4px;
}
#categoriesCollapse::-webkit-scrollbar-thumb {
    background: var(--border);
    border-radius: 4px;
}
#categoriesCollapse::-webkit-scrollbar-thumb:hover {
    background: var(--accent);
}
@media (min-width: 992px) {
    .shop-filter-panel {
        position: sticky;
        top: 80px;
    }
}
@media (max-width: 767.98px) {
    .shop-page {
        padding-top: 1rem;
    }
    .shop-listing-controls {
        gap: 0.5rem;
    }
    .shop-listing-controls #sortForm select {
        max-width: 145px;
    }
}
</style>

<div class="container-fluid px-3 px-md-4 px-xl-5 shop-page pb-5">
  <div class="row g-4">
    <div class="col-lg-3">
      <div class="admin-card shop-filter-panel">
        <div class="admin-card-header shop-filter-header d-flex justify-content-between align-items-center">
          <span class="admin-card-title fw-bold" style="font-size: 1.2rem;"><?= __('filter') ?></span>
          <a href="shop.php" class="text-decoration-none" style="color: var(--accent); font-size: 0.9rem;"><?= __('clear_all') ?></a>
        </div>
        <div class="shop-filter-body flex-grow-1">
          <form action="shop.php" method="GET" id="filterForm">
              <?php if($search !== ''): ?>
                  <input type="hidden" name="search" value="<?= htmlspecialchars($search) ?>">
              <?php endif; ?>
              <?php if($sort !== ''): ?>
                  <input type="hidden" name="sort" value="<?= htmlspecialchars($sort) ?>">
              <?php endif; ?>
              
              <div class="category-filter-heading">
                <button type="button" class="category-filter-toggle w-100 justify-content-between align-items-center border-0 bg-transparent p-0" aria-expanded="<?= $categories_expanded ? 'true' : 'false' ?>" aria-controls="categoriesCollapse" onclick="toggleCategoryFilter(this);">
                  <span class="fw-bold" style="font-size: 1.05rem;"><?= __('categories') ?></span>
                  <i class="fas fa-chevron-<?= $categories_expanded ? 'up' : 'down' ?> text-muted" style="font-size: 0.8rem;"></i>
                </button>
              </div>
              
              <div id="categoriesCollapse" class="<?= $categories_expanded ? '' : 'd-none' ?>">
                  <?php
                  $cats_query = mysqli_query($conn, "SELECT * FROM categories ORDER BY parent_id ASC, name ASC");
                  $all_cats = [];
                  while ($row = mysqli_fetch_assoc($cats_query)) {
                      $all_cats[] = $row;
                  }
                  
                  $parents = array_filter($all_cats, function($c) { return empty($c['parent_id']); });
                  
                  foreach ($parents as $p):
                      $children = array_filter($all_cats, function($c) use ($p) { return $c['parent_id'] == $p['id']; });
                      $has_sub = count($children) > 0;
                      $checked = in_array($p['id'], $cat_filter) ? 'checked' : '';
                      
                      $child_selected = false;
                      foreach ($children as $c) {
                          if (in_array($c['id'], $cat_filter)) {
                              $child_selected = true;
                              break;
                          }
                      }
                      $show_sub = $child_selected ? 'show' : '';
                  ?>
                  <div class="form-check mb-2 d-flex justify-content-between align-items-center category-parent-row">
                      <div class="d-flex align-items-center w-100">
                          <input class="form-check-input me-2" type="checkbox" name="category[]" value="<?= htmlspecialchars(encode_id((int)$p['id'])) ?>" id="cat_<?= $p['id'] ?>" <?= $checked ?> onchange="document.getElementById('filterForm').submit()" style="cursor:pointer; width:1.1rem; height:1.1rem; border-color:var(--text3);">
                          <label class="form-check-label flex-grow-1" for="cat_<?= $p['id'] ?>" style="font-size: 0.95rem; cursor:pointer;">
                              <?= htmlspecialchars(category_label($p)) ?>
                          </label>
                          <?php if($has_sub): ?>
                              <button type="button" class="category-toggle text-muted ms-2" aria-expanded="<?= $show_sub ? 'true' : 'false' ?>" aria-controls="subCat_<?= $p['id'] ?>" onclick="toggleCategoryChildren(this, 'subCat_<?= $p['id'] ?>');">
                                  <i class="fas fa-chevron-<?= $show_sub ? 'up' : 'down' ?>"></i>
                              </button>
                          <?php endif; ?>
                      </div>
                  </div>
                  <?php if($has_sub): ?>
                      <div class="category-children <?= $show_sub ? '' : 'd-none' ?> ms-4 mb-2" id="subCat_<?= $p['id'] ?>">
                          <?php foreach($children as $c): 
                              $c_checked = in_array($c['id'], $cat_filter) ? 'checked' : '';
                          ?>
                              <div class="form-check mb-1">
                                  <input class="form-check-input" type="checkbox" name="category[]" value="<?= htmlspecialchars(encode_id((int)$c['id'])) ?>" id="cat_<?= $c['id'] ?>" <?= $c_checked ?> onchange="document.getElementById('filterForm').submit()" style="cursor:pointer; border-color:var(--text3);">
                                  <label class="form-check-label" for="cat_<?= $c['id'] ?>" style="font-size: 0.85rem; cursor:pointer; color: var(--text2);">
                                      <?= htmlspecialchars(category_label($c)) ?>
                                  </label>
                              </div>
                          <?php endforeach; ?>
                      </div>
                  <?php endif; ?>
                  <?php endforeach; ?>
              </div>
          </form>
        </div>
      </div>
    </div>
    
    <div class="col-lg-9 shop-results-column">
      <div class="shop-listing-header mb-4">
        <div class="shop-listing-title">
          <h2 class="section-title mb-1" style="font-size:1.8rem"><?= __('all_products') ?></h2>
          <span class="text-sm text-muted-custom d-block mb-3"><?= $count ?> <?= __('results_found') ?></span>
        </div>
        <div class="shop-listing-controls">
          <form action="shop.php" method="GET" class="d-flex align-items-center search-autocomplete-form shop-search-form">
              <?php foreach($cat_filter as $c_id): ?>
                  <input type="hidden" name="category[]" value="<?= htmlspecialchars(encode_id((int)$c_id)) ?>">
              <?php endforeach; ?>
              <?php if($sort !== ''): ?>
                  <input type="hidden" name="sort" value="<?= htmlspecialchars($sort) ?>">
              <?php endif; ?>
              <div class="input-group shop-search-group">
                  <input type="search" name="search" class="form-control shop-search-input" placeholder="<?= __('search_placeholder') ?>" value="<?= htmlspecialchars($search) ?>" autocomplete="off">
                  <button class="btn btn-accent shop-search-button" type="submit" aria-label="<?= __('search_placeholder') ?>"><i class="fas fa-search"></i></button>
              <div class="search-suggestions shop-search-suggestions" role="listbox"></div>
              </div>
          </form>
          <form action="shop.php" method="GET" id="sortForm">
            <input type="hidden" name="search" value="<?= htmlspecialchars($search) ?>">
            <?php foreach($cat_filter as $c_id): ?>
                <input type="hidden" name="category[]" value="<?= htmlspecialchars(encode_id((int)$c_id)) ?>">
            <?php endforeach; ?>
            <select name="sort" class="form-select-custom" style="width:auto" onchange="document.getElementById('sortForm').submit()">
              <option value=""><?= __('sort_default') ?></option>
              <option value="price-asc" <?= $sort == 'price-asc' ? 'selected' : '' ?>><?= __('price_low_high') ?></option>
              <option value="price-desc" <?= $sort == 'price-desc' ? 'selected' : '' ?>><?= __('price_high_low') ?></option>
              <option value="newest" <?= $sort == 'newest' ? 'selected' : '' ?>><?= __('newest_arrivals') ?></option>
            </select>
          </form>
        </div>
      </div>
      
      <div class="row g-3">
        <?php if($count == 0): ?>
            <div class="col-12 text-center py-5">
                <i class="fas fa-box-open text-muted" style="font-size:3rem"></i>
                <p class="mt-3 text-muted-custom"><?= __('no_products_found') ?></p>
            </div>
        <?php else: ?>
            <?php while ($p = mysqli_fetch_assoc($result)): ?>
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
                        <?php 
                        $is_fav = in_array($p['id'], $wishlist_product_ids ?? []);
                        $fav_active = $is_fav ? 'active' : '';
                        ?>
                    <div class="product-wishlist <?= $fav_active ?>" onclick="toggleWishlist('<?= encode_id((int) $p['id']) ?>', this); event.preventDefault(); event.stopPropagation();"><i class="fas fa-heart"></i></div>
                      </div>
                  </a>
                  <div class="product-body">
                    <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="text-decoration-none"><div class="product-name notranslate"><?= htmlspecialchars($p['name']) ?></div></a>

                    <?php if (is_discount_active($p)): ?>
                        <div class="product-price"<?= !empty($p['discount_expiry']) && $p['discount_expiry'] !== '0000-00-00 00:00:00' ? ' data-discount-expiry-ms="' . (strtotime($p['discount_expiry']) * 1000) . '" data-regular-price-html="' . htmlspecialchars(number_format($p['price'], 0) . ' RFW', ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
                            <span class="text-danger fw-bold"><?= number_format($p['discount_price'], 0) ?> RFW</span>
                            <del class="product-price-old"><?= number_format($p['price'], 0) ?> RFW</del>
                        </div>
                    <?php else: ?>
                        <div class="product-price"><?= number_format($p['price'], 0) ?> RFW</div>
                    <?php endif; ?>
                    <div class="mt-auto pt-2">
                    <?php
                    global $store_order_status, $store_order_message;
                    $btn_disabled = ($p['stock'] <= 0 || $store_order_status === 'disable') ? 'disabled' : '';
                    if ($store_order_status === 'disable') {
                        $btn_text = htmlspecialchars($store_order_message);
                    } else {
                        $btn_text = __('add_to_cart');
                    }
                    ?>
                    <?php if ($btn_disabled): ?>
                        <button class="btn-add-cart" disabled><i class="fas fa-shopping-cart me-1"></i><?= $btn_text ?></button>
                    <?php else: ?>
                        <a href="<?= htmlspecialchars(product_url((int) $p['id']), ENT_QUOTES, 'UTF-8') ?>" class="btn-add-cart text-decoration-none"><i class="fas fa-shopping-cart me-1"></i><?= $btn_text ?></a>
                    <?php endif; ?>
                    </div>
                  </div>
                </div>
              </div>
            <?php endwhile; ?>
        <?php endif; ?>
      </div>
    </div>
  </div>
</div>

<script>
function toggleCategoryFilter(button) {
    const categories = document.getElementById('categoriesCollapse');
    const icon = button.querySelector('i');
    if (!categories || !icon) return;

    const isHidden = categories.classList.toggle('d-none');
    button.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
    icon.classList.toggle('fa-chevron-down', isHidden);
    icon.classList.toggle('fa-chevron-up', !isHidden);
}

document.addEventListener('DOMContentLoaded', function() {
    const mobileViewport = window.matchMedia('(max-width: 767.98px)');
    const categoryToggle = document.querySelector('.category-filter-toggle');
    const hasSelectedCategories = <?= !empty($cat_filter) ? 'true' : 'false' ?>;

    if (mobileViewport.matches && !hasSelectedCategories && categoryToggle) {
        toggleCategoryFilter(categoryToggle);
    }

    // Scroll selected category into view inside the scrollable container
    const categoriesCollapse = document.getElementById('categoriesCollapse');
    if (categoriesCollapse) {
        const checkedBox = categoriesCollapse.querySelector('input[name="category[]"]:checked');
        if (checkedBox) {
            setTimeout(function() {
                const row = checkedBox.closest('.form-check') || checkedBox;
                row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }, 100);
        }
    }
});

function toggleCategoryChildren(button, childrenId) {
    const children = document.getElementById(childrenId);
    const icon = button.querySelector('i');
    if (!children || !icon) return;

    const isHidden = children.classList.toggle('d-none');
    button.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
    icon.classList.toggle('fa-chevron-down', isHidden);
    icon.classList.toggle('fa-chevron-up', !isHidden);
}
</script>

<?php require_once 'includes/footer.php'; ?>
