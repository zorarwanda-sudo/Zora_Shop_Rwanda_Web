<?php
require_once 'includes/header.php';

$query = mysqli_query($conn, "SELECT id, first_name, last_name, email, created_at, (SELECT COUNT(id) FROM orders WHERE user_id = users.id) as order_count FROM users WHERE role = 'user' ORDER BY created_at DESC");
?>
<div class="admin-card overflow-hidden">
    <div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 rounded-0" data-customer-bulk-bar style="background: var(--bg3); border-bottom: 1px solid var(--border);">
        <span class="fw-semibold count-selected">0 selected</span>
        <button type="button" class="btn btn-sm btn-danger" onclick="submitBulkAction('bulk_delete_customers', 'Move the selected customers to Trash?', 'actions.php')"><i class="fas fa-trash-alt me-1"></i> Delete Selected</button>
    </div>
    <div class="table-responsive border-0">
        <table class="table admin-table align-middle mb-0">
            <thead>
                <tr>
                    <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select all visible customers"></th>
                    <th style="width:50px;">No</th>
                    <th>Customer ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Total Orders</th>
                    <th>Joined Date</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                <?php if(mysqli_num_rows($query) == 0): ?>
                <tr><td colspan="7" class="text-center text-muted py-4">No customers registered yet.</td></tr>
                <?php else: $row_count = 1; while($row = mysqli_fetch_assoc($query)): ?>
                <tr>
                    <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= (int)$row['id'] ?>"></td>
                    <td class="text-muted fw-bold"><?= $row_count++ ?></td>
                    <td class="text-muted fw-bold">#<?= str_pad($row['id'], 5, '0', STR_PAD_LEFT) ?></td>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <div class="rounded-circle bg-light border d-flex align-items-center justify-content-center text-primary fw-bold shadow-sm" style="width:32px;height:32px;font-size:0.85rem">
                                <?= strtoupper(substr($row['first_name'], 0, 1)) ?>
                            </div>
                            <span class="fw-semibold text-dark"><?= htmlspecialchars($row['first_name'] . ' ' . $row['last_name']) ?></span>
                        </div>
                    </td>
                    <td class="text-muted" style="font-size:0.85rem"><?= htmlspecialchars($row['email']) ?></td>
                    <td><span class="badge bg-light text-dark border rounded-pill px-3 py-1 shadow-sm"><i class="fas fa-shopping-bag me-1 text-primary"></i> <?= $row['order_count'] ?></span></td>
                    <td class="text-muted" style="font-size:0.85rem"><?= date('M d, Y', strtotime($row['created_at'])) ?></td>
                    <td>
                        <div class="dropdown">
                            <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                                <i class="fas fa-ellipsis-v"></i>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                <li>
                                    <a class="dropdown-item" href="orders.php?search=<?= urlencode($row['email']) ?>">
                                        <i class="fas fa-shopping-bag me-2 text-primary" style="width: 16px;"></i> View Orders
                                    </a>
                                </li>
                                <li>
                                    <a class="dropdown-item" href="mailto:<?= htmlspecialchars($row['email']) ?>">
                                        <i class="fas fa-envelope me-2 text-info" style="width: 16px;"></i> Send Email
                                    </a>
                                </li>
                                <li><hr class="dropdown-divider"></li>
                                <li>
                                    <button type="button" class="dropdown-item" data-bs-toggle="modal" data-bs-target="#changePasswordModal" 
                                            data-customer-id="<?= $row['id'] ?>" 
                                            data-customer-name="<?= htmlspecialchars($row['first_name'] . ' ' . $row['last_name']) ?>"
                                            data-customer-email="<?= htmlspecialchars($row['email']) ?>">
                                        <i class="fas fa-key me-2 text-warning" style="width: 16px;"></i> Change Password
                                    </button>
                                </li>
                            </ul>
                        </div>
                    </td>
                </tr>
                <?php endwhile; endif; ?>
            </tbody>
        </table>
    </div>
</div>

<!-- Change Password Modal -->
<div class="modal fade" id="changePasswordModal" tabindex="-1" aria-labelledby="changePasswordModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content admin-card p-0 border-0 shadow">
            <div class="modal-header border-bottom p-3 px-4">
                <h5 class="modal-title fw-bold" id="changePasswordModalLabel"><i class="fas fa-key text-warning me-2"></i> Change Customer Password</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <form action="actions.php" method="POST">
                <input type="hidden" name="action" value="admin_change_customer_password">
                <input type="hidden" name="customer_id" id="modalCustomerId">
                <div class="modal-body p-4">
                    <p class="text-muted small mb-3">
                        Updating password for <strong id="modalCustomerName" class="text-dark"></strong> (<span id="modalCustomerEmail"></span>).
                    </p>
                    <div class="mb-3">
                        <label class="form-label fw-bold">New Password</label>
                        <div class="input-group">
                            <input type="password" name="new_password" id="modalNewPassword" class="form-control" required minlength="6" placeholder="Enter new password">
                            <button class="btn btn-outline-secondary" type="button" onclick="togglePasswordVisibility('modalNewPassword', this)"><i class="fas fa-eye"></i></button>
                        </div>
                        <small class="text-muted">Must be at least 6 characters.</small>
                    </div>
                </div>
                <div class="modal-footer border-top p-3 px-4">
                    <button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
                    <button type="submit" class="btn btn-primary rounded-pill px-4"><i class="fas fa-check me-1"></i> Update Password</button>
                </div>
            </form>
        </div>
    </div>
</div>

<script>
document.addEventListener('DOMContentLoaded', function() {
    const changePasswordModal = document.getElementById('changePasswordModal');
    if (changePasswordModal) {
        changePasswordModal.addEventListener('show.bs.modal', function(event) {
            const button = event.relatedTarget;
            const id = button.getAttribute('data-customer-id');
            const name = button.getAttribute('data-customer-name');
            const email = button.getAttribute('data-customer-email');
            
            document.getElementById('modalCustomerId').value = id;
            document.getElementById('modalCustomerName').textContent = name;
            document.getElementById('modalCustomerEmail').textContent = email;
            document.getElementById('modalNewPassword').value = '';
        });
    }
});

function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('i');
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}
</script>

<?php require_once 'includes/footer.php'; ?>
