<?php
require_once 'core/config.php';
$page_title = "Zora Rwanda| Latest Fashion and Beauty in Rwanda";
$meta_desc = "Discover the latest fashion trends at Zora Online Shopping. Shop high-quality clothes, shoes, and accessories with fast delivery in Kigali, Rwanda.";
$meta_keywords = "Online shopping Rwanda, Zora shop Rwanda, buy clothes online Kigali, women's fashion Rwanda";
require_once 'includes/header.php';
?>
<?php
$wishlist_product_ids = [];
if (isset($_SESSION['user_id'])) {
    $uid = $_SESSION['user_id'];
    $w_res = mysqli_query($conn, "SELECT product_id FROM wishlist WHERE user_id = $uid");
    while ($w_row = mysqli_fetch_assoc($w_res)) {
        $wishlist_product_ids[] = $w_row['product_id'];
    }
}

// Render Product Card Function
if (!function_exists('render_product_card')) {
function render_product_card($p) {
    global $wishlist_product_ids, $is_rw;
    $is_fav = in_array($p['id'], $wishlist_product_ids ?? []);
    $fav_active = $is_fav ? 'active' : '';
    ob_start();
    ?>
    <div class="col-5th">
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
                  <div class="product-badge bg-success text-white" style="left:auto;right:12px;"><?= __('new_badge') ?></div>
              <?php endif; ?>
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
    <?php
    return ob_get_clean();
}
}
?>

<?php
$hero_holiday_on = function_exists('is_holiday_hero_active') && is_holiday_hero_active();
$hero_holiday_style = function_exists('zora_holiday_footer_style') ? zora_holiday_footer_style() : 'christmas';
$hero_holiday_exp_ms = ($hero_holiday_on && function_exists('zora_christmas_hat_expiry_ms')) ? zora_christmas_hat_expiry_ms() : null;
$hero_classes = 'hero' . ($hero_holiday_on ? (' hero-holiday hero-holiday-' . $hero_holiday_style) : '');
$hero_flake_glyph = ($hero_holiday_style === 'new_year') ? '✦' : '❄';
?>
<!-- HERO -->
<section class="<?= htmlspecialchars($hero_classes, ENT_QUOTES, 'UTF-8') ?>"<?= $hero_holiday_exp_ms !== null ? ' data-holiday-hero-expiry-ms="' . htmlspecialchars((string)$hero_holiday_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
  <div class="hero-grid-lines"></div>
  <?php if ($hero_holiday_on): ?>
  <div class="hero-holiday-lights" aria-hidden="true">
    <?php for ($hli = 0; $hli < 18; $hli++): ?>
    <span class="footer-light-bulb bulb-<?= $hli % 4 ?>" style="--bulb-delay: <?= number_format(($hli % 6) * 0.35, 2) ?>s;"></span>
    <?php endfor; ?>
  </div>
  <div class="hero-holiday-fx" aria-hidden="true">
    <?php
      $hero_flakes = [
          ['left' => 6,  'dur' => 8.5,  'delay' => 0.2, 'size' => 13, 'op' => 0.55, 'sway' => 14],
          ['left' => 15, 'dur' => 10.2, 'delay' => 2.1, 'size' => 10, 'op' => 0.42, 'sway' => -12],
          ['left' => 25, 'dur' => 9.0,  'delay' => 3.6, 'size' => 14, 'op' => 0.50, 'sway' => 16],
          ['left' => 36, 'dur' => 11.4, 'delay' => 1.1, 'size' => 11, 'op' => 0.38, 'sway' => -14],
          ['left' => 48, 'dur' => 8.8,  'delay' => 2.9, 'size' => 15, 'op' => 0.48, 'sway' => 12],
          ['left' => 59, 'dur' => 10.6, 'delay' => 0.7, 'size' => 10, 'op' => 0.40, 'sway' => -15],
          ['left' => 70, 'dur' => 9.4,  'delay' => 4.2, 'size' => 14, 'op' => 0.52, 'sway' => 14],
          ['left' => 81, 'dur' => 11.0, 'delay' => 1.8, 'size' => 11, 'op' => 0.40, 'sway' => -10],
          ['left' => 91, 'dur' => 8.9,  'delay' => 3.1, 'size' => 13, 'op' => 0.50, 'sway' => 12],
      ];
      foreach ($hero_flakes as $hf):
    ?>
    <span class="hero-flake" style="left:<?= $hf['left'] ?>%; --flake-dur:<?= $hf['dur'] ?>s; --flake-delay:-<?= $hf['delay'] ?>s; --flake-size:<?= $hf['size'] ?>px; --flake-op:<?= $hf['op'] ?>; --flake-sway:<?= $hf['sway'] ?>px;"><?= $hero_flake_glyph ?></span>
    <?php endforeach; ?>
  </div>
  <?php endif; ?>
  <div class="container">
    <div class="row align-items-center g-4">
      <div class="col-lg-6">
        <div style="animation:fadeUp 0.8s ease">
          <h1 class="hero-title mb-4"><?= __('welcome_to') ?><br><span>Zora Online Shopping</span></h1>
          <div class="d-flex gap-3 flex-wrap mb-3">
            <a href="shop.php" class="btn-hero text-decoration-none"><?= __('shop_now') ?> <i class="fas fa-arrow-right ms-2"></i></a>
            <a href="#categories" class="btn-hero-outline text-decoration-none"><?= __('browse_categories') ?></a>
          </div>
        </div>
      </div>
      <div class="col-lg-6 d-none d-lg-block">
        <div class="hero-visual">
          <div class="hero-circle">
            <div class="hero-product-cards">
              <?php
              // Fetch top 4 categories from the database for the 3D cube
              $hero_cat_query = mysqli_query($conn, "SELECT id, name, name_en, name_rw, icon, image FROM categories LIMIT 4");
              if($hero_cat_query && mysqli_num_rows($hero_cat_query) > 0) {
                  while($hcat = mysqli_fetch_assoc($hero_cat_query)) {
                      $icon = $hcat['icon'] ?: 'fas fa-box';
                      // Support both fontawesome classes and direct emojis
                      $icon_html = strpos($icon, 'fa-') !== false ? "<i class='".htmlspecialchars($icon)."'></i>" : htmlspecialchars($icon);
                      echo '<a href="shop.php?category='.urlencode(encode_id((int)$hcat['id'])).'" class="text-decoration-none text-dark cube-face">';
                      $has_img = !empty($hcat['image']) && file_exists('uploads/'.$hcat['image']);
                      $card_class = $has_img ? 'hero-mini-card h-100 has-bg' : 'hero-mini-card h-100';
                      echo '<div class="'.$card_class.'">';
                      if($has_img) {
                          echo '<div class="hero-cat-img-wrap"><img src="uploads/'.htmlspecialchars($hcat['image']).'" class="hero-cat-img" alt="'.htmlspecialchars($hcat['name']).'"></div>';
                      } else {
                          echo '<div class="icon">'.$icon_html.'</div>';
                      }
                      echo '<div class="name">'.htmlspecialchars(category_label($hcat)).'</div></div>';
                      echo '</a>';
                  }
              } else {
                  // Fallback
                  echo '<a href="shop.php?category=1" class="text-decoration-none text-dark cube-face"><div class="hero-mini-card"><div class="icon">🎧</div><div class="name">Headphones</div></div></a>';
                  echo '<a href="shop.php?category=2" class="text-decoration-none text-dark cube-face"><div class="hero-mini-card"><div class="icon">⌚</div><div class="name">Watches</div></div></a>';
                  echo '<a href="shop.php?category=3" class="text-decoration-none text-dark cube-face"><div class="hero-mini-card"><div class="icon">👕</div><div class="name">Fashion</div></div></a>';
                  echo '<a href="shop.php?category=4" class="text-decoration-none text-dark cube-face"><div class="hero-mini-card"><div class="icon">⚽</div><div class="name">Sports</div></div></a>';
              }
              ?>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- NEW ARRIVALS -->
<section class="py-5" style="background:var(--bg2)">
  <div class="container px-1 px-md-2">
    <div class="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
      <div>
        <div class="section-eyebrow"><?= __('latest', 'Latest') ?></div>
        <h2 class="section-title"><?= __('new_arrivals') ?></h2>
      </div>
    </div>
    <div class="row g-3">
      <?php
      $prods = mysqli_query($conn, "SELECT p.*, c.name as cat_name, c.name_en as cat_name_en, c.name_rw as cat_name_rw FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE " . public_available_stock_sql() . " AND p.status = 'active' ORDER BY p.created_at DESC, p.id DESC LIMIT 15");
      while ($p = mysqli_fetch_assoc($prods)): 
        echo render_product_card($p);
      endwhile; ?>
    </div>
  </div>
</section>

<!-- CATEGORIES -->
<section class="py-5" id="categories" style="background:var(--bg2)">
  <div class="container px-1 px-md-2">
    <div class="text-center mb-4">
      <div class="section-eyebrow"><?= __('what_we_offer') ?></div>
      <h2 class="section-title"><?= __('shop_by_category') ?></h2>
      <div class="divider mx-auto mt-3"></div>
    </div>
    <div class="categories-carousel-wrapper position-relative">
      <button class="cat-scroll-arrow cat-scroll-prev d-none d-md-flex disabled" id="catScrollPrev" type="button" aria-label="Scroll left" onclick="scrollCategories(-1)">
        <i class="fas fa-chevron-left"></i>
      </button>

      <div class="categories-scroll-container mt-2" id="categoriesScroll">
        <?php
        $cats = mysqli_query($conn, "SELECT * FROM categories WHERE parent_id IS NULL ORDER BY name ASC");
        while ($c = mysqli_fetch_assoc($cats)): ?>
          <a href="shop.php?category=<?= urlencode(encode_id((int)$c['id'])) ?>" class="text-decoration-none flex-shrink-0">
            <div class="cat-card-small">
              <?php if(!empty($c['image']) && file_exists('uploads/'.$c['image'])): ?>
                  <img src="uploads/<?= htmlspecialchars($c['image']) ?>" class="cat-image" alt="<?= htmlspecialchars($c['name']) ?>">
              <?php else: ?>
                  <div class="cat-image-placeholder"><i class="fas fa-box"></i></div>
              <?php endif; ?>
              <div class="cat-name"><?= htmlspecialchars(category_label($c)) ?></div>
            </div>
          </a>
        <?php endwhile; ?>
      </div>

      <button class="cat-scroll-arrow cat-scroll-next d-none d-md-flex" id="catScrollNext" type="button" aria-label="Scroll right" onclick="scrollCategories(1)">
        <i class="fas fa-chevron-right"></i>
      </button>
    </div>
  </div>
</section>

<!-- ALL PRODUCTS -->
<section class="py-5">
  <div class="container px-1 px-md-2">
    <div class="text-center mb-5" data-aos="fade-up">
      <div class="section-eyebrow"><?= __('explore') ?></div>
      <h2 class="section-title"><?= __('all_products') ?></h2>
      <div class="divider mx-auto mt-3"></div>
    </div>
    <div class="row g-3" id="all-products-grid">
      <?php
      $prods = mysqli_query($conn, "SELECT p.*, c.name as cat_name, c.name_en as cat_name_en, c.name_rw as cat_name_rw FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE " . public_available_stock_sql() . " AND p.status = 'active' ORDER BY p.id ASC LIMIT 10");
      $initial_count = 0;
      while ($p = mysqli_fetch_assoc($prods)): 
        $initial_count++;
        echo render_product_card($p);
      endwhile;
      $total_prods_q = mysqli_query($conn, "SELECT COUNT(*) as total FROM products p WHERE " . public_available_stock_sql() . " AND p.status = 'active'");
      $total_prods_count = ($total_prods_q && ($total_prods_row = mysqli_fetch_assoc($total_prods_q))) ? (int)$total_prods_row['total'] : $initial_count;
      $has_more_initial = $initial_count < $total_prods_count;
      ?>
    </div>
    <div id="allProductsSentinel" class="text-center py-4<?= $has_more_initial ? '' : ' d-none' ?>" aria-live="polite">
        <div id="allProductsLoader" class="d-none align-items-center justify-content-center gap-2 text-muted small">
            <span class="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true"></span>
            <span>Loading more products...</span>
        </div>
    </div>
  </div>
</section>

<script>
let productOffset = <?= $initial_count ?>;
let isLoadingProducts = false;
let hasMoreProducts = <?= $has_more_initial ? 'true' : 'false' ?>;
let allProductsObserver = null;

function isAllProductsSentinelNearViewport() {
    const sentinel = document.getElementById('allProductsSentinel');
    if (!sentinel || sentinel.classList.contains('d-none')) return false;
    const rect = sentinel.getBoundingClientRect();
    return rect.top <= (window.innerHeight || document.documentElement.clientHeight) + 450;
}

function stopAllProductsInfiniteScroll() {
    hasMoreProducts = false;
    const sentinel = document.getElementById('allProductsSentinel');
    const loader = document.getElementById('allProductsLoader');
    if (loader) {
        loader.classList.add('d-none');
        loader.classList.remove('d-flex');
    }
    if (sentinel) {
        sentinel.classList.add('d-none');
    }
    if (allProductsObserver) {
        allProductsObserver.disconnect();
        allProductsObserver = null;
    }
    window.removeEventListener('scroll', onAllProductsScroll);
}

function loadMoreProducts() {
    if (isLoadingProducts || !hasMoreProducts) return;
    isLoadingProducts = true;

    const loader = document.getElementById('allProductsLoader');
    if (loader) {
        loader.classList.remove('d-none');
        loader.classList.add('d-flex');
    }

    fetch('api_products.php?offset=' + productOffset + '&limit=10')
        .then(response => response.json())
        .then(data => {
            isLoadingProducts = false;
            if (loader) {
                loader.classList.add('d-none');
                loader.classList.remove('d-flex');
            }

            if (data.status === 'success' && data.count > 0) {
                const grid = document.getElementById('all-products-grid');
                if (grid) {
                    grid.insertAdjacentHTML('beforeend', data.html);
                }
                productOffset = data.next_offset;

                if (typeof AOS !== 'undefined') {
                    if (typeof AOS.refreshHard === 'function') {
                        AOS.refreshHard();
                    } else {
                        AOS.refresh();
                    }
                }

                if (!data.has_more) {
                    stopAllProductsInfiniteScroll();
                } else if (isAllProductsSentinelNearViewport()) {
                    loadMoreProducts();
                }
            } else {
                stopAllProductsInfiniteScroll();
            }
        })
        .catch(err => {
            console.error('Error loading products:', err);
            isLoadingProducts = false;
            if (loader) {
                loader.classList.add('d-none');
                loader.classList.remove('d-flex');
            }
        });
}

function onAllProductsScroll() {
    if (hasMoreProducts && !isLoadingProducts && isAllProductsSentinelNearViewport()) {
        loadMoreProducts();
    }
}

document.addEventListener('DOMContentLoaded', function() {
    if (!hasMoreProducts) return;
    const sentinel = document.getElementById('allProductsSentinel');
    if (!sentinel) return;

    if ('IntersectionObserver' in window) {
        allProductsObserver = new IntersectionObserver(function(entries) {
            for (let i = 0; i < entries.length; i++) {
                if (entries[i].isIntersecting) {
                    loadMoreProducts();
                    break;
                }
            }
        }, { rootMargin: '450px 0px' });
        allProductsObserver.observe(sentinel);
    }

    window.addEventListener('scroll', onAllProductsScroll, { passive: true });
    if (isAllProductsSentinelNearViewport()) {
        loadMoreProducts();
    }
});
</script>

<?php require_once 'includes/footer.php'; ?>
