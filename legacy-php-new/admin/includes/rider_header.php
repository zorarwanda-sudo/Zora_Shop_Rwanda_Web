<?php
require_once __DIR__ . '/../../core/config.php';

if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'rider') {
    header("Location: ../index.php");
    exit;
}

$rider_uid = (int)$_SESSION['user_id'];
$r_info = mysqli_fetch_assoc(mysqli_query($conn, "SELECT first_name, last_name, profile_picture FROM users WHERE id = $rider_uid"));
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>Delivery Portal - Zora Logistics</title>
<?= zora_render_favicons('../', 'panel') ?>
<link href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/css/bootstrap.min.css" rel="stylesheet">
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link href="../assets/style.css" rel="stylesheet">
<style>
    :root {
        --rider-bg: #f4f6f9;
        --rider-card: #ffffff;
        --rider-primary: #0b3d6e;
        --rider-accent: #fb7c00;
    }
    body {
        background-color: var(--rider-bg);
        color: #1e293b;
        font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        padding-bottom: 90px;
        -webkit-font-smoothing: antialiased;
    }
    .rider-topbar {
        background: linear-gradient(135deg, #0b3d6e 0%, #082847 100%);
        color: white;
        position: sticky;
        top: 0;
        z-index: 1040;
        box-shadow: 0 4px 12px rgba(11, 61, 110, 0.15);
    }
    .rider-order-card {
        border-radius: 1rem;
        background: var(--rider-card);
        border: 1px solid rgba(0,0,0,0.06);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .rider-order-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 25px rgba(0,0,0,0.08) !important;
    }
    .rider-action-btn {
        min-height: 44px;
        font-weight: 700;
        border-radius: 0.75rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        transition: all 0.2s ease;
    }
    .rider-nav {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: #ffffff;
        border-top: 1px solid rgba(0,0,0,0.08);
        display: flex;
        justify-content: space-around;
        padding: 8px 0;
        z-index: 1030;
        box-shadow: 0 -4px 16px rgba(0,0,0,0.06);
    }
    .rider-nav a {
        text-align: center;
        color: #64748b;
        text-decoration: none;
        font-size: 0.78rem;
        font-weight: 600;
        padding: 4px 16px;
        border-radius: 8px;
    }
    .rider-nav a i {
        display: block;
        font-size: 1.35rem;
        margin-bottom: 2px;
    }
    .rider-nav a.active {
        color: #0b3d6e;
        background: rgba(11, 61, 110, 0.08);
    }
    .item-thumbnail {
        width: 48px;
        height: 48px;
        object-fit: contain;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 2px;
    }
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
    }
    .zora-swal-html {
        font-size: 0.95rem !important;
        color: var(--text3, #64748b) !important;
        line-height: 1.6 !important;
    }
    .zora-swal-confirm-btn {
        border-radius: 10px !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
        padding: 10px 24px !important;
        border: none !important;
    }
    .zora-swal-cancel-btn {
        border-radius: 10px !important;
        font-weight: 600 !important;
        font-size: 0.9rem !important;
        padding: 10px 22px !important;
        background: #f1f5f9 !important;
        color: #334155 !important;
        border: 1px solid #cbd5e1 !important;
    }
    </style>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <script>
    function customConfirm(event, message) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const target = event ? (event.target || event.srcElement) : null;
        const link = target ? (target.tagName === 'A' ? target : target.closest('a')) : null;
        const isLogout = /logout|sign out/i.test(message);
        
        Swal.fire({
            title: isLogout ? 'Confirm Logout' : 'Please Confirm',
            text: message,
            icon: isLogout ? 'question' : 'warning',
            showCancelButton: true,
            confirmButtonText: isLogout ? 'Yes, Logout' : 'Yes, Proceed',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#2563eb',
            reverseButtons: true,
            customClass: {
                popup: 'zora-swal-popup',
                title: 'zora-swal-title',
                htmlContainer: 'zora-swal-html',
                confirmButton: 'zora-swal-confirm-btn',
                cancelButton: 'zora-swal-cancel-btn'
            }
        }).then((result) => {
            if (result.isConfirmed && link && link.href) {
                window.location.href = link.href;
            }
        });
        return false;
    }

    function customAlert(message) {
        Swal.fire({
            title: 'Notice',
            text: message,
            icon: 'info',
            confirmButtonText: 'OK',
            confirmButtonColor: '#2563eb'
        });
    }

    window.alert = function(msg) {
        customAlert(msg);
    };
    </script>
</head>
<body>

<!-- Mobile & Desktop Sticky Topbar -->
<header class="rider-topbar px-3 py-2 d-flex justify-content-between align-items-center">
    <div class="d-flex align-items-center gap-2">
        <div class="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shadow-xs" style="width:36px;height:36px;background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.3);">
            <i class="fas fa-motorcycle"></i>
        </div>
        <div>
            <span class="fw-bold d-block lh-1 text-white" style="font-size: 1.05rem;">Zora Logistics</span>
            <small class="text-white-50" style="font-size: 0.72rem;">Rider Delivery Portal</small>
        </div>
    </div>
    
    <div class="d-flex align-items-center gap-3">
        <span class="badge bg-success bg-opacity-25 text-white border border-success border-opacity-50 rounded-pill px-2 py-1 small d-none d-sm-inline-flex align-items-center gap-1">
            <span class="rounded-circle bg-success" style="width:7px;height:7px;display:inline-block;"></span> On Duty
        </span>
        <a href="../core/actions.php?action=admin_logout" class="btn btn-sm btn-outline-light rounded-pill px-3 py-1 fw-bold" onclick="return customConfirm(event, 'Sign out from Rider Dashboard?');" style="position: relative; z-index: 9999 !important;">
            <i class="fas fa-sign-out-alt me-1"></i> Logout
        </a>
    </div>
</header>

<div class="container-xl px-3 px-md-4 mt-3">
