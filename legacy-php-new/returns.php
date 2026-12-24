<?php
require_once 'core/config.php';
$page_title = "Returns & Exchanges Policy - Zora Shop Rwanda";
$meta_desc = "Learn about our 7-day hassle-free return and exchange policy at Zora Shop Rwanda. Easy sizing swaps, doorstep courier exchange in Kigali, and fast MoMo refunds.";
$meta_keywords = "Zora returns, Returns policy Rwanda, Sizing exchange Kigali, Shoe size swap Rwanda, MoMo refund Kigali";
require_once 'includes/header.php';

$settings_q = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'page_returns_%'");
$returns_settings = [];
if ($settings_q) {
    while($row = mysqli_fetch_assoc($settings_q)) {
        $returns_settings[$row['setting_key']] = $row['setting_value'];
    }
}
$returns_title = !empty($returns_settings['page_returns_title']) ? htmlspecialchars($returns_settings['page_returns_title']) : ('7-Day Sizing Guarantee & <span class="brand-highlight">Returns Policy</span>');
$returns_content = $returns_settings['page_returns_content'] ?? '';

$bg_image_query = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'site_background_image'");
$site_bg_raw = ($bg_image_query && mysqli_num_rows($bg_image_query) > 0) ? mysqli_fetch_assoc($bg_image_query)['setting_value'] : 'hero_background_image.png';
if (empty($site_bg_raw)) $site_bg_raw = 'hero_background_image.png';
$site_bg_path = product_image_url($site_bg_raw);
if (!file_exists(__DIR__ . '/' . $site_bg_path)) {
    $site_bg_path = file_exists(__DIR__ . '/uploads/hero_background_image.webp') ? 'uploads/hero_background_image.webp' : 'uploads/hero_background_image.png';
}
$site_bg_image = basename($site_bg_path);

$raw_phone = get_setting('support_phone', '0785242513');
$wa_clean = preg_replace('/[^0-9]/', '', $raw_phone);
if (substr($wa_clean, 0, 3) !== '250' && substr($wa_clean, 0, 1) === '0') {
    $wa_clean = '250' . substr($wa_clean, 1);
}
?>

<style>
/* Compact Clean Returns Page */
.page-hero-index-bg {
    position: relative;
    margin: 14px auto 26px auto;
    border-radius: 16px;
    max-width: calc(100% - 32px);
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
        max-width: calc(100% - 20px);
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
    font-size: clamp(1.45rem, 2.7vw, 2.05rem);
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

/* Guarantee Highlight Strip */
.return-highlight-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 0.95rem 1.05rem;
    height: 100%;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
}

/* Feature & Policy Cards */
.return-step-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.35rem 1.25rem;
    height: 100%;
    position: relative;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    display: flex;
    flex-direction: column;
}
.return-step-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.11);
}
.return-step-num {
    display: inline-block;
    font-family: 'Playfair Display', serif;
    font-weight: 800;
    font-size: 1.05rem;
    line-height: 1;
    padding: 0.38rem 0.7rem;
    border-radius: 8px;
    margin-bottom: 0.85rem;
    background: var(--bg2);
    border: 1px solid var(--border);
    color: var(--primary);
    width: fit-content;
}

.policy-block-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.4rem;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
    height: 100%;
}
.eligibility-check-item {
    padding: 9px 12px;
    border-radius: 10px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);
    margin-bottom: 8px;
    font-size: 0.84rem;
    color: var(--text);
}
</style>

<!-- 1. HERO SECTION -->
<section class="page-hero-index-bg">
  <div class="hero-grid-lines"></div>
  <div class="container position-relative" style="z-index: 2;">
    <div class="row align-items-center">
      <div class="col-lg-9">
        <span class="hero-eyebrow">Legal & Customer Protection</span>
        <h1 class="hero-main-title"><?= $returns_title ?></h1>
        <p class="hero-main-desc">
          We understand that buying fashion online can be nerve-wracking when it comes to sizing. You shouldn't have to worry about getting stuck with shoes or clothes that don't fit. If the size isn't right, our courier will swap it for you swiftly.
        </p>
        <div class="d-flex gap-2 flex-wrap">
          <a href="https://wa.me/<?= $wa_clean ?>?text=Hello%20Zora%20Shop,%20I%20would%20like%20to%20request%20a%20sizing%20exchange" target="_blank" class="btn btn-sm btn-success px-3 py-2 fw-bold" style="border-radius: 50px; font-size: 0.85rem;">
            <i class="fab fa-whatsapp me-1"></i> Request Sizing Swap on WhatsApp
          </a>
          <a href="shop.php" class="btn btn-sm btn-outline-light px-3 py-2 fw-semibold" style="border-radius: 50px; font-size: 0.85rem;">
            <?= __('shop_now', 'Explore Current Stock') ?>
          </a>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 2. GUARANTEE HIGHLIGHTS -->
<section class="py-1 mb-3">
  <div class="container">
    <div class="row g-3">
      <div class="col-6 col-lg-3">
        <div class="return-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">7-Day Window</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">From courier drop-off date</div>
        </div>
      </div>

      <div class="col-6 col-lg-3">
        <div class="return-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">Zero-Hassle Sizing</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">Quick shoe/clothing swap</div>
        </div>
      </div>

      <div class="col-6 col-lg-3">
        <div class="return-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);"><i class="fas fa-mobile-screen-button text-warning me-1"></i>Fast MoMo Refunds</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">Sent directly to your phone</div>
        </div>
      </div>

      <div class="col-6 col-lg-3">
        <div class="return-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">Doorstep Courier</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">Direct Kigali pickup & swap</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 3. HOW THE SWAP PROCESS WORKS (3 SIMPLE STEPS) -->
<section class="py-3 py-md-4">
  <div class="container">
    <div class="text-center mb-4">
      <span class="text-uppercase fw-bold text-muted-custom" style="font-size: 0.68rem; letter-spacing: 1.5px;">Easy Process</span>
      <h2 class="fw-bold mt-1" style="font-family: 'Playfair Display', serif; font-size: 1.55rem; color: var(--primary);">
        How Sizing Swaps & Returns Work
      </h2>
    </div>

    <div class="row g-3">
      <div class="col-md-4">
        <div class="return-step-card">
          <div class="return-step-num">01</div>
          <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.94rem;">1. Message Us on <i class="fab fa-whatsapp text-success"></i> WhatsApp</h6>
          <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
            Within <strong>7 days</strong> of delivery, send a quick message with your order code (e.g. <code>ORD-1048</code>) and the replacement size or color you would like.
          </p>
          <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
            <i class="fab fa-whatsapp text-success me-1"></i>WhatsApp: <strong><?= htmlspecialchars($raw_phone) ?></strong>
          </div>
        </div>
      </div>

      <div class="col-md-4">
        <div class="return-step-card">
          <div class="return-step-num">02</div>
          <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.94rem;">2. Keep It Clean & Unworn</h6>
          <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
            Place the item back into its original box or bag with the tags attached. Ensure it is clean, unwashed, and in the same condition as when it arrived.
          </p>
          <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
            Original packaging helps expedite the exchange.
          </div>
        </div>
      </div>

      <div class="col-md-4">
        <div class="return-step-card">
          <div class="return-step-num">03</div>
          <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.94rem;">3. Courier Swap or Refund</h6>
          <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
            For Kigali orders, our rider brings the new size directly to your location. If you prefer a refund or the size is out of stock, we transfer 100% of the item cost via MoMo.
          </p>
          <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
            MoMo refund sent within 2 to 24 hours.
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 4. ELIGIBILITY RULES & HONEST BREAKDOWN -->
<section class="py-4" style="border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
  <div class="container py-1">
    <?php if(!empty($returns_content)): ?>
      <div class="admin-card p-3 p-md-4" style="border-radius: 14px; line-height: 1.7; font-size: 0.9rem; color: var(--text); background: var(--card); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);">
          <?= $returns_content ?>
      </div>
    <?php else: ?>
      <div class="row g-3 align-items-stretch">
        <!-- Eligible Items -->
        <div class="col-lg-6">
          <div class="policy-block-card">
            <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">Eligible for Swap / Return</span>
            <h5 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.2rem;">
              What Qualifies for Exchange
            </h5>
            <p class="text-muted-custom mb-3 text-xs" style="line-height: 1.65;">
              To protect both our customers and stock quality, returned items must satisfy these simple requirements:
            </p>

            <div class="eligibility-check-item">
              <strong>Shoes & Sneakers:</strong> Must be tried on indoors, clean soles, with zero street dirt or creases.
            </div>
            <div class="eligibility-check-item">
              <strong>Clothing & Apparel:</strong> Unworn, unwashed, free of perfume/stains, with original brand tags attached.
            </div>
            <div class="eligibility-check-item mb-0">
              <strong>Electronics & Accessories:</strong> Complete in original box with all charging cables, manuals, and accessories.
            </div>
          </div>
        </div>

        <!-- Non-Returnable & Refunds -->
        <div class="col-lg-6">
          <div class="policy-block-card">
            <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">Hygiene & Protection</span>
            <h5 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.2rem;">
              Exceptions & Refund Timelines
            </h5>
            <p class="text-muted-custom mb-3 text-xs" style="line-height: 1.65;">
              For health, personal hygiene, and safety guidelines, the following items cannot be returned once opened:
            </p>

            <div class="eligibility-check-item">
              Intimate apparel, underwear, body suits, and swimsuits.
            </div>
            <div class="eligibility-check-item">
              Unsealed perfumes, cosmetics, or personal beauty care items.
            </div>

            <div class="p-3 rounded-3 mt-3" style="background: var(--card); border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);">
              <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.84rem;">
                Fast MoMo Refund Payouts
              </h6>
              <p class="text-muted-custom mb-0" style="font-size: 0.78rem; line-height: 1.6;">
                Approved refunds are disbursed to your MTN Mobile Money or Airtel Money phone number within <strong>2 to 24 hours</strong> of the item returning to our Kigali hub. Zero administrative deductions.
              </p>
            </div>
          </div>
        </div>
      </div>
    <?php endif; ?>
  </div>
</section>

<!-- 5. CALL TO ACTION -->
<section class="py-4 text-center">
  <div class="container py-1">
    <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.4rem;">
      Need a Sizing Swap Right Now?
    </h4>
    <p class="text-muted-custom mx-auto mb-3" style="max-width: 480px; font-size: 0.88rem; line-height: 1.65;">
      Our local Kigali support team is ready on WhatsApp to coordinate an exchange or answer any order questions.
    </p>
    <div class="d-flex gap-2 justify-content-center flex-wrap">
      <a href="https://wa.me/<?= $wa_clean ?>?text=Hello%20Zora%20Shop,%20I%20have%20a%20question%20about%20a%20return" target="_blank" class="btn btn-sm btn-success px-4 py-2 fw-bold" style="border-radius: 50px; font-size: 0.85rem;">
        <i class="fab fa-whatsapp me-1"></i> WhatsApp Direct Message
      </a>
      <a href="contact.php" class="btn btn-sm btn-outline-secondary px-4 py-2 fw-bold" style="border-radius: 50px; color: var(--text); border-color: var(--border); font-size: 0.85rem;">
        <i class="fas fa-envelope me-1"></i> Contact Customer Support
      </a>
    </div>
  </div>
</section>

<?php require_once 'includes/footer.php'; ?>
