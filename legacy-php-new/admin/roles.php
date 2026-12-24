<?php
require_once 'includes/header.php';

$query = mysqli_query($conn, "SELECT u.*,
        (SELECT COUNT(*) FROM products p WHERE p.created_by = u.id) AS added_products_count,
        (SELECT COUNT(*) FROM products p WHERE p.created_by = u.id AND p.status = 'active') AS added_active_count,
        (SELECT COUNT(*) FROM products p WHERE p.created_by = u.id AND p.status = 'draft') AS added_draft_count
    FROM users u
    WHERE u.role IN ('admin', 'store_manager', 'data_entry')
    ORDER BY u.created_at ASC");
?>
<div class="d-flex justify-content-end align-items-center mb-2">
    <button class="btn btn-sm btn-primary" data-bs-toggle="modal" data-bs-target="#addStaffModal"><i class="fas fa-user-plus me-1"></i> Add Staff</button>
</div>

<?php if(isset($_GET['msg'])): ?>
<div class="alert alert-success border-0 shadow-sm rounded-3"><i class="fas fa-check-circle me-2"></i><?= htmlspecialchars($_GET['msg']) ?></div>
<?php endif; ?>

<?php if(isset($_GET['error'])): ?>
<div class="alert alert-danger border-0 shadow-sm rounded-3"><i class="fas fa-exclamation-circle me-2"></i><?= htmlspecialchars($_GET['error']) ?></div>
<?php endif; ?>

<!-- Add Staff Modal -->
<div class="modal fade" id="addStaffModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content border-0 shadow" style="border-radius: 12px;">
      <div class="modal-header border-bottom-0 pb-0">
        <h5 class="modal-title fw-bold"><i class="fas fa-user-plus me-2 text-primary"></i> Add Staff</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body">
        <form action="actions.php" method="POST">
            <input type="hidden" name="action" value="add_staff">
            <div class="mb-3">
                <label class="form-label">First Name</label>
                <input type="text" name="first_name" class="form-control" placeholder="e.g. Jean" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Last Name</label>
                <input type="text" name="last_name" class="form-control" placeholder="e.g. Bosco" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Email</label>
                <input type="email" name="email" class="form-control" placeholder="staff@zorarwanda.com" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Phone Number</label>
                <input type="text" name="phone" class="form-control" placeholder="078... or +250...">
            </div>
            <div class="mb-3">
                <label class="form-label">Password</label>
                <input type="password" name="password" class="form-control" placeholder="Temporary password" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Role</label>
                <select name="role" class="form-select" required>
                    <option value="store_manager">Store Manager (Orders, Inventory, Reports)</option>
                    <option value="data_entry">Data Entry (Add Products Only / Read-Only Categories)</option>
                    <option value="admin">Administrator (Full System Access)</option>
                </select>
            </div>
            <button type="submit" class="btn btn-success w-100 fw-bold">Add Staff</button>
        </form>
      </div>
    </div>
  </div>
</div>

<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_staff', 'Remove selected staff members?')">
            <i class="fas fa-trash-alt me-1"></i> Remove Selected
        </button>
    </div>
</div>

<div class="admin-card p-4">
    <table class="table admin-table align-middle">
        <thead>
            <tr>
                <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
                <th style="width:50px;">No</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Products Added</th>
                <th>Joined</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody>
            <?php $row_count = 1; while($row = mysqli_fetch_assoc($query)): ?>
            <tr>
                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= $row['id'] ?>" <?= $row['id'] == $_SESSION['user_id'] ? 'disabled title="Your account cannot be deleted"' : '' ?>></td>
                <td class="text-muted fw-bold"><?= $row_count++ ?></td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="rounded-circle bg-accent d-flex align-items-center justify-content-center text-white fw-bold" style="width:35px;height:35px;">
                            <?= strtoupper(substr($row['first_name'], 0, 1)) ?>
                        </div>
                        <div class="fw-bold"><?= htmlspecialchars($row['first_name'] . ' ' . $row['last_name']) ?></div>
                    </div>
                </td>
                <td class="text-muted"><?= htmlspecialchars($row['email']) ?></td>
                <td>
                    <?php
                    $role_badge = 'bg-primary';
                    $role_title = 'Administrator';
                    if ($row['role'] === 'store_manager') {
                        $role_badge = 'bg-info text-dark';
                        $role_title = 'Store Manager';
                    } elseif ($row['role'] === 'data_entry') {
                        $role_badge = 'bg-warning text-dark';
                        $role_title = 'Data Entry';
                    }
                    ?>
                    <span class="badge <?= $role_badge ?> px-2 py-1">
                        <?= $role_title ?>
                    </span>
                </td>
                <td>
                    <?php
                    $added_total = (int)($row['added_products_count'] ?? 0);
                    $added_active = (int)($row['added_active_count'] ?? 0);
                    $added_draft = (int)($row['added_draft_count'] ?? 0);
                    ?>
                    <a href="products.php?added_by=<?= (int)$row['id'] ?>" class="text-decoration-none d-inline-flex flex-column" title="View products added by <?= htmlspecialchars($row['first_name'] . ' ' . $row['last_name']) ?>">
                        <span class="badge <?= $added_total > 0 ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border' ?> px-2 py-1" style="width: fit-content;">
                            <i class="fas fa-box-open me-1"></i> <?= number_format($added_total) ?> <?= $added_total === 1 ? 'Product' : 'Products' ?>
                        </span>
                        <?php if ($added_total > 0): ?>
                            <small class="text-muted mt-1" style="font-size: 0.68rem;">
                                <?= $added_active ?> Active &bull; <?= $added_draft ?> Draft
                            </small>
                        <?php endif; ?>
                    </a>
                </td>
                <td class="text-muted"><?= date('M d, Y', strtotime($row['created_at'])) ?></td>
                <td>
                    <div class="dropdown">
                        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                <li>
                                    <button type="button" class="dropdown-item" onclick="editStaff(<?= htmlspecialchars(json_encode($row), ENT_QUOTES, 'UTF-8') ?>)">
                                        <i class="fas fa-edit me-2 text-primary" style="width: 16px;"></i> Edit Staff / Role
                                    </button>
                                </li>
                                <?php if(!empty($row['email'])): ?>
                                <li>
                                    <a class="dropdown-item" href="mailto:<?= htmlspecialchars($row['email']) ?>">
                                        <i class="fas fa-envelope me-2 text-info" style="width: 16px;"></i> Email Staff
                                    </a>
                                </li>
                                <?php endif; ?>
                                <li><hr class="dropdown-divider"></li>
                                <?php if($row['id'] != $_SESSION['user_id']): ?>
                                <li>
                                    <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Revoke staff access and delete this user?')">
                                        <input type="hidden" name="action" value="revoke_staff">
                                        <input type="hidden" name="id" value="<?= $row['id'] ?>">
                                        <button type="submit" class="dropdown-item text-danger">
                                            <i class="fas fa-user-slash me-2" style="width: 16px;"></i> Revoke Access / Delete
                                        </button>
                                    </form>
                                </li>
                                <?php else: ?>
                                <li>
                                    <span class="dropdown-item-text text-muted small">
                                        <i class="fas fa-user-check me-2 text-success"></i> Current Account (You)
                                    </span>
                                </li>
                                <?php endif; ?>
                            </ul>
                        </div>
                </td>
            </tr>
            <?php endwhile; ?>
        </tbody>
    </table>
</div>

<!-- Edit Staff Modal -->
<div class="modal fade" id="editStaffModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content border-0 shadow" style="border-radius: 12px;">
      <div class="modal-header border-bottom-0 pb-0">
        <h5 class="modal-title fw-bold"><i class="fas fa-user-edit me-2 text-primary"></i> Edit Staff Info</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body">
        <form action="actions.php" method="POST">
            <input type="hidden" name="action" value="update_staff">
            <input type="hidden" name="id" id="edit_staff_id">
            <div class="mb-3">
                <label class="form-label">First Name</label>
                <input type="text" name="first_name" id="edit_staff_fname" class="form-control" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Last Name</label>
                <input type="text" name="last_name" id="edit_staff_lname" class="form-control" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Email</label>
                <input type="email" name="email" id="edit_staff_email" class="form-control" required>
            </div>
            <div class="mb-3">
                <label class="form-label">Phone Number</label>
                <input type="text" name="phone" id="edit_staff_phone" class="form-control" placeholder="078... or +250...">
            </div>
            <div class="mb-3">
                <label class="form-label">Role</label>
                <select name="role" id="edit_staff_role" class="form-select" required>
                    <option value="store_manager">Store Manager (Orders, Inventory, Reports)</option>
                    <option value="data_entry">Data Entry (Add Products Only / Read-Only Categories)</option>
                    <option value="admin">Administrator (Full System Access)</option>
                </select>
            </div>
            <div class="mb-3">
                <label class="form-label">New Password <small class="text-muted">(Leave blank to keep current)</small></label>
                <input type="password" name="password" class="form-control" placeholder="Enter new password if changing">
            </div>
            <button type="submit" class="btn btn-primary w-100 fw-bold">Save Changes</button>
        </form>
      </div>
    </div>
  </div>
</div>

<script>
function editStaff(staff) {
    document.getElementById('edit_staff_id').value = staff.id;
    document.getElementById('edit_staff_fname').value = staff.first_name;
    document.getElementById('edit_staff_lname').value = staff.last_name;
    document.getElementById('edit_staff_email').value = staff.email;
    document.getElementById('edit_staff_phone').value = staff.phone || '';
    const roleSelect = document.getElementById('edit_staff_role');
    if (roleSelect) {
        roleSelect.value = staff.role || 'store_manager';
        roleSelect.dispatchEvent(new Event('change'));
    }
    
    let modalEl = document.getElementById('editStaffModal');
    let modal = bootstrap.Modal.getInstance(modalEl);
    if(!modal) { modal = new bootstrap.Modal(modalEl); }
    modal.show();
}
</script>

<div class="admin-card p-4 mt-4">
    <div class="d-flex justify-content-between align-items-center mb-3">
        <h4 class="m-0"><i class="fas fa-paint-roller me-2 text-accent"></i> Site Appearance</h4>
    </div>
    <form action="actions.php" method="POST" enctype="multipart/form-data">
        <input type="hidden" name="action" value="update_appearance">
        
        <div class="row g-4">
            <!-- Hero Background Image -->
            <div class="col-md-5">
                <?php
                $bg_query = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'site_background_image'");
                $current_bg = ($bg_query && mysqli_num_rows($bg_query) > 0) ? trim((string)mysqli_fetch_assoc($bg_query)['setting_value']) : '';
                $bg_rel = '';
                if ($current_bg !== '') {
                    if (file_exists(__DIR__ . '/../uploads/' . $current_bg)) {
                        $bg_rel = 'uploads/' . $current_bg;
                    } else {
                        $cand = product_image_url($current_bg);
                        if ($cand !== '' && file_exists(__DIR__ . '/../' . $cand)) {
                            $bg_rel = $cand;
                        }
                    }
                }
                if ($bg_rel === '') {
                    if (file_exists(__DIR__ . '/../uploads/hero_background_image.webp')) {
                        $bg_rel = 'uploads/hero_background_image.webp';
                    } elseif (file_exists(__DIR__ . '/../uploads/hero_background_image.png')) {
                        $bg_rel = 'uploads/hero_background_image.png';
                    }
                }
                $bg_preview = $bg_rel !== '' ? ('../' . $bg_rel . '?v=' . filemtime(__DIR__ . '/../' . $bg_rel)) : '';
                ?>
                <label class="form-label fw-bold"><i class="fas fa-image me-1 text-primary"></i> Hero Background Image</label>
                <div class="card p-2 border mb-2" style="background: var(--bg3); border-radius: 10px;">
                    <div class="d-flex align-items-center gap-3">
                        <?php if ($bg_preview !== ''): ?>
                            <img id="heroBgPreview" src="<?= htmlspecialchars($bg_preview) ?>" alt="Hero Background Image" style="width: 100px; height: 60px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border);">
                        <?php else: ?>
                            <div id="heroBgPlaceholder" class="d-flex align-items-center justify-content-center text-muted" style="width: 100px; height: 60px; border-radius: 6px; border: 1px dashed var(--border); background: var(--bg2);"><i class="fas fa-image fa-lg"></i></div>
                            <img id="heroBgPreview" src="" alt="Hero Background Image" style="display: none; width: 100px; height: 60px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border);">
                        <?php endif; ?>
                        <div class="min-w-0">
                            <div class="fw-bold" style="font-size: 0.9rem;">Hero Background Image</div>
                            <small class="text-muted d-block text-truncate" style="max-width: 180px;" id="heroBgName"><?= $current_bg ? htmlspecialchars($current_bg) : ($bg_rel !== '' ? basename($bg_rel) : 'No background set') ?></small>
                        </div>
                    </div>
                </div>
                <input type="file" name="bg_image" id="bgImageInput" class="form-control" accept="image/*" onchange="previewAppearanceImage(this, 'heroBgPreview', 'heroBgName')">
                <small class="text-muted mt-1 d-block">Recommended: 1920x600px wide image</small>
            </div>

            <!-- Website Logo -->
            <div class="col-md-4">
                <?php
                $logo_rel = file_exists(__DIR__ . '/../uploads/logo.png') ? 'uploads/logo.png' : (file_exists(__DIR__ . '/../uploads/logo.webp') ? 'uploads/logo.webp' : '');
                $logo_src = $logo_rel !== '' ? ('../' . $logo_rel . '?v=' . filemtime(__DIR__ . '/../' . $logo_rel)) : '../uploads/icon.png';
                ?>
                <label class="form-label fw-bold"><i class="fas fa-crown me-1 text-warning"></i> Website Logo</label>
                <div class="card p-2 border mb-2" style="background: var(--bg3); border-radius: 10px;">
                    <div class="d-flex align-items-center gap-3">
                        <div style="background: var(--bg2); padding: 5px 10px; border-radius: 6px; border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; width: 100px; height: 60px;">
                            <img id="logoPreview" src="<?= htmlspecialchars($logo_src) ?>" alt="Website Logo" style="max-width: 80px; max-height: 45px; object-fit: contain;">
                        </div>
                        <div>
                            <div class="fw-bold" style="font-size: 0.9rem;">Website Logo</div>
                            <small class="text-muted" id="logoName">logo.png</small>
                        </div>
                    </div>
                </div>
                <input type="file" name="logo_image" id="logoImageInput" class="form-control" accept="image/*" onchange="previewAppearanceImage(this, 'logoPreview', 'logoName')">
                <small class="text-muted mt-1 d-block">Recommended: Transparent PNG (approx. 200x60px)</small>
            </div>

            <!-- Font Family & Submit -->
            <div class="col-md-3 d-flex flex-column justify-content-between">
                <div>
                    <label class="form-label fw-bold"><i class="fas fa-font me-1 text-accent"></i> Font Family</label>
                    <?php
                    $font_query = mysqli_query($conn, "SELECT setting_value FROM settings WHERE setting_key = 'site_font_family'");
                    $current_font = ($font_query && mysqli_num_rows($font_query) > 0) ? htmlspecialchars_decode(mysqli_fetch_assoc($font_query)['setting_value']) : "'DM Sans', sans-serif";
                    
                    $fonts = [
                        "'DM Sans', sans-serif" => "DM Sans (Default)",
                        "'Roboto', sans-serif" => "Roboto",
                        "'Open Sans', sans-serif" => "Open Sans",
                        "'Montserrat', sans-serif" => "Montserrat",
                        "'Playfair Display', serif" => "Playfair Display",
                        "'Inter', sans-serif" => "Inter"
                    ];
                    ?>
                    <select name="font_family" class="form-select mb-3">
                        <?php foreach($fonts as $val => $label): ?>
                            <option value="<?= htmlspecialchars($val) ?>" <?= ($current_font === $val) ? 'selected' : '' ?>><?= $label ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div>
                    <button type="submit" class="btn btn-primary w-100 py-2 fw-bold shadow-sm"><i class="fas fa-save me-1"></i> Save Appearance</button>
                </div>
            </div>
        </div>
    </form>
</div>

<script>
function previewAppearanceImage(input, imgId, nameId) {
    if (input.files && input.files[0]) {
        const file = input.files[0];
        const reader = new FileReader();
        reader.onload = function(e) {
            const imgEl = document.getElementById(imgId);
            if (imgEl) { imgEl.src = e.target.result; imgEl.style.display = 'block'; }
            const ph = document.getElementById('heroBgPlaceholder');
            if (ph && imgId === 'heroBgPreview') { ph.style.display = 'none'; }
            if (nameId) document.getElementById(nameId).innerText = file.name + ' (Ready to save)';
        };
        reader.readAsDataURL(file);
    }
}
</script>

<?php require_once 'includes/footer.php'; ?>
