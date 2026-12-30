function toggleCart() {
    const sidebar = document.getElementById('cartSidebar');
    const overlay = document.getElementById('cartOverlay');
    if (sidebar) sidebar.classList.toggle('open');
    if (overlay) overlay.classList.toggle('open');
}

function openAuthModal(tab = 'login') {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.classList.add('open');
        const alertBox = document.getElementById('authAlert');
        if (alertBox) alertBox.classList.add('d-none');
        if (tab === 'forgot') {
            openForgotTab();
        } else if (tab === 'register') {
            const regBtn = document.getElementById('tabBtnRegister');
            switchModalTab('registerPanel', regBtn);
        } else {
            openLoginTab();
        }
    }
}

function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.classList.remove('open');
}

function switchModalTab(tabId, btn) {
    document.querySelectorAll('#authModal .modal-tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('#authModal .modal-tab-btn').forEach(b => b.classList.remove('active'));
    const panel = document.getElementById(tabId);
    if (panel) panel.classList.add('active');
    if (btn) btn.classList.add('active');
    
    // Dynamically adjust header title and description
    const titleEl = document.getElementById('authModalTitle');
    const descEl = document.getElementById('authModalDesc');
    const forgotBtn = document.getElementById('tabBtnForgot');
    
    if (tabId === 'forgotPanel') {
        if (forgotBtn) forgotBtn.style.display = 'block';
        if (titleEl) titleEl.textContent = titleEl.getAttribute('data-forgot-title') || 'Forgot Password';
        if (descEl) descEl.textContent = descEl.getAttribute('data-forgot-desc') || 'Enter your email address and we will send you a link to reset your password.';
    } else if (tabId === 'registerPanel') {
        if (forgotBtn) forgotBtn.style.display = 'none';
        if (titleEl) titleEl.textContent = titleEl.getAttribute('data-register-title') || 'Create Account';
        if (descEl) descEl.textContent = descEl.getAttribute('data-register-desc') || 'Join us today for exclusive offers and faster checkout.';
    } else {
        if (forgotBtn) forgotBtn.style.display = 'none';
        if (titleEl) titleEl.textContent = titleEl.getAttribute('data-login-title') || 'Welcome Back';
        if (descEl) descEl.textContent = descEl.getAttribute('data-login-desc') || 'Sign in to your account to continue.';
    }
}

function openForgotTab() {
    const forgotBtn = document.getElementById('tabBtnForgot');
    if (forgotBtn) forgotBtn.style.display = 'block';
    switchModalTab('forgotPanel', forgotBtn);
    const alertBox = document.getElementById('authAlert');
    if (alertBox) alertBox.classList.add('d-none');
}

function openLoginTab() {
    const loginBtn = document.getElementById('tabBtnLogin');
    switchModalTab('loginPanel', loginBtn);
    const alertBox = document.getElementById('authAlert');
    if (alertBox) alertBox.classList.add('d-none');
}

function handleAuth(event, type) {
    event.preventDefault();
    const form = event.target;

    // Run client-side field validation first
    if (window.ZoraValidator && !window.ZoraValidator.validateForm(form)) {
        return;
    }

    const formData = new FormData(form);
    const alertBox = document.getElementById('authAlert');
    
    if (type === 'register') {
        const pass = formData.get('password');
        const confirmPass = formData.get('confirm_password');
        const passInput = form.querySelector('input[name="password"]');
        const confirmPassInput = form.querySelector('input[name="confirm_password"]');
        
        if (pass !== confirmPass) {
            if (window.ZoraValidator && confirmPassInput) {
                window.ZoraValidator.showFieldError(confirmPassInput, 'Passwords do not match.');
                confirmPassInput.focus();
            }
            if (alertBox) {
                alertBox.classList.remove('d-none');
                alertBox.className = 'alert alert-danger mb-3';
                alertBox.style.borderLeft = '4px solid var(--danger)';
                alertBox.style.background = 'rgba(224,85,85,0.1)';
                alertBox.style.color = 'var(--danger)';
                alertBox.innerHTML = '<i class="fas fa-exclamation-circle me-2"></i>Passwords do not match.';
            }
            return;
        }
        
        // Strong password: >=8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character
        const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
        if (!strongRegex.test(pass)) {
            if (window.ZoraValidator && passInput) {
                window.ZoraValidator.showFieldError(passInput, 'Password must be at least 8 characters long, and contain at least 1 uppercase letter, 1 number, and 1 special character.');
                passInput.focus();
            }
            if (alertBox) {
                alertBox.classList.remove('d-none');
                alertBox.className = 'alert alert-danger mb-3';
                alertBox.style.borderLeft = '4px solid var(--danger)';
                alertBox.style.background = 'rgba(224,85,85,0.1)';
                alertBox.style.color = 'var(--danger)';
                alertBox.innerHTML = '<i class="fas fa-exclamation-circle me-2"></i>Password must be at least 8 characters long, and contain at least 1 uppercase letter, 1 number, and 1 special character.';
            }
            return;
        }
    }
    
    formData.append('ajax', '1');
    
    const submitBtn = form.querySelector('button[type="submit"]');
    const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>' + (type === 'forgot_password' ? 'Sending...' : 'Please wait...');
    }
    
    fetch('core/actions.php', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origBtnHtml;
        }
        alertBox.classList.remove('d-none');
        if (data.status === 'success') {
            alertBox.className = 'alert alert-success mb-3';
            alertBox.style.borderLeft = '4px solid var(--success)';
            alertBox.style.background = 'rgba(76,175,125,0.1)';
            alertBox.style.color = 'var(--success)';
            
            let successMsg = data.message;
            if (data.role === 'admin' || data.role === 'store_manager') {
                successMsg = '<i class="fas fa-shield-alt me-1"></i> Admin authenticated. Directing to Admin Dashboard...';
            } else if (data.role === 'data_entry') {
                successMsg = '<i class="fas fa-edit me-1"></i> Data Entry authenticated. Directing to Catalog...';
            } else if (data.role === 'rider') {
                successMsg = '<i class="fas fa-motorcycle me-1"></i> Rider authenticated. Directing to Rider Portal...';
            } else {
                successMsg = '<i class="fas fa-check-circle me-1"></i> ' + (data.message || 'Login successful!');
            }
            alertBox.innerHTML = successMsg;
            
            if (type === 'forgot_password') {
                form.reset();
                return;
            }
            
            // Direct redirect immediately according to role / authoritative redirect URL
            if (data.redirect) {
                const isLocalBrowser = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
                if (!isLocalBrowser && data.redirect.indexOf('localhost') !== -1) {
                    const userRole = (data.role || '').toLowerCase().trim();
                    const dest = (userRole === 'admin' || userRole === 'store_manager') ? 'admin/index.php' : (userRole === 'data_entry' ? 'admin/products.php' : (userRole === 'rider' ? 'admin/rider_dashboard.php' : 'user_panel.php'));
                    window.location.href = dest;
                    return;
                }
                window.location.href = data.redirect;
                return;
            }
            const userRole = (data.role || '').toLowerCase().trim();
            if (userRole === 'admin' || userRole === 'store_manager') {
                window.location.href = 'admin/index.php';
                return;
            } else if (userRole === 'data_entry') {
                window.location.href = 'admin/products.php';
                return;
            } else if (userRole === 'rider') {
                window.location.href = 'admin/rider_dashboard.php';
                return;
            } else {
                window.location.href = 'user_panel.php';
                return;
            }
        } else {
            alertBox.className = 'alert alert-danger mb-3';
            alertBox.style.borderLeft = '4px solid var(--danger)';
            alertBox.style.background = 'rgba(224,85,85,0.1)';
            alertBox.style.color = 'var(--danger)';
            alertBox.innerHTML = '<i class="fas fa-exclamation-circle me-2"></i>' + (data.message || 'An error occurred.');

            if (window.ZoraValidator && data.message) {
                const msgLower = data.message.toLowerCase();
                if (msgLower.includes('password') || msgLower.includes('incorrect password')) {
                    const passInput = form.querySelector('input[name="password"]');
                    if (passInput) window.ZoraValidator.showFieldError(passInput, data.message);
                } else if (msgLower.includes('email') || msgLower.includes('already exists') || msgLower.includes('not found') || msgLower.includes('user')) {
                    const emailInput = form.querySelector('input[name="email"]');
                    if (emailInput) window.ZoraValidator.showFieldError(emailInput, data.message);
                }
            }
        }
    })
    .catch(error => {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origBtnHtml;
        }
        console.error('Error:', error);
        alertBox.classList.remove('d-none');
        alertBox.className = 'alert alert-danger mb-3';
        alertBox.style.borderLeft = '4px solid var(--danger)';
        alertBox.style.background = 'rgba(224,85,85,0.1)';
        alertBox.style.color = 'var(--danger)';
        alertBox.innerHTML = '<i class="fas fa-exclamation-circle me-2"></i>An unexpected error occurred. Please try again.';
    });
}

function showToast(msg, isError = false) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast-msg ${isError ? 'error' : ''}`;
    toast.innerHTML = `<i class="fas ${isError ? 'fa-exclamation-circle' : 'fa-check-circle'} me-2"></i>${msg}`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.remove();
    }, 30000);
}

// Check URL params for messages (from actions.php redirects)
window.onload = function() {
    const urlParams = new URLSearchParams(window.location.search);
    const msg = urlParams.get('msg');
    const error = urlParams.get('error');
    if (msg) showToast(msg);
    if (error) showToast(error, true);
};

function toggleWishlist(productCode, element) {
    fetch('core/actions.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'action=toggle_wishlist&product_code=' + encodeURIComponent(productCode)
    })
    .then(response => response.json())
    .then(data => {
        if (data.status === 'error' && data.message === 'unauthorized') {
            if (typeof openAuthModal === 'function') {
                openAuthModal();
            }
        } else if (data.status === 'success') {
            if (data.action === 'added') {
                element.classList.add('active');
                showToast('Added to favorites!');
            } else {
                element.classList.remove('active');
                showToast('Removed from favorites.');
            }
        }
    })
    .catch(err => console.error(err));
}

function toggleChatPopup() {
    const chatPopup = document.getElementById('chatPopupWidget');
    const chatBtn = document.querySelector('.floating-chat-btn');
    if (chatPopup) {
        chatPopup.classList.toggle('open');
        if (chatBtn) {
            if (chatPopup.classList.contains('open')) {
                chatBtn.style.transform = 'scale(0)';
                chatBtn.style.opacity = '0';
                chatBtn.style.pointerEvents = 'none';
            } else {
                chatBtn.style.transform = 'scale(1)';
                chatBtn.style.opacity = '1';
                chatBtn.style.pointerEvents = 'auto';
            }
        }
    }
}

// Category Horizontal Scroll Manager
function initCategoryScroll() {
    const scrollContainer = document.getElementById('categoriesScroll');
    const prevBtn = document.getElementById('catScrollPrev');
    const nextBtn = document.getElementById('catScrollNext');
    if (!scrollContainer) return;

    function updateScrollState() {
        const maxScroll = scrollContainer.scrollWidth - scrollContainer.clientWidth;
        if (maxScroll <= 6) {
            scrollContainer.classList.add('justify-content-center');
            if (prevBtn) prevBtn.classList.add('disabled');
            if (nextBtn) nextBtn.classList.add('disabled');
            return;
        }

        scrollContainer.classList.remove('justify-content-center');

        if (prevBtn) {
            if (scrollContainer.scrollLeft <= 10) {
                prevBtn.classList.add('disabled');
            } else {
                prevBtn.classList.remove('disabled');
            }
        }

        if (nextBtn) {
            if (scrollContainer.scrollLeft >= maxScroll - 10) {
                nextBtn.classList.add('disabled');
            } else {
                nextBtn.classList.remove('disabled');
            }
        }
    }

    window.scrollCategories = function(direction) {
        const step = Math.max(scrollContainer.clientWidth * 0.75, 240);
        scrollContainer.scrollBy({ left: direction * step, behavior: 'smooth' });
    };

    scrollContainer.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    // Initial check after layout renders
    setTimeout(updateScrollState, 150);

    // Smooth Desktop Mouse Drag-to-Scroll
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let moved = false;

    scrollContainer.addEventListener('mousedown', (e) => {
        isDown = true;
        moved = false;
        scrollContainer.classList.add('is-dragging');
        startX = e.pageX - scrollContainer.offsetLeft;
        scrollLeft = scrollContainer.scrollLeft;
    });

    const stopDrag = () => {
        if (!isDown) return;
        isDown = false;
        scrollContainer.classList.remove('is-dragging');
    };

    scrollContainer.addEventListener('mouseleave', stopDrag);
    scrollContainer.addEventListener('mouseup', stopDrag);
    window.addEventListener('mouseup', stopDrag);

    scrollContainer.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        const x = e.pageX - scrollContainer.offsetLeft;
        const walk = (x - startX);
        if (Math.abs(walk) > 5) {
            moved = true;
        }
        scrollContainer.scrollLeft = scrollLeft - walk;
    });

    // Prevent accidental click during drag
    scrollContainer.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', (e) => {
            if (moved) {
                e.preventDefault();
                moved = false;
            }
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initCategoryScroll();
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('auth') || urlParams.has('login')) {
        if (typeof openAuthModal === 'function') {
            openAuthModal();
        }
    }

    function enhanceStorefrontSelect(select) {
        if (!select || select.multiple || select.closest('.admin-custom-select') || select.classList.contains('zora-store-select')) return;
        select.classList.add('zora-store-select');

        const wrapper = document.createElement('div');
        wrapper.className = 'admin-custom-select zora-store-custom-select';
        select.parentNode.insertBefore(wrapper, select);
        wrapper.appendChild(select);
        select.classList.add('admin-custom-native');

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'admin-custom-select-button';
        const menu = document.createElement('div');
        menu.className = 'admin-custom-select-menu';
        menu.zoraWrapper = wrapper;
        wrapper.append(button, menu);

        const sync = function () {
            button.textContent = select.options[select.selectedIndex]?.textContent.trim() || 'Select an option';
            button.disabled = select.disabled;
            menu.querySelectorAll('.admin-custom-select-option').forEach(function (item) {
                item.classList.toggle('is-selected', item.dataset.value === select.value);
            });
        };

        const closeMenu = function () {
            wrapper.classList.remove('is-open');
            menu.style.display = '';
            menu.style.position = '';
            menu.style.left = '';
            menu.style.top = '';
            menu.style.bottom = '';
            menu.style.right = '';
            menu.style.width = '';
            menu.style.maxHeight = '';
            if (menu.parentNode === document.body) wrapper.appendChild(menu);
        };

        const positionMenu = function () {
            const rect = button.getBoundingClientRect();
            document.body.appendChild(menu);
            menu.style.display = 'block';
            menu.style.position = 'fixed';
            menu.style.left = '0';
            menu.style.top = '0';
            menu.style.bottom = 'auto';
            menu.style.right = 'auto';
            menu.style.width = rect.width + 'px';
            menu.style.maxHeight = '260px';
            menu.style.zIndex = '100000';

            const estimatedHeight = Math.min(menu.scrollHeight || 260, 260);
            let left = rect.left;
            const viewportWidth = window.innerWidth;
            if (left + rect.width > viewportWidth - 8) left = viewportWidth - rect.width - 8;
            if (left < 8) left = 8;

            let top = rect.top - estimatedHeight - 5;
            if (top < 8) top = rect.bottom + 5;
            if (top + estimatedHeight > window.innerHeight - 8) {
                top = Math.max(8, window.innerHeight - estimatedHeight - 8);
            }
            menu.style.left = left + 'px';
            menu.style.top = top + 'px';
        };

        Array.from(select.options).forEach(function (option) {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'admin-custom-select-option';
            item.dataset.value = option.value;
            item.textContent = option.textContent.trim();
            item.addEventListener('click', function () {
                select.value = option.value;
                select.dispatchEvent(new Event('change', { bubbles: true }));
                sync();
                closeMenu();
            });
            menu.appendChild(item);
        });

        button.addEventListener('click', function () {
            document.querySelectorAll('.zora-store-custom-select.is-open').forEach(function (item) {
                if (item !== wrapper) item.classList.remove('is-open');
            });
            document.querySelectorAll('body > .admin-custom-select-menu').forEach(function (openMenu) {
                if (openMenu === menu) return;
                const openWrapper = openMenu.zoraWrapper || null;
                openMenu.style.display = '';
                openMenu.style.position = '';
                openMenu.style.left = '';
                openMenu.style.top = '';
                openMenu.style.bottom = '';
                openMenu.style.right = '';
                openMenu.style.width = '';
                openMenu.style.maxHeight = '';
                if (openWrapper) openWrapper.appendChild(openMenu);
            });
            if (wrapper.classList.toggle('is-open')) positionMenu();
            else closeMenu();
        });

        select.addEventListener('change', sync);
        sync();

        const optionObserver = new MutationObserver(function () {
            menu.innerHTML = '';
            Array.from(select.options).forEach(function (option) {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'admin-custom-select-option';
                item.dataset.value = option.value;
                item.textContent = option.textContent.trim();
                item.addEventListener('click', function () {
                    select.value = option.value;
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    sync();
                    closeMenu();
                });
                menu.appendChild(item);
            });
            sync();
        });
        optionObserver.observe(select, { childList: true, attributes: true });
    }

    document.querySelectorAll('select:not([multiple])').forEach(enhanceStorefrontSelect);
    const storefrontSelectObserver = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
            mutation.addedNodes.forEach(function (node) {
                if (node.nodeType !== 1) return;
                if (node.matches && node.matches('select')) enhanceStorefrontSelect(node);
                node.querySelectorAll && node.querySelectorAll('select:not([multiple])').forEach(enhanceStorefrontSelect);
            });
        });
    });
    storefrontSelectObserver.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('click', function (event) {
        if (event.target.closest('.zora-store-custom-select')) return;
        document.querySelectorAll('.zora-store-custom-select.is-open').forEach(function (wrapper) {
            const menu = wrapper.querySelector('.admin-custom-select-menu');
            wrapper.classList.remove('is-open');
            if (menu && menu.parentNode === document.body) wrapper.appendChild(menu);
            menu.style.display = '';
            menu.style.position = '';
            menu.style.left = '';
            menu.style.top = '';
            menu.style.bottom = '';
            menu.style.right = '';
            menu.style.width = '';
            menu.style.maxHeight = '';
        });
    });
});
