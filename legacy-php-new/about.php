<?php
require_once 'core/config.php';
$page_title = "About Us - Zora Shop Rwanda";
$meta_desc = "Learn about Zora Shop Rwanda. Built in Kigali to make shopping reliable, transparent, and fast with physical local stock, 40-minute delivery, and easy sizing swaps.";
$meta_keywords = "About Zora Shop, Online shopping Kigali, Fashion store Rwanda, Kigali express delivery, Sizing exchange Rwanda";
require_once 'includes/header.php';

$settings_q = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'page_about_%'");
$about_settings = [];
if ($settings_q) {
    while($row = mysqli_fetch_assoc($settings_q)) {
        $about_settings[$row['setting_key']] = $row['setting_value'];
    }
}
$hero_title = !empty($about_settings['page_about_hero_title']) ? htmlspecialchars($about_settings['page_about_hero_title']) : ('Built in Kigali. <span class="brand-highlight">Made for Real Shoppers.</span>');
$hero_desc = !empty($about_settings['page_about_hero_desc']) ? nl2br(htmlspecialchars($about_settings['page_about_hero_desc'])) : 'No 3-week overseas shipping. No phantom inventory. Just quality fashion, shoes, and lifestyle essentials held right here in Kigali and delivered to your doorstep with total peace of mind.';
$vision_text = !empty($about_settings['page_about_vision']) ? nl2br(htmlspecialchars($about_settings['page_about_vision'])) : '';
$custom_content = $about_settings['page_about_content'] ?? '';

$bg_image_query = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'site_background_image'");
$site_bg_raw = ($bg_image_query && mysqli_num_rows($bg_image_query) > 0) ? mysqli_fetch_assoc($bg_image_query)['setting_value'] : 'hero_background_image.png';
if (empty($site_bg_raw)) $site_bg_raw = 'hero_background_image.png';
$site_bg_path = product_image_url($site_bg_raw);
if (!file_exists(__DIR__ . '/' . $site_bg_path)) {
    $site_bg_path = file_exists(__DIR__ . '/uploads/hero_background_image.webp') ? 'uploads/hero_background_image.webp' : 'uploads/hero_background_image.png';
}
$site_bg_image = basename($site_bg_path);
?>

<style>
/* Compact Clean About Page */
.about-page-wrap {
    padding: 0 12px;
}
@media (min-width: 768px) {
    .about-page-wrap {
        padding: 0 24px;
    }
}

.page-hero-index-bg {
    position: relative;
    margin: 14px auto 26px auto;
    border-radius: 16px;
    padding: 40px 32px;
    overflow: hidden;
    background-size: cover !important;
    background-repeat: no-repeat !important;
    background-position: center right !important;
    background-image: 
        linear-gradient(90deg, rgba(8, 12, 22, 0.93) 0%, rgba(15, 23, 42, 0.72) 55%, rgba(15, 23, 42, 0.35) 100%),
        url('uploads/<?= htmlspecialchars($site_bg_image) ?>') !important;
    box-shadow: 0 10px 28px rgba(0,0,0,0.12);
    color: #ffffff;
}

@media (max-width: 768px) {
    .page-hero-index-bg {
        margin: 12px auto 20px auto;
        padding: 28px 18px;
        border-radius: 14px;
    }
}

.hero-eyebrow {
    display: inline-block;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: rgba(255, 255, 255, 0.75);
    margin-bottom: 0.55rem;
}

.hero-main-title {
    font-family: 'Playfair Display', serif;
    font-size: clamp(1.5rem, 2.8vw, 2.15rem);
    font-weight: 800;
    color: #ffffff !important;
    line-height: 1.24;
    margin-bottom: 0.7rem;
    text-shadow: 0 2px 10px rgba(0,0,0,0.35);
}

.brand-highlight {
    background: linear-gradient(120deg, #60a5fa 0%, #93c5fd 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
}

.hero-main-desc {
    font-size: 0.92rem;
    line-height: 1.65;
    color: rgba(255, 255, 255, 0.9) !important;
    max-width: 680px;
    text-shadow: 0 1px 4px rgba(0,0,0,0.28);
    margin-bottom: 1.15rem;
}

/* Metric Stats Row */
.stat-metric-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 0.9rem;
    text-align: center;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    height: 100%;
}
.stat-metric-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.11);
}
.stat-metric-number {
    font-family: 'Playfair Display', serif;
    font-size: 1.55rem;
    font-weight: 800;
    color: var(--primary);
    line-height: 1.15;
    margin-bottom: 0.25rem;
}
.stat-metric-label {
    font-size: 0.7rem;
    color: var(--text2);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

/* Core Pillar Cards */
.about-value-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1.2rem 1.15rem;
    height: 100%;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    display: flex;
    flex-direction: column;
}
.about-value-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.11);
}
.about-pillar-index {
    font-size: 0.66rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--text3);
    margin-bottom: 0.4rem;
}

/* Founder Note Card */
.founder-story-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.4rem;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}

.story-highlight-row {
    padding: 0.65rem 0.9rem;
    border-radius: 10px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);
    color: var(--text);
    font-weight: 600;
    font-size: 0.84rem;
}

.real-perk-item {
    padding: 0.8rem 0.95rem;
    border-radius: 12px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);
    margin-bottom: 0.65rem;
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.real-perk-item:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
}
</style>

<div class="about-page-wrap">
  <!-- 1. HERO SECTION -->
  <section class="page-hero-index-bg">
    <div class="hero-grid-lines"></div>
    <div class="container px-2 px-md-3 position-relative" style="z-index: 2;">
      <div class="row align-items-center">
        <div class="col-lg-9">
          <span class="hero-eyebrow">About Zora Shop Rwanda</span>
          <h1 class="hero-main-title"><?= $hero_title ?></h1>
          <p class="hero-main-desc">
            <?= $hero_desc ?>
          </p>
          <div class="d-flex gap-2 flex-wrap">
            <a href="shop.php" class="btn btn-sm btn-primary px-3 py-2 fw-bold" style="border-radius: 50px; background: var(--accent); border: none; font-size: 0.85rem;">
              <i class="fas fa-shopping-bag me-1"></i> Explore Collection
            </a>
            <a href="contact.php" class="btn btn-sm btn-outline-light px-3 py-2 fw-semibold" style="border-radius: 50px; font-size: 0.85rem;">
              Talk to Our Team
            </a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 2. REAL OPERATIONAL METRICS -->
  <section class="py-2 mb-3">
    <div class="container px-2 px-md-3">
      <div class="row g-3">
        <div class="col-6 col-lg-3">
          <div class="stat-metric-card">
            <div class="stat-metric-number">40-90m</div>
            <div class="stat-metric-label">Kigali Express Dispatch</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="stat-metric-card">
            <div class="stat-metric-number">100%</div>
            <div class="stat-metric-label">Physical In-Stock</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="stat-metric-card">
            <div class="stat-metric-number">7 Days</div>
            <div class="stat-metric-label">Zero-Hassle Swap</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="stat-metric-card">
            <div class="stat-metric-number">30</div>
            <div class="stat-metric-label">Districts in Rwanda</div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 3. THE FOUNDER'S STORY & WHY WE BUILT THIS -->
  <section class="py-3 py-md-4">
    <div class="container px-2 px-md-3">
      <div class="row g-3 g-lg-4 align-items-center">
        <!-- Story Left -->
        <div class="col-lg-6">
          <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">The Honest Story</span>
          <h2 class="fw-bold mb-3" style="font-family: 'Playfair Display', serif; font-size: 1.65rem; color: var(--primary);">
            Why We Started Zora Shop in Kigali
          </h2>
          
          <?php if(!empty($vision_text)): ?>
            <p style="color: var(--text2); line-height: 1.7; font-size: 0.9rem; margin-bottom: 1.15rem;">
              <?= $vision_text ?>
            </p>
          <?php else: ?>
            <p style="color: var(--text2); line-height: 1.7; font-size: 0.9rem; margin-bottom: 0.85rem;">
              Like many people living in Kigali, I was tired of how painful online shopping was. You either ordered from overseas and waited four weeks for a cargo box—only to discover the shoes didn’t fit with zero way to return them—or you bought from informal social media pages with no real stock, confusing prices, and unpredictable couriers.
            </p>
            <p style="color: var(--text2); line-height: 1.7; font-size: 0.9rem; margin-bottom: 1.15rem;">
              We built Zora Shop to solve this directly. Every single item listed on our site is physically stored right here in our Kigali hub. When you click order, an actual person inspects your item, packs it securely, and gives it to a rider who heads to your location. You inspect your package before paying, and if the size isn't right, we swap it without drama.
            </p>
          <?php endif; ?>

          <!-- Highlights list -->
          <div class="d-flex flex-column gap-2 mb-3">
            <div class="story-highlight-row">
              Real physical warehouse in Kigali — no drop-shipping phantom items.
            </div>
            <div class="story-highlight-row">
              Inspect before you pay with Cash on Delivery or Mobile Money.
            </div>
            <div class="story-highlight-row">
              Real human <i class="fab fa-whatsapp text-success me-1"></i>WhatsApp support in Kinyarwanda, English, and French.
            </div>
          </div>
        </div>

        <!-- Standards Right -->
        <div class="col-lg-6">
          <div class="founder-story-card">
            <div class="d-flex align-items-center justify-content-between mb-3 pb-2 border-bottom">
              <h5 class="fw-bold mb-0" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.15rem;">
                Our Operational Promise
              </h5>
              <span class="text-muted-custom fw-semibold" style="font-size: 0.72rem;">Central Kigali Hub</span>
            </div>

            <div class="real-perk-item">
              <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.86rem;">Manual Physical Quality Check</h6>
              <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">Every zipper, seam, fabric quality, and shoe sole is physically verified by our team before sealing the delivery bag.</p>
            </div>

            <div class="real-perk-item">
              <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.86rem;">Fast, Respectful Moto Couriers</h6>
              <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">Our riders know Kigali sectors inside and out. They call before arriving and wait patiently while you check your package.</p>
            </div>

            <div class="real-perk-item mb-0">
              <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.86rem;">7-Day Easy Sizing Exchanges</h6>
              <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">Wrong shoe size or dress fit? Just drop a <i class="fab fa-whatsapp text-success"></i> WhatsApp note and our rider brings the replacement directly to your door.</p>
            </div>
          </div>
        </div>
      </div>

      <?php if(!empty($custom_content)): ?>
      <div class="row justify-content-center my-3">
          <div class="col-lg-12">
              <div class="admin-card p-3 p-md-4" style="border-radius: 14px; line-height: 1.7; font-size: 0.9rem; color: var(--text); background: var(--card); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);">
                  <?= $custom_content ?>
              </div>
          </div>
      </div>
      <?php endif; ?>
    </div>
  </section>

  <!-- 4. 4-PILLAR VALUE SECTION -->
  <section class="py-4" style="border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
    <div class="container px-2 px-md-3 py-1">
      <div class="text-center mb-4">
        <span class="text-uppercase fw-bold text-muted-custom" style="font-size: 0.68rem; letter-spacing: 1.5px;">Built for Rwanda</span>
        <h3 class="fw-bold mt-1" style="font-family: 'Playfair Display', serif; font-size: 1.55rem; color: var(--primary);">
          How We Keep Online Shopping Honest
        </h3>
      </div>

      <div class="row g-3">
        <div class="col-md-6 col-lg-3">
          <div class="about-value-card">
            <span class="about-pillar-index">01 • Inventory</span>
            <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.92rem;">Physical Local Stock</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">
              We do not sell products that aren't in our Kigali warehouse. If it is live on the site, it is ready to be delivered right now.
            </p>
          </div>
        </div>

        <div class="col-md-6 col-lg-3">
          <div class="about-value-card">
            <span class="about-pillar-index">02 • Checkout</span>
            <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.92rem;">Transparent Payments</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">
              Pay with MTN MoMo prompt, Airtel Money, card, or pay cash to the rider once you have physically inspected your items.
            </p>
          </div>
        </div>

        <div class="col-md-6 col-lg-3">
          <div class="about-value-card">
            <span class="about-pillar-index">03 • Logistics</span>
            <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.92rem;">Fast Rwanda Coverage</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">
              40 to 90 minutes within Kigali. 24 hours to all provincial hubs via secure, registered bus lines (Volcano, Ritco, Horizon).
            </p>
          </div>
        </div>

        <div class="col-md-6 col-lg-3">
          <div class="about-value-card">
            <span class="about-pillar-index">04 • Support</span>
            <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.92rem;"><i class="fab fa-whatsapp text-success me-1"></i>Human WhatsApp Help</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.6;">
              No automated robotic chatbots giving canned answers. Chat directly with real people in Kigali for sizing advice and photos.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 5. CALL TO ACTION -->
  <section class="py-4 text-center">
    <div class="container px-2 px-md-3 py-1">
      <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.4rem;">
        Experience What Local Shopping Should Feel Like
      </h4>
      <p class="text-muted-custom mx-auto mb-3" style="max-width: 500px; font-size: 0.88rem; line-height: 1.65;">
        Browse our in-stock items today. Order in under two minutes and have your parcel at your doorstep within the hour.
      </p>
      <div class="d-flex gap-2 justify-content-center flex-wrap">
        <a href="shop.php" class="btn btn-sm btn-primary px-4 py-2 fw-bold" style="border-radius: 50px; background: var(--accent); border: none; font-size: 0.85rem;">
          <i class="fas fa-shopping-bag me-1"></i> Browse Current Stock
        </a>
        <a href="contact.php" class="btn btn-sm btn-outline-secondary px-4 py-2 fw-bold" style="border-radius: 50px; color: var(--text); border-color: var(--border); font-size: 0.85rem;">
          <i class="fas fa-envelope me-1"></i> Contact Us
        </a>
      </div>
    </div>
  </section>
</div>

<?php require_once 'includes/footer.php'; ?>
