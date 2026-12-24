<?php
$page_title = "Forgot Password - Zora Online Shopping";
require_once 'includes/header.php';
?>

<div class="py-5 d-flex align-items-center justify-content-center" style="min-height: 70vh;">
    <div class="modal-box" style="margin: 1rem auto; max-width: 440px; width: 100%;">
        <div class="modal-title" id="pageAuthTitle"><?= __('forgot_password_title', 'Forgot Password') ?></div>
        <p class="text-sm text-muted-custom mb-3" id="pageAuthDesc"><?= __('forgot_password_desc', 'Enter your email address and we will send you a link to reset your password.') ?></p>
        
        <?php if (isset($_GET['msg'])): ?>
            <div class="alert alert-success mb-3" style="font-size: 0.85rem; padding: 12px; border-radius: 8px; border-left: 4px solid var(--success); background: rgba(76,175,125,0.1); color: var(--success); border-top: none; border-right: none; border-bottom: none;">
                <i class="fas fa-check-circle me-1"></i> <?= htmlspecialchars($_GET['msg']) ?>
            </div>
        <?php endif; ?>
        <?php if (isset($_GET['error'])): ?>
            <div class="alert alert-danger mb-3" style="font-size: 0.85rem; padding: 12px; border-radius: 8px; border-left: 4px solid var(--danger); background: rgba(224,85,85,0.1); color: var(--danger); border-top: none; border-right: none; border-bottom: none;">
                <i class="fas fa-exclamation-circle me-1"></i> <?= htmlspecialchars($_GET['error']) ?>
            </div>
        <?php endif; ?>

        <div class="modal-tabs">
            <button class="modal-tab-btn" id="pageTabLogin" onclick="switchPageTab('login')"><?= __('login') ?></button>
            <button class="modal-tab-btn" id="pageTabRegister" onclick="switchPageTab('register')"><?= __('register') ?></button>
            <button class="modal-tab-btn active" id="pageTabForgot" onclick="switchPageTab('forgot')"><?= __('forgot_password_title', 'Forgot Password') ?></button>
        </div>

        <!-- FORGOT PASSWORD PANEL -->
        <div id="pageForgotPanel" class="modal-tab-panel active">
            <form action="core/actions.php" method="POST">
                <input type="hidden" name="action" value="forgot_password">
                
                <label class="form-label-custom"><?= __('email_address') ?></label>
                <input class="form-input mb-3" type="email" name="email" placeholder="name@zora-shopping.com" required autofocus>
                
                <button type="submit" class="btn-primary-full mt-2"><?= __('send_reset_link', 'Send Reset Link') ?></button>
            </form>
            <div class="text-center mt-3 pt-1">
                <a href="javascript:void(0)" onclick="switchPageTab('login')" style="font-size: 0.82rem; color: var(--accent); text-decoration: none; font-weight: 600;">
                    <i class="fas fa-arrow-left me-1"></i> <?= __('back_to_login', 'Back to Login') ?>
                </a>
            </div>
        </div>

        <!-- LOGIN PANEL -->
        <div id="pageLoginPanel" class="modal-tab-panel">
            <form action="core/actions.php" method="POST">
                <input type="hidden" name="action" value="login">
                <label class="form-label-custom"><?= __('email_address') ?></label>
                <input class="form-input mb-3" type="email" name="email" placeholder="name@zora-shopping.com" required>
                <div class="d-flex justify-content-between align-items-center">
                    <label class="form-label-custom mb-0"><?= __('password') ?></label>
                    <a href="javascript:void(0)" onclick="switchPageTab('forgot')" style="font-size: 0.8rem; color: var(--accent); text-decoration: none;">Forgot password?</a>
                </div>
                <input class="form-input" type="password" name="password" placeholder="••••••••" required>
                <button type="submit" class="btn-primary-full mt-3"><?= __('login') ?></button>
            </form>
        </div>

        <!-- REGISTER PANEL -->
        <div id="pageRegisterPanel" class="modal-tab-panel">
            <form action="core/actions.php" method="POST">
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
    </div>
</div>

<script>
function switchPageTab(tab) {
    document.getElementById('pageLoginPanel').classList.remove('active');
    document.getElementById('pageRegisterPanel').classList.remove('active');
    document.getElementById('pageForgotPanel').classList.remove('active');
    document.getElementById('pageTabLogin').classList.remove('active');
    document.getElementById('pageTabRegister').classList.remove('active');
    document.getElementById('pageTabForgot').classList.remove('active');
    
    const title = document.getElementById('pageAuthTitle');
    const desc = document.getElementById('pageAuthDesc');
    
    if (tab === 'login') {
        document.getElementById('pageLoginPanel').classList.add('active');
        document.getElementById('pageTabLogin').classList.add('active');
        if (title) title.textContent = "<?= __('welcome_back') ?>";
        if (desc) desc.textContent = "<?= __('sign_in_desc') ?>";
    } else if (tab === 'register') {
        document.getElementById('pageRegisterPanel').classList.add('active');
        document.getElementById('pageTabRegister').classList.add('active');
        if (title) title.textContent = "<?= __('create_account') ?>";
        if (desc) desc.textContent = "<?= __('create_account_desc', 'Join us today for exclusive offers and faster checkout.') ?>";
    } else {
        document.getElementById('pageForgotPanel').classList.add('active');
        document.getElementById('pageTabForgot').classList.add('active');
        if (title) title.textContent = "<?= __('forgot_password_title', 'Forgot Password') ?>";
        if (desc) desc.textContent = "<?= __('forgot_password_desc', 'Enter your email address and we will send you a link to reset your password.') ?>";
    }
}
</script>

<?php require_once 'includes/footer.php'; ?>
