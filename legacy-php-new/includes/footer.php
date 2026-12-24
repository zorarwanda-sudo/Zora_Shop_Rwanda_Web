<?php
// footer.php
if (!isset($settings)) {
    $settings_q = mysqli_query($conn, "SELECT * FROM settings");
    $settings = [];
    if ($settings_q) {
        while($row = mysqli_fetch_assoc($settings_q)) {
            $settings[$row['setting_key']] = $row['setting_value'];
        }
    }
}
if (!function_exists('get_setting')) {
    function get_setting($key, $default = '') {
        global $settings;
        return htmlspecialchars($settings[$key] ?? $default);
    }
}
?>
<?php
$footer_holiday_on = function_exists('is_holiday_footer_active') && is_holiday_footer_active();
$footer_holiday_style = function_exists('zora_holiday_footer_style') ? zora_holiday_footer_style() : 'christmas';
$footer_holiday_exp_ms = ($footer_holiday_on && function_exists('zora_christmas_hat_expiry_ms')) ? zora_christmas_hat_expiry_ms() : null;
$footer_classes = 'footer d-none d-md-block' . ($footer_holiday_on ? (' footer-holiday footer-holiday-' . $footer_holiday_style) : '');
$footer_holiday_labels = [
    'christmas' => 'Happy Holidays & Merry Christmas',
    'winter' => 'Happy Holiday Season',
    'new_year' => 'Happy Holidays & Happy New Year'
];
$footer_holiday_label = $footer_holiday_labels[$footer_holiday_style] ?? 'Happy Holidays';
?>
  <!-- FOOTER -->
  <footer class="<?= htmlspecialchars($footer_classes, ENT_QUOTES, 'UTF-8') ?>"<?= $footer_holiday_exp_ms !== null ? ' data-holiday-footer-expiry-ms="' . htmlspecialchars((string)$footer_holiday_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?>>
    <?php if ($footer_holiday_on): ?>
    <div class="footer-holiday-lights" aria-hidden="true">
      <?php for ($li = 0; $li < 18; $li++): ?>
      <span class="footer-light-bulb bulb-<?= $li % 4 ?>" style="--bulb-delay: <?= number_format(($li % 6) * 0.35, 2) ?>s;"></span>
      <?php endfor; ?>
    </div>
    <div class="footer-holiday-fx" aria-hidden="true">
      <?php
        $flake_glyph = ($footer_holiday_style === 'new_year') ? '✦' : '❄';
        $flake_specs = [
            ['left' => 4,  'dur' => 9.5,  'delay' => 0.0, 'size' => 13, 'op' => 0.45, 'sway' => 16],
            ['left' => 11, 'dur' => 12.0, 'delay' => 2.2, 'size' => 10, 'op' => 0.35, 'sway' => -14],
            ['left' => 18, 'dur' => 10.2, 'delay' => 4.1, 'size' => 15, 'op' => 0.42, 'sway' => 18],
            ['left' => 26, 'dur' => 13.5, 'delay' => 1.3, 'size' => 11, 'op' => 0.32, 'sway' => -12],
            ['left' => 34, 'dur' => 9.8,  'delay' => 3.4, 'size' => 14, 'op' => 0.46, 'sway' => 15],
            ['left' => 43, 'dur' => 11.4, 'delay' => 0.8, 'size' => 10, 'op' => 0.36, 'sway' => -18],
            ['left' => 52, 'dur' => 10.8, 'delay' => 5.0, 'size' => 16, 'op' => 0.40, 'sway' => 14],
            ['left' => 60, 'dur' => 12.8, 'delay' => 2.7, 'size' => 12, 'op' => 0.38, 'sway' => -15],
            ['left' => 68, 'dur' => 9.2,  'delay' => 1.9, 'size' => 14, 'op' => 0.48, 'sway' => 12],
            ['left' => 76, 'dur' => 11.6, 'delay' => 4.6, 'size' => 11, 'op' => 0.34, 'sway' => -16],
            ['left' => 83, 'dur' => 10.4, 'delay' => 0.4, 'size' => 15, 'op' => 0.44, 'sway' => 14],
            ['left' => 90, 'dur' => 12.4, 'delay' => 3.1, 'size' => 12, 'op' => 0.38, 'sway' => -12],
            ['left' => 96, 'dur' => 9.6,  'delay' => 5.5, 'size' => 13, 'op' => 0.42, 'sway' => 10],
        ];
        foreach ($flake_specs as $fs):
      ?>
      <span class="footer-flake" style="left:<?= $fs['left'] ?>%; --flake-dur:<?= $fs['dur'] ?>s; --flake-delay:-<?= $fs['delay'] ?>s; --flake-size:<?= $fs['size'] ?>px; --flake-op:<?= $fs['op'] ?>; --flake-sway:<?= $fs['sway'] ?>px;"><?= $flake_glyph ?></span>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>
    <div class="container">
      <div class="row g-4">
        <div class="col-lg-4">
          <div class="footer-brand"><?= zora_render_logo('uploads/logo.png', 'ZORA', 'height: 40px; width: auto; object-fit: contain;', 'notranslate', '', 'md') ?></div>
          <p class="footer-desc"><?= __('footer_desc') ?></p>
          <div class="social-links mt-3">
            <a href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw" target="_blank" class="social-btn instagram text-decoration-none"><i class="fab fa-instagram"></i></a>
            <a href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV" target="_blank" class="social-btn tiktok text-decoration-none"><i class="fab fa-tiktok"></i></a>
          </div>
        </div>
        <div class="col-6 col-lg-2">
          <div class="footer-heading"><?= __('shop_heading') ?></div>
          <a href="shop.php" class="footer-link"><?= __('all_products') ?></a>
          <a href="shop.php?sort=newest" class="footer-link"><?= __('new_arrivals') ?></a>
        </div>
        <div class="col-6 col-lg-2">
          <div class="footer-heading"><?= __('support_heading') ?></div>
          <a href="how_to_order.php" class="footer-link"><?= __('how_to_order') ?></a>
          <a href="order_track.php" class="footer-link"><?= __('order_tracking') ?></a>
        </div>
        <div class="col-6 col-lg-2">
          <div class="footer-heading"><?= __('company_heading') ?></div>
          <a href="about.php" class="footer-link"><?= __('about_us') ?></a>
          <a href="contact.php" class="footer-link"><?= __('contact_us') ?></a>
        </div>
        <div class="col-6 col-lg-2">
          <div class="footer-heading"><?= __('legal_heading') ?></div>
          <a href="returns.php" class="footer-link"><?= __('returns_policy') ?></a>
          <a href="privacy.php" class="footer-link"><?= __('privacy_policy') ?></a>
          <a href="terms.php" class="footer-link"><?= __('terms_of_service') ?></a>
        </div>
      </div>
      <?php if ($footer_holiday_on): ?>
      <div class="footer-holiday-banner">
        <span class="footer-holiday-badge"><i class="fas fa-snowflake"></i> <?= htmlspecialchars($footer_holiday_label) ?></span>
      </div>
      <?php endif; ?>
      <div class="footer-bottom">
        <span class="footer-copy">© 2026 Zora Shop Rwanda. All rights reserved.</span>
      </div>
    </div>
  </footer>

  <!-- ===== MOBILE BOTTOM NAV (PWA STYLE) ===== -->
  <?php $current_page = basename($_SERVER['PHP_SELF']); ?>
  <nav class="mobile-bottom-nav">
      <a href="./" class="mobile-nav-item <?= $current_page == 'index.php' ? 'active' : '' ?>">
          <i class="fas fa-home"></i>
          <span><?= __('home') ?></span>
      </a>
      <a href="shop.php" class="mobile-nav-item <?= $current_page == 'shop.php' ? 'active' : '' ?>">
          <i class="fas fa-search"></i>
          <span><?= __('shop') ?></span>
      </a>
      <a href="favorites.php" class="mobile-nav-item <?= $current_page == 'favorites.php' ? 'active' : '' ?>" style="position:relative">
          <i class="fas fa-heart"></i>
          <span><?= __('favs') ?></span>
          <span class="cart-badge" style="top: -5px; right: 15px;" id="mobileWishlistCount"><?= $wishlist_count ?></span>
      </a>
      <a href="cart_view.php" class="mobile-nav-item <?= $current_page == 'cart_view.php' ? 'active' : '' ?>" style="position:relative">
          <i class="fas fa-shopping-bag"></i>
          <span><?= __('cart') ?></span>
          <span class="cart-badge" style="top: -5px; right: 15px;" id="mobileCartCount"><?= $cart_count ?></span>
      </a>
        <?php if(isset($_SESSION['user_id'])): ?>
            <?php
                $user_role = strtolower(trim($_SESSION['role'] ?? 'user'));
                if (in_array($user_role, ['admin', 'store_manager'])) {
                    $mobile_url = 'admin/index.php';
                    $mobile_label = 'Admin';
                    $mobile_icon = 'fas fa-shield-alt text-primary';
                } elseif ($user_role === 'rider') {
                    $mobile_url = 'admin/rider_dashboard.php';
                    $mobile_label = 'Rider';
                    $mobile_icon = 'fas fa-motorcycle text-success';
                } else {
                    $mobile_url = 'user_panel.php';
                    $mobile_label = __('profile');
                    $mobile_icon = 'fas fa-user';
                }
            ?>
            <a href="<?= $mobile_url ?>" class="mobile-nav-item <?= ($current_page == 'user_panel.php' || (in_array($user_role, ['admin', 'store_manager']) && strpos($_SERVER['REQUEST_URI'], '/admin/') !== false)) ? 'active' : '' ?>">
                <?php if(!empty($user_profile_pic)): ?>
                    <img src="uploads/<?= htmlspecialchars($user_profile_pic) ?>" style="width: 20px; height: 20px; border-radius: 50%; object-fit: cover; margin-bottom: 2px; border: 1px solid var(--border);">
                <?php else: ?>
                    <i class="<?= $mobile_icon ?>"></i>
                <?php endif; ?>
                <span><?= $mobile_label ?></span>
            </a>
        <?php else: ?>
          <a href="javascript:void(0)" onclick="openAuthModal()" class="mobile-nav-item">
              <i class="fas fa-user"></i>
              <span><?= __('login') ?></span>
          </a>
      <?php endif; ?>
  </nav>


  <!-- ===== CART SIDEBAR REMOVED ===== -->

  <!-- AUTH MODAL -->
  <div class="modal-overlay" id="authModal">
    <div class="modal-box">
      <button onclick="closeAuthModal()" style="position:absolute;top:1rem;right:1rem;background:none;border:none;color:var(--text3);font-size:1.1rem;cursor:pointer"><i class="fas fa-times"></i></button>
      <div class="modal-title" id="authModalTitle" 
           data-login-title="<?= __('welcome_back') ?>" 
           data-register-title="<?= __('create_account') ?>" 
           data-forgot-title="<?= __('forgot_password_title', 'Forgot Password') ?>">
        <?= __('welcome_back') ?>
      </div>
      <p class="text-sm text-muted-custom mb-3" id="authModalDesc" 
         data-login-desc="<?= __('sign_in_desc') ?>" 
         data-register-desc="<?= __('create_account_desc', 'Join us today for exclusive offers and faster checkout.') ?>" 
         data-forgot-desc="<?= __('forgot_password_desc', 'Enter your email address and we will send you a link to reset your password.') ?>">
        <?= __('sign_in_desc') ?>
      </p>
      
      <div id="authAlert" class="alert d-none mb-3" style="font-size: 0.85rem; padding: 12px; border-radius: 8px;"></div>
      
      <div class="modal-tabs" id="modalTabButtons">
        <button class="modal-tab-btn active" id="tabBtnLogin" onclick="openLoginTab()"><?= __('login') ?></button>
        <button class="modal-tab-btn" id="tabBtnRegister" onclick="switchModalTab('registerPanel', this)"><?= __('register') ?></button>
        <button class="modal-tab-btn" id="tabBtnForgot" onclick="switchModalTab('forgotPanel', this)" style="display:none;"><?= __('forgot_password_title', 'Forgot Password') ?></button>
      </div>
      
      <div class="modal-tab-panel active" id="loginPanel">
        <form id="loginForm" onsubmit="handleAuth(event, 'login')">
            <input type="hidden" name="action" value="login">
            <label class="form-label-custom"><?= __('email_address') ?></label>
            <input class="form-input mb-3" type="email" name="email" placeholder="name@zora-shopping.com" required>
            <div class="d-flex justify-content-between align-items-center">
                <label class="form-label-custom mb-0"><?= __('password') ?></label>
                <a href="javascript:void(0)" onclick="openForgotTab()" style="font-size: 0.8rem; color: var(--accent); text-decoration: none;">Forgot password?</a>
            </div>
            <input class="form-input" type="password" name="password" placeholder="••••••••" required>
            <button type="submit" class="btn-primary-full mt-3"><?= __('login') ?></button>
        </form>
      </div>
      
      <div class="modal-tab-panel" id="registerPanel">
        <form id="registerForm" onsubmit="handleAuth(event, 'register')">
            <input type="hidden" name="action" value="register">
            <div class="row g-2">
              <div class="col-6"><label class="form-label-custom"><?= __('first_name') ?></label><input class="form-input" name="first_name" type="text" placeholder="<?= __('first_name') ?>" required></div>
              <div class="col-6"><label class="form-label-custom"><?= __('last_name') ?></label><input class="form-input" name="last_name" type="text" placeholder="<?= __('last_name') ?>" required></div>
            </div>
            <label class="form-label-custom mt-3"><?= __('email_address') ?></label>
            <input class="form-input mb-3" type="email" name="email" placeholder="name@zora-shopping.com" required>
            
            <label class="form-label-custom"><?= __('password') ?></label>
            <input class="form-input mb-2" type="password" name="password" placeholder="8+ chars, uppercase, number, symbol" required>
            
            <label class="form-label-custom"><?= __('confirm_password') ?></label>
            <input class="form-input" type="password" name="confirm_password" placeholder="<?= __('confirm_password') ?>" required>
            <button type="submit" class="btn-primary-full mt-3"><?= __('create_account') ?></button>
        </form>
      </div>

      <div class="modal-tab-panel" id="forgotPanel">
        <form id="forgotForm" onsubmit="handleAuth(event, 'forgot_password')">
            <input type="hidden" name="action" value="forgot_password">
            <p class="text-sm text-muted-custom mb-3"><?= __('forgot_password_desc', 'Enter your email address and we will send you a link to reset your password.') ?></p>
            <label class="form-label-custom"><?= __('email_address') ?></label>
            <input class="form-input mb-3" type="email" name="email" placeholder="name@zora-shopping.com" required>
            <button type="submit" class="btn-primary-full mt-2"><?= __('send_reset_link', 'Send Reset Link') ?></button>
            <div class="text-center mt-3">
                <a href="javascript:void(0)" onclick="openLoginTab()" style="font-size: 0.82rem; color: var(--accent); text-decoration: none; font-weight: 600;">
                    <i class="fas fa-arrow-left me-1"></i> <?= __('back_to_login', 'Back to Login') ?>
                </a>
            </div>
        </form>
      </div>
    </div>
  </div>

  <!-- ===== FLOATING CHAT POPUP ===== -->
  <div class="chat-popup-widget" id="chatPopupWidget">
    <div class="chat-popup-header">
      <div class="chat-popup-title">
        <div class="chat-icon-bg">
          <i class="fas fa-comment-dots"></i>
        </div>
        <div>
          <div class="chat-popup-title-text"><?= __('zora_support') ?></div>
          <div class="chat-popup-status-text"><span class="chat-popup-status-dot"></span> <?= __('online_replies_instantly') ?></div>
        </div>
      </div>
      <button class="chat-close-btn" onclick="toggleChatPopup()">
        <i class="fas fa-times"></i>
      </button>
    </div>
    <div class="chat-popup-body">
      <div class="chat-bubble">
        <?= __('welcome_help_today') ?>
      </div>
      <div class="chat-links">
        <a href="shop.php" class="chat-link-btn">
          <span><?= __('browse_products_chat') ?></span> <i class="fas fa-external-link-alt"></i>
        </a>
        <a href="order_track.php" class="chat-link-btn">
          <span><?= __('track_order_chat') ?></span> <i class="fas fa-external-link-alt"></i>
        </a>
        <?php
        $wa_phone = get_setting('support_phone', '0785242513');
        $wa_clean = preg_replace('/[^0-9]/', '', $wa_phone);
        if (substr($wa_clean, 0, 3) !== '250' && substr($wa_clean, 0, 1) === '0') {
            $wa_clean = '250' . substr($wa_clean, 1);
        }
        ?>
        <a href="https://wa.me/<?= $wa_clean ?>" class="chat-link-btn" target="_blank">
          <span><?= __('whatsapp_us_chat') ?></span>
        </a>
        <a href="how_to_order.php" class="chat-link-btn">
          <span><?= __('how_to_order_chat') ?></span>
        </a>
        <a href="delivery_info.php" class="chat-link-btn">
          <span><?= __('delivery_info_chat') ?></span>
        </a>
      </div>
    </div>
  </div>

  <button class="floating-chat-btn" onclick="toggleChatPopup()">
    <i class="fas fa-comment-dots"></i> 
    <div class="help-text-wrapper">
      <span class="help-text"><?= __('customer_support') ?></span>
    </div>
  </button>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/js/bootstrap.bundle.min.js"></script>
  <script src="assets/validation.js?v=<?= time() ?>"></script>
  <script src="assets/script.js?v=<?= time() ?>"></script>
  <script src="https://unpkg.com/aos@2.3.1/dist/aos.js"></script>
  <script>
    // Framer-motion style staggered animations for all content
    document.querySelectorAll('.product-card, .hero-mini-card, .admin-card').forEach((el, index) => {
        if (!el.hasAttribute('data-aos')) {
            el.setAttribute('data-aos', 'fade-up');
            el.setAttribute('data-aos-delay', (index % 5) * 75); // Stagger effect
        }
    });
    
    document.querySelectorAll('.section-title, .section-eyebrow, .cat-card, .footer-heading, .footer-link').forEach((el, index) => {
        if (!el.hasAttribute('data-aos')) {
            el.setAttribute('data-aos', 'fade-up');
            el.setAttribute('data-aos-delay', (index % 3) * 50);
        }
    });

    AOS.init({
      once: true,
      duration: 800,
      offset: 40,
      easing: 'ease-out-back' // Spring-like bouncy effect similar to Framer Motion
    });
    
    function toggleChatPopup() {
      document.getElementById('chatPopupWidget').classList.toggle('open');
    }
    
    function closeChatPopup() {
      document.getElementById('chatPopupWidget').classList.remove('open');
    }
  </script>
<script>
function toggleDarkMode() {
    const html = document.documentElement;
    const isDark = html.getAttribute('data-theme') === 'dark';
    const newTheme = isDark ? 'light' : 'dark';
    
    html.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // Update icons
    const icons = document.querySelectorAll('.darkModeIcon');
    icons.forEach(icon => {
        icon.className = newTheme === 'dark' ? 'fas fa-sun darkModeIcon' : 'fas fa-moon darkModeIcon';
    });
}

// Set initial icon state
document.addEventListener('DOMContentLoaded', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const icons = document.querySelectorAll('.darkModeIcon');
    icons.forEach(icon => {
        icon.className = isDark ? 'fas fa-sun darkModeIcon' : 'fas fa-moon darkModeIcon';
    });
});
</script>
<script>
// Live Kigali server-synced discount expiration watcher across storefront pages
(function() {
    const serverInitMs = <?= time() * 1000 ?>;
    const clientInitMs = Date.now();
    let dbSyncTriggered = false;

    function getServerNowMs() {
        return serverInitMs + (Date.now() - clientInitMs);
    }

    function refreshNotificationChrome() {
        const menu = document.getElementById('notificationDropdownMenu');
        const btn = document.getElementById('notificationDropdown');
        if (menu) {
            const remainingMenuItems = menu.querySelectorAll('.zora-notif-item');
            if (remainingMenuItems.length === 0) {
                const viewAll = document.getElementById('notificationDropdownViewAll');
                if (viewAll) viewAll.remove();
                if (!document.getElementById('notificationEmptyPlaceholder')) {
                    const li = document.createElement('li');
                    li.id = 'notificationEmptyPlaceholder';
                    li.innerHTML = '<div class="dropdown-item text-muted text-center py-3" style="font-size: 0.85rem;">No notifications yet.</div>';
                    menu.appendChild(li);
                }
            }
            const unreadCount = menu.querySelectorAll('.zora-notif-item[data-notif-unread="1"]').length;
            if (btn) {
                const badge = btn.querySelector('.cart-badge');
                const bell = btn.querySelector('i.fa-bell');
                if (unreadCount <= 0) {
                    if (badge) badge.remove();
                    if (bell) bell.classList.remove('bell-pop', 'text-danger');
                } else if (badge) {
                    badge.textContent = unreadCount;
                }
            }
            const toastEl = document.getElementById('newProductToast');
            if (toastEl) {
                if (unreadCount <= 0) {
                    toastEl.remove();
                } else {
                    const body = toastEl.querySelector('.toast-body');
                    if (body) {
                        body.innerHTML = '<i class="fas fa-bell me-2"></i> You have ' + unreadCount + ' unread notification(s)! Click the bell icon to view them.';
                    }
                }
            }
        }

        const panelCard = document.getElementById('userNotificationsCard');
        if (panelCard && panelCard.querySelectorAll('.zora-notif-item').length === 0) {
            panelCard.outerHTML = '<div class="text-center py-5 admin-card"><i class="fas fa-bell-slash text-muted mb-3" style="font-size:4rem; opacity: 0.3;"></i><h5 class="fw-bold">Notifications</h5><p class="text-muted-custom mb-0">No notifications yet.</p></div>';
        }
    }

    window.zoraCleanupExpiredNotifications = function(productCode) {
        if (!productCode) return;
        let removed = false;
        document.querySelectorAll('.zora-notif-item').forEach(function(item) {
            const link = item.getAttribute('data-notif-link') || '';
            if (link.indexOf(productCode) !== -1 && (item.textContent || '').indexOf('Special Offer:') !== -1) {
                item.remove();
                removed = true;
            }
        });
        if (removed) refreshNotificationChrome();
    };

    function checkExpiredDiscountsOnPage() {
        const priceEls = document.querySelectorAll('[data-discount-expiry-ms]');
        const bannerEls = document.querySelectorAll('[data-discount-banner-expiry-ms]');
        const notifEls = document.querySelectorAll('[data-notif-expiry-ms]');
        const hatEls = document.querySelectorAll('[data-christmas-hat-expiry-ms]');
        const holidayHeaderEls = document.querySelectorAll('[data-holiday-header-expiry-ms]');
        const holidayHeroEls = document.querySelectorAll('[data-holiday-hero-expiry-ms]');
        const holidayFooterEls = document.querySelectorAll('[data-holiday-footer-expiry-ms]');
        if (!priceEls.length && !bannerEls.length && !notifEls.length && !hatEls.length && !holidayHeaderEls.length && !holidayHeroEls.length && !holidayFooterEls.length) return false;

        const nowMs = getServerNowMs();
        let anyExpired = false;
        let notifExpired = false;
        let cartNeedsReload = false;

        priceEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-discount-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                const regularHtml = el.getAttribute('data-regular-price-html');
                if (regularHtml !== null) {
                    el.innerHTML = regularHtml;
                }
                el.removeAttribute('data-discount-expiry-ms');
                if (el.classList.contains('cart-discount-price-cell')) {
                    cartNeedsReload = true;
                }
                anyExpired = true;
            }
        });

        bannerEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-discount-banner-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.remove();
                anyExpired = true;
                if (typeof window.syncTopOfferSlides === 'function') {
                    window.syncTopOfferSlides();
                }
                if (typeof window.syncFixedHeaderOffset === 'function') {
                    window.syncFixedHeaderOffset();
                }
            }
        });

        notifEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-notif-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.remove();
                notifExpired = true;
                anyExpired = true;
            }
        });

        hatEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-christmas-hat-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                if (el.tagName === 'LINK' && el.hasAttribute('data-normal-href')) {
                    el.setAttribute('href', el.getAttribute('data-normal-href'));
                    el.removeAttribute('data-christmas-hat-expiry-ms');
                } else {
                    el.remove();
                }
                anyExpired = true;
            }
        });

        holidayHeaderEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-holiday-header-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.classList.remove('navbar-holiday', 'navbar-holiday-christmas', 'navbar-holiday-winter', 'navbar-holiday-new_year');
                el.removeAttribute('data-holiday-header-expiry-ms');
                anyExpired = true;
            }
        });

        holidayHeroEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-holiday-hero-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.classList.remove('hero-holiday', 'hero-holiday-christmas', 'hero-holiday-winter', 'hero-holiday-new_year');
                el.removeAttribute('data-holiday-hero-expiry-ms');
                el.querySelectorAll('.hero-holiday-lights, .hero-holiday-fx').forEach(function(node) {
                    node.remove();
                });
                anyExpired = true;
            }
        });

        holidayFooterEls.forEach(function(el) {
            const expMs = parseInt(el.getAttribute('data-holiday-footer-expiry-ms'), 10);
            if (!isNaN(expMs) && nowMs >= expMs) {
                el.classList.remove('footer-holiday', 'footer-holiday-christmas', 'footer-holiday-winter', 'footer-holiday-new_year');
                el.removeAttribute('data-holiday-footer-expiry-ms');
                el.querySelectorAll('.footer-holiday-banner, .footer-holiday-badge, .footer-holiday-lights, .footer-holiday-fx').forEach(function(node) {
                    node.remove();
                });
                anyExpired = true;
            }
        });

        if (notifExpired) {
            refreshNotificationChrome();
        }

        if (anyExpired && !dbSyncTriggered) {
            dbSyncTriggered = true;
            fetch('api_products.php?offset=0&limit=1', { cache: 'no-store' })
                .finally(function() {
                    if (cartNeedsReload) {
                        window.location.reload();
                    }
                });
        }
        return true;
    }

    document.addEventListener('DOMContentLoaded', function() {
        if (checkExpiredDiscountsOnPage()) {
            setInterval(checkExpiredDiscountsOnPage, 1000);
        }
    });
})();
</script>
<script>
// Password visibility eye toggle for all password fields
(function() {
    function attachPasswordToggle(input) {
        if (!input || input.dataset.pwToggleReady === '1') return;
        if (input.closest('.password-field-wrap') || input.closest('.input-group')) return;
        input.dataset.pwToggleReady = '1';

        const wrap = document.createElement('div');
        wrap.className = 'password-field-wrap';
        Array.from(input.classList).forEach(function(cls) {
            if (/^(m|mb|mt|my)-[0-5]$/.test(cls)) {
                wrap.classList.add(cls);
                input.classList.remove(cls);
            }
        });

        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'password-toggle-btn';
        btn.setAttribute('aria-label', 'Show password');
        btn.setAttribute('aria-pressed', 'false');
        btn.title = 'Show password';
        btn.innerHTML = '<i class="fas fa-eye" aria-hidden="true"></i>';

        btn.addEventListener('click', function() {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.setAttribute('aria-pressed', show ? 'true' : 'false');
            btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            btn.title = show ? 'Hide password' : 'Show password';
            btn.innerHTML = show
                ? '<i class="fas fa-eye-slash" aria-hidden="true"></i>'
                : '<i class="fas fa-eye" aria-hidden="true"></i>';
            input.focus({ preventScroll: true });
        });

        wrap.appendChild(btn);
    }

    function initPasswordToggles() {
        document.querySelectorAll('input[type="password"]').forEach(attachPasswordToggle);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPasswordToggles);
    } else {
        initPasswordToggles();
    }
})();
</script>
</body>
</html>
