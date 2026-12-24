<?php
require_once 'core/config.php';
$page_title = "How to Order - Zora Shop Rwanda";
$meta_desc = "Step-by-step practical guide to ordering on Zora Shop Rwanda. Fast checkout, transparent pricing, 40-minute Kigali delivery, and MoMo/Cash on delivery.";
$meta_keywords = "How to order Zora Shop, Online shopping guide Kigali, Kigali express delivery, MoMo cash on delivery Rwanda";
require_once 'includes/header.php';

$settings_q = mysqli_query($conn, "SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'page_how_to_order_%'");
$order_settings = [];
if ($settings_q) {
    while($row = mysqli_fetch_assoc($settings_q)) {
        $order_settings[$row['setting_key']] = $row['setting_value'];
    }
}
$hto_title = !empty($order_settings['page_how_to_order_title']) ? htmlspecialchars($order_settings['page_how_to_order_title']) : ('Ordering Made <span class="brand-highlight">Fast, Simple & Honest</span>');
$hto_desc = !empty($order_settings['page_how_to_order_desc']) ? nl2br(htmlspecialchars($order_settings['page_how_to_order_desc'])) : 'No complicated account sign-ups, no confusing steps, and no surprises at checkout. Here is the straightforward guide on how to order and get your items delivered within 40 to 90 minutes in Kigali.';
$hto_content = $order_settings['page_how_to_order_content'] ?? '';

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
/* Compact Clean How to Order Page */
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
    margin-bottom: 1.15rem;
}

/* Step Card Modern Design */
.step-order-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.35rem 1.2rem;
    height: 100%;
    position: relative;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    display: flex;
    flex-direction: column;
}
.step-order-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.11);
}
.step-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.85rem;
}
.step-badge-number {
    font-family: 'Playfair Display', serif;
    font-size: 1.05rem;
    font-weight: 800;
    padding: 0.38rem 0.7rem;
    border-radius: 8px;
    line-height: 1;
    background: var(--bg2);
    border: 1px solid var(--border);
    color: var(--primary);
}
.step-kicker-label {
    font-size: 0.66rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--text3);
}

/* Payment & Delivery Cards */
.info-section-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.4rem;
    height: 100%;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
}
.mini-feature-box {
    padding: 0.85rem 1rem;
    border-radius: 12px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.045);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.mini-feature-box:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.08);
}

/* Pro-Tip Callout */
.pro-tip-box {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.25rem;
    margin-top: 1.15rem;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
}

/* FAQ Accordion */
.order-faq-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    margin-bottom: 0.65rem;
    overflow: hidden;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);
    transition: box-shadow 0.22s ease;
}
.order-faq-card:hover {
    box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
}
.order-faq-btn {
    padding: 0.9rem 1.15rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    cursor: pointer;
    font-weight: 700;
    font-size: 0.88rem;
    color: var(--text);
    user-select: none;
}
.order-faq-sign {
    font-size: 1.15rem;
    font-weight: 500;
    line-height: 1;
    color: var(--text3);
    flex-shrink: 0;
}
.order-faq-body {
    padding: 0.8rem 1.15rem 1rem 1.15rem;
    color: var(--text2);
    line-height: 1.65;
    font-size: 0.84rem;
    display: none;
    border-top: 1px solid var(--border);
}
</style>

<!-- 1. HERO SECTION -->
<section class="page-hero-index-bg">
  <div class="hero-grid-lines"></div>
  <div class="container position-relative" style="z-index: 2;">
    <div class="row align-items-center">
      <div class="col-lg-9">
        <span class="hero-eyebrow">Shopping Guide • Zora Shop Rwanda</span>
        <h1 class="hero-main-title"><?= $hto_title ?></h1>
        <p class="hero-main-desc">
          <?= $hto_desc ?>
        </p>
        <div class="d-flex gap-2 flex-wrap">
          <a href="shop.php" class="btn btn-sm btn-primary px-3 py-2 fw-bold" style="border-radius: 50px; background: var(--accent); border: none; font-size: 0.85rem;">
            <i class="fas fa-shopping-bag me-1"></i> <?= __('start_shopping', 'Start Shopping') ?>
          </a>
          <a href="order_track.php" class="btn btn-sm btn-outline-light px-3 py-2 fw-semibold" style="border-radius: 50px; font-size: 0.85rem;">
            Track Active Order
          </a>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 2. 4 PRACTICAL ORDERING STEPS -->
<section class="py-3 py-md-4">
  <div class="container">
    <div class="text-center mb-4">
      <span class="text-uppercase fw-bold text-muted-custom" style="font-size: 0.68rem; letter-spacing: 1.5px;">Step by Step</span>
      <h2 class="fw-bold mt-1" style="font-family: 'Playfair Display', serif; font-size: 1.55rem; color: var(--primary);">
        How Your Order Gets to Your Doorstep
      </h2>
    </div>

    <?php if(!empty($hto_content)): ?>
      <div class="admin-card p-3 p-md-4 mb-4" style="border-radius: 14px; line-height: 1.7; font-size: 0.9rem; color: var(--text); background: var(--card); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);">
          <?= $hto_content ?>
      </div>
    <?php else: ?>
      <div class="row g-3">
        <!-- Step 1 -->
        <div class="col-md-6 col-lg-3">
          <div class="step-order-card">
            <div class="step-header-row">
              <div class="step-badge-number">01</div>
              <span class="step-kicker-label">Select</span>
            </div>
            <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.92rem;">1. Pick Your Items</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
              Browse our live stock. Choose your exact size, color, or variation, then click <strong>Add to Cart</strong> or <strong>Buy Now</strong>.
            </p>
            <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
              Unsure on size? Message us on <i class="fab fa-whatsapp text-success"></i> WhatsApp for exact measurements.
            </div>
          </div>
        </div>

        <!-- Step 2 -->
        <div class="col-md-6 col-lg-3">
          <div class="step-order-card">
            <div class="step-header-row">
              <div class="step-badge-number">02</div>
              <span class="step-kicker-label">Review</span>
            </div>
            <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.92rem;">2. Review Your Bag</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
              Open your cart to check item quantities and enter any discount coupon codes. What you see is exactly what you pay—no hidden fees.
            </p>
            <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
              Transparent itemized breakdown in Rwandan Francs (RWF).
            </div>
          </div>
        </div>

        <!-- Step 3 -->
        <div class="col-md-6 col-lg-3">
          <div class="step-order-card">
            <div class="step-header-row">
              <div class="step-badge-number">03</div>
              <span class="step-kicker-label">Deliver</span>
            </div>
            <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.92rem;">3. Set Destination</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
              Enter your active phone number and select your location (Kigali sector or upcountry district). Our riders call before arriving at your gate.
            </p>
            <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
              No account needed—guest checkout in 45 seconds.
            </div>
          </div>
        </div>

        <!-- Step 4 -->
        <div class="col-md-6 col-lg-3">
          <div class="step-order-card">
            <div class="step-header-row">
              <div class="step-badge-number">04</div>
              <span class="step-kicker-label">Pay</span>
            </div>
            <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.92rem;">4. Inspect & Pay</h6>
            <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
              Choose MTN MoMo prompt, Airtel Money, card, or pay cash on delivery. Inspect the package with the rider, try on the fit, and enjoy!
            </p>
            <div class="mt-auto pt-2 mt-3 border-top text-muted-custom" style="font-size: 0.74rem;">
              7-day hassle-free sizing exchange guarantee.
            </div>
          </div>
        </div>
      </div>

      <!-- Pro Tip Box -->
      <div class="pro-tip-box">
        <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 0.12em;">Shopper Pro-Tip from the Zora Team</span>
        <p class="text-muted-custom mb-0 text-xs" style="line-height: 1.65;">
          Between two shoe sizes or dress cuts? Right after clicking place order, send us a quick <i class="fab fa-whatsapp text-success"></i> WhatsApp message with your order number. If both sizes are in our Kigali stock, our courier will bring both to your door so you can try them on and keep the exact fit that feels right.
        </p>
      </div>
    <?php endif; ?>
  </div>
</section>

<!-- 3. PAYMENT METHODS & REAL DELIVERY TIMELINES -->
<section class="py-4" style="border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
  <div class="container py-1">
    <div class="row g-3 align-items-stretch">
      <!-- Payment Methods -->
      <div class="col-lg-6">
        <div class="info-section-card">
          <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">Local & Safe</span>
          <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.25rem;">How You Can Pay</h4>
          <p class="text-muted-custom mb-3 text-xs" style="line-height: 1.65;">
            We believe you should only pay when you feel completely comfortable. Choose whatever method suits you best:
          </p>

          <div class="d-flex flex-column gap-2">
            <div class="mini-feature-box">
              <div class="fw-bold text-xs mb-1" style="color: var(--text);"><i class="fas fa-mobile-screen-button text-warning me-1"></i> MTN Mobile Money & Airtel Money</div>
              <div class="text-muted-custom" style="font-size: 0.74rem;">Direct push notification prompt on your phone or quick merchant transfer.</div>
            </div>

            <div class="mini-feature-box">
              <div class="fw-bold text-xs mb-1" style="color: var(--text);"><i class="fas fa-money-bill-wave text-success me-1"></i> Cash on Delivery (Kigali Orders)</div>
              <div class="text-muted-custom" style="font-size: 0.74rem;">Inspect the item when the rider arrives, check quality, and hand over cash.</div>
            </div>

            <div class="mini-feature-box">
              <div class="fw-bold text-xs mb-1" style="color: var(--text);"><i class="fas fa-credit-card text-primary me-1"></i> Visa & MasterCard</div>
              <div class="text-muted-custom" style="font-size: 0.74rem;">Encrypted debit/credit card gateway with instant confirmation and receipt.</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Delivery Expectations -->
      <div class="col-lg-6">
        <div class="info-section-card">
          <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">Real Timelines</span>
          <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.25rem;">Delivery Across Rwanda</h4>
          <p class="text-muted-custom mb-3 text-xs" style="line-height: 1.65;">
            Because all products are already physically in Kigali, we dispatch fast without international waiting times:
          </p>

          <div class="d-flex flex-column gap-2">
            <div class="mini-feature-box">
              <div class="d-flex justify-content-between align-items-center gap-2 mb-1 flex-wrap">
                <span class="fw-bold text-xs" style="color: var(--text);">Kigali Express Motorcycle</span>
                <span class="text-muted-custom fw-semibold" style="font-size: 0.72rem;">40 – 90 Minutes</span>
              </div>
              <div class="text-muted-custom" style="font-size: 0.74rem;">Immediate motorcycle dispatch across Nyarugenge, Gasabo, and Kicukiro.</div>
            </div>

            <div class="mini-feature-box">
              <div class="d-flex justify-content-between align-items-center gap-2 mb-1 flex-wrap">
                <span class="fw-bold text-xs" style="color: var(--text);">Scheduled Kigali Drop-off</span>
                <span class="text-muted-custom fw-semibold" style="font-size: 0.72rem;">Same-Day Choice</span>
              </div>
              <div class="text-muted-custom" style="font-size: 0.74rem;">Tell us when you will be at home or work, and our courier drops it off at your scheduled hour.</div>
            </div>

            <div class="mini-feature-box">
              <div class="d-flex justify-content-between align-items-center gap-2 mb-1 flex-wrap">
                <span class="fw-bold text-xs" style="color: var(--text);">All Rwanda Provinces (Upcountry)</span>
                <span class="text-muted-custom fw-semibold" style="font-size: 0.72rem;">Within 24 Hours</span>
              </div>
              <div class="text-muted-custom" style="font-size: 0.74rem;">Secure delivery via express regional bus lines (Volcano, Ritco, Horizon) to your nearest agency.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 4. REAL SHOPPING FAQ -->
<section class="py-4">
  <div class="container">
    <div class="text-center mb-3">
      <span class="text-uppercase fw-bold text-muted-custom" style="font-size: 0.68rem; letter-spacing: 1.5px;">Got Questions?</span>
      <h3 class="fw-bold mt-1" style="font-family: 'Playfair Display', serif; font-size: 1.55rem; color: var(--primary);">Real Answers to Common Questions</h3>
    </div>

    <div class="row justify-content-center">
      <div class="col-lg-8">
        <div class="order-faq-card">
          <div class="order-faq-btn" onclick="toggleOrderFaq(this)">
            <span>Do I need to create an account to order?</span>
            <span class="order-faq-sign">+</span>
          </div>
          <div class="order-faq-body">
            No! You can complete your order as a guest in under 60 seconds with just your phone number and delivery location. You don't have to fill out endless registration forms. An account is optional if you want to track your past orders or save favorite addresses.
          </div>
        </div>

        <div class="order-faq-card">
          <div class="order-faq-btn" onclick="toggleOrderFaq(this)">
            <span>What if the size or shoe fit isn't right?</span>
            <span class="order-faq-sign">+</span>
          </div>
          <div class="order-faq-body">
            We provide a simple <strong>7-Day Sizing Guarantee</strong>. If your shoe or shirt feels tight or loose, simply send a <i class="fab fa-whatsapp text-success"></i> WhatsApp message to our team. Our courier will come back and swap it for your desired size with zero hassle.
          </div>
        </div>

        <div class="order-faq-card">
          <div class="order-faq-btn" onclick="toggleOrderFaq(this)">
            <span>Can I pay with MoMo after the rider arrives?</span>
            <span class="order-faq-sign">+</span>
          </div>
          <div class="order-faq-body">
            Yes, absolutely. For deliveries within Kigali, you can select Cash on Delivery or MoMo on Delivery. The courier hands you the package, you inspect it to verify quality, and you can send the MoMo payment directly while the rider is with you.
          </div>
        </div>

        <div class="order-faq-card">
          <div class="order-faq-btn" onclick="toggleOrderFaq(this)">
            <span>How does the rider find my location in Kigali?</span>
            <span class="order-faq-sign">+</span>
          </div>
          <div class="order-faq-body">
            When entering your address, simply name your sector and a familiar landmark (e.g. "Kimironko near market", "Gishushu near RDB", "Kacyiru opposite police station"). The courier will call you 10 to 15 minutes prior to arrival to confirm the exact gate or office reception.
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 5. CALL TO ACTION -->
<section class="py-4 text-center" style="border-top: 1px solid var(--border);">
  <div class="container py-1">
    <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.4rem;">Ready to Experience Faster Shopping?</h4>
    <p class="text-muted-custom mx-auto mb-3" style="max-width: 480px; font-size: 0.88rem; line-height: 1.65;">
      Browse hundreds of hand-picked fashion pieces, sneakers, and lifestyle essentials ready for express dispatch today.
    </p>
    <a href="shop.php" class="btn btn-sm btn-primary px-4 py-2 fw-bold shadow-sm" style="border-radius: 50px; background: var(--accent); border: none; font-size: 0.86rem;">
      <i class="fas fa-shopping-bag me-1"></i> Browse In-Stock Collection
    </a>
  </div>
</section>

<script>
function toggleOrderFaq(btn) {
    const card = btn.closest('.order-faq-card');
    const body = card.querySelector('.order-faq-body');
    const sign = btn.querySelector('.order-faq-sign');
    
    const isOpen = body.style.display === 'block';
    
    document.querySelectorAll('.order-faq-body').forEach(b => b.style.display = 'none');
    document.querySelectorAll('.order-faq-sign').forEach(s => {
        s.textContent = '+';
        s.style.color = 'var(--text3)';
    });
    
    if (!isOpen) {
        body.style.display = 'block';
        if (sign) {
            sign.textContent = '−';
            sign.style.color = 'var(--accent)';
        }
    }
}
</script>

<?php require_once 'includes/footer.php'; ?>
