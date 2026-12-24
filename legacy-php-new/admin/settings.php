<?php
require_once 'includes/header.php';

$query = mysqli_query($conn, "SELECT * FROM settings");
$settings = [];
if ($query) {
    while($row = mysqli_fetch_assoc($query)) {
        $settings[$row['setting_key']] = $row['setting_value'];
    }
}

if (!function_exists('get_setting')) {
function get_setting($key, $default = '') {
    global $settings;
    return htmlspecialchars($settings[$key] ?? $default);
}
}

if (!function_exists('get_setting_raw')) {
function get_setting_raw($key, $default = '') {
    global $settings;
    return $settings[$key] ?? $default;
}
}
?>

<style>
.settings-header-banner {
    background: linear-gradient(135deg, rgba(37, 99, 235, 0.1) 0%, rgba(245, 158, 11, 0.1) 100%);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.5rem 2rem;
    margin-bottom: 2rem;
}
.settings-nav-pills .nav-link {
    border-radius: 12px;
    padding: 0.75rem 1.25rem;
    color: var(--text2);
    background: var(--bg3);
    border: 1px solid var(--border);
    font-weight: 600;
    font-size: 0.9rem;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.settings-nav-pills .nav-link:hover {
    color: var(--text);
    background: var(--card);
    transform: translateY(-1px);
}
.settings-nav-pills .nav-link.active {
    background: var(--primary) !important;
    color: #fff !important;
    border-color: var(--primary) !important;
    box-shadow: 0 4px 14px rgba(37, 99, 235, 0.3);
}
.settings-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 2rem;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
}
.settings-section-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--text);
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.5rem;
}
.settings-section-subtitle {
    font-size: 0.85rem;
    color: var(--text3);
    margin-bottom: 1.5rem;
}
.form-floating-custom {
    position: relative;
}
.form-floating-custom label {
    font-weight: 600;
    font-size: 0.82rem;
    color: var(--text2);
    margin-bottom: 0.4rem;
    display: block;
}
.badge-preview-card {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1.25rem;
    transition: all 0.2s ease;
}
.badge-preview-card:hover {
    border-color: var(--accent);
    box-shadow: 0 4px 12px rgba(0,0,0,0.06);
}
.badge-preview-icon-box {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: rgba(37, 99, 235, 0.12);
    color: #2563eb;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.2rem;
    flex-shrink: 0;
}
[data-theme="dark"] .badge-preview-icon-box {
    background: rgba(59, 130, 246, 0.2);
    color: #60a5fa;
}
.sticky-save-bar {
    position: sticky;
    bottom: 1rem;
    z-index: 100;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 1rem 1.5rem;
    box-shadow: 0 8px 30px rgba(0,0,0,0.15);
    display: flex;
    align-items: center;
    justify-content: space-between;
}
</style>

<div class="d-flex justify-content-end align-items-center mb-2">
    <a href="../" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3 text-decoration-none">
        <i class="fas fa-external-link-alt me-1"></i> View Live Store
    </a>
</div>

<?php if (isset($_GET['msg'])): ?>
    <div class="alert alert-success alert-dismissible fade show rounded-4 border-0 shadow-sm d-flex align-items-center gap-2 mb-4" role="alert">
        <i class="fas fa-check-circle text-success fs-5"></i>
        <div><?= htmlspecialchars($_GET['msg']) ?></div>
        <button type="button" class="btn-close ms-auto" data-bs-dismiss="alert"></button>
    </div>
<?php endif; ?>

<form action="actions.php" method="POST" id="settingsForm">
    <input type="hidden" name="action" value="update_settings">

    <!-- Navigation Pills -->
    <ul class="nav settings-nav-pills mb-4 gap-2 flex-wrap" id="settingsTabs" role="tablist">
        <li class="nav-item" role="presentation">
            <button class="nav-link active" id="store-tab" data-bs-toggle="pill" data-bs-target="#tab-store" type="button" role="tab">
                <i class="fas fa-store"></i> Store Profile
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="badges-tab" data-bs-toggle="pill" data-bs-target="#tab-badges" type="button" role="tab">
                <i class="fas fa-shield-alt"></i> Trust Badges
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="operations-tab" data-bs-toggle="pill" data-bs-target="#tab-operations" type="button" role="tab">
                <i class="fas fa-toggle-on"></i> Order Operations
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="about-tab" data-bs-toggle="pill" data-bs-target="#tab-about" type="button" role="tab">
                <i class="fas fa-info-circle"></i> About Page
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="contact-tab" data-bs-toggle="pill" data-bs-target="#tab-contact" type="button" role="tab">
                <i class="fas fa-envelope"></i> Contact Page
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="terms-tab" data-bs-toggle="pill" data-bs-target="#tab-terms" type="button" role="tab">
                <i class="fas fa-file-contract"></i> Terms & Conditions
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="howto-tab" data-bs-toggle="pill" data-bs-target="#tab-howto" type="button" role="tab">
                <i class="fas fa-shopping-bag"></i> How to Order
            </button>
        </li>
        <li class="nav-item" role="presentation">
            <button class="nav-link" id="returns-tab" data-bs-toggle="pill" data-bs-target="#tab-returns" type="button" role="tab">
                <i class="fas fa-undo-alt"></i> Return Policy
            </button>
        </li>
    </ul>

    <!-- Tab Contents -->
    <div class="tab-content" id="settingsTabsContent">
        
        <!-- 1. Store Profile Tab -->
        <div class="tab-pane fade show active" id="tab-store" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="settings-section-title">
                    <i class="fas fa-store text-primary"></i> General Store Information
                </div>
                <div class="settings-section-subtitle">
                    Basic contact details and operating hours shown in the header, footer, and checkout pages.
                </div>
                <div class="row g-4 mb-4">
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fas fa-tag me-1 text-muted"></i> Store Public Name</label>
                        <input type="text" name="settings[store_name]" class="form-control" value="<?= get_setting('store_name', 'ZORA') ?>" placeholder="e.g. Zora Shop Rwanda" required>
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fas fa-envelope me-1 text-muted"></i> Customer Support Email</label>
                        <input type="email" name="settings[contact_email]" class="form-control" value="<?= get_setting('contact_email', 'support@zora.rw') ?>" placeholder="e.g. support@zora.rw" required>
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fas fa-phone me-1 text-muted"></i> Support Phone Number</label>
                        <input type="text" name="settings[support_phone]" class="form-control" value="<?= get_setting('support_phone', '+250 785 242 513') ?>" placeholder="e.g. +250 785 242 513">
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fas fa-clock me-1 text-muted"></i> Working Hours</label>
                        <input type="text" name="settings[support_working_hours]" class="form-control" value="<?= get_setting('support_working_hours', 'Mon - Sat: 8:00 AM - 8:00 PM') ?>" placeholder="e.g. Mon - Sat: 8:00 AM - 8:00 PM">
                    </div>
                    <div class="col-12 form-floating-custom">
                        <label><i class="fas fa-map-marker-alt me-1 text-muted"></i> Physical Store Address / Headquarters</label>
                        <textarea name="settings[store_address]" class="form-control" rows="3" placeholder="Enter physical location..."><?= get_setting('store_address', "KN 4 Ave, Kigali, Rwanda\nKigali City Tower, 5th Floor") ?></textarea>
                    </div>
                </div>

                <hr style="border-color: var(--border); margin: 2rem 0;">

                <div class="settings-section-title">
                    <i class="fas fa-share-alt text-primary"></i> Official Social Media Channels
                </div>
                <div class="settings-section-subtitle">
                    Direct links to your verified social media accounts, linked across footer and contacts.
                </div>
                <div class="row g-4">
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fab fa-instagram text-danger me-1"></i> Instagram Profile URL</label>
                        <div class="input-group">
                            <span class="input-group-text bg-light border"><i class="fab fa-instagram text-danger"></i></span>
                            <input type="url" name="settings[social_instagram]" class="form-control" value="<?= get_setting('social_instagram', 'https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw') ?>" placeholder="https://instagram.com/yourhandle">
                        </div>
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fab fa-tiktok text-dark me-1"></i> TikTok Profile URL</label>
                        <div class="input-group">
                            <span class="input-group-text bg-light border"><i class="fab fa-tiktok text-dark"></i></span>
                            <input type="url" name="settings[social_tiktok]" class="form-control" value="<?= get_setting('social_tiktok', 'https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV') ?>" placeholder="https://tiktok.com/@yourhandle">
                        </div>
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fab fa-facebook text-primary me-1"></i> Facebook Page URL</label>
                        <div class="input-group">
                            <span class="input-group-text bg-light border"><i class="fab fa-facebook text-primary"></i></span>
                            <input type="url" name="settings[social_facebook]" class="form-control" value="<?= get_setting('social_facebook', '') ?>" placeholder="https://facebook.com/yourpage">
                        </div>
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label><i class="fab fa-twitter text-info me-1"></i> Twitter / X Profile URL</label>
                        <div class="input-group">
                            <span class="input-group-text bg-light border"><i class="fab fa-twitter text-info"></i></span>
                            <input type="url" name="settings[social_twitter]" class="form-control" value="<?= get_setting('social_twitter', '') ?>" placeholder="https://x.com/yourhandle">
                        </div>
                    </div>
                </div>

                <hr style="border-color: var(--border); margin: 2rem 0;">

                <div class="settings-section-title">
                    <i class="fas fa-bullhorn text-primary"></i> Top Offer Bar &amp; Festive Holiday Theme
                </div>
                <div class="settings-section-subtitle">
                    Advertise discounted products above the navbar, toggle the Christmas hat on all logos &amp; favicons, and switch the storefront header, hero banner, and footer to a festive holiday theme.
                </div>
                <div class="row g-4">
                    <div class="col-md-6 form-floating-custom">
                        <label>Top Offer Announcement Bar</label>
                        <select name="settings[promo_bar_enabled]" class="form-select">
                            <option value="1" <?= get_setting('promo_bar_enabled', '1') === '1' ? 'selected' : '' ?>>Enabled (Show above navbar)</option>
                            <option value="0" <?= get_setting('promo_bar_enabled', '1') === '0' ? 'selected' : '' ?>>Disabled (Hidden)</option>
                        </select>
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label>Offer Source Mode</label>
                        <select name="settings[promo_bar_mode]" class="form-select">
                            <option value="auto" <?= get_setting('promo_bar_mode', 'auto') === 'auto' ? 'selected' : '' ?>>Auto Advertise Active Discounts</option>
                            <option value="custom" <?= get_setting('promo_bar_mode', 'auto') === 'custom' ? 'selected' : '' ?>>Always Use Custom Offer Text</option>
                        </select>
                        <small class="text-muted d-block mt-1">Auto mode highlights discounted items automatically and falls back to custom text if none exist.</small>
                    </div>
                    <?php
                        $hat_is_on = is_christmas_hat_active();
                        $hat_val = $hat_is_on ? '1' : '0';
                        $header_hol_on = is_holiday_header_active();
                        $header_hol_val = $header_hol_on ? '1' : '0';
                        $hero_hol_on = is_holiday_hero_active();
                        $hero_hol_val = $hero_hol_on ? '1' : '0';
                        $footer_hol_on = is_holiday_footer_active();
                        $footer_hol_val = $footer_hol_on ? '1' : '0';
                        $footer_hol_style = zora_holiday_footer_style();
                        $hat_exp_raw = trim((string)get_setting_raw('logo_christmas_hat_expiry', ''));
                        $hat_exp_input = (($hat_is_on || $header_hol_on || $hero_hol_on || $footer_hol_on) && $hat_exp_raw !== '' && $hat_exp_raw !== '0000-00-00 00:00:00' && strtotime($hat_exp_raw) !== false)
                            ? date('Y-m-d\TH:i', strtotime($hat_exp_raw))
                            : '';
                        $hat_exp_ms = zora_christmas_hat_expiry_ms();
                    ?>
                    <div class="col-lg-6 col-md-6 form-floating-custom">
                        <label>Logo &amp; Favicon Christmas Hat</label>
                        <input type="hidden" name="settings[logo_christmas_hat]" id="logoChristmasHatInput" value="<?= $hat_val ?>">
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded-3" style="background: var(--bg2); border: 1px solid var(--border);">
                            <div class="btn-group btn-group-sm" role="group" aria-label="Toggle Logo Christmas Hat">
                                <button type="button" id="logoHatBtnOn" onclick="zoraSetChristmasHatState('1')" class="btn <?= $hat_is_on ? 'btn-success' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= $hat_is_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-check-circle me-1"></i> ON
                                </button>
                                <button type="button" id="logoHatBtnOff" onclick="zoraSetChristmasHatState('0')" class="btn <?= !$hat_is_on ? 'btn-danger' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= !$hat_is_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-power-off me-1"></i> OFF
                                </button>
                            </div>
                            <div class="d-flex align-items-center gap-2">
                                <span id="logoHatStatusBadge" class="badge <?= $hat_is_on ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border' ?>">
                                    <?= $hat_is_on ? 'ON' : 'OFF' ?>
                                </span>
                                <span class="position-relative d-inline-flex align-items-center ms-1 mt-1">
                                    <svg id="adminLogoHatPreview"<?= $hat_exp_ms !== null ? ' data-christmas-hat-expiry-ms="' . htmlspecialchars((string)$hat_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?> viewBox="0 0 64 54" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute; top:-9px; left:-7px; width:22px; height:19px; transform:rotate(-16deg); pointer-events:none; filter:drop-shadow(0 1px 2px rgba(0,0,0,0.22)); z-index:2; <?= $hat_is_on ? '' : 'display:none;' ?>">
                                        <path d="M12 36C14 17 28 7 45 10C52 11 57 16 58 22C50 18 43 22 41 34L12 36Z" fill="#DC2626"/>
                                        <path d="M22 14C30 9 40 9 48 12C40 12 31 15 24 22L22 14Z" fill="#EF4444" opacity="0.7"/>
                                        <circle cx="57" cy="24" r="6" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
                                        <rect x="7" y="33" width="38" height="11" rx="5.5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
                                    </svg>
                                    <img src="../uploads/logo.png" alt="Logo Preview" style="height: 26px; width: auto;">
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="col-lg-6 col-md-6 form-floating-custom">
                        <label>Holiday Header Background</label>
                        <input type="hidden" name="settings[header_holiday_enabled]" id="headerHolidayEnabledInput" value="<?= $header_hol_val ?>">
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded-3" style="background: var(--bg2); border: 1px solid var(--border);">
                            <div class="btn-group btn-group-sm" role="group" aria-label="Toggle Holiday Header Background">
                                <button type="button" id="headerHolBtnOn" onclick="zoraSetHolidayHeaderState('1')" class="btn <?= $header_hol_on ? 'btn-success' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= $header_hol_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-check-circle me-1"></i> ON
                                </button>
                                <button type="button" id="headerHolBtnOff" onclick="zoraSetHolidayHeaderState('0')" class="btn <?= !$header_hol_on ? 'btn-danger' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= !$header_hol_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-power-off me-1"></i> OFF
                                </button>
                            </div>
                            <div class="d-flex align-items-center gap-2">
                                <span id="headerHolStatusBadge" class="badge <?= $header_hol_on ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border' ?>">
                                    <?= $header_hol_on ? 'ON' : 'OFF' ?>
                                </span>
                                <span id="adminHeaderHolidayPreview"<?= ($header_hol_on && $hat_exp_ms !== null) ? ' data-holiday-footer-expiry-ms="' . htmlspecialchars((string)$hat_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?> class="d-inline-flex align-items-center justify-content-center rounded-2 px-2 py-1 fw-semibold" style="font-size: 0.72rem; border: 1px solid var(--border); min-width: 68px; color: #fff;">
                                    <i class="fas fa-snowflake me-1"></i> Header
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="col-lg-6 col-md-6 form-floating-custom">
                        <label>Holiday Hero Effects (Lights &amp; Snow)</label>
                        <input type="hidden" name="settings[hero_holiday_enabled]" id="heroHolidayEnabledInput" value="<?= $hero_hol_val ?>">
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded-3" style="background: var(--bg2); border: 1px solid var(--border);">
                            <div class="btn-group btn-group-sm" role="group" aria-label="Toggle Holiday Hero Banner">
                                <button type="button" id="heroHolBtnOn" onclick="zoraSetHolidayHeroState('1')" class="btn <?= $hero_hol_on ? 'btn-success' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= $hero_hol_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-check-circle me-1"></i> ON
                                </button>
                                <button type="button" id="heroHolBtnOff" onclick="zoraSetHolidayHeroState('0')" class="btn <?= !$hero_hol_on ? 'btn-danger' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= !$hero_hol_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-power-off me-1"></i> OFF
                                </button>
                            </div>
                            <div class="d-flex align-items-center gap-2">
                                <span id="heroHolStatusBadge" class="badge <?= $hero_hol_on ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border' ?>">
                                    <?= $hero_hol_on ? 'ON' : 'OFF' ?>
                                </span>
                                <span id="adminHeroHolidayPreview"<?= ($hero_hol_on && $hat_exp_ms !== null) ? ' data-holiday-hero-expiry-ms="' . htmlspecialchars((string)$hat_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?> class="d-inline-flex align-items-center justify-content-center rounded-2 px-2 py-1 fw-semibold" style="font-size: 0.72rem; border: 1px solid var(--border); min-width: 68px; color: #fff;">
                                    <i class="fas fa-snowflake me-1"></i> Hero
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="col-lg-6 col-md-6 form-floating-custom">
                        <label>Holiday Footer Background</label>
                        <input type="hidden" name="settings[footer_holiday_enabled]" id="footerHolidayEnabledInput" value="<?= $footer_hol_val ?>">
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded-3" style="background: var(--bg2); border: 1px solid var(--border);">
                            <div class="btn-group btn-group-sm" role="group" aria-label="Toggle Holiday Footer Background">
                                <button type="button" id="footerHolBtnOn" onclick="zoraSetHolidayFooterState('1')" class="btn <?= $footer_hol_on ? 'btn-success' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= $footer_hol_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-check-circle me-1"></i> ON
                                </button>
                                <button type="button" id="footerHolBtnOff" onclick="zoraSetHolidayFooterState('0')" class="btn <?= !$footer_hol_on ? 'btn-danger' : 'btn-outline-secondary' ?> fw-semibold px-3" aria-pressed="<?= !$footer_hol_on ? 'true' : 'false' ?>">
                                    <i class="fas fa-power-off me-1"></i> OFF
                                </button>
                            </div>
                            <div class="d-flex align-items-center gap-2">
                                <span id="footerHolStatusBadge" class="badge <?= $footer_hol_on ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border' ?>">
                                    <?= $footer_hol_on ? 'ON' : 'OFF' ?>
                                </span>
                                <span id="adminFooterHolidayPreview"<?= ($footer_hol_on && $hat_exp_ms !== null) ? ' data-holiday-footer-expiry-ms="' . htmlspecialchars((string)$hat_exp_ms, ENT_QUOTES, 'UTF-8') . '"' : '' ?> class="d-inline-flex align-items-center justify-content-center rounded-2 px-2 py-1 fw-semibold" style="font-size: 0.72rem; border: 1px solid var(--border); min-width: 68px; color: #fff;">
                                    <i class="fas fa-snowflake me-1"></i> Footer
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 form-floating-custom">
                        <label>Holiday Header, Hero &amp; Footer Theme Style</label>
                        <select name="settings[footer_holiday_style]" id="footerHolidayStyleSelect" class="form-select" onchange="zoraUpdateHolidayPreviews()">
                            <option value="christmas" <?= $footer_hol_style === 'christmas' ? 'selected' : '' ?>>Christmas (Evergreen Pine, Crimson &amp; Gold)</option>
                            <option value="winter" <?= $footer_hol_style === 'winter' ? 'selected' : '' ?>>Winter Holiday (Midnight Blue &amp; Snow)</option>
                            <option value="new_year" <?= $footer_hol_style === 'new_year' ? 'selected' : '' ?>>New Year Celebration (Royal Navy &amp; Gold)</option>
                        </select>
                        <small class="text-muted d-block mt-1">Applies the selected festive palette to Header, Hero Banner, and Footer when enabled.</small>
                    </div>

                    <div class="col-md-6 form-floating-custom">
                        <label>Festive Auto-Off Date &amp; Time (Hats, Header, Hero &amp; Footer)</label>
                        <div class="input-group">
                            <input type="datetime-local" name="settings[logo_christmas_hat_expiry]" id="logoChristmasHatExpiryInput" class="form-control" value="<?= htmlspecialchars($hat_exp_input) ?>">
                            <button type="button" class="btn btn-outline-secondary" onclick="document.getElementById('logoChristmasHatExpiryInput').value='';" title="Clear expiration date">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <small class="text-muted d-block mt-1">When reached (Africa/Kigali, now: <?= date('Y-m-d H:i') ?>), the Christmas hats, Holiday Header, Holiday Hero, and Holiday Footer automatically turn OFF.</small>
                    </div>

                    <div class="col-md-6 form-floating-custom">
                        <label>Custom Offer Text (English)</label>
                        <input type="text" name="settings[promo_bar_text]" class="form-control" value="<?= get_setting('promo_bar_text', '') ?>" placeholder="e.g. Festive Sale! Up to 30% OFF selected items this week">
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label>Custom Offer Text (Kinyarwanda)</label>
                        <input type="text" name="settings[promo_bar_text_rw]" class="form-control" value="<?= get_setting('promo_bar_text_rw', '') ?>" placeholder="e.g. Igabanyirizwa ridasanzwe kuri Noheli!">
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label>Offer Button Label</label>
                        <input type="text" name="settings[promo_bar_btn_text]" class="form-control" value="<?= get_setting('promo_bar_btn_text', 'Shop Offer') ?>" placeholder="e.g. Shop Offer">
                    </div>
                    <div class="col-md-6 form-floating-custom">
                        <label>Offer Target URL</label>
                        <input type="text" name="settings[promo_bar_link]" class="form-control" value="<?= get_setting('promo_bar_link', 'shop.php?deals=1') ?>" placeholder="shop.php?deals=1">
                    </div>
                </div>
                <script>
                window.zoraUpdateHolidayPreviews = function() {
                    const style = document.getElementById('footerHolidayStyleSelect')?.value || 'christmas';
                    const gradients = {
                        christmas: 'linear-gradient(135deg, #09261e 0%, #0f3a2e 50%, #3c1118 100%)',
                        winter: 'linear-gradient(135deg, #09172e 0%, #102a52 55%, #1d3f72 100%)',
                        new_year: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #3b2609 100%)'
                    };
                    [
                        { inputId: 'headerHolidayEnabledInput', previewId: 'adminHeaderHolidayPreview', label: 'Header' },
                        { inputId: 'heroHolidayEnabledInput', previewId: 'adminHeroHolidayPreview', label: 'Hero' },
                        { inputId: 'footerHolidayEnabledInput', previewId: 'adminFooterHolidayPreview', label: 'Footer' }
                    ].forEach(function(item) {
                        const isOn = document.getElementById(item.inputId)?.value === '1';
                        const preview = document.getElementById(item.previewId);
                        if (!preview) return;
                        if (isOn) {
                            preview.style.background = gradients[style] || gradients.christmas;
                            preview.style.color = '#fde68a';
                            preview.style.borderColor = '#eab308';
                            preview.innerHTML = '<i class="fas fa-snowflake me-1"></i> ' + item.label;
                        } else {
                            preview.style.background = 'var(--bg3)';
                            preview.style.color = 'var(--text3)';
                            preview.style.borderColor = 'var(--border)';
                            preview.textContent = 'Default';
                        }
                    });
                };
                window.zoraSetChristmasHatState = function(val, fromExpiry) {
                    const isOn = (val === '1');
                    const input = document.getElementById('logoChristmasHatInput');
                    const btnOn = document.getElementById('logoHatBtnOn');
                    const btnOff = document.getElementById('logoHatBtnOff');
                    const hat = document.getElementById('adminLogoHatPreview');
                    const badge = document.getElementById('logoHatStatusBadge');
                    const expInput = document.getElementById('logoChristmasHatExpiryInput');

                    if (input) input.value = isOn ? '1' : '0';
                    if (btnOn) {
                        btnOn.className = 'btn ' + (isOn ? 'btn-success' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
                    }
                    if (btnOff) {
                        btnOff.className = 'btn ' + (!isOn ? 'btn-danger' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOff.setAttribute('aria-pressed', !isOn ? 'true' : 'false');
                    }
                    if (hat) hat.style.display = isOn ? '' : 'none';
                    if (badge) {
                        badge.className = 'badge ' + (isOn ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border');
                        badge.textContent = isOn ? 'ON' : (fromExpiry ? 'Expired' : 'OFF');
                    }
                    if (!isOn && fromExpiry && expInput) {
                        expInput.value = '';
                    }
                };
                window.zoraSetHolidayHeaderState = function(val, fromExpiry) {
                    const isOn = (val === '1');
                    const input = document.getElementById('headerHolidayEnabledInput');
                    const btnOn = document.getElementById('headerHolBtnOn');
                    const btnOff = document.getElementById('headerHolBtnOff');
                    const badge = document.getElementById('headerHolStatusBadge');
                    const expInput = document.getElementById('logoChristmasHatExpiryInput');

                    if (input) input.value = isOn ? '1' : '0';
                    if (btnOn) {
                        btnOn.className = 'btn ' + (isOn ? 'btn-success' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
                    }
                    if (btnOff) {
                        btnOff.className = 'btn ' + (!isOn ? 'btn-danger' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOff.setAttribute('aria-pressed', !isOn ? 'true' : 'false');
                    }
                    if (badge) {
                        badge.className = 'badge ' + (isOn ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border');
                        badge.textContent = isOn ? 'ON' : (fromExpiry ? 'Expired' : 'OFF');
                    }
                    if (!isOn && fromExpiry && expInput) {
                        expInput.value = '';
                    }
                    window.zoraUpdateHolidayPreviews();
                };
                window.zoraSetHolidayHeroState = function(val, fromExpiry) {
                    const isOn = (val === '1');
                    const input = document.getElementById('heroHolidayEnabledInput');
                    const btnOn = document.getElementById('heroHolBtnOn');
                    const btnOff = document.getElementById('heroHolBtnOff');
                    const badge = document.getElementById('heroHolStatusBadge');
                    const expInput = document.getElementById('logoChristmasHatExpiryInput');

                    if (input) input.value = isOn ? '1' : '0';
                    if (btnOn) {
                        btnOn.className = 'btn ' + (isOn ? 'btn-success' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
                    }
                    if (btnOff) {
                        btnOff.className = 'btn ' + (!isOn ? 'btn-danger' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOff.setAttribute('aria-pressed', !isOn ? 'true' : 'false');
                    }
                    if (badge) {
                        badge.className = 'badge ' + (isOn ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border');
                        badge.textContent = isOn ? 'ON' : (fromExpiry ? 'Expired' : 'OFF');
                    }
                    if (!isOn && fromExpiry && expInput) {
                        expInput.value = '';
                    }
                    window.zoraUpdateHolidayPreviews();
                };
                window.zoraSetHolidayFooterState = function(val, fromExpiry) {
                    const isOn = (val === '1');
                    const input = document.getElementById('footerHolidayEnabledInput');
                    const btnOn = document.getElementById('footerHolBtnOn');
                    const btnOff = document.getElementById('footerHolBtnOff');
                    const badge = document.getElementById('footerHolStatusBadge');
                    const expInput = document.getElementById('logoChristmasHatExpiryInput');

                    if (input) input.value = isOn ? '1' : '0';
                    if (btnOn) {
                        btnOn.className = 'btn ' + (isOn ? 'btn-success' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
                    }
                    if (btnOff) {
                        btnOff.className = 'btn ' + (!isOn ? 'btn-danger' : 'btn-outline-secondary') + ' fw-semibold px-3';
                        btnOff.setAttribute('aria-pressed', !isOn ? 'true' : 'false');
                    }
                    if (badge) {
                        badge.className = 'badge ' + (isOn ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border');
                        badge.textContent = isOn ? 'ON' : (fromExpiry ? 'Expired' : 'OFF');
                    }
                    if (!isOn && fromExpiry && expInput) {
                        expInput.value = '';
                    }
                    window.zoraUpdateHolidayPreviews();
                };
                document.addEventListener('DOMContentLoaded', window.zoraUpdateHolidayPreviews);
                </script>
            </div>
        </div>

        <!-- 2. Trust Badges Tab -->
        <div class="tab-pane fade" id="tab-badges" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
                    <div>
                        <div class="settings-section-title">
                            <i class="fas fa-shield-alt text-primary"></i> Product Detail Trust & Delivery Badges
                        </div>
                        <div class="settings-section-subtitle mb-0">
                            These 4 prominent badges are rendered on every product detail page beneath the Add to Cart and Buy Now buttons.
                        </div>
                    </div>
                    <span class="badge bg-success-subtle text-success border border-success-subtle px-3 py-2 rounded-pill font-monospace" style="font-size: 0.8rem;">
                        <i class="fas fa-check-circle me-1"></i> Live on Storefront
                    </span>
                </div>

                <div class="row g-4 mt-1">
                    <!-- Badge 1 -->
                    <div class="col-md-6">
                        <div class="badge-preview-card">
                            <div class="d-flex align-items-center gap-3 mb-3">
                                <div class="badge-preview-icon-box" id="preview_badge_1_icon_box">
                                    <i class="<?= get_setting('trust_badge_1_icon', 'fas fa-truck') ?>" id="preview_badge_1_icon"></i>
                                </div>
                                <div class="flex-grow-1">
                                    <div class="fw-bold" style="color: var(--text);" id="preview_badge_1_title"><?= get_setting('trust_badge_1_title', 'Fast Delivery') ?></div>
                                    <div class="text-muted" style="font-size: 0.8rem;" id="preview_badge_1_subtitle"><?= get_setting('trust_badge_1_subtitle', '40min – 1h (Kigali)') ?></div>
                                </div>
                                <div class="d-flex flex-column align-items-end gap-1">
                                    <span class="badge bg-light text-muted border">Badge #1</span>
                                    <div class="btn-group btn-group-sm" role="group">
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2 active" id="btn_lang_en_1" onclick="switchBadgePreviewLang(1, 'en')">EN</button>
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2" id="btn_lang_rw_1" onclick="switchBadgePreviewLang(1, 'rw')">RW</button>
                                    </div>
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Title (English)</label>
                                    <input type="text" name="settings[trust_badge_1_title]" id="input_badge_1_title_en" class="form-control" value="<?= get_setting('trust_badge_1_title', 'Fast Delivery') ?>" oninput="syncBadgePreview(1)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Title (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_1_title_rw]" id="input_badge_1_title_rw" class="form-control" value="<?= get_setting('trust_badge_1_title_rw', 'Kugezwaho Vuba') ?>" placeholder="e.g. Kugezwaho Vuba" oninput="syncBadgePreview(1)">
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Subtitle (English)</label>
                                    <input type="text" name="settings[trust_badge_1_subtitle]" id="input_badge_1_subtitle_en" class="form-control" value="<?= get_setting('trust_badge_1_subtitle', '40min – 1h (Kigali)') ?>" oninput="syncBadgePreview(1)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Subtitle (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_1_subtitle_rw]" id="input_badge_1_subtitle_rw" class="form-control" value="<?= get_setting('trust_badge_1_subtitle_rw', 'Iminota 40 – 1h (Kigali)') ?>" placeholder="e.g. Iminota 40 – 1h (Kigali)" oninput="syncBadgePreview(1)">
                                </div>
                            </div>
                            <div>
                                <label class="form-label text-sm fw-bold">FontAwesome Icon Class</label>
                                <input type="text" name="settings[trust_badge_1_icon]" class="form-control font-monospace" value="<?= get_setting('trust_badge_1_icon', 'fas fa-truck') ?>" oninput="document.getElementById('preview_badge_1_icon').className=this.value">
                            </div>
                        </div>
                    </div>

                    <!-- Badge 2 -->
                    <div class="col-md-6">
                        <div class="badge-preview-card">
                            <div class="d-flex align-items-center gap-3 mb-3">
                                <div class="badge-preview-icon-box" id="preview_badge_2_icon_box">
                                    <i class="<?= get_setting('trust_badge_2_icon', 'fas fa-shield-alt') ?>" id="preview_badge_2_icon"></i>
                                </div>
                                <div class="flex-grow-1">
                                    <div class="fw-bold" style="color: var(--text);" id="preview_badge_2_title"><?= get_setting('trust_badge_2_title', 'Quality Guaranteed') ?></div>
                                    <div class="text-muted" style="font-size: 0.8rem;" id="preview_badge_2_subtitle"><?= get_setting('trust_badge_2_subtitle', '100% authentic') ?></div>
                                </div>
                                <div class="d-flex flex-column align-items-end gap-1">
                                    <span class="badge bg-light text-muted border">Badge #2</span>
                                    <div class="btn-group btn-group-sm" role="group">
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2 active" id="btn_lang_en_2" onclick="switchBadgePreviewLang(2, 'en')">EN</button>
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2" id="btn_lang_rw_2" onclick="switchBadgePreviewLang(2, 'rw')">RW</button>
                                    </div>
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Title (English)</label>
                                    <input type="text" name="settings[trust_badge_2_title]" id="input_badge_2_title_en" class="form-control" value="<?= get_setting('trust_badge_2_title', 'Quality Guaranteed') ?>" oninput="syncBadgePreview(2)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Title (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_2_title_rw]" id="input_badge_2_title_rw" class="form-control" value="<?= get_setting('trust_badge_2_title_rw', 'Ibicuruzwa Byizewe') ?>" placeholder="e.g. Ibicuruzwa Byizewe" oninput="syncBadgePreview(2)">
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Subtitle (English)</label>
                                    <input type="text" name="settings[trust_badge_2_subtitle]" id="input_badge_2_subtitle_en" class="form-control" value="<?= get_setting('trust_badge_2_subtitle', '100% authentic') ?>" oninput="syncBadgePreview(2)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Subtitle (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_2_subtitle_rw]" id="input_badge_2_subtitle_rw" class="form-control" value="<?= get_setting('trust_badge_2_subtitle_rw', '100% Umwimerere') ?>" placeholder="e.g. 100% Umwimerere" oninput="syncBadgePreview(2)">
                                </div>
                            </div>
                            <div>
                                <label class="form-label text-sm fw-bold">FontAwesome Icon Class</label>
                                <input type="text" name="settings[trust_badge_2_icon]" class="form-control font-monospace" value="<?= get_setting('trust_badge_2_icon', 'fas fa-shield-alt') ?>" oninput="document.getElementById('preview_badge_2_icon').className=this.value">
                            </div>
                        </div>
                    </div>

                    <!-- Badge 3 -->
                    <div class="col-md-6">
                        <div class="badge-preview-card">
                            <div class="d-flex align-items-center gap-3 mb-3">
                                <div class="badge-preview-icon-box" id="preview_badge_3_icon_box">
                                    <i class="<?= get_setting('trust_badge_3_icon', 'fas fa-undo') ?>" id="preview_badge_3_icon"></i>
                                </div>
                                <div class="flex-grow-1">
                                    <div class="fw-bold" style="color: var(--text);" id="preview_badge_3_title"><?= get_setting('trust_badge_3_title', '7-Day Return') ?></div>
                                    <div class="text-muted" style="font-size: 0.8rem;" id="preview_badge_3_subtitle"><?= get_setting('trust_badge_3_subtitle', 'Hassle free policy') ?></div>
                                </div>
                                <div class="d-flex flex-column align-items-end gap-1">
                                    <span class="badge bg-light text-muted border">Badge #3</span>
                                    <div class="btn-group btn-group-sm" role="group">
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2 active" id="btn_lang_en_3" onclick="switchBadgePreviewLang(3, 'en')">EN</button>
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2" id="btn_lang_rw_3" onclick="switchBadgePreviewLang(3, 'rw')">RW</button>
                                    </div>
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Title (English)</label>
                                    <input type="text" name="settings[trust_badge_3_title]" id="input_badge_3_title_en" class="form-control" value="<?= get_setting('trust_badge_3_title', '7-Day Return') ?>" oninput="syncBadgePreview(3)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Title (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_3_title_rw]" id="input_badge_3_title_rw" class="form-control" value="<?= get_setting('trust_badge_3_title_rw', 'Guhindura mu Minsi 7') ?>" placeholder="e.g. Guhindura mu Minsi 7" oninput="syncBadgePreview(3)">
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Subtitle (English)</label>
                                    <input type="text" name="settings[trust_badge_3_subtitle]" id="input_badge_3_subtitle_en" class="form-control" value="<?= get_setting('trust_badge_3_subtitle', 'Hassle free policy') ?>" oninput="syncBadgePreview(3)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Subtitle (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_3_subtitle_rw]" id="input_badge_3_subtitle_rw" class="form-control" value="<?= get_setting('trust_badge_3_subtitle_rw', 'Bikorewe ku buntu') ?>" placeholder="e.g. Bikorewe ku buntu" oninput="syncBadgePreview(3)">
                                </div>
                            </div>
                            <div>
                                <label class="form-label text-sm fw-bold">FontAwesome Icon Class</label>
                                <input type="text" name="settings[trust_badge_3_icon]" class="form-control font-monospace" value="<?= get_setting('trust_badge_3_icon', 'fas fa-undo') ?>" oninput="document.getElementById('preview_badge_3_icon').className=this.value">
                            </div>
                        </div>
                    </div>

                    <!-- Badge 4 -->
                    <div class="col-md-6">
                        <div class="badge-preview-card">
                            <div class="d-flex align-items-center gap-3 mb-3">
                                <div class="badge-preview-icon-box" id="preview_badge_4_icon_box">
                                    <i class="<?= get_setting('trust_badge_4_icon', 'fas fa-credit-card') ?>" id="preview_badge_4_icon"></i>
                                </div>
                                <div class="flex-grow-1">
                                    <div class="fw-bold" style="color: var(--text);" id="preview_badge_4_title"><?= get_setting('trust_badge_4_title', 'MoMo & Cash') ?></div>
                                    <div class="text-muted" style="font-size: 0.8rem;" id="preview_badge_4_subtitle"><?= get_setting('trust_badge_4_subtitle', 'Pay on delivery') ?></div>
                                </div>
                                <div class="d-flex flex-column align-items-end gap-1">
                                    <span class="badge bg-light text-muted border">Badge #4</span>
                                    <div class="btn-group btn-group-sm" role="group">
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2 active" id="btn_lang_en_4" onclick="switchBadgePreviewLang(4, 'en')">EN</button>
                                        <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2" id="btn_lang_rw_4" onclick="switchBadgePreviewLang(4, 'rw')">RW</button>
                                    </div>
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Title (English)</label>
                                    <input type="text" name="settings[trust_badge_4_title]" id="input_badge_4_title_en" class="form-control" value="<?= get_setting('trust_badge_4_title', 'MoMo & Cash') ?>" oninput="syncBadgePreview(4)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Title (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_4_title_rw]" id="input_badge_4_title_rw" class="form-control" value="<?= get_setting('trust_badge_4_title_rw', 'Kwishyura kuri MoMo & Cash') ?>" placeholder="e.g. Kwishyura kuri MoMo & Cash" oninput="syncBadgePreview(4)">
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold">Subtitle (English)</label>
                                    <input type="text" name="settings[trust_badge_4_subtitle]" id="input_badge_4_subtitle_en" class="form-control" value="<?= get_setting('trust_badge_4_subtitle', 'Pay on delivery') ?>" oninput="syncBadgePreview(4)">
                                </div>
                                <div class="col-sm-6">
                                    <label class="form-label text-sm fw-bold text-primary"><i class="fas fa-language me-1"></i> Subtitle (Kinyarwanda)</label>
                                    <input type="text" name="settings[trust_badge_4_subtitle_rw]" id="input_badge_4_subtitle_rw" class="form-control" value="<?= get_setting('trust_badge_4_subtitle_rw', 'Wishyura ubonye ibyo watumije') ?>" placeholder="e.g. Wishyura ubonye ibyo watumije" oninput="syncBadgePreview(4)">
                                </div>
                            </div>
                            <div>
                                <label class="form-label text-sm fw-bold">FontAwesome Icon Class</label>
                                <input type="text" name="settings[trust_badge_4_icon]" class="form-control font-monospace" value="<?= get_setting('trust_badge_4_icon', 'fas fa-credit-card') ?>" oninput="document.getElementById('preview_badge_4_icon').className=this.value">
                            </div>
                        </div>
                    </div>
                </div>
                
                <script>
                const badgePreviewLangs = { 1: 'en', 2: 'en', 3: 'en', 4: 'en' };
                function switchBadgePreviewLang(badgeNum, lang) {
                    badgePreviewLangs[badgeNum] = lang;
                    const btnEn = document.getElementById('btn_lang_en_' + badgeNum);
                    const btnRw = document.getElementById('btn_lang_rw_' + badgeNum);
                    if (lang === 'rw') {
                        if (btnRw) btnRw.classList.add('active');
                        if (btnEn) btnEn.classList.remove('active');
                    } else {
                        if (btnEn) btnEn.classList.add('active');
                        if (btnRw) btnRw.classList.remove('active');
                    }
                    syncBadgePreview(badgeNum);
                }
                function syncBadgePreview(badgeNum) {
                    const lang = badgePreviewLangs[badgeNum] || 'en';
                    const titleInp = document.getElementById('input_badge_' + badgeNum + '_title_' + lang);
                    const subInp = document.getElementById('input_badge_' + badgeNum + '_subtitle_' + lang);
                    const titlePreview = document.getElementById('preview_badge_' + badgeNum + '_title');
                    const subPreview = document.getElementById('preview_badge_' + badgeNum + '_subtitle');
                    if (titlePreview && titleInp) titlePreview.textContent = titleInp.value;
                    if (subPreview && subInp) subPreview.textContent = subInp.value;
                }
                </script>
            </div>
        </div>

        <!-- 3. Order Operations Tab -->
        <div class="tab-pane fade" id="tab-operations" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="settings-section-title">
                    <i class="fas fa-toggle-on text-primary"></i> Store Availability & Order Acceptance
                </div>
                <div class="settings-section-subtitle">
                    Quickly toggle store ordering on or off when maintenance, holiday closure, or stock checks occur.
                </div>

                <?php 
                $orderStatus = get_setting('store_order_status', 'enable');
                ?>
                <div class="row g-4">
                    <div class="col-md-6">
                        <label class="form-label fw-bold">Store Order Status</label>
                        <select name="settings[store_order_status]" class="form-select">
                            <option value="enable" <?= $orderStatus === 'enable' ? 'selected' : '' ?>>🟢 Open (Accepting Customer Orders)</option>
                            <option value="disable" <?= $orderStatus === 'disable' ? 'selected' : '' ?>>🔴 Paused / Disabled (Show Notice to Customers)</option>
                        </select>
                        <small class="text-muted d-block mt-1">When disabled, cart & checkout will be locked with your custom notice message.</small>
                    </div>

                    <div class="col-md-6">
                        <label class="form-label fw-bold">Expected Order Delay (Hours)</label>
                        <input type="number" name="settings[store_order_delay_hours]" class="form-control" value="<?= get_setting('store_order_delay_hours', '0') ?>" min="0" placeholder="e.g. 24">
                        <small class="text-muted d-block mt-1">Set delay notice for peak seasons or bad weather (0 for standard speed).</small>
                    </div>

                    <div class="col-12">
                        <label class="form-label fw-bold">Custom Order Interruption / Maintenance Message</label>
                        <textarea name="settings[store_order_message]" class="form-control" rows="3" placeholder="e.g. We are temporarily pausing orders for scheduled inventory counts. Ordering resumes shortly!"><?= get_setting('store_order_message', '') ?></textarea>
                    </div>
                </div>
            </div>
        </div>

        <!-- 4. About Us Tab -->
        <div class="tab-pane fade" id="tab-about" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <div class="settings-section-title">
                            <i class="fas fa-info-circle text-primary"></i> About Us Page Content
                        </div>
                        <div class="settings-section-subtitle mb-0">
                            Customizable header, story, and vision text rendered on <code>about.php</code>.
                        </div>
                    </div>
                    <a href="../about.php" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                        <i class="fas fa-external-link-alt me-1"></i> Preview About Page
                    </a>
                </div>

                <div class="row g-4">
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Hero Title</label>
                        <input type="text" name="settings[page_about_hero_title]" class="form-control" placeholder="About Zora Shop Rwanda" value="<?= get_setting('page_about_hero_title', '') ?>">
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Hero Subtitle / Introduction</label>
                        <textarea name="settings[page_about_hero_desc]" class="form-control" rows="3" placeholder="Enter brief hero introduction..."><?= get_setting('page_about_hero_desc', '') ?></textarea>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Our Story & Mission</label>
                        <textarea name="settings[page_about_vision]" class="form-control" rows="4" placeholder="Enter store vision and story..."><?= get_setting('page_about_vision', '') ?></textarea>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Custom Content / Additional Information (HTML Allowed)</label>
                        <textarea name="settings[page_about_content]" class="form-control font-monospace" rows="8" placeholder="Enter custom HTML or text to display on the About Us page..."><?= get_setting('page_about_content', '') ?></textarea>
                    </div>
                </div>
            </div>
        </div>

        <!-- 5. Contact Us Tab -->
        <div class="tab-pane fade" id="tab-contact" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <div class="settings-section-title">
                            <i class="fas fa-envelope text-primary"></i> Contact Us Page Content
                        </div>
                        <div class="settings-section-subtitle mb-0">
                            Customize text and notices shown on <code>contact.php</code>.
                        </div>
                    </div>
                    <a href="../contact.php" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                        <i class="fas fa-external-link-alt me-1"></i> Preview Contact Page
                    </a>
                </div>

                <div class="row g-4">
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Hero Title</label>
                        <input type="text" name="settings[page_contact_hero_title]" class="form-control" placeholder="Get in Touch with ZORA" value="<?= get_setting('page_contact_hero_title', '') ?>">
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Hero Subtitle / Description</label>
                        <textarea name="settings[page_contact_hero_desc]" class="form-control" rows="3" placeholder="We would love to hear from you..."><?= get_setting('page_contact_hero_desc', '') ?></textarea>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Additional Notice or Instructions (HTML Allowed)</label>
                        <textarea name="settings[page_contact_content]" class="form-control font-monospace" rows="6" placeholder="Custom instructions or working details for customers..."><?= get_setting('page_contact_content', '') ?></textarea>
                    </div>
                </div>
            </div>
        </div>

        <!-- 6. Terms & Conditions Tab -->
        <div class="tab-pane fade" id="tab-terms" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <div class="settings-section-title">
                            <i class="fas fa-file-contract text-primary"></i> Terms & Conditions Content
                        </div>
                        <div class="settings-section-subtitle mb-0">
                            Legal agreement and terms displayed to buyers on <code>terms.php</code>.
                        </div>
                    </div>
                    <a href="../terms.php" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                        <i class="fas fa-external-link-alt me-1"></i> Preview Terms Page
                    </a>
                </div>

                <div class="row g-4">
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Page Title</label>
                        <input type="text" name="settings[page_terms_title]" class="form-control" placeholder="Terms of Service & Purchase Agreement" value="<?= get_setting('page_terms_title', '') ?>">
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Terms & Conditions Body (HTML Supported)</label>
                        <textarea name="settings[page_terms_content]" class="form-control font-monospace" rows="14" placeholder="Enter your full Terms and Conditions content. Paragraphs (<p>), lists (<ul><li>), and headers (<h4>) are supported."><?= get_setting('page_terms_content', '') ?></textarea>
                        <small class="text-muted">Leave empty to display default comprehensive terms.</small>
                    </div>
                </div>
            </div>
        </div>

        <!-- 7. How to Order Tab -->
        <div class="tab-pane fade" id="tab-howto" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <div class="settings-section-title">
                            <i class="fas fa-shopping-bag text-primary"></i> How to Order Page Guide
                        </div>
                        <div class="settings-section-subtitle mb-0">
                            Customer guide explaining order placement and delivery process on <code>how_to_order.php</code>.
                        </div>
                    </div>
                    <a href="../how_to_order.php" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                        <i class="fas fa-external-link-alt me-1"></i> Preview Guide Page
                    </a>
                </div>

                <div class="row g-4">
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Hero Title</label>
                        <input type="text" name="settings[page_how_to_order_title]" class="form-control" placeholder="How to Order on ZORA" value="<?= get_setting('page_how_to_order_title', '') ?>">
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Hero Subtitle</label>
                        <textarea name="settings[page_how_to_order_desc]" class="form-control" rows="2" placeholder="Follow these simple steps to place an order..."><?= get_setting('page_how_to_order_desc', '') ?></textarea>
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Custom Ordering Steps & Information (HTML Supported)</label>
                        <textarea name="settings[page_how_to_order_content]" class="form-control font-monospace" rows="12" placeholder="Custom step-by-step guide. If empty, the default interactive 4-step card layout will be rendered."><?= get_setting('page_how_to_order_content', '') ?></textarea>
                        <small class="text-muted">Leave empty to render the default interactive 4-step card layout.</small>
                    </div>
                </div>
            </div>
        </div>

        <!-- 8. Return & Refund Policy Tab -->
        <div class="tab-pane fade" id="tab-returns" role="tabpanel">
            <div class="settings-card mb-4">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <div class="settings-section-title">
                            <i class="fas fa-undo-alt text-primary"></i> Return & Refund Policy
                        </div>
                        <div class="settings-section-subtitle mb-0">
                            Customer refund and return policy published on <code>returns.php</code>.
                        </div>
                    </div>
                    <a href="../returns.php" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3">
                        <i class="fas fa-external-link-alt me-1"></i> Preview Returns Page
                    </a>
                </div>

                <div class="row g-4">
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Page Title</label>
                        <input type="text" name="settings[page_returns_title]" class="form-control" placeholder="Return & Refund Policy" value="<?= get_setting('page_returns_title', '') ?>">
                    </div>
                    <div class="col-md-12">
                        <label class="form-label fw-bold">Policy Content (HTML Supported)</label>
                        <textarea name="settings[page_returns_content]" class="form-control font-monospace" rows="14" placeholder="Enter your full Return and Refund policy details..."><?= get_setting('page_returns_content', '') ?></textarea>
                        <small class="text-muted">Leave empty to display default 7-day hassle-free return policy.</small>
                    </div>
                </div>
            </div>
        </div>

    </div>

    <!-- Sticky Save Bar -->
    <div class="sticky-save-bar mt-4">
        <div class="d-flex align-items-center gap-2">
            <i class="fas fa-info-circle text-primary"></i>
            <span style="font-size: 0.9rem; color: var(--text2);">Changes apply instantly across the storefront upon saving.</span>
        </div>
        <button type="submit" class="btn btn-primary rounded-pill px-4 py-2 fw-bold shadow-sm d-flex align-items-center gap-2">
            <i class="fas fa-save"></i> Save All Settings
        </button>
    </div>
</form>

<?php require_once 'includes/footer.php'; ?>
