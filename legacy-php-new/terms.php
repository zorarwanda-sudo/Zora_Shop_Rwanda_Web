<?php
require_once 'core/config.php';
$page_title = "Terms of Service - Zora Shop Rwanda";
$meta_desc = "Review the Terms of Service for Zora Shop Rwanda. Plain English, transparent policies on orders, doorstep inspection, sizing swaps, and secure payments.";
$meta_keywords = "Zora Shop terms, Terms of service Rwanda, Online shopping terms Kigali, Rwanda eCommerce policy";
require_once 'includes/header.php';

$settings_q = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'page_terms_%'");
$terms_settings = [];
if ($settings_q) {
    while($row = mysqli_fetch_assoc($settings_q)) {
        $terms_settings[$row['setting_key']] = $row['setting_value'];
    }
}
$terms_title = !empty($terms_settings['page_terms_title']) ? htmlspecialchars($terms_settings['page_terms_title']) : ('Terms of Service & <span class="brand-highlight">Customer Charter</span>');
$terms_content = $terms_settings['page_terms_content'] ?? '';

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
/* Compact Clean Terms Page */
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
    margin-bottom: 0.55rem;
}

/* Rights bar */
.terms-highlight-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 0.95rem 1.05rem;
    height: 100%;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
}

/* Terms Cards */
.terms-clause-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.35rem 1.45rem;
    margin-bottom: 1.1rem;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    transition: box-shadow 0.22s ease;
}
.terms-clause-card:hover {
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.09);
}
.terms-clause-header {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 0.85rem;
    padding-bottom: 0.6rem;
    border-bottom: 1px solid var(--border);
}
.terms-clause-num {
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    padding: 3px 9px;
    border-radius: 8px;
    background: var(--bg2);
    border: 1px solid var(--border);
    color: var(--primary);
    flex-shrink: 0;
}
.terms-clause-body {
    color: var(--text2);
    line-height: 1.7;
    font-size: 0.86rem;
}
.terms-check-row {
    padding: 8px 12px;
    border-radius: 10px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);
    margin-bottom: 8px;
}

/* Sidebar Quick Nav */
.terms-sidebar-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.25rem;
    position: sticky;
    top: 86px;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
}
.terms-nav-link {
    display: block;
    padding: 7px 10px;
    border-radius: 8px;
    color: var(--text2);
    text-decoration: none;
    font-size: 0.8rem;
    font-weight: 600;
    transition: all 0.2s ease;
    margin-bottom: 4px;
}
.terms-nav-link:hover, .terms-nav-link.active {
    background: var(--bg2);
    color: var(--primary);
    transform: translateX(3px);
}
</style>

<!-- 1. HERO SECTION -->
<section class="page-hero-index-bg">
  <div class="hero-grid-lines"></div>
  <div class="container position-relative" style="z-index: 2;">
    <div class="row align-items-center">
      <div class="col-lg-9">
        <span class="hero-eyebrow">Legal & Customer Charter</span>
        <h1 class="hero-main-title"><?= $terms_title ?></h1>
        <p class="hero-main-desc">
          We believe shopping agreements should be written in plain English, not confusing legalese. These terms explain your rights, our delivery promises, doorstep inspection, and our hassle-free sizing exchange guarantee.
        </p>
        <div class="text-white-50 text-xs mt-1">
          Valid Across Kigali & Rwanda Provinces • Last updated <?= date('F Y') ?>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 2. CORE RIGHTS BAR -->
<section class="py-1 mb-3">
  <div class="container">
    <div class="row g-3">
      <div class="col-6 col-lg-3">
        <div class="terms-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">Doorstep Inspection</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">Verify before you pay</div>
        </div>
      </div>

      <div class="col-6 col-lg-3">
        <div class="terms-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">7-Day Sizing Swap</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">Prompt shoe/apparel exchange</div>
        </div>
      </div>

      <div class="col-6 col-lg-3">
        <div class="terms-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">Zero Hidden Fees</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">Exact pricing in RWF</div>
        </div>
      </div>

      <div class="col-6 col-lg-3">
        <div class="terms-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);"><i class="fas fa-mobile-screen-button text-warning me-1"></i>Safe Local MoMo</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">We never store your PIN</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 3. MAIN TERMS & SIDEBAR NAVIGATION -->
<section class="py-3 pb-4">
  <div class="container">
    <div class="row g-3 g-lg-4">
      <!-- Quick Navigation Sidebar -->
      <div class="col-lg-4 d-none d-lg-block">
        <div class="terms-sidebar-card">
          <h6 class="fw-bold mb-2 pb-2 border-bottom" style="color: var(--primary); font-size: 0.88rem;">
            Navigation
          </h6>
          <nav>
            <a href="#clause-intro" class="terms-nav-link">
              1. Who We Are & Agreement
            </a>
            <a href="#clause-inventory" class="terms-nav-link">
              2. In-Stock Guarantee
            </a>
            <a href="#clause-pricing" class="terms-nav-link">
              3. Pricing & Currency (RWF)
            </a>
            <a href="#clause-delivery" class="terms-nav-link">
              4. Delivery & Doorstep Check
            </a>
            <a href="#clause-swaps" class="terms-nav-link">
              5. Sizing Swaps & Refunds
            </a>
            <a href="#clause-payments" class="terms-nav-link">
              6. Payments & Security
            </a>
            <a href="#clause-jurisdiction" class="terms-nav-link">
              7. Rwandan Law & Governance
            </a>
          </nav>

          <div class="mt-3 p-3 rounded-3" style="background: var(--card); border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);">
            <div class="fw-bold text-xs mb-1" style="color: var(--text);">Questions about these terms?</div>
            <p class="text-muted-custom mb-2" style="font-size: 0.74rem;">Speak directly with our local support team anytime.</p>
            <a href="contact.php" class="text-accent fw-bold text-xs text-decoration-none">Contact Support &rarr;</a>
          </div>
        </div>
      </div>

      <!-- Terms Text Column -->
      <div class="col-lg-8">
        <?php if(!empty($terms_content)): ?>
          <div class="admin-card p-3 p-md-4" style="border-radius: 14px; line-height: 1.7; font-size: 0.9rem; color: var(--text); background: var(--card); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);">
              <?= $terms_content ?>
          </div>
        <?php else: ?>
          <!-- Clause 1 -->
          <div class="terms-clause-card" id="clause-intro">
            <div class="terms-clause-header">
              <span class="terms-clause-num">01</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Who We Are & Agreement to Terms
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                Welcome to <strong>Zora Shop Rwanda</strong> ("Zora", "we", "us"). We operate an e-commerce platform and physical distribution hub based in Kigali, Rwanda. By visiting our website, adding products to your bag, or placing an order, you agree to be bound by these Terms of Service.
              </p>
              <p class="mb-0">
                If you do not agree with any part of these terms, please feel free to reach out to our team so we can address your concerns before you order.
              </p>
            </div>
          </div>

          <!-- Clause 2 -->
          <div class="terms-clause-card" id="clause-inventory">
            <div class="terms-clause-header">
              <span class="terms-clause-num">02</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Real Inventory & Accurate Representation
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                We do not practice drop-shipping or list items that are held overseas. Every item shown on our website is physically stored in our Kigali facility or in direct partner allocation ready for dispatch.
              </p>
              <p class="mb-0">
                We take real product photos and provide accurate color and sizing specifications. Because digital screen calibrations can vary slightly, minor shade differences may occur, which is why we always allow you to inspect the physical product upon arrival.
              </p>
            </div>
          </div>

          <!-- Clause 3 -->
          <div class="terms-clause-card" id="clause-pricing">
            <div class="terms-clause-header">
              <span class="terms-clause-num">03</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Transparent Pricing in Rwandan Francs (RWF)
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                All prices on Zora are clearly denominated in <strong>Rwandan Francs (RWF)</strong>. There are no surprise handling charges, customs duties, or unexpected fees added to your bill.
              </p>
              <p class="mb-0">
                Delivery fees are calculated transparently during checkout based on your selected delivery zone (Kigali sector or upcountry district bus hub). In the rare event an item is displayed with an obvious software clerical pricing bug (e.g. 0 RWF instead of 25,000 RWF), we reserve the right to notify you and cancel or correct that specific line before dispatch.
              </p>
            </div>
          </div>

          <!-- Clause 4 -->
          <div class="terms-clause-card" id="clause-delivery">
            <div class="terms-clause-header">
              <span class="terms-clause-num">04</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Delivery & Your Right to Doorstep Inspection
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                We dispatch orders via dedicated motorcycle couriers in Kigali (typically within 40 to 90 minutes) and via licensed regional bus coaches for provincial deliveries across Rwanda (within 24 to 48 hours).
              </p>
              <div class="p-3 rounded-3 my-2" style="background: var(--card); border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);">
                <strong style="color: var(--primary);">Doorstep Inspection Guarantee:</strong>
                <p class="mb-0 text-xs text-muted-custom mt-1">
                  For all Kigali deliveries, you have the full right to open the courier bag, inspect the physical item, check seams and zippers, and try on the size before handing over payment.
                </p>
              </div>
              <p class="mb-0">
                Couriers will call you 10–15 minutes prior to arriving. If you are unavailable, you may authorize someone at your home or office to receive it on your behalf, or request a rescheduled delivery time.
              </p>
            </div>
          </div>

          <!-- Clause 5 -->
          <div class="terms-clause-card" id="clause-swaps">
            <div class="terms-clause-header">
              <span class="terms-clause-num">05</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Sizing Swaps & 7-Day Exchange Policy
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                We understand that fit matters. If a dress, pair of shoes, or jacket does not fit comfortably, you have <strong>7 full days</strong> from delivery to request an exchange.
              </p>
              <div class="my-2">
                <div class="terms-check-row">
                  The item must be in its original unworn condition with tags and packaging intact.
                </div>
                <div class="terms-check-row">
                  For health and hygiene reasons, underwear, intimate swimwear, and unsealed fragrances cannot be exchanged once opened.
                </div>
                <div class="terms-check-row mb-0">
                  If an item is defective or we cannot provide your desired replacement size, we disburse a 100% refund via Mobile Money or your original payment method.
                </div>
              </div>
            </div>
          </div>

          <!-- Clause 6 -->
          <div class="terms-clause-card" id="clause-payments">
            <div class="terms-clause-header">
              <span class="terms-clause-num">06</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Payments & Mobile Money Security
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                We support MTN Mobile Money, Airtel Money, Visa, MasterCard, and Cash on Delivery.
              </p>
              <p class="mb-0">
                <strong>We never request, handle, or store your Mobile Money PIN or banking passwords.</strong> Digital transactions are processed through licensed, encrypted payment gateways. For Cash on Delivery, payment is due immediately once the item has been inspected and accepted.
              </p>
            </div>
          </div>

          <!-- Clause 7 -->
          <div class="terms-clause-card mb-0" id="clause-jurisdiction">
            <div class="terms-clause-header">
              <span class="terms-clause-num">07</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Dispute Resolution & Rwandan Law
              </h5>
            </div>
            <div class="terms-clause-body">
              <p>
                These Terms of Service are governed by and construed in accordance with the laws of the <strong>Republic of Rwanda</strong>.
              </p>
              <p class="mb-0">
                If you ever experience a problem with an order, our first commitment is to resolve it directly, fairly, and swiftly through our customer care team on <i class="fab fa-whatsapp text-success"></i> WhatsApp or phone. If a dispute cannot be resolved informally, it shall be subject to the competent commercial jurisdictions of Kigali, Rwanda.
              </p>
            </div>
          </div>
        <?php endif; ?>
      </div>
    </div>
  </div>
</section>

<!-- 4. CALL TO ACTION -->
<section class="py-4 text-center" style="border-top: 1px solid var(--border);">
  <div class="container py-1">
    <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.4rem;">
      Shop with Complete Confidence
    </h4>
    <p class="text-muted-custom mx-auto mb-3" style="max-width: 480px; font-size: 0.88rem;">
      Ready to find your favorite fashion, shoes, and accessories with zero stress?
    </p>
    <div class="d-flex gap-2 justify-content-center flex-wrap">
      <a href="shop.php" class="btn btn-sm btn-primary px-4 py-2 fw-bold" style="border-radius: 50px; background: var(--accent); border: none; font-size: 0.85rem;">
        <i class="fas fa-shopping-bag me-1"></i> Explore Collection
      </a>
      <a href="contact.php" class="btn btn-sm btn-outline-secondary px-4 py-2 fw-bold" style="border-radius: 50px; color: var(--text); border-color: var(--border); font-size: 0.85rem;">
        <i class="fas fa-envelope me-1"></i> Contact Our Team
      </a>
    </div>
  </div>
</section>

<?php require_once 'includes/footer.php'; ?>
