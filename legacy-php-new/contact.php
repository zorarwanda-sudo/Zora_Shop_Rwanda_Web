<?php
require_once 'core/config.php';
$page_title = "Contact Us - Zora Shop Rwanda";
$meta_desc = "Get in touch with Zora Shop Rwanda. Speak directly with our team in Kigali via WhatsApp, call, or message for sizing advice, order tracking, and delivery support.";
$meta_keywords = "Contact Zora Shop, Zora Shop customer service, Rwanda online shopping contact, Kigali delivery contact";
require_once 'includes/header.php';

$message_sent = false;
$error_message = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['submit_contact'])) {
    $first_name = trim($_POST['first_name'] ?? '');
    $last_name = trim($_POST['last_name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $subject = trim($_POST['subject'] ?? '');
    $message = trim($_POST['message'] ?? '');
    
    $full_name = trim($first_name . ' ' . $last_name);
    $user_id = isset($_SESSION['user_id']) ? (int)$_SESSION['user_id'] : null;
    
    if (!empty($full_name) && !empty($email) && !empty($message)) {
        $final_message = !empty($phone) ? ("Phone: " . $phone . "\n\n" . $message) : $message;
        $stmt = $conn->prepare("INSERT INTO support_tickets (user_id, customer_name, customer_email, subject, message) VALUES (?, ?, ?, ?, ?)");
        if ($stmt) {
            $stmt->bind_param("issss", $user_id, $full_name, $email, $subject, $final_message);
            if ($stmt->execute()) {
                $message_sent = true;
                $notif_msg = "New support inquiry from $full_name: $subject";
                $nstmt = $conn->prepare("INSERT INTO admin_notifications (message, link) VALUES (?, 'support.php')");
                if ($nstmt) {
                    $nstmt->bind_param("s", $notif_msg);
                    $nstmt->execute();
                    $nstmt->close();
                }
            } else {
                $error_message = 'Failed to submit inquiry. Please contact us directly via WhatsApp.';
            }
            $stmt->close();
        }
    } else {
        $error_message = 'Please fill out all required fields.';
    }
}

if (!function_exists('get_setting')) {
    function get_setting($key, $default = '') {
        global $settings;
        return htmlspecialchars($settings[$key] ?? $default);
    }
}

$contact_hero_title = !empty($settings['page_contact_hero_title']) ? htmlspecialchars($settings['page_contact_hero_title']) : ('Talk to Us. <span class="brand-highlight">We\'re Right Here in Kigali.</span>');
$contact_hero_desc = !empty($settings['page_contact_hero_desc']) ? nl2br(htmlspecialchars($settings['page_contact_hero_desc'])) : 'Got a question about a shoe size, want extra photos of an item in stock, or need quick help with an active order? Reach out directly. We speak Kinyarwanda, English, and French.';
$contact_custom_content = $settings['page_contact_content'] ?? '';

$raw_phone = get_setting('support_phone', '0785242513');
$wa_clean = preg_replace('/[^0-9]/', '', $raw_phone);
if (substr($wa_clean, 0, 3) !== '250' && substr($wa_clean, 0, 1) === '0') {
    $wa_clean = '250' . substr($wa_clean, 1);
}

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
/* Compact Clean Contact Page */
.contact-hero-section {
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
    .contact-hero-section {
        max-width: calc(100% - 20px);
        margin: 12px auto 20px auto;
        padding: 28px 18px;
        border-radius: 14px;
    }
}

.contact-hero-eyebrow {
    display: inline-block;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: rgba(255, 255, 255, 0.75);
    margin-bottom: 0.55rem;
}

.contact-hero-title {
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

.contact-hero-desc {
    font-size: 0.92rem;
    line-height: 1.65;
    color: rgba(255, 255, 255, 0.9) !important;
    max-width: 680px;
    text-shadow: 0 1px 4px rgba(0,0,0,0.28);
    margin-bottom: 0;
}

.contact-quick-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.2rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-decoration: none;
    color: var(--text) !important;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
    height: 100%;
}
.contact-quick-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.11);
}
.contact-quick-kicker {
    font-size: 0.66rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--text3);
    margin-bottom: 0.25rem;
}

.pulse-online {
    display: inline-block;
    width: 7px;
    height: 7px;
    background: #10b981;
    border-radius: 50%;
    margin-right: 6px;
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
    animation: pulseRing 1.8s infinite;
}
@keyframes pulseRing {
    0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
    70% { transform: scale(1); box-shadow: 0 0 0 5px rgba(16, 185, 129, 0); }
    100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
}

.contact-form-card,
.contact-info-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.5rem;
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
    height: 100%;
}
.contact-detail-block {
    padding: 0.85rem 1rem;
    border-radius: 12px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);
    margin-bottom: 0.75rem;
}

.form-input-styled {
    width: 100%;
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 9px 13px;
    color: var(--text);
    font-size: 0.86rem;
    transition: all 0.2s ease;
    outline: none;
}
.form-input-styled:focus {
    background: var(--card);
    border-color: var(--accent);
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}
.faq-box-item {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    margin-bottom: 0.65rem;
    overflow: hidden;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);
    transition: box-shadow 0.22s ease;
}
.faq-box-item:hover {
    box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
}
.faq-box-header {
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
.faq-toggle-sign {
    font-size: 1.15rem;
    font-weight: 500;
    line-height: 1;
    color: var(--text3);
    flex-shrink: 0;
}
.faq-box-body {
    padding: 0.8rem 1.15rem 1rem 1.15rem;
    color: var(--text2);
    line-height: 1.65;
    font-size: 0.84rem;
    display: none;
    border-top: 1px solid var(--border);
}
.trust-strip-item {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 0.85rem 1rem;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);
    height: 100%;
}
</style>

<!-- 1. HERO SECTION -->
<section class="contact-hero-section">
  <div class="hero-grid-lines"></div>
  <div class="container position-relative" style="z-index: 2;">
    <div class="row align-items-center">
      <div class="col-lg-9">
        <span class="contact-hero-eyebrow">Customer Care • Kigali, Rwanda</span>
        <h1 class="contact-hero-title"><?= $contact_hero_title ?></h1>
        <p class="contact-hero-desc">
          <?= $contact_hero_desc ?>
        </p>
      </div>
    </div>
  </div>
</section>

<!-- 2. TOP QUICK CONNECT BAR -->
<section class="pb-3" style="position: relative; z-index: 10;">
  <div class="container">
    <div class="row g-3">
      <!-- WhatsApp Live Chat -->
      <div class="col-md-4">
        <a href="https://wa.me/<?= $wa_clean ?>?text=Hello%20Zora%20Shop%20Rwanda,%20I%20have%20an%20inquiry" target="_blank" class="contact-quick-card">
          <div>
            <div class="contact-quick-kicker">Instant Messaging</div>
            <div class="fw-bold mb-1" style="font-size: 0.94rem; color: var(--text);">
              <i class="fab fa-whatsapp text-success me-1"></i> WhatsApp Live Chat
            </div>
          </div>
          <div class="text-xs text-muted-custom mt-1">
            <span class="pulse-online"></span>Real Person • Responds in mins
          </div>
        </a>
      </div>

      <!-- Phone Direct -->
      <div class="col-md-4">
        <a href="tel:<?= get_setting('support_phone', '0785242513') ?>" class="contact-quick-card">
          <div>
            <div class="contact-quick-kicker">Direct Call Line</div>
            <div class="fw-bold mb-1" style="font-size: 0.94rem; color: var(--text);">
              <i class="fas fa-phone-alt text-primary me-1"></i> <?= get_setting('support_phone', '+250 785 242 513') ?>
            </div>
          </div>
          <div class="text-xs text-muted-custom mt-1">
            <?= get_setting('support_working_hours', 'Daily 8:00 AM – 10:00 PM') ?>
          </div>
        </a>
      </div>

      <!-- Email Support -->
      <div class="col-md-4">
        <a href="mailto:<?= get_setting('contact_email', 'zora@gmail.com') ?>" class="contact-quick-card">
          <div>
            <div class="contact-quick-kicker">Email Desk</div>
            <div class="fw-bold mb-1" style="font-size: 0.94rem; color: var(--text);">
              <i class="fas fa-envelope text-warning me-1"></i> <?= get_setting('contact_email', 'zora@gmail.com') ?>
            </div>
          </div>
          <div class="text-xs text-muted-custom mt-1">
            Official ticket response within 24h
          </div>
        </a>
      </div>
    </div>
  </div>
</section>

<?php if(!empty($contact_custom_content)): ?>
<div class="container mb-3">
    <div class="admin-card p-3 p-md-4 text-center" style="border-radius: 14px; line-height: 1.7; font-size: 0.9rem; color: var(--text); background: var(--card); box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);">
        <?= $contact_custom_content ?>
    </div>
</div>
<?php endif; ?>

<!-- 3. MAIN CONTACT & STORE DETAILS -->
<section class="py-3 pb-4">
  <div class="container">
    <div class="row g-3 g-lg-4">
      <!-- Left Column: Details & Office Hub -->
      <div class="col-lg-5">
        <div class="contact-info-card">
          <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">Local Operations</span>
          <h4 class="fw-bold mb-2" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.35rem;">
            Our Kigali Hub
          </h4>
          <p class="text-muted-custom mb-3" style="font-size: 0.85rem; line-height: 1.65;">
            Connect with our team for immediate sizing advice, order tracking, pickup coordination, or sizing exchanges.
          </p>

          <!-- Store Location Item -->
          <div class="contact-detail-block">
            <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.86rem;">Kigali Dispatch Hub</h6>
            <p class="text-muted-custom mb-1 text-xs"><?= nl2br(get_setting('store_address', "Kigali, Rwanda")) ?></p>
            <div class="text-muted-custom" style="font-size: 0.72rem; font-weight: 600;">
              Central Kigali Inventory Facility
            </div>
          </div>

          <!-- Working Hours Item -->
          <div class="contact-detail-block">
            <h6 class="fw-bold mb-1" style="color: var(--text); font-size: 0.86rem;">Operating Hours</h6>
            <p class="text-muted-custom mb-1 text-xs"><?= get_setting('support_working_hours', 'Monday – Sunday: 8:00 AM – 10:00 PM') ?></p>
            <div class="text-muted-custom" style="font-size: 0.72rem; font-weight: 600;">
              <span class="pulse-online"></span>Riders Active Across Kigali
            </div>
          </div>

          <!-- Social Channels Item -->
          <div class="contact-detail-block mb-0">
            <h6 class="fw-bold mb-2" style="color: var(--text); font-size: 0.86rem;">Verified Channels</h6>
            <div class="d-flex gap-2 flex-wrap">
              <a href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw" target="_blank" class="btn btn-sm btn-outline-secondary" style="border-radius: 50px; font-size: 0.76rem; padding: 4px 12px;">
                <i class="fab fa-instagram text-danger me-1"></i> Instagram
              </a>
              <a href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV" target="_blank" class="btn btn-sm btn-outline-secondary" style="border-radius: 50px; font-size: 0.76rem; padding: 4px 12px;">
                <i class="fab fa-tiktok me-1"></i> TikTok
              </a>
              <a href="https://wa.me/<?= $wa_clean ?>" target="_blank" class="btn btn-sm btn-outline-success" style="border-radius: 50px; font-size: 0.76rem; padding: 4px 12px;">
                <i class="fab fa-whatsapp me-1"></i> WhatsApp
              </a>
            </div>
          </div>

          <!-- Order Tracking Card Widget -->
          <div class="p-3 mt-3 rounded-3" style="background: var(--card); border: 1px solid var(--border); box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);">
            <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap">
              <div>
                <div class="fw-bold text-xs" style="color: var(--text);">Waiting for a Package?</div>
                <div class="text-muted-custom" style="font-size: 0.74rem;">Check live courier delivery status.</div>
              </div>
              <a href="order_track.php" class="btn btn-sm btn-primary px-3 py-1 fw-semibold" style="background: var(--accent); border: none; border-radius: 50px; font-size: 0.76rem;">
                Track Order
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Column: Contact Message Form -->
      <div class="col-lg-7">
        <div class="contact-form-card">
          <span class="text-uppercase fw-bold text-muted-custom d-block mb-1" style="font-size: 0.68rem; letter-spacing: 1.5px;">
            Direct Message
          </span>
          <h4 class="fw-bold mb-3" style="font-family: 'Playfair Display', serif; color: var(--primary); font-size: 1.35rem;">
            How Can We Help You Today?
          </h4>

          <?php if ($message_sent): ?>
            <div class="alert alert-success p-3 mb-3" style="border-radius: 12px; font-size: 0.86rem;">
              <div class="fw-bold">Message Sent Successfully</div>
              <div>Thank you. We received your message and our team will get back to you shortly.</div>
            </div>
          <?php elseif (!empty($error_message)): ?>
            <div class="alert alert-danger p-3 mb-3" style="border-radius: 12px; font-size: 0.86rem; font-weight: 500;">
              <?= $error_message ?>
            </div>
          <?php endif; ?>

          <form action="contact.php" method="POST">
            <div class="row g-2 g-md-3">
              <div class="col-md-6">
                <label class="form-label-custom mb-1" style="font-size: 0.78rem; font-weight: 600;">
                  First Name <span class="text-danger">*</span>
                </label>
                <input type="text" name="first_name" class="form-input-styled" placeholder="e.g. Eric" required>
              </div>

              <div class="col-md-6">
                <label class="form-label-custom mb-1" style="font-size: 0.78rem; font-weight: 600;">
                  Last Name <span class="text-danger">*</span>
                </label>
                <input type="text" name="last_name" class="form-input-styled" placeholder="e.g. Mugisha" required>
              </div>

              <div class="col-md-6">
                <label class="form-label-custom mb-1" style="font-size: 0.78rem; font-weight: 600;">
                  Email Address <span class="text-danger">*</span>
                </label>
                <input type="email" name="email" class="form-input-styled" placeholder="name@example.com" required>
              </div>

              <div class="col-md-6">
                <label class="form-label-custom mb-1" style="font-size: 0.78rem; font-weight: 600;">
                  Phone Number <span class="text-muted fw-normal">(For <i class="fab fa-whatsapp text-success"></i> WhatsApp reply)</span>
                </label>
                <input type="tel" name="phone" class="form-input-styled" placeholder="0785 242 513">
              </div>

              <div class="col-12">
                <label class="form-label-custom mb-1" style="font-size: 0.78rem; font-weight: 600;">
                  Topic / Subject <span class="text-danger">*</span>
                </label>
                <input type="text" name="subject" class="form-input-styled" placeholder="Order inquiry, sizing help, delivery status, exchange..." required>
              </div>

              <div class="col-12">
                <label class="form-label-custom mb-1" style="font-size: 0.78rem; font-weight: 600;">
                  Your Message <span class="text-danger">*</span>
                </label>
                <textarea name="message" class="form-input-styled" rows="4" placeholder="Please write your questions or order number in detail..." required style="resize: vertical;"></textarea>
              </div>

              <div class="col-12 mt-3">
                <button type="submit" name="submit_contact" class="btn btn-primary px-4 py-2 fw-bold w-100 shadow-sm" style="font-size: 0.9rem; border-radius: 50px; background: var(--accent); border: none;">
                  <i class="fas fa-paper-plane me-2"></i>Send Message
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 4. FREQUENTLY ASKED QUESTIONS SECTION -->
<section class="py-4" style="background: var(--bg2); border-top: 1px solid var(--border);">
  <div class="container py-2">
    <div class="text-center mb-4">
      <span class="text-uppercase fw-bold text-muted-custom" style="font-size: 0.7rem; letter-spacing: 1.5px;">Instant Answers</span>
      <h3 class="fw-bold mt-1" style="font-family: 'Playfair Display', serif; font-size: 1.55rem; color: var(--primary);">
        Frequently Asked Questions
      </h3>
    </div>

    <div class="row justify-content-center">
      <div class="col-lg-8">
        <!-- FAQ 1 -->
        <div class="faq-box-item">
          <div class="faq-box-header" onclick="toggleFaq(this)">
            <span>How fast is delivery in Kigali and upcountry?</span>
            <span class="faq-toggle-sign">+</span>
          </div>
          <div class="faq-box-body">
            Orders within Kigali (Nyarugenge, Gasabo, Kicukiro) are dispatched immediately via motorcycle couriers and delivered in <strong>40 to 90 minutes</strong>. For upcountry districts (Musanze, Huye, Rubavu, Rwamagana, Rusizi, etc.), parcels are securely dispatched via registered express coach lines (Volcano, Ritco, Horizon) within <strong>24 hours</strong>.
          </div>
        </div>

        <!-- FAQ 2 -->
        <div class="faq-box-item">
          <div class="faq-box-header" onclick="toggleFaq(this)">
            <span>What payment methods can I use?</span>
            <span class="faq-toggle-sign">+</span>
          </div>
          <div class="faq-box-body">
            We accept <strong>MTN Mobile Money (MoMo)</strong>, <strong>Airtel Money</strong>, credit/debit cards (Visa & MasterCard), and <strong>Cash on Delivery</strong> across Kigali once you have inspected the items.
          </div>
        </div>

        <!-- FAQ 3 -->
        <div class="faq-box-item">
          <div class="faq-box-header" onclick="toggleFaq(this)">
            <span>How do I request a sizing exchange or return?</span>
            <span class="faq-toggle-sign">+</span>
          </div>
          <div class="faq-box-body">
            We offer a simple <strong>7-Day Sizing Guarantee</strong>. If a shoe, dress, or jacket does not fit comfortably, simply message us on <i class="fab fa-whatsapp text-success"></i> <strong>WhatsApp</strong> with your order code, and our courier will bring your replacement size directly to your door with zero hassle.
          </div>
        </div>

        <!-- FAQ 4 -->
        <div class="faq-box-item">
          <div class="faq-box-header" onclick="toggleFaq(this)">
            <span>How can I track my active package?</span>
            <span class="faq-toggle-sign">+</span>
          </div>
          <div class="faq-box-body">
            Visit our <a href="order_track.php" class="text-accent fw-bold text-decoration-none">Order Tracking Page</a> and enter your tracking code (e.g. <code>ORD-1048</code>) or recipient phone number to see live updates from packing to dispatch.
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- 5. TRUST FOOTER HIGHLIGHTS -->
<section class="py-3 border-top" style="background: var(--card);">
  <div class="container">
    <div class="row g-2 g-md-3 text-center text-md-start">
      <div class="col-6 col-md-3">
        <div class="trust-strip-item">
          <div class="fw-bold text-xs" style="color: var(--text);">100% In-Stock</div>
          <div class="text-muted-custom" style="font-size: 0.72rem;">Vetted Kigali Quality</div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="trust-strip-item">
          <div class="fw-bold text-xs" style="color: var(--text);">40-90m Dispatch</div>
          <div class="text-muted-custom" style="font-size: 0.72rem;">Kigali Express Delivery</div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="trust-strip-item">
          <div class="fw-bold text-xs" style="color: var(--text);">7-Day Guarantee</div>
          <div class="text-muted-custom" style="font-size: 0.72rem;">Easy Sizing Swap</div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="trust-strip-item">
          <div class="fw-bold text-xs" style="color: var(--text);"><i class="fab fa-whatsapp text-success me-1"></i>WhatsApp Care</div>
          <div class="text-muted-custom" style="font-size: 0.72rem;">Real Local Support</div>
        </div>
      </div>
    </div>
  </div>
</section>

<script>
function toggleFaq(header) {
    const item = header.closest('.faq-box-item');
    const body = item.querySelector('.faq-box-body');
    const sign = header.querySelector('.faq-toggle-sign');
    
    const isOpen = body.style.display === 'block';
    
    document.querySelectorAll('.faq-box-body').forEach(b => b.style.display = 'none');
    document.querySelectorAll('.faq-toggle-sign').forEach(s => {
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
