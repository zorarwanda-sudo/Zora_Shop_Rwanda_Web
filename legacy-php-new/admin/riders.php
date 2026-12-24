<?php
require_once __DIR__ . '/../core/config.php';

if (!isset($_SESSION['user_id']) || !in_array($_SESSION['role'], ['admin', 'store_manager'])) {
    header("Location: ../index.php");
    exit;
}

if (isset($_GET['delete'])) {
    $id = (int)$_GET['delete'];
    trash_archive_user($conn, $id, ['rider']);
    header("Location: riders.php?msg=" . urlencode("Rider moved to Trash."));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'add_rider') {
    $first_name = clean_input($conn, $_POST['first_name']);
    $last_name = clean_input($conn, $_POST['last_name']);
    $email = clean_input($conn, $_POST['email']);
    $phone = clean_input($conn, $_POST['phone'] ?? '');
    $raw_password = $_POST['password'];
    $password = password_hash($raw_password, PASSWORD_DEFAULT);
    
    $check = mysqli_query($conn, "SELECT id FROM users WHERE email = '$email'");
    if (mysqli_num_rows($check) > 0) {
        $error = "Email already exists!";
    } else {
        mysqli_query($conn, "INSERT INTO users (first_name, last_name, email, phone, password, role) VALUES ('$first_name', '$last_name', '$email', '$phone', '$password', 'rider')");
        
        // Send email to new rider
        require_once __DIR__ . '/../core/mailer.php';
        $subject = "Welcome to Zora - Delivery Rider Account";
        
        $login_link = BASE_URL . "index.php?auth=1";
        
        $htmlBody = "<div style='font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #ddd; border-radius: 8px; overflow: hidden;'>";
        $htmlBody .= "<div style='background-color: #0b3d6e; padding: 20px; text-align: center; color: white;'>";
        $htmlBody .= "<h1 style='margin: 0; font-size: 24px;'>Zora Online Shopping Rwanda</h1>";
        $htmlBody .= "</div>";
        $htmlBody .= "<div style='padding: 20px;'>";
        $htmlBody .= "<h2 style='color: #0b3d6e;'>Hello $first_name $last_name,</h2>";
        $htmlBody .= "<p>Your <strong>Delivery Rider</strong> account has been created successfully.</p>";
        $htmlBody .= "<p>Here are your login credentials:</p>";
        $htmlBody .= "<div style='background-color: #f1f3f5; padding: 15px; border-radius: 6px; margin: 15px 0;'>";
        $htmlBody .= "<p style='margin: 0;'><strong>Username/Email:</strong> $email</p>";
        $htmlBody .= "<p style='margin: 0;'><strong>Password:</strong> $raw_password</p>";
        $htmlBody .= "</div>";
        $htmlBody .= "<p style='text-align: center; margin-top: 30px;'>";
        $htmlBody .= "<a href='$login_link' style='background-color: #ff9900; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;'>Login to your Panel</a>";
        $htmlBody .= "</p>";
        $htmlBody .= "</div>";
        $htmlBody .= "<div style='background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #666;'>";
        $htmlBody .= "<p>If you have any questions, please contact the main administrator.</p>";
        $htmlBody .= "</div></div>";
        
        sendMail($email, "$first_name $last_name", $subject, $htmlBody);

        header("Location: riders.php?msg=" . urlencode("Rider added successfully and login credentials sent via email."));
        exit;
    }
}

require_once 'includes/header.php';

// Comprehensive query with detailed delivery performance stats
$query = mysqli_query($conn, "SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.profile_picture, u.created_at, 
    COUNT(o.id) as total_orders,
    SUM(CASE WHEN o.status = 'Delivered' THEN 1 ELSE 0 END) as delivered_orders,
    SUM(CASE WHEN o.status IN ('Shipped', 'Processing', 'Delivery Requested') THEN 1 ELSE 0 END) as active_orders
    FROM users u
    LEFT JOIN orders o ON o.rider_id = u.id AND o.deleted_at IS NULL
    WHERE u.role = 'rider' 
    GROUP BY u.id 
    ORDER BY u.created_at DESC");

// Overview Metrics
$total_riders = mysqli_num_rows($query);
$metrics_q = mysqli_query($conn, "SELECT 
    COUNT(id) as total_assigned,
    SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) as total_delivered,
    SUM(CASE WHEN status IN ('Shipped', 'Processing', 'Delivery Requested') THEN 1 ELSE 0 END) as in_transit
    FROM orders WHERE rider_id IS NOT NULL AND deleted_at IS NULL");
$metrics = mysqli_fetch_assoc($metrics_q);
?>

<!-- Header Actions -->
<div class="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
    <button class="btn btn-sm btn-primary fw-bold shadow-sm rounded-3" data-bs-toggle="modal" data-bs-target="#addRiderModal">
        <i class="fas fa-user-plus me-1"></i> Add New Rider
    </button>
</div>

<?php if(isset($_GET['msg'])): ?>
    <div class="alert alert-success alert-dismissible fade show shadow-sm" role="alert">
        <i class="fas fa-check-circle me-2"></i> <?= htmlspecialchars($_GET['msg']) ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
<?php endif; ?>

<?php if(isset($error)): ?>
    <div class="alert alert-danger alert-dismissible fade show shadow-sm" role="alert">
        <i class="fas fa-exclamation-triangle me-2"></i> <?= htmlspecialchars($error) ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
<?php endif; ?>

<!-- KPI Overview Cards -->
<div class="row g-3 mb-3">
    <div class="col-6 col-lg-3">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3">
            <div class="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
                <i class="fas fa-users-cog"></i>
            </div>
            <div>
                <small class="text-muted text-uppercase fw-bold" style="font-size:0.66rem; letter-spacing:0.5px;">Active Fleet</small>
                <div class="fw-bold mb-0" style="font-size: 1.15rem; color: var(--text);"><?= number_format($total_riders) ?> <span class="fw-normal text-muted" style="font-size: 0.76rem;">Riders</span></div>
            </div>
        </div>
    </div>
    <div class="col-6 col-lg-3">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3">
            <div class="admin-kpi-icon-sm bg-info bg-opacity-10 text-info">
                <i class="fas fa-boxes"></i>
            </div>
            <div>
                <small class="text-muted text-uppercase fw-bold" style="font-size:0.66rem; letter-spacing:0.5px;">Total Assigned</small>
                <div class="fw-bold mb-0" style="font-size: 1.15rem; color: var(--text);"><?= number_format($metrics['total_assigned'] ?? 0) ?> <span class="fw-normal text-muted" style="font-size: 0.76rem;">Orders</span></div>
            </div>
        </div>
    </div>
    <div class="col-6 col-lg-3">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3">
            <div class="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
                <i class="fas fa-check-double"></i>
            </div>
            <div>
                <small class="text-muted text-uppercase fw-bold" style="font-size:0.66rem; letter-spacing:0.5px;">Delivered</small>
                <div class="fw-bold mb-0" style="font-size: 1.15rem; color: var(--text);"><?= number_format($metrics['total_delivered'] ?? 0) ?> <span class="fw-normal text-muted" style="font-size: 0.76rem;">Orders</span></div>
            </div>
        </div>
    </div>
    <div class="col-6 col-lg-3">
        <div class="admin-card p-3 h-100 d-flex align-items-center gap-3">
            <div class="admin-kpi-icon-sm bg-warning bg-opacity-10 text-warning">
                <i class="fas fa-shipping-fast"></i>
            </div>
            <div>
                <small class="text-muted text-uppercase fw-bold" style="font-size:0.66rem; letter-spacing:0.5px;">In Transit</small>
                <div class="fw-bold mb-0" style="font-size: 1.15rem; color: var(--text);"><?= number_format($metrics['in_transit'] ?? 0) ?> <span class="fw-normal text-muted" style="font-size: 0.76rem;">Active</span></div>
            </div>
        </div>
    </div>
</div>

<!-- Riders Table Container -->
<div class="admin-card overflow-hidden mb-3">
    <!-- Search & Filter Toolbar -->
    <div class="p-3 bg-white border-bottom d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div class="d-flex align-items-center gap-2">
            <span class="fw-bold text-dark fs-5">All Registered Riders</span>
            <span class="badge bg-light text-muted border rounded-pill"><?= $total_riders ?> Total</span>
        </div>
        <div style="min-width: 280px;">
            <div class="input-group">
                <span class="input-group-text bg-light border-end-0 text-muted"><i class="fas fa-search"></i></span>
                <input type="text" id="rider_table_search" class="form-control border-start-0 bg-light" placeholder="Search rider by name, phone, or email...">
            </div>
        </div>
    </div>

    <!-- Table -->
    <div class="table-responsive">
        <table class="table admin-table align-middle mb-0" id="ridersTable">
            <thead>
                <tr>
                    <th style="width: 50px;">No</th>
                    <th>Rider Info</th>
                    <th>Contact & Actions</th>
                    <th>Assigned Deliveries</th>
                    <th>Fulfillment Rate</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th style="width: 130px;" class="text-end">Actions</th>
                </tr>
            </thead>
            <tbody>
                <?php if($total_riders == 0): ?>
                <tr>
                    <td colspan="8" class="text-center py-5">
                        <div class="text-muted">
                            <i class="fas fa-motorcycle fa-3x mb-3 text-secondary opacity-50"></i>
                            <h5 class="fw-bold text-dark">No delivery riders yet</h5>
                            <p class="small text-muted mb-3">Add delivery riders to assign customer orders for fast dispatch.</p>
                            <button class="btn btn-primary btn-sm rounded-pill px-4 fw-bold" data-bs-toggle="modal" data-bs-target="#addRiderModal">
                                <i class="fas fa-plus me-1"></i> Add First Rider
                            </button>
                        </div>
                    </td>
                </tr>
                <?php else: 
                    $row_idx = 1;
                    mysqli_data_seek($query, 0);
                    while($row = mysqli_fetch_assoc($query)): 
                        $total = (int)$row['total_orders'];
                        $delivered = (int)$row['delivered_orders'];
                        $active = (int)$row['active_orders'];
                        $rate = $total > 0 ? round(($delivered / $total) * 100) : 100;
                        $clean_phone = preg_replace('/[^0-9]/', '', $row['phone'] ?? '');
                        if (str_starts_with($clean_phone, '0')) {
                            $clean_phone = '250' . substr($clean_phone, 1);
                        }
                ?>
                <tr data-search="<?= strtolower($row['first_name'] . ' ' . $row['last_name'] . ' ' . $row['email'] . ' ' . $row['phone']) ?>">
                    <td class="text-muted fw-bold"><?= $row_idx++ ?></td>
                    <td>
                        <div class="d-flex align-items-center gap-3">
                            <div class="rounded-circle shadow-xs d-flex align-items-center justify-content-center text-white fw-bold" style="width:42px;height:42px;background: linear-gradient(135deg, #0b3d6e 0%, #175a9e 100%); flex-shrink:0;">
                                <?php if(!empty($row['profile_picture'])): ?>
                                    <img src="../uploads/<?= htmlspecialchars($row['profile_picture']) ?>" class="rounded-circle" style="width:100%;height:100%;object-fit:cover;">
                                <?php else: ?>
                                    <?= strtoupper(substr($row['first_name'], 0, 1) . substr($row['last_name'], 0, 1)) ?>
                                <?php endif; ?>
                            </div>
                            <div>
                                <div class="fw-bold text-dark fs-6"><?= htmlspecialchars($row['first_name'] . ' ' . $row['last_name']) ?></div>
                                <div class="d-flex align-items-center gap-2">
                                    <span class="badge bg-light text-muted border px-2 py-0" style="font-size:0.75rem;">ID #RD-<?= str_pad($row['id'], 4, '0', STR_PAD_LEFT) ?></span>
                                    <span class="text-muted small"><?= htmlspecialchars($row['email']) ?></span>
                                </div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="d-flex align-items-center gap-1">
                            <?php if(!empty($row['phone'])): ?>
                                <a href="tel:<?= htmlspecialchars($row['phone']) ?>" class="btn btn-sm btn-light border rounded-pill px-2 py-1 text-primary fw-semibold" title="Call Rider">
                                    <i class="fas fa-phone-alt me-1 text-success"></i> <?= htmlspecialchars($row['phone']) ?>
                                </a>
                                <a href="https://wa.me/<?= $clean_phone ?>" target="_blank" class="btn btn-sm btn-success rounded-circle shadow-xs" style="width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;" title="Chat on WhatsApp">
                                    <i class="fab fa-whatsapp"></i>
                                </a>
                            <?php else: ?>
                                <span class="text-muted small italic">No phone added</span>
                            <?php endif; ?>
                        </div>
                    </td>
                    <td>
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-light text-dark border px-3 py-2 rounded-pill fw-bold">
                                <i class="fas fa-box me-1 text-primary"></i> <?= $total ?> total
                            </span>
                            <?php if($active > 0): ?>
                                <span class="badge bg-warning bg-opacity-15 text-dark border border-warning px-2 py-1 rounded-pill small fw-semibold">
                                    <i class="fas fa-clock me-1 text-warning"></i> <?= $active ?> in transit
                                </span>
                            <?php endif; ?>
                        </div>
                    </td>
                    <td>
                        <div style="min-width: 110px;">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                                <span class="small fw-bold text-dark"><?= $delivered ?>/<?= $total ?></span>
                                <span class="small fw-bold text-success"><?= $rate ?>%</span>
                            </div>
                            <div class="progress" style="height: 6px;">
                                <div class="progress-bar bg-success" role="progressbar" style="width: <?= $rate ?>%"></div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-3 py-2 rounded-pill fw-semibold">
                            <i class="fas fa-check-circle me-1"></i> Active
                        </span>
                    </td>
                    <td class="text-muted small">
                        <?= date('M d, Y', strtotime($row['created_at'])) ?>
                    </td>
                    <td class="text-end">
                        <div class="dropdown d-inline-block">
                            <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                                <i class="fas fa-ellipsis-v"></i>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                <li>
                                    <button type="button" class="dropdown-item" onclick="editRider(<?= htmlspecialchars(json_encode($row), ENT_QUOTES, 'UTF-8') ?>)">
                                        <i class="fas fa-edit me-2 text-primary" style="width: 16px;"></i> Edit Rider
                                    </button>
                                </li>
                                <li>
                                    <a class="dropdown-item" href="orders.php?search=<?= urlencode($row['first_name']) ?>">
                                        <i class="fas fa-truck me-2 text-warning" style="width: 16px;"></i> View Deliveries
                                    </a>
                                </li>
                                <?php if(!empty($row['phone'])): ?>
                                <li>
                                    <a class="dropdown-item" href="tel:<?= htmlspecialchars($row['phone']) ?>">
                                        <i class="fas fa-phone-alt me-2 text-success" style="width: 16px;"></i> Call Rider
                                    </a>
                                </li>
                                <li>
                                    <a class="dropdown-item" href="https://wa.me/<?= preg_replace('/[^0-9]/', '', $row['phone']) ?>" target="_blank">
                                        <i class="fab fa-whatsapp me-2 text-success" style="width: 16px;"></i> WhatsApp
                                    </a>
                                </li>
                                <?php endif; ?>
                                <?php if(!empty($row['email'])): ?>
                                <li>
                                    <a class="dropdown-item" href="mailto:<?= htmlspecialchars($row['email']) ?>">
                                        <i class="fas fa-envelope me-2 text-info" style="width: 16px;"></i> Email Rider
                                    </a>
                                </li>
                                <?php endif; ?>
                                <li><hr class="dropdown-divider"></li>
                                <li>
                                    <a class="dropdown-item text-danger" href="riders.php?delete=<?= $row['id'] ?>" onclick="return customConfirm(event, 'Are you sure you want to remove this rider?');">
                                        <i class="fas fa-trash me-2" style="width: 16px;"></i> Remove Rider
                                    </a>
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

<!-- Add Rider Modal -->
<div class="modal fade" id="addRiderModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <form class="modal-content border-0 shadow-lg rounded-4 overflow-hidden" method="POST" action="riders.php">
      <div class="modal-header bg-primary text-white p-4">
        <h5 class="modal-title fw-bold"><i class="fas fa-user-plus me-2"></i> Add Delivery Rider</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body p-4">
        <input type="hidden" name="action" value="add_rider">
        <div class="row g-3">
            <div class="col-md-6">
                <label class="form-label fw-semibold text-dark">First Name <span class="text-danger">*</span></label>
                <input type="text" name="first_name" class="form-control" placeholder="e.g. John" required>
            </div>
            <div class="col-md-6">
                <label class="form-label fw-semibold text-dark">Last Name <span class="text-danger">*</span></label>
                <input type="text" name="last_name" class="form-control" placeholder="e.g. Mugisha" required>
            </div>
            <div class="col-12">
                <label class="form-label fw-semibold text-dark">Email Address (Login ID) <span class="text-danger">*</span></label>
                <input type="email" name="email" class="form-control" placeholder="rider@zorarwanda.com" required>
            </div>
            <div class="col-12">
                <label class="form-label fw-semibold text-dark">Phone Number <span class="text-danger">*</span></label>
                <input type="text" name="phone" class="form-control" placeholder="078... or +250..." required>
            </div>
            <div class="col-12">
                <label class="form-label fw-semibold text-dark">Password <span class="text-danger">*</span></label>
                <input type="password" name="password" class="form-control" placeholder="Temporary login password" required>
                <small class="text-muted">A welcome email with these credentials will be automatically sent to the rider.</small>
            </div>
        </div>
      </div>
      <div class="modal-footer bg-light p-3 border-top">
        <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
        <button type="submit" class="btn btn-primary rounded-pill px-4 fw-bold shadow-sm">
            <i class="fas fa-check-circle me-1"></i> Register Rider
        </button>
      </div>
    </form>
  </div>
</div>

<!-- Edit Rider Modal -->
<div class="modal fade" id="editRiderModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <form class="modal-content border-0 shadow-lg rounded-4 overflow-hidden" method="POST" action="actions.php">
      <input type="hidden" name="action" value="update_staff">
      <input type="hidden" name="id" id="edit_rider_id">
      <div class="modal-header bg-dark text-white p-4">
        <h5 class="modal-title fw-bold"><i class="fas fa-user-edit me-2 text-accent"></i> Edit Rider Details</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body p-4">
        <div class="row g-3">
            <div class="col-md-6">
                <label class="form-label fw-semibold text-dark">First Name</label>
                <input type="text" name="first_name" id="edit_rider_fname" class="form-control" required>
            </div>
            <div class="col-md-6">
                <label class="form-label fw-semibold text-dark">Last Name</label>
                <input type="text" name="last_name" id="edit_rider_lname" class="form-control" required>
            </div>
            <div class="col-12">
                <label class="form-label fw-semibold text-dark">Email Address</label>
                <input type="email" name="email" id="edit_rider_email" class="form-control" required>
            </div>
            <div class="col-12">
                <label class="form-label fw-semibold text-dark">Phone Number</label>
                <input type="text" name="phone" id="edit_rider_phone" class="form-control">
            </div>
            <div class="col-12">
                <label class="form-label fw-semibold text-dark">Reset Password <span class="fw-normal text-muted">(Leave blank to keep existing)</span></label>
                <input type="password" name="password" class="form-control" placeholder="Enter new password">
            </div>
        </div>
      </div>
      <div class="modal-footer bg-light p-3 border-top">
        <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
        <button type="submit" class="btn btn-primary rounded-pill px-4 fw-bold shadow-sm">Save Changes</button>
      </div>
    </form>
  </div>
</div>

<script>
function editRider(rider) {
    document.getElementById('edit_rider_id').value = rider.id;
    document.getElementById('edit_rider_fname').value = rider.first_name;
    document.getElementById('edit_rider_lname').value = rider.last_name;
    document.getElementById('edit_rider_email').value = rider.email;
    document.getElementById('edit_rider_phone').value = rider.phone || '';
    
    let modalEl = document.getElementById('editRiderModal');
    let modal = bootstrap.Modal.getInstance(modalEl);
    if(!modal) { modal = new bootstrap.Modal(modalEl); }
    modal.show();
}

// Client-side Live Search for Riders Table
document.getElementById('rider_table_search').addEventListener('input', function() {
    const term = this.value.toLowerCase().trim();
    const rows = document.querySelectorAll('#ridersTable tbody tr');
    rows.forEach(row => {
        const text = row.getAttribute('data-search') || '';
        row.style.display = text.includes(term) ? '' : 'none';
    });
});
</script>

<?php require_once 'includes/footer.php'; ?>
