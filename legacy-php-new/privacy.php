<?php
require_once 'core/config.php';
$page_title = "Privacy & Data Protection - Zora Shop Rwanda";
$meta_desc = "Read the Zora Shop Rwanda Privacy Policy. Written with software engineering clarity: what data we store, how payments are protected, and zero third-party data selling.";
$meta_keywords = "Zora Shop privacy, Data protection Rwanda, Kigali eCommerce privacy, MoMo payment security Rwanda";
require_once 'includes/header.php';

$settings_q = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'page_privacy_%'");
$privacy_settings = [];
if ($settings_q) {
    while($row = mysqli_fetch_assoc($settings_q)) {
        $privacy_settings[$row['setting_key']] = $row['setting_value'];
    }
}
$privacy_title = !empty($privacy_settings['page_privacy_title']) ? htmlspecialchars($privacy_settings['page_privacy_title']) : ('Privacy & <span class="brand-highlight">Data Protection Policy</span>');
$privacy_content = $privacy_settings['page_privacy_content'] ?? '';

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
/* Compact Clean Privacy Page */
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

/* Highlights bar */
.privacy-highlight-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 0.95rem 1.05rem;
    height: 100%;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
}

/* Privacy Cards */
.policy-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.35rem 1.45rem;
    margin-bottom: 1.1rem;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    transition: box-shadow 0.22s ease;
}
.policy-card:hover {
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.09);
}
.policy-header {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 0.85rem;
    padding-bottom: 0.6rem;
    border-bottom: 1px solid var(--border);
}
.policy-section-num {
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
.policy-body {
    color: var(--text2);
    line-height: 1.7;
    font-size: 0.86rem;
}
.policy-check-row {
    padding: 8px 12px;
    border-radius: 10px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);
    margin-bottom: 8px;
}

/* Sidebar Quick Nav */
.policy-sidebar-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.25rem;
    position: sticky;
    top: 86px;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
}
.policy-nav-link {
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
.policy-nav-link:hover, .policy-nav-link.active {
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
        <span class="hero-eyebrow">Legal & Data Protection</span>
        <h1 class="hero-main-title"><?= $privacy_title ?></h1>
        <p class="hero-main-desc">
          As developers and store owners, we respect your personal data. This document outlines transparently what information we collect, why we need it to deliver your packages, and how we protect your security.
        </p>
        <div class="text-white-50 text-xs mt-1">
          Encrypted with SSL/TLS • Strictly Zero Data Selling • Last updated <?= date('F Y') ?>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 2. POLICY HIGHLIGHTS BAR -->
<section class="py-1 mb-3">
  <div class="container">
    <div class="row g-3">
      <div class="col-md-4">
        <div class="privacy-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">256-Bit SSL/TLS Encryption</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">All checkout data is encrypted end-to-end.</div>
        </div>
      </div>

      <div class="col-md-4">
        <div class="privacy-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);">Zero Third-Party Data Selling</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">We never sell, rent, or lease your phone number or data.</div>
        </div>
      </div>

      <div class="col-md-4">
        <div class="privacy-highlight-card">
          <div class="fw-bold text-xs mb-1" style="color: var(--text);"><i class="fas fa-mobile-screen text-warning me-1"></i>Safe Payment Isolation</div>
          <div class="text-muted-custom" style="font-size: 0.74rem;">MoMo PINs and card details are never stored on our servers.</div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 3. MAIN POLICY CONTENT -->
<section class="py-3 pb-4">
  <div class="container">
    <div class="row g-3 g-lg-4">
      <!-- Quick Navigation Sidebar -->
      <div class="col-lg-4 d-none d-lg-block">
        <div class="policy-sidebar-card">
          <h6 class="fw-bold mb-2 pb-2 border-bottom" style="color: var(--primary); font-size: 0.88rem;">
            Policy Sections
          </h6>
          <nav>
            <a href="#sec-collect" class="policy-nav-link">
              1. What We Collect & Why
            </a>
            <a href="#sec-financial" class="policy-nav-link">
              2. Payments & Financial Safety
            </a>
            <a href="#sec-dispatch" class="policy-nav-link">
              3. Courier Data Protection
            </a>
            <a href="#sec-protection" class="policy-nav-link">
              4. Technical Security Measures
            </a>
            <a href="#sec-rights" class="policy-nav-link">
              5. Your Rights & Data Deletion
            </a>
          </nav>

          <div class="mt-3 p-3 rounded-3" style="background: var(--card); border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);">
            <div class="fw-bold text-xs mb-1" style="color: var(--text);">Data Inquiries or Deletion?</div>
            <p class="text-muted-custom mb-2" style="font-size: 0.74rem;">You can request full data export or deletion anytime.</p>
            <a href="mailto:zora@gmail.com" class="text-accent fw-bold text-xs text-decoration-none"><i class="fas fa-envelope me-1"></i>zora@gmail.com</a>
          </div>
        </div>
      </div>

      <!-- Policy Text Column -->
      <div class="col-lg-8">
        <?php if(!empty($privacy_content)): ?>
          <div class="admin-card p-3 p-md-4" style="border-radius: 14px; line-height: 1.7; font-size: 0.9rem; color: var(--text); background: var(--card); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);">
              <?= $privacy_content ?>
          </div>
        <?php else: ?>
          <!-- Section 1 -->
          <div class="policy-card" id="sec-collect">
            <div class="policy-header">
              <span class="policy-section-num">01</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                What Information We Collect & Why
              </h5>
            </div>
            <div class="policy-body">
              <p>
                We only collect the absolute minimum data needed to fulfill your purchases and ensure smooth delivery across Rwanda:
              </p>
              <div class="my-2">
                <div class="policy-check-row">
                  <strong>Contact Information:</strong> Your name and active phone number, so our system can send SMS order confirmations and our courier can call you before arriving.
                </div>
                <div class="policy-check-row">
                  <strong>Delivery Location:</strong> Your Kigali sector, neighborhood, or upcountry coach agency so our logistics team can navigate accurately.
                </div>
                <div class="policy-check-row mb-0">
                  <strong>Order Records:</strong> Past purchases, sizes selected, and tracking numbers so you can monitor packages and request sizing swaps easily.
                </div>
              </div>
            </div>
          </div>

          <!-- Section 2 -->
          <div class="policy-card" id="sec-financial">
            <div class="policy-header">
              <span class="policy-section-num">02</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Payments & Financial Data Safety
              </h5>
            </div>
            <div class="policy-body">
              <p>
                <strong>We never store, see, or handle your Mobile Money PIN or credit card security codes.</strong>
              </p>
              <p>
                When you initiate a Mobile Money payment, the transaction request is forwarded securely to MTN or Airtel's official payment APIs, which send a secure USSD push directly to your phone handset. For card payments, transactions are tokenized and processed through certified PCI-DSS compliant banking gateways.
              </p>
              <div class="p-3 rounded-3 mt-2" style="background: var(--card); border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);">
                <span class="text-xs fw-semibold text-muted-custom">
                  Zora staff and dispatch couriers will never ask you for your MoMo PIN, bank password, or OTP. Never disclose your PIN to anyone.
                </span>
              </div>
            </div>
          </div>

          <!-- Section 3 -->
          <div class="policy-card" id="sec-dispatch">
            <div class="policy-header">
              <span class="policy-section-num">03</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Courier Data Protection (Principle of Least Privilege)
              </h5>
            </div>
            <div class="policy-body">
              <p>
                We adhere to strict operational privacy controls. Motorcycle couriers are provided <strong>only</strong> the delivery recipient's name, phone number, and physical drop-off destination for the specific active delivery route.
              </p>
              <p class="mb-0">
                Couriers do not have access to your payment history, account passwords, or any other personal details. Once your delivery is completed and signed off, courier access to the dispatch record is closed.
              </p>
            </div>
          </div>

          <!-- Section 4 -->
          <div class="policy-card" id="sec-protection">
            <div class="policy-header">
              <span class="policy-section-num">04</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Technical Security & Infrastructure Measures
              </h5>
            </div>
            <div class="policy-body">
              <p>
                Our engineering infrastructure is built on solid security best practices:
              </p>
              <div class="my-2">
                <div class="policy-check-row">
                  <strong>Encrypted in Transit:</strong> All web traffic is forced over HTTPS with modern TLS 1.3 encryption.
                </div>
                <div class="policy-check-row">
                  <strong>Cryptographic Password Hashing:</strong> Passwords are protected using strong salted one-way hashing algorithms (bcrypt/argon2); they are never stored in plaintext.
                </div>
                <div class="policy-check-row mb-0">
                  <strong>Zero Third-Party Advertising Trackers:</strong> We do not embed invasive cross-site advertising trackers that harvest and sell customer profiles.
                </div>
              </div>
            </div>
          </div>

          <!-- Section 5: Your Rights -->
          <div class="policy-card mb-0" id="sec-rights">
            <div class="policy-header">
              <span class="policy-section-num">05</span>
              <h5 class="fw-bold mb-0" style="color: var(--primary); font-family: 'Playfair Display', serif; font-size: 1.12rem;">
                Your Rights & Account Deletion
              </h5>
            </div>
            <div class="policy-body">
              <p>
                You retain complete ownership of your personal information. You have the right to request a full copy of your data or ask us to permanently delete your account and contact history.
              </p>
              <div class="d-flex flex-wrap gap-2 mt-2">
                <a href="mailto:zora@gmail.com" class="btn btn-sm btn-primary px-3 py-2 fw-semibold" style="border-radius: 50px; background: var(--accent); border: none; font-size: 0.8rem;">
                  <i class="fas fa-envelope me-1"></i> Email: zora@gmail.com
                </a>
                <a href="contact.php" class="btn btn-sm btn-outline-secondary px-3 py-2 fw-semibold" style="border-radius: 50px; font-size: 0.8rem;">
                  Contact Support
                </a>
              </div>
            </div>
          </div>
        <?php endif; ?>
      </div>
    </div>
  </div>
</section>

<?php require_once 'includes/footer.php'; ?>
