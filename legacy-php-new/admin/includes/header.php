<?php
require_once __DIR__ . '/../../core/config.php';

if (!isset($_SESSION['user_id']) || !in_array($_SESSION['role'], ['admin', 'store_manager', 'data_entry'])) {
    header("Location: ../index.php");
    exit;
}

$current_page = basename($_SERVER['PHP_SELF']);
$data_entry_allowed = ['products.php', 'add_product.php', 'categories.php'];
if ($_SESSION['role'] === 'data_entry' && !in_array($current_page, $data_entry_allowed)) {
    header("Location: products.php?error=" . urlencode("Access denied for Data Entry accounts."));
    exit;
}
$active_orders_count = 0;
$trash_orders_count = 0;
$trash_total_count = 0;
$active_orders_result = mysqli_query($conn, "SELECT COUNT(*) AS total FROM orders WHERE deleted_at IS NULL");
if ($active_orders_result && ($active_orders_row = mysqli_fetch_assoc($active_orders_result))) {
    $active_orders_count = (int) $active_orders_row['total'];
}
$trash_counts_summary = function_exists('trash_get_counts') ? trash_get_counts($conn) : ['order' => 0, 'total' => 0];
$trash_orders_count = (int)($trash_counts_summary['order'] ?? 0);
$trash_total_count = (int)($trash_counts_summary['total'] ?? 0);

$page_titles = [
    'index.php' => 'Dashboard Overview',
    'products.php' => 'Manage Products',
    'add_product.php' => 'Add New Product',
    'edit_product.php' => 'Edit Product',
    'product_colors.php' => 'Product Variations',
    'categories.php' => 'Categories',
    'orders.php' => 'Orders Management',
    'trash.php' => 'Trash & Deleted Sections',
    'customers.php' => 'Customer Management',
    'riders.php' => 'Delivery Riders Fleet',
    'inventory.php' => 'Inventory Management',
    'settings.php' => 'Security & Settings',
    'delivery_methods.php' => 'Delivery Methods',
    'payments.php' => 'Payments Overview',
    'shipping.php' => 'Shipping Configuration',
    'discounts.php' => 'Discounts & Coupons',
    'support.php' => 'Support Tickets',
    'content.php' => 'Website Content',
    'roles.php' => 'Roles & Permissions',
    'reports.php' => 'Reports & Analytics',
    'activity_log.php' => 'Activity Log & Site Evaluation',
    'notifications.php' => 'Notifications'
];
$page_icons = [
    'index.php' => 'fas fa-tachometer-alt',
    'products.php' => 'fas fa-box',
    'add_product.php' => 'fas fa-plus-circle',
    'edit_product.php' => 'fas fa-edit',
    'product_colors.php' => 'fas fa-palette',
    'categories.php' => 'fas fa-tags',
    'orders.php' => 'fas fa-shopping-cart',
    'trash.php' => 'fas fa-trash-alt',
    'customers.php' => 'fas fa-users',
    'riders.php' => 'fas fa-motorcycle',
    'inventory.php' => 'fas fa-warehouse',
    'settings.php' => 'fas fa-cog',
    'delivery_methods.php' => 'fas fa-truck',
    'payments.php' => 'fas fa-credit-card',
    'shipping.php' => 'fas fa-shipping-fast',
    'discounts.php' => 'fas fa-ticket-alt',
    'support.php' => 'fas fa-headset',
    'content.php' => 'fas fa-file-alt',
    'roles.php' => 'fas fa-user-shield',
    'reports.php' => 'fas fa-chart-line',
    'activity_log.php' => 'fas fa-history',
    'notifications.php' => 'fas fa-bell'
];

$role_panel_titles = [
    'admin' => 'Admin Panel',
    'store_manager' => 'Store Manager Panel',
    'rider' => 'Rider Panel',
    'data_entry' => 'Data Entry Portal'
];
$base_panel_title = $role_panel_titles[$_SESSION['role']] ?? 'Admin Panel';

$admin_page_title = $page_titles[$current_page] ?? $base_panel_title;
$admin_page_icon = $page_icons[$current_page] ?? 'fas fa-cogs';
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title><?= $base_panel_title ?> - ZORA</title>
<?= zora_render_favicons('../', 'panel') ?>
<link href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/css/bootstrap.min.css" rel="stylesheet">
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700;900&family=DM+Sans:wght@300;400;500;600;700&family=Roboto:wght@300;400;500;700&family=Open+Sans:wght@300;400;600;700&family=Montserrat:wght@300;400;500;600;700&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link href="../assets/style.css?v=<?= time() ?>" rel="stylesheet">
<style>
<?php
$font_query = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'site_font_family'");
$site_font = ($font_query && mysqli_num_rows($font_query) > 0) ? htmlspecialchars_decode(mysqli_fetch_assoc($font_query)['setting_value']) : '';
?>
<?php if (!empty($site_font)): ?>
    *:not(.fa):not(.fas):not(.fab):not(.far):not(.fal):not(.fad):not(.fi) {
        font-family: <?= $site_font ?> !important;
    }
<?php endif; ?>
</style>
<script>
    // Apply dark mode immediately to prevent FOUC
    if (localStorage.getItem('theme') === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    // Apply collapsed sidebar immediately
    if (localStorage.getItem('sidebar_collapsed') === 'true' && window.innerWidth > 991) {
        document.documentElement.classList.add('sidebar-collapsed');
    }
</script>
<style>
.admin-sidebar-footer {
    position: sticky;
    bottom: 0;
    left: 0;
    right: 0;
    width: 100%;
    margin-top: auto;
    padding: 0.5rem 0.65rem;
    display: block;
    background: var(--bg2) !important;
    border-top: 1px solid var(--border);
    box-shadow: 0 -6px 18px rgba(15, 23, 42, 0.06);
    z-index: 1000;
    flex-shrink: 0;
}
.admin-sidebar-storefront-btn {
    display: block;
    width: 100%;
    text-align: center;
    padding: 0.38rem 0.6rem;
    margin-bottom: 0.35rem;
    border-radius: 7px;
    font-size: 0.74rem;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    color: var(--primary) !important;
    background: rgba(37, 99, 235, 0.08) !important;
    border: 1px solid rgba(37, 99, 235, 0.25);
    transition: all 0.18s ease;
}
.admin-sidebar-storefront-btn i {
    margin-right: 0.35rem;
}
.admin-sidebar-storefront-btn:hover {
    color: #ffffff !important;
    background: var(--primary) !important;
    border-color: var(--primary) !important;
}
.admin-sidebar-logout-btn {
    display: block;
    width: 100%;
    text-align: center;
    padding: 0.38rem 0.6rem;
    border-radius: 7px;
    font-size: 0.74rem;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    color: #dc2626 !important;
    background: #fee2e2 !important;
    border: 1px solid #fca5a5;
    transition: all 0.18s ease;
    box-shadow: 0 1px 2px rgba(0,0,0,0.04);
}
.admin-sidebar-logout-btn:hover {
    color: #ffffff !important;
    background: #dc2626 !important;
    border-color: #dc2626 !important;
    box-shadow: 0 3px 10px rgba(220, 38, 38, 0.22);
}
[data-theme="dark"] .admin-sidebar-footer {
    background: #1e293b !important;
    border-top-color: #334155 !important;
}
[data-theme="dark"] .admin-sidebar-storefront-btn {
    color: #93c5fd !important;
    background: rgba(59, 130, 246, 0.14) !important;
    border-color: rgba(59, 130, 246, 0.35) !important;
}
[data-theme="dark"] .admin-sidebar-storefront-btn:hover {
    color: #ffffff !important;
    background: var(--primary) !important;
}
[data-theme="dark"] .admin-sidebar-logout-btn {
    color: #fca5a5 !important;
    background: #450a0a !important;
    border-color: #7f1d1d !important;
}
[data-theme="dark"] .admin-sidebar-logout-btn:hover {
    color: #ffffff !important;
    background: #ef4444 !important;
    border-color: #ef4444 !important;
}
@media (min-width: 992px) {
    html.sidebar-collapsed .admin-sidebar {
        width: 72px !important;
        overflow-x: hidden;
        scrollbar-width: thin;
        scrollbar-color: rgba(100, 116, 139, 0.25) transparent;
    }
    html.sidebar-collapsed .admin-nav-header,
    html.sidebar-collapsed .admin-sidebar-divider,
    html.sidebar-collapsed .admin-sidebar-current-page,
    html.sidebar-collapsed .admin-nav-badge {
        display: none !important;
    }
    html.sidebar-collapsed .sidebar-logo-img,
    html.sidebar-collapsed .sidebar-logo-container .nav-brand-logo-wrap {
        display: none !important;
    }
    html.sidebar-collapsed .sidebar-logo-container {
        padding: 0.9rem 0 0.65rem 0 !important;
        justify-content: center !important;
        border-bottom: 1px solid var(--border);
        margin-bottom: 0.45rem;
    }
    html.sidebar-collapsed .admin-sidebar-toggle-btn {
        width: 42px;
        height: 38px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 10px;
        background: rgba(100, 116, 139, 0.08);
        color: var(--text2) !important;
        transition: all 0.18s ease;
    }
    html.sidebar-collapsed .admin-sidebar-toggle-btn:hover {
        background: rgba(37, 99, 235, 0.12);
        color: var(--primary) !important;
    }
    html.sidebar-collapsed .admin-nav-item {
        position: relative;
        font-size: 0 !important;
        width: 44px;
        height: 42px;
        min-height: 42px !important;
        justify-content: center !important;
        align-items: center !important;
        padding: 0 !important;
        margin: 0.22rem auto !important;
        gap: 0 !important;
        border-radius: 11px !important;
    }
    html.sidebar-collapsed .admin-nav-item > span {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        font-size: 0 !important;
        line-height: 0 !important;
        margin: 0 !important;
    }
    html.sidebar-collapsed .admin-nav-item i {
        font-size: 1.08rem !important;
        width: auto !important;
        margin: 0 !important;
        line-height: 1;
    }
    html.sidebar-collapsed .admin-nav-item .notif-indicator-badge {
        position: absolute;
        top: 3px;
        right: 3px;
        min-width: 16px;
        height: 16px;
        padding: 0 4px !important;
        font-size: 0.56rem !important;
        font-weight: 700;
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        line-height: 1 !important;
        border: 2px solid var(--bg2);
        box-shadow: 0 2px 4px rgba(220, 38, 38, 0.25);
    }
    html.sidebar-collapsed .admin-nav-item:hover::after,
    html.sidebar-collapsed .admin-sidebar-logout-btn:hover::after {
        display: none !important;
        content: none !important;
    }
    html.sidebar-collapsed .admin-sidebar-footer {
        padding: 0.6rem 0.5rem !important;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.42rem;
    }
    html.sidebar-collapsed .admin-sidebar-storefront-btn,
    html.sidebar-collapsed .admin-sidebar-logout-btn {
        width: 44px;
        height: 38px;
        padding: 0 !important;
        margin: 0 auto !important;
        border-radius: 10px !important;
        display: flex !important;
        align-items: center;
        justify-content: center;
        font-size: 0 !important;
        gap: 0 !important;
    }
    html.sidebar-collapsed .admin-sidebar-storefront-btn span,
    html.sidebar-collapsed .admin-sidebar-logout-btn span {
        display: none !important;
    }
    html.sidebar-collapsed .admin-sidebar-storefront-btn i,
    html.sidebar-collapsed .admin-sidebar-logout-btn .admin-logout-collapsed-icon {
        display: inline-flex !important;
        font-size: 1rem !important;
        margin: 0 !important;
        width: auto !important;
    }
}
.admin-logout-collapsed-icon { display: none; }
.zora-sidebar-tooltip {
    position: fixed;
    left: 82px;
    transform: translateY(-50%);
    background: #0f172a;
    color: #ffffff;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.42rem 0.78rem;
    border-radius: 8px;
    white-space: nowrap;
    pointer-events: none;
    z-index: 3000;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.25);
    opacity: 0;
    transition: opacity 0.14s ease, transform 0.14s ease;
}
.zora-sidebar-tooltip.is-visible {
    opacity: 1;
}
[data-theme="dark"] .zora-sidebar-tooltip {
    background: #f8fafc;
    color: #0f172a;
}
</style>
    <!-- SweetAlert2 -->
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <style>
    .zora-swal-popup {
        border-radius: 18px !important;
        padding: 26px 22px !important;
        font-family: inherit !important;
        background: var(--bg1, #ffffff) !important;
        color: var(--text, #1e293b) !important;
        border: 1px solid var(--border, #e2e8f0) !important;
        box-shadow: 0 20px 45px -10px rgba(0, 0, 0, 0.28) !important;
    }
    .zora-swal-title {
        font-size: 1.25rem !important;
        font-weight: 700 !important;
        color: var(--text, #0f172a) !important;
        margin-bottom: 8px !important;
        letter-spacing: -0.2px;
    }
    .zora-swal-html {
        font-size: 0.95rem !important;
        color: var(--text3, #64748b) !important;
        line-height: 1.6 !important;
        margin-top: 6px !important;
    }
    .zora-swal-confirm-btn {
        border-radius: 10px !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
        padding: 10px 24px !important;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15) !important;
        transition: all 0.2s ease !important;
        border: none !important;
    }
    .zora-swal-cancel-btn {
        border-radius: 10px !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
        padding: 10px 22px !important;
        background: var(--bg3, #f1f5f9) !important;
        color: var(--text, #334155) !important;
        border: 1px solid var(--border, #cbd5e1) !important;
        transition: all 0.2s ease !important;
    }
    .zora-swal-cancel-btn:hover {
        background: var(--bg2, #e2e8f0) !important;
        color: var(--text, #0f172a) !important;
    }
    </style>
    <script>
    // Universal Promise-based confirmation modal without "localhost says"
    function showConfirmModal(message, options = {}) {
        const isDelete = options.isDelete !== undefined 
            ? options.isDelete 
            : /delete|remove|clear|trash|permanently/i.test(message);
        
        const defaultTitle = isDelete ? 'Confirm Deletion' : (/logout|sign out/i.test(message) ? 'Confirm Logout' : 'Please Confirm');
        const defaultConfirmText = isDelete ? '<i class="fas fa-trash-alt me-1"></i> Yes, Delete' : '<i class="fas fa-check me-1"></i> Yes, Proceed';
        const confirmColor = isDelete ? '#dc3545' : '#2563eb';
        
        return Swal.fire({
            title: options.title || defaultTitle,
            html: options.html || message,
            icon: options.icon || (isDelete ? 'warning' : 'question'),
            showCancelButton: true,
            confirmButtonText: options.confirmText || defaultConfirmText,
            cancelButtonText: options.cancelText || 'Cancel',
            confirmButtonColor: confirmColor,
            reverseButtons: true,
            focusCancel: isDelete,
            customClass: {
                popup: 'zora-swal-popup',
                title: 'zora-swal-title',
                htmlContainer: 'zora-swal-html',
                confirmButton: 'zora-swal-confirm-btn',
                cancelButton: 'zora-swal-cancel-btn'
            }
        });
    }

    // Handles form onsubmit and link onclick confirmations seamlessly
    function customConfirm(event, message, options = {}) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const target = event ? (event.target || event.srcElement) : null;
        const form = target ? (target.tagName === 'FORM' ? target : target.closest('form')) : null;
        const link = target ? (target.tagName === 'A' ? target : target.closest('a')) : null;
        
        showConfirmModal(message, options).then((result) => {
            if (result.isConfirmed) {
                if (form) {
                    form.onsubmit = null;
                    form.submit();
                } else if (link && link.href) {
                    window.location.href = link.href;
                }
            }
        });
        return false;
    }

    // Custom alert modal replacing native browser window.alert
    function customAlert(message, title = 'Notice', icon = 'info') {
        return Swal.fire({
            title: title,
            html: message,
            icon: icon,
            confirmButtonText: 'OK',
            confirmButtonColor: '#2563eb',
            customClass: {
                popup: 'zora-swal-popup',
                title: 'zora-swal-title',
                htmlContainer: 'zora-swal-html',
                confirmButton: 'zora-swal-confirm-btn'
            }
        });
    }

    // Globally intercept window.alert so no "localhost says" ever appears
    window.alert = function(msg) {
        customAlert(msg, 'Notice', 'warning');
    };
    </script>
</head>
<body>


<script>
function toggleAdminSidebar() {
    var sidebar = document.querySelector('.admin-sidebar');
    var overlay = document.querySelector('.sidebar-overlay');
    
    // Explicit inline styles to bypass any cached CSS issues
    if (sidebar) {
        if (sidebar.style.transform === 'translateX(0px)') {
            sidebar.style.transform = 'translateX(-100%)';
            sidebar.style.boxShadow = 'none';
        } else {
            // Force display in case a media query set it to none
            sidebar.style.setProperty('display', 'flex', 'important');
            // Give it a tiny delay to ensure the display property applies before transforming
            setTimeout(function() {
                sidebar.style.transform = 'translateX(0px)';
                sidebar.style.boxShadow = '10px 0 40px rgba(0,0,0,0.2)';
            }, 10);
        }
    }
    
    if (overlay) {
        if (overlay.style.display === 'block') {
            overlay.style.display = 'none';
            overlay.style.opacity = '0';
            document.body.style.overflow = 'auto';
        } else {
            overlay.style.display = 'block';
            overlay.style.opacity = '1';
            document.body.style.overflow = 'hidden';
        }
    }
}

function toggleDesktopSidebar() {
    document.documentElement.classList.toggle('sidebar-collapsed');
    localStorage.setItem('sidebar_collapsed', document.documentElement.classList.contains('sidebar-collapsed'));
}

function toggleSidebarNavigation() {
    if (window.matchMedia('(max-width: 991px)').matches) {
        toggleAdminSidebar();
        return;
    }
    toggleDesktopSidebar();
}

document.addEventListener('DOMContentLoaded', function() {
    var activeItem = document.querySelector('.admin-sidebar .admin-nav-item.active');
    if (activeItem) {
        // Scroll the sidebar so the active item is visible
        activeItem.scrollIntoView({ behavior: 'auto', block: 'center' });
    }

    var tooltipEl = document.createElement('div');
    tooltipEl.className = 'zora-sidebar-tooltip';
    document.body.appendChild(tooltipEl);

    var sidebarEl = document.querySelector('.admin-sidebar');
    if (sidebarEl) {
        var targets = sidebarEl.querySelectorAll('.admin-nav-item, .admin-sidebar-storefront-btn, .admin-sidebar-logout-btn, .admin-sidebar-toggle-btn');
        targets.forEach(function(el) {
            var tipText = el.getAttribute('data-tooltip') || el.getAttribute('title');
            if (!tipText) return;
            el.setAttribute('data-tooltip', tipText);
            el.removeAttribute('title');
            el.addEventListener('mouseenter', function() {
                if (!document.documentElement.classList.contains('sidebar-collapsed') || window.matchMedia('(max-width: 991px)').matches) return;
                var rect = el.getBoundingClientRect();
                tooltipEl.textContent = tipText;
                tooltipEl.style.top = (rect.top + rect.height / 2) + 'px';
                tooltipEl.style.left = (rect.right + 12) + 'px';
                tooltipEl.classList.add('is-visible');
            });
            el.addEventListener('mouseleave', function() {
                tooltipEl.classList.remove('is-visible');
            });
        });
        sidebarEl.addEventListener('scroll', function() {
            tooltipEl.classList.remove('is-visible');
        }, { passive: true });
    }
});
</script>
<div class="admin-layout">
    <?php
    $is_data_entry_nav = (($_SESSION['role'] ?? '') === 'data_entry');
    $unread_notifs = 0;
    $recent_notifs = [];
    if (!$is_data_entry_nav) {
        $unread_notif_query = mysqli_query($conn, "SELECT COUNT(*) as c FROM admin_notifications WHERE is_read = 0");
        $unread_notifs = $unread_notif_query ? (int)(mysqli_fetch_assoc($unread_notif_query)['c'] ?? 0) : 0;

        $recent_notifs_query = mysqli_query($conn, "SELECT * FROM admin_notifications ORDER BY created_at DESC LIMIT 5");
        if ($recent_notifs_query) {
            while($row = mysqli_fetch_assoc($recent_notifs_query)) { $recent_notifs[] = $row; }
        }
    }

    $current_staff_info = [
        'first_name' => (string)($_SESSION['first_name'] ?? 'Staff'),
        'last_name' => '',
        'email' => '',
        'profile_picture' => '',
        'role' => (string)($_SESSION['role'] ?? 'admin'),
    ];
    $curr_uid = (int)($_SESSION['user_id'] ?? 0);
    if ($curr_uid > 0) {
        $cu_q = mysqli_query($conn, "SELECT first_name, last_name, email, profile_picture, role FROM users WHERE id = $curr_uid LIMIT 1");
        if ($cu_q && ($cu_r = mysqli_fetch_assoc($cu_q))) {
            $current_staff_info = array_merge($current_staff_info, $cu_r);
        }
    }
    $staff_full_name = trim(($current_staff_info['first_name'] ?? '') . ' ' . ($current_staff_info['last_name'] ?? ''));
    if ($staff_full_name === '') $staff_full_name = 'Data Entry';
    $staff_last_name = trim((string)($current_staff_info['last_name'] ?? ''));
    if ($staff_last_name === '') {
        $staff_last_name = trim((string)($current_staff_info['first_name'] ?? ''));
    }
    if ($staff_last_name === '') $staff_last_name = 'Data Entry';
    $staff_initials = strtoupper(mb_substr($staff_last_name, 0, 1));
    $staff_pic = trim((string)($current_staff_info['profile_picture'] ?? ''));
    $staff_has_pic = $staff_pic !== '' && file_exists(__DIR__ . '/../../uploads/' . $staff_pic);
    $staff_added_count = 0;
    if ($is_data_entry_nav && $curr_uid > 0) {
        $sac_q = @mysqli_query($conn, "SELECT COUNT(*) AS c FROM products WHERE created_by = $curr_uid");
        if ($sac_q && ($sac_r = mysqli_fetch_assoc($sac_q))) {
            $staff_added_count = (int)($sac_r['c'] ?? 0);
        }
    }
    ?>
    <div class="admin-mobile-header d-md-none d-flex justify-content-between align-items-center p-3 border-bottom shadow-sm">
        <?= zora_render_logo('../uploads/logo.png', 'ZORA', 'height: 30px; width: auto; object-fit: contain;', '', '', 'sm') ?>
        
        <div class="d-flex align-items-center gap-2">
            <?php if ($is_data_entry_nav): ?>
                <span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-2 py-1" style="font-size: 0.7rem;">
                    <i class="fas fa-user-edit me-1"></i> Data Entry
                </span>
            <?php else: ?>
            <div class="dropdown">
                <button class="btn btn-sm d-flex align-items-center justify-content-center position-relative" type="button" id="adminOrderNotificationsMobile" data-bs-toggle="dropdown" aria-expanded="false" style="color: var(--text); background: var(--bg3); border-radius: 50px; width: 36px; height: 36px; box-shadow: none;" title="Notifications">
                    <i class="fas fa-bell"></i>
                    <?php if($unread_notifs > 0): ?>
                        <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger notif-indicator-badge" style="font-size: 0.6rem;">
                            <?= $unread_notifs > 99 ? '99+' : $unread_notifs ?>
                        </span>
                    <?php endif; ?>
                </button>
                <ul class="dropdown-menu dropdown-menu-end shadow border-0" aria-labelledby="adminOrderNotificationsMobile" style="width: 290px; max-height: 400px; overflow-y: auto; z-index: 1050; background: var(--card);">
                    <li>
                        <div class="dropdown-header text-uppercase fw-bold d-flex justify-content-between align-items-center" style="color: var(--text3);">
                            <span>Notifications (<?= $unread_notifs ?>)</span>
                            <a href="actions.php?action=mark_notifications_read" class="text-primary text-decoration-none" style="font-size: 0.72rem; text-transform: none;">Mark read</a>
                        </div>
                    </li>
                    <?php if(!empty($recent_notifs)): ?>
                        <?php foreach($recent_notifs as $rn): ?>
                            <li>
                                <a class="dropdown-item py-2" href="<?= htmlspecialchars(!empty($rn['link']) && $rn['link'] !== '#' ? $rn['link'] : 'notifications.php') ?>" style="color: var(--text); white-space: normal;">
                                    <div class="fw-semibold" style="font-size: 0.82rem; line-height: 1.3;"><?= htmlspecialchars($rn['message']) ?></div>
                                    <div class="text-muted" style="font-size: 0.7rem;"><i class="far fa-clock me-1"></i><?= date('M d, H:i', strtotime($rn['created_at'])) ?></div>
                                </a>
                            </li>
                        <?php endforeach; ?>
                        <li><hr class="dropdown-divider"></li>
                        <li><a class="dropdown-item text-center text-primary fw-bold" href="notifications.php">View All Notifications</a></li>
                    <?php else: ?>
                        <li><a class="dropdown-item text-muted text-center py-3" href="#">No notifications</a></li>
                    <?php endif; ?>
                </ul>
            </div>
            <?php endif; ?>

            <button onclick="toggleDarkMode()" class="btn btn-sm d-flex align-items-center justify-content-center" style="color: var(--text); background: var(--bg3); border-radius: 50px; width: 36px; height: 36px; box-shadow: none;" title="Toggle Dark Mode">
                <i class="fas fa-moon darkModeIcon"></i>
            </button>

            <button class="btn btn-light rounded-circle shadow-sm d-flex align-items-center justify-content-center" onclick="toggleAdminSidebar()" style="width: 38px; height: 38px;">
                <i class="fas fa-bars"></i>
            </button>
        </div>
    </div>
    <div class="sidebar-overlay" onclick="toggleAdminSidebar()"></div>
    <div class="admin-sidebar">

        <div class="sidebar-logo-container admin-sidebar-header d-flex justify-content-between align-items-center" style="padding: 1.5rem 1.5rem 0.5rem;">
            <?= zora_render_logo('../uploads/logo.png', 'ZORA', 'height: 45px; width: auto; object-fit: contain;', 'sidebar-logo-img', '', 'md') ?>
            <button onclick="toggleSidebarNavigation()" class="btn btn-sm text-muted shadow-none p-1 admin-sidebar-toggle-btn" title="Toggle Sidebar" aria-label="Toggle sidebar"><i class="fas fa-bars"></i></button>
        </div>
        

        <?php if ($_SESSION['role'] !== 'data_entry'): ?>
        <div class="admin-nav-header">Main</div>
        <a href="index.php" class="admin-nav-item <?= $current_page == 'index.php' ? 'active' : '' ?>" title="Dashboard"><i class="fas fa-tachometer-alt"></i> Dashboard</a>
        <?php endif; ?>
        
        <div class="admin-nav-header">Catalog</div>
        <a href="products.php" class="admin-nav-item <?= $current_page == 'products.php' ? 'active' : '' ?>" title="Products"><i class="fas fa-box"></i> Products</a>
        <?php if ($_SESSION['role'] !== 'data_entry'): ?>
        <a href="delivery_methods.php" class="admin-nav-item <?= $current_page == 'delivery_methods.php' ? 'active' : '' ?>" title="Delivery Methods"><i class="fas fa-truck"></i> Delivery Methods</a>
        <?php endif; ?>
        <a href="categories.php" class="admin-nav-item <?= $current_page == 'categories.php' ? 'active' : '' ?>" title="Categories"><i class="fas fa-tags"></i> Categories</a>
        <?php if ($_SESSION['role'] !== 'data_entry'): ?>
        <a href="inventory.php" class="admin-nav-item <?= $current_page == 'inventory.php' ? 'active' : '' ?>" title="Inventory"><i class="fas fa-warehouse"></i> Inventory</a>
        <?php endif; ?>
        
        <?php if ($_SESSION['role'] !== 'data_entry'): ?>
        <div class="admin-nav-header">Sales</div>
        <a href="orders.php" class="admin-nav-item <?= $current_page == 'orders.php' ? 'active' : '' ?> d-flex align-items-center justify-content-between" title="Orders (<?= number_format($active_orders_count) ?>)"><span><i class="fas fa-shopping-cart"></i> Orders</span><span class="badge rounded-pill bg-primary admin-nav-badge"><?= number_format($active_orders_count) ?></span></a>
        <a href="trash.php" class="admin-nav-item <?= $current_page == 'trash.php' ? 'active' : '' ?> d-flex align-items-center justify-content-between" title="Trash (<?= number_format($trash_total_count) ?>)"><span><i class="fas fa-trash-alt"></i> Trash</span><span class="badge rounded-pill bg-secondary admin-nav-badge"><?= number_format($trash_total_count) ?></span></a>
        <a href="payments.php" class="admin-nav-item <?= $current_page == 'payments.php' ? 'active' : '' ?>" title="Payments"><i class="fas fa-credit-card"></i> Payments</a>
        <a href="discounts.php" class="admin-nav-item <?= $current_page == 'discounts.php' ? 'active' : '' ?>" title="Discounts & Coupons"><i class="fas fa-ticket-alt"></i> Discounts & Coupons</a>
        <a href="shipping.php" class="admin-nav-item <?= $current_page == 'shipping.php' ? 'active' : '' ?>" title="Shipping"><i class="fas fa-truck"></i> Shipping</a>
        
        <div class="admin-nav-header">Users & Employees</div>
        <a href="customers.php" class="admin-nav-item <?= $current_page == 'customers.php' ? 'active' : '' ?>" title="Customers"><i class="fas fa-users"></i> Customers</a>
        <a href="riders.php" class="admin-nav-item <?= $current_page == 'riders.php' ? 'active' : '' ?>" title="Riders"><i class="fas fa-motorcycle"></i> Riders</a>
        <a href="support.php" class="admin-nav-item <?= $current_page == 'support.php' ? 'active' : '' ?>" title="Support"><i class="fas fa-headset"></i> Support</a>
        <?php if ($_SESSION['role'] === 'admin'): ?>
        <a href="roles.php" class="admin-nav-item <?= $current_page == 'roles.php' ? 'active' : '' ?>" title="Roles & Permissions"><i class="fas fa-user-shield"></i> Roles & Permissions</a>
        <?php endif; ?>
        
        <div class="admin-nav-header">Reports & Analytics</div>
        <a href="reports.php" class="admin-nav-item <?= $current_page == 'reports.php' ? 'active' : '' ?>" title="Reports & Analytics"><i class="fas fa-chart-line"></i> Reports & Analytics</a>
        <a href="activity_log.php" class="admin-nav-item <?= $current_page == 'activity_log.php' ? 'active' : '' ?>" title="Activity Log"><i class="fas fa-history"></i> Activity Log</a>
        
        <div class="admin-nav-header">System</div>
        <a href="notifications.php" class="admin-nav-item <?= $current_page == 'notifications.php' ? 'active' : '' ?> d-flex align-items-center justify-content-between" title="Notifications<?= $unread_notifs > 0 ? ' (' . $unread_notifs . ')' : '' ?>">
            <span class="d-flex align-items-center"><i class="fas fa-bell"></i> Notifications</span>
            <?php if($unread_notifs > 0): ?>
                <span class="badge rounded-pill bg-danger notif-indicator-badge" style="font-size: 0.65rem;"><?= $unread_notifs > 99 ? '99+' : $unread_notifs ?></span>
            <?php endif; ?>
        </a>
        <?php if ($_SESSION['role'] === 'admin'): ?>
        <a href="settings.php" class="admin-nav-item <?= $current_page == 'settings.php' ? 'active' : '' ?>" title="Security & Settings"><i class="fas fa-cog"></i> Security & Settings</a>
        <?php endif; ?>
        <?php endif; ?>
        
        <div class="admin-sidebar-divider" style="margin-top: 1.5rem; margin-bottom: 1rem; padding: 0 1rem;"><hr style="border-color: var(--border); margin: 0;"></div>
        
        <div class="px-3 mb-2 d-none d-md-block admin-sidebar-current-page" style="color: var(--text3); font-size: 0.85rem;">
            <i class="<?= $admin_page_icon ?> me-2 text-primary"></i> <span class="fw-bold"><?= $admin_page_title ?></span>
        </div>
        <div class="admin-sidebar-footer">
            <a href="../" target="_blank" rel="noopener" class="admin-sidebar-storefront-btn" title="View Storefront">
                <i class="fas fa-store"></i> <span>View Storefront</span>
            </a>
            <a href="../core/actions.php?action=admin_logout" class="admin-sidebar-logout-btn" title="Logout">
                <i class="fas fa-sign-out-alt admin-logout-collapsed-icon"></i> <span>Logout</span>
            </a>
        </div>
    </div>
    
    <div class="admin-main">
        <style>
        .admin-main {
            padding-top: 78px !important;
        }
        .dashboard-header-fixed {
            position: fixed;
            top: 0;
            left: 224px;
            right: 0;
            z-index: 1000;
            background: var(--card);
            padding: 0.78rem 1.85rem;
            min-height: 58px;
            border-bottom: 1px solid var(--border);
            transition: left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        html.sidebar-collapsed .dashboard-header-fixed {
            left: 72px !important;
        }
        .admin-search-input {
            background: var(--bg3); 
            color: var(--text); 
            box-shadow: none; 
            border-radius: 0 50px 50px 0;
        }
        .admin-search-input::placeholder { color: var(--text3); }
        .admin-search-input:focus { background: var(--bg3); color: var(--text); box-shadow: none; }
        .admin-search-icon {
            background: var(--bg3); 
            color: var(--text3); 
            border-radius: 50px 0 0 50px;
        }
        .dashboard-header-fixed .admin-profile-trigger {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            height: 36px;
            padding: 3px 10px 3px 4px;
            border-radius: 999px;
            background: var(--card);
            border: 1px solid var(--border);
            color: var(--text);
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
            cursor: pointer;
            transition: border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
        }
        .dashboard-header-fixed .admin-profile-trigger:hover,
        .dashboard-header-fixed .admin-profile-trigger[aria-expanded="true"] {
            border-color: rgba(37, 99, 235, 0.45);
            box-shadow: 0 4px 12px rgba(37, 99, 235, 0.10);
        }
        .dashboard-header-fixed .admin-profile-avatar {
            width: 28px;
            height: 28px;
            border-radius: 50%;
            object-fit: cover;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 0.68rem;
            font-weight: 700;
            color: #ffffff;
            background: linear-gradient(135deg, #2563eb 0%, #0284c7 100%);
            flex-shrink: 0;
        }
        .dashboard-header-fixed .admin-profile-name {
            font-size: 0.78rem;
            font-weight: 600;
            color: var(--text);
            max-width: 145px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            line-height: 1;
        }
        .dashboard-header-fixed .admin-role-chip {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            height: 20px;
            min-height: 20px;
            padding: 0 8px;
            border-radius: 999px;
            font-size: 0.64rem;
            font-weight: 700;
            letter-spacing: 0.25px;
            line-height: 1;
            background: rgba(245, 158, 11, 0.14);
            color: #b45309;
            border: 1px solid rgba(245, 158, 11, 0.35);
            white-space: nowrap;
        }
        [data-theme="dark"] .dashboard-header-fixed .admin-role-chip {
            background: rgba(251, 191, 36, 0.16);
            color: #fcd34d;
            border-color: rgba(251, 191, 36, 0.32);
        }
        @media (max-width: 768px) {
            .admin-mobile-header {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                z-index: 1001;
                background: var(--bg2);
                height: 70px;
            }
            .admin-main {
                padding-top: 240px !important;
            }
            .dashboard-header-fixed {
                left: 0;
                top: 70px;
                flex-direction: column;
                gap: 1rem;
                text-align: center;
                padding: 1rem !important;
            }
        }
        </style>

        <div class="dashboard-header-fixed d-flex justify-content-between align-items-center shadow-sm">
            <div class="d-flex align-items-center gap-2 min-w-0">
                <span class="d-inline-flex align-items-center justify-content-center rounded-2" style="width: 28px; height: 28px; background: rgba(37, 99, 235, 0.10); color: var(--primary); font-size: 0.8rem; flex-shrink: 0;">
                    <i class="<?= htmlspecialchars($admin_page_icon) ?>"></i>
                </span>
                <span class="fw-bold text-truncate" style="font-size: 0.88rem; color: var(--text); letter-spacing: 0.1px;">
                    <?= htmlspecialchars($admin_page_title) ?>
                </span>
            </div>
            <div class="d-flex align-items-center gap-2">
                <?php if (!$is_data_entry_nav): ?>
                <div class="dropdown d-none d-md-block">
                    <button class="btn btn-sm d-flex align-items-center justify-content-center position-relative" type="button" id="adminOrderNotifications" data-bs-toggle="dropdown" aria-expanded="false" style="color: var(--text); background: var(--bg3); border-radius: 50px; width: 30px; height: 30px; font-size: 0.8rem; box-shadow: none;" title="Notifications">
                        <i class="fas fa-bell"></i>
                        <?php if($unread_notifs > 0): ?>
                            <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger notif-indicator-badge" style="font-size: 0.55rem;">
                                <?= $unread_notifs > 99 ? '99+' : $unread_notifs ?>
                            </span>
                        <?php endif; ?>
                    </button>
                    <ul class="dropdown-menu dropdown-menu-end shadow border-0" aria-labelledby="adminOrderNotifications" style="width: 320px; max-height: 400px; overflow-y: auto; z-index: 1050; background: var(--card);">
                        <li>
                            <div class="dropdown-header text-uppercase fw-bold d-flex justify-content-between align-items-center" style="color: var(--text3);">
                                <span>Notifications (<?= $unread_notifs ?>)</span>
                                <a href="actions.php?action=mark_notifications_read" class="text-primary text-decoration-none" style="font-size: 0.72rem; text-transform: none;">Mark all read</a>
                            </div>
                        </li>
                        <?php if(!empty($recent_notifs)): ?>
                            <?php foreach($recent_notifs as $rn): ?>
                                <li>
                                    <a class="dropdown-item py-2" href="<?= htmlspecialchars(!empty($rn['link']) && $rn['link'] !== '#' ? $rn['link'] : 'notifications.php') ?>" style="color: var(--text); white-space: normal;">
                                        <div class="fw-semibold" style="font-size: 0.85rem; line-height: 1.3;"><?= htmlspecialchars($rn['message']) ?></div>
                                        <div class="text-muted" style="font-size: 0.72rem;"><i class="far fa-clock me-1"></i><?= date('M d, H:i', strtotime($rn['created_at'])) ?></div>
                                    </a>
                                </li>
                            <?php endforeach; ?>
                            <li><hr class="dropdown-divider"></li>
                            <li><a class="dropdown-item text-center text-primary fw-bold" href="notifications.php">View All Notifications</a></li>
                        <?php else: ?>
                            <li><a class="dropdown-item text-muted text-center py-3" href="#">No notifications</a></li>
                        <?php endif; ?>
                    </ul>
                </div>

                <script>
                document.addEventListener('DOMContentLoaded', function() {
                    const notifButtons = document.querySelectorAll('#adminOrderNotificationsMobile, #adminOrderNotifications');
                    notifButtons.forEach(btn => {
                        btn.addEventListener('show.bs.dropdown', function() {
                            document.querySelectorAll('.notif-indicator-badge').forEach(el => el.remove());
                            fetch('actions.php?action=mark_notifications_read&ajax=1').catch(() => {});
                        });
                    });
                });
                </script>
                <?php endif; ?>

                <button onclick="toggleDarkMode()" class="btn btn-sm d-none d-md-flex align-items-center justify-content-center" style="color: var(--text); background: var(--bg3); border-radius: 50px; width: 30px; height: 30px; font-size: 0.8rem; box-shadow: none;" title="Toggle Dark Mode">
                    <i class="fas fa-moon darkModeIcon"></i>
                </button>
                
                <?php if ($is_data_entry_nav): ?>
                <div class="dropdown d-none d-md-block">
                    <button type="button" class="admin-profile-trigger" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Account profile">
                        <?php if ($staff_has_pic): ?>
                            <img src="../uploads/<?= htmlspecialchars($staff_pic) ?>" alt="<?= htmlspecialchars($staff_last_name) ?>" class="admin-profile-avatar">
                        <?php else: ?>
                            <span class="admin-profile-avatar"><?= htmlspecialchars($staff_initials) ?></span>
                        <?php endif; ?>
                        <span class="admin-profile-name"><?= htmlspecialchars($staff_last_name) ?></span>
                        <span class="admin-role-chip">Data Entry</span>
                        <i class="fas fa-chevron-down text-muted" style="font-size: 0.6rem; margin-left: 1px;"></i>
                    </button>
                    <ul class="dropdown-menu dropdown-menu-end shadow border-0 mt-2" style="min-width: 235px; border-radius: 12px; background: var(--card); border: 1px solid var(--border) !important;">
                        <li class="px-3 py-2 border-bottom" style="border-color: var(--border) !important;">
                            <div class="d-flex align-items-center justify-content-between gap-2">
                                <div class="fw-bold text-truncate" style="font-size: 0.84rem; color: var(--text);"><?= htmlspecialchars($staff_full_name) ?></div>
                                <span class="admin-role-chip">Data Entry</span>
                            </div>
                            <?php if (!empty($current_staff_info['email'])): ?>
                                <div class="text-muted text-truncate mt-1" style="font-size: 0.72rem;"><?= htmlspecialchars($current_staff_info['email']) ?></div>
                            <?php endif; ?>
                            <div class="text-muted mt-1" style="font-size: 0.7rem;">
                                <i class="fas fa-box-open text-primary me-1"></i> <?= number_format($staff_added_count) ?> <?= $staff_added_count === 1 ? 'product added' : 'products added' ?>
                            </div>
                        </li>
                        <li><a class="dropdown-item py-2" href="add_product.php" style="font-size: 0.8rem; color: var(--text);"><i class="fas fa-plus-circle text-primary me-2"></i>Add New Product</a></li>
                        <li><a class="dropdown-item py-2" href="products.php" style="font-size: 0.8rem; color: var(--text);"><i class="fas fa-box text-info me-2"></i>My Added Products</a></li>
                        <li><hr class="dropdown-divider my-1"></li>
                        <li><a class="dropdown-item py-2 text-danger" href="../core/actions.php?action=admin_logout" style="font-size: 0.8rem;"><i class="fas fa-sign-out-alt me-2"></i>Logout</a></li>
                    </ul>
                </div>
                <?php else: ?>
                <?php 
                $total_stock = mysqli_fetch_assoc(mysqli_query($conn, "SELECT SUM(stock) as c FROM products"))['c'] ?? 0;
                $total_delivered = mysqli_fetch_assoc(mysqli_query($conn, "SELECT SUM(oi.quantity) as c FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.status = 'delivered'"))['c'] ?? 0;
                ?>
                <div class="badge border px-2 py-1 shadow-sm d-none d-md-flex align-items-center gap-2" style="background: var(--bg3); border-color: var(--border) !important; height: 30px;">
                    <span style="font-size: 0.62rem; text-transform: uppercase; color: var(--text3);">Total Stock</span>
                    <span class="fw-bold" style="font-size: 0.85rem; color: var(--primary);"><?= number_format($total_stock) ?></span>
                </div>
                <div class="badge border px-2 py-1 shadow-sm d-none d-md-flex align-items-center gap-2" style="background: var(--bg3); border-color: var(--border) !important; height: 30px;">
                    <span style="font-size: 0.62rem; text-transform: uppercase; color: #fca5a5;">Out of Stock</span>
                    <span class="fw-bold" style="font-size: 0.85rem; color: #ef4444;"><?= number_format($total_delivered) ?></span>
                </div>
                <?php endif; ?>
            </div>
        </div>

        <?php if(isset($_GET['msg'])): ?><div class="admin-feedback" data-feedback-type="success" data-feedback-message="<?= htmlspecialchars($_GET['msg'], ENT_QUOTES) ?>"></div><?php endif; ?>
        <?php if(isset($_GET['error'])): ?><div class="admin-feedback" data-feedback-type="error" data-feedback-message="<?= htmlspecialchars($_GET['error'], ENT_QUOTES) ?>"></div><?php endif; ?>
