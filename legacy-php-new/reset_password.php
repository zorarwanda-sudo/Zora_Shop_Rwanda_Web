<?php
$page_title = "Reset Password - Zora Online Shopping";
require_once 'includes/header.php';

$token = isset($_GET['token']) ? clean_input($conn, $_GET['token']) : '';

// Verify token
$is_valid_token = false;
if (!empty($token)) {
    $query = mysqli_query($conn, "SELECT id FROM users WHERE reset_token = '$token' AND reset_expires > NOW()");
    if (mysqli_num_rows($query) > 0) {
        $is_valid_token = true;
    }
}
?>

<div class="py-5 d-flex align-items-center justify-content-center" style="min-height: 70vh;">
    <div class="modal-box" style="margin: 1rem auto; max-width: 440px; width: 100%;">
        <div class="modal-title"><?= __('reset_password_title', 'Reset Password') ?></div>
        <p class="text-sm text-muted-custom mb-4">Create a secure new password for your account</p>

        <?php if (!$is_valid_token): ?>
            <!-- Invalid / Expired Token Notice -->
            <div class="alert alert-danger mb-4" style="font-size: 0.85rem; padding: 12px; border-radius: 8px;">
                <i class="fas fa-exclamation-triangle me-1"></i> This password reset link is invalid or has expired. Please request a new one.
            </div>
            <a href="forgot_password.php" class="btn-primary-full text-center text-decoration-none d-block">
                <?= __('request_new_link', 'Request New Link') ?>
            </a>
        <?php else: ?>

            <?php if (isset($_GET['error'])): ?>
                <div class="alert alert-danger mb-3" style="font-size: 0.85rem; padding: 12px; border-radius: 8px;">
                    <i class="fas fa-exclamation-circle me-1"></i> <?= htmlspecialchars($_GET['error']) ?>
                </div>
            <?php endif; ?>

            <form action="core/actions.php" method="POST">
                <input type="hidden" name="action" value="reset_password">
                <input type="hidden" name="token" value="<?= htmlspecialchars($token) ?>">

                <label class="form-label-custom"><?= __('new_password') ?></label>
                <input class="form-input mb-3" type="password" name="password" placeholder="8+ chars, uppercase, number, symbol" required autofocus>

                <label class="form-label-custom"><?= __('confirm_password') ?></label>
                <input class="form-input mb-4" type="password" name="confirm_password" placeholder="<?= __('confirm_password') ?>" required>

                <button type="submit" class="btn-primary-full mt-2"><?= __('reset_password_title', 'Reset Password') ?></button>
            </form>
        <?php endif; ?>

        <div class="text-center mt-4 pt-2">
            <a href="javascript:void(0)" onclick="openAuthModal()" style="font-size: 0.85rem; color: var(--accent); text-decoration: none; font-weight: 600;">
                <i class="fas fa-arrow-left me-1"></i> <?= __('back_to_login', 'Back to Login') ?>
            </a>
        </div>
    </div>
</div>

<?php require_once 'includes/footer.php'; ?>
