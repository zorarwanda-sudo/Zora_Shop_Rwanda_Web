<?php
require_once 'includes/rider_header.php';

$rider_id = (int)$_SESSION['user_id'];

// Get rider profile info
$rider_q = mysqli_query($conn, "SELECT first_name, last_name, email, phone, profile_picture FROM users WHERE id = $rider_id");
$rider = mysqli_fetch_assoc($rider_q);

// Rate per delivery (RWF)
$rate_per_delivery = 1000;

// Handle Status Updates from Rider
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'update_status') {
    $order_id = (int)$_POST['order_id'];
    $new_status = clean_input($conn, $_POST['status']);
    
    // Verify order is assigned to this rider
    $chk = mysqli_query($conn, "SELECT id, status FROM orders WHERE id = $order_id AND rider_id = $rider_id AND deleted_at IS NULL");
    if (mysqli_num_rows($chk) > 0) {
        $curr_order = mysqli_fetch_assoc($chk);
        
        // When marking Delivered, upload proof and submit as Delivery Requested for manager approval
        if ($new_status === 'Delivered') {
            $proof_filename = null;
            if (isset($_FILES['proof']) && $_FILES['proof']['error'] === UPLOAD_ERR_OK) {
                $ext = strtolower(pathinfo($_FILES['proof']['name'], PATHINFO_EXTENSION));
                if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'pdf'])) {
                    $proof_filename = 'proof_' . $order_id . '_' . time() . '.' . $ext;
                    $dest = '../uploads/' . $proof_filename;
                    if (move_uploaded_file($_FILES['proof']['tmp_name'], $dest)) {
                        mysqli_query($conn, "UPDATE orders SET delivery_proof = '$proof_filename' WHERE id = $order_id");
                    }
                }
            }
            
            // Set status to Delivery Requested
            $target_status = 'Delivery Requested';
            mysqli_query($conn, "UPDATE orders SET status = '$target_status' WHERE id = $order_id");
            log_activity($conn, 'rider_delivery_requested', "Rider submitted delivery proof for Order #$order_id", [
                'entity_type' => 'order',
                'entity_id' => $order_id,
                'entity_ref' => '#' . $order_id
            ]);
            $msg = "Order #$order_id marked as delivered. Proof submitted for admin confirmation.";
        } elseif ($new_status === 'Shipped') {
            mysqli_query($conn, "UPDATE orders SET status = 'Shipped' WHERE id = $order_id");
            log_activity($conn, 'rider_shipped', "Rider picked up Order #$order_id (Out for Delivery)", [
                'entity_type' => 'order',
                'entity_id' => $order_id,
                'entity_ref' => '#' . $order_id
            ]);
            $msg = "Order #$order_id picked up. Status changed to Out for Delivery.";
        } elseif ($new_status === 'Failed') {
            $reason = clean_input($conn, $_POST['fail_reason'] ?? 'Customer unavailable');
            mysqli_query($conn, "UPDATE orders SET status = 'Failed', order_notes = CONCAT(COALESCE(order_notes, ''), '\n[Rider Note: ', '$reason', ']') WHERE id = $order_id");
            log_activity($conn, 'rider_delivery_failed', "Rider reported delivery issue on Order #$order_id: $reason", [
                'entity_type' => 'order',
                'entity_id' => $order_id,
                'entity_ref' => '#' . $order_id,
                'metadata' => ['reason' => $reason, 'previous_status' => $curr_order['status'] ?? '', 'new_status' => 'Failed']
            ]);
            $msg = "Order #$order_id marked as Delivery Issue: $reason.";
        } else {
            mysqli_query($conn, "UPDATE orders SET status = '$new_status' WHERE id = $order_id");
            log_activity($conn, 'order_status_updated', "Rider updated Order #$order_id status to $new_status", [
                'entity_type' => 'order',
                'entity_id' => $order_id,
                'entity_ref' => '#' . $order_id
            ]);
            $msg = "Order #$order_id status updated.";
        }
        
        header("Location: rider_dashboard.php?msg=" . urlencode($msg));
        exit;
    }
}

// Calculate Rider Statistics
$stats_q = mysqli_query($conn, "SELECT 
    COUNT(*) as total_assigned,
    SUM(CASE WHEN status IN ('Shipped', 'Processing', 'Pending') THEN 1 ELSE 0 END) as total_active,
    SUM(CASE WHEN status IN ('Delivered', 'Delivery Requested') THEN 1 ELSE 0 END) as total_delivered,
    SUM(CASE WHEN status = 'Delivered' THEN total_amount ELSE 0 END) as total_collected
    FROM orders WHERE rider_id = $rider_id AND deleted_at IS NULL");
$stats = mysqli_fetch_assoc($stats_q);

$total_assigned = (int)($stats['total_assigned'] ?? 0);
$total_active = (int)($stats['total_active'] ?? 0);
$total_delivered = (int)($stats['total_delivered'] ?? 0);
$total_earnings = $total_delivered * $rate_per_delivery;

// Current view tab: 'active' or 'completed'
$current_tab = $_GET['tab'] ?? 'active';

// Query orders according to tab
if ($current_tab === 'completed') {
    $orders_query = mysqli_query($conn, "SELECT o.*, u.first_name as user_fname, u.last_name as user_lname, u.email as user_email 
        FROM orders o 
        LEFT JOIN users u ON o.user_id = u.id 
        WHERE o.rider_id = $rider_id AND o.status IN ('Delivered', 'Delivery Requested') AND o.deleted_at IS NULL 
        ORDER BY o.id DESC");
} else {
    // Active deliveries
    $orders_query = mysqli_query($conn, "SELECT o.*, u.first_name as user_fname, u.last_name as user_lname, u.email as user_email 
        FROM orders o 
        LEFT JOIN users u ON o.user_id = u.id 
        WHERE o.rider_id = $rider_id AND o.status NOT IN ('Delivered', 'Delivery Requested', 'Cancelled', 'Declined') AND o.deleted_at IS NULL 
        ORDER BY CASE 
            WHEN o.status = 'Shipped' THEN 1 
            WHEN o.status = 'Processing' THEN 2 
            ELSE 3 
        END, o.id ASC");
}

$orders = [];
$order_ids = [];
if ($orders_query) {
    while ($row = mysqli_fetch_assoc($orders_query)) {
        $orders[] = $row;
        $order_ids[] = (int)$row['id'];
    }
}

// Fetch package items for all fetched orders
$items_by_order = [];
if (!empty($order_ids)) {
    $ids_in = implode(',', $order_ids);
    $items_res = mysqli_query($conn, "SELECT oi.*, p.name as product_name, p.image as product_image 
        FROM order_items oi 
        LEFT JOIN products p ON oi.product_id = p.id 
        WHERE oi.order_id IN ($ids_in)");
    if ($items_res) {
        while ($item = mysqli_fetch_assoc($items_res)) {
            $items_by_order[$item['order_id']][] = $item;
        }
    }
}
?>

<!-- Rider Greeting & Status Card -->
<div class="card border-0 shadow-sm rounded-4 overflow-hidden mb-4" style="background: linear-gradient(135deg, #0b3d6e 0%, #0d4b87 100%); color: white;">
    <div class="card-body p-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div class="d-flex align-items-center gap-3">
            <div class="rounded-circle shadow-sm d-flex align-items-center justify-content-center text-primary fw-bold" style="width:68px;height:68px;background:#ffffff;border:3px solid rgba(255,255,255,0.3);flex-shrink:0;overflow:hidden;">
                <?php if(!empty($rider['profile_picture'])): ?>
                    <img src="../uploads/<?= htmlspecialchars($rider['profile_picture']) ?>" style="width:100%;height:100%;object-fit:cover;">
                <?php else: ?>
                    <i class="fas fa-motorcycle fa-2x" style="color:#0b3d6e;"></i>
                <?php endif; ?>
            </div>
            <div>
                <span class="badge bg-white bg-opacity-25 text-white rounded-pill px-3 py-1 mb-1 small fw-bold">
                    <i class="fas fa-id-badge me-1"></i> Delivery Partner
                </span>
                <h3 class="fw-bold mb-0 text-white"><?= htmlspecialchars($rider['first_name'] . ' ' . $rider['last_name']) ?></h3>
                <small class="text-white-50"><i class="fas fa-calendar-day me-1"></i> <?= date('l, F j, Y') ?></small>
            </div>
        </div>

        <div class="d-flex align-items-center gap-2">
            <span class="badge bg-success bg-opacity-20 text-white border border-success border-opacity-50 rounded-pill px-3 py-2 fw-semibold">
                <i class="fas fa-circle text-success me-1" style="font-size:0.6rem;"></i> On Duty & Available
            </span>
        </div>
    </div>
</div>

<?php if(isset($_GET['msg'])): ?>
    <div class="alert alert-success alert-dismissible fade show border-0 shadow-sm rounded-3 mb-4" role="alert">
        <i class="fas fa-check-circle me-2"></i> <?= htmlspecialchars($_GET['msg']) ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
<?php endif; ?>

<!-- Performance KPI Cards -->
<div class="row g-3 mb-4">
    <div class="col-4">
        <div class="card border-0 shadow-sm rounded-4 p-3 text-center h-100 bg-white">
            <div class="rounded-circle mx-auto d-flex align-items-center justify-content-center text-primary mb-2" style="width:44px;height:44px;background:rgba(11,61,110,0.1);">
                <i class="fas fa-shipping-fast fa-lg"></i>
            </div>
            <span class="d-block text-muted text-uppercase fw-bold" style="font-size:0.7rem; letter-spacing:0.5px;">Active Tasks</span>
            <h3 class="fw-bold text-dark mb-0"><?= $total_active ?></h3>
        </div>
    </div>
    <div class="col-4">
        <div class="card border-0 shadow-sm rounded-4 p-3 text-center h-100 bg-white">
            <div class="rounded-circle mx-auto d-flex align-items-center justify-content-center text-success mb-2" style="width:44px;height:44px;background:rgba(40,167,69,0.1);">
                <i class="fas fa-check-circle fa-lg"></i>
            </div>
            <span class="d-block text-muted text-uppercase fw-bold" style="font-size:0.7rem; letter-spacing:0.5px;">Delivered</span>
            <h3 class="fw-bold text-dark mb-0"><?= $total_delivered ?></h3>
        </div>
    </div>
    <div class="col-4">
        <div class="card border-0 shadow-sm rounded-4 p-3 text-center h-100 bg-white">
            <div class="rounded-circle mx-auto d-flex align-items-center justify-content-center text-accent mb-2" style="width:44px;height:44px;background:rgba(251,124,0,0.1);">
                <i class="fas fa-wallet fa-lg"></i>
            </div>
            <span class="d-block text-muted text-uppercase fw-bold" style="font-size:0.7rem; letter-spacing:0.5px;">My Earnings</span>
            <h3 class="fw-bold text-dark mb-0" style="font-size:1.35rem;"><?= number_format($total_earnings) ?> <span class="fs-6 fw-normal text-muted">RWF</span></h3>
        </div>
    </div>
</div>

<!-- Task View Selector (Active Tasks vs Completed History) -->
<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
    <div class="btn-group p-1 bg-white border rounded-pill shadow-xs" role="group">
        <a href="rider_dashboard.php?tab=active" class="btn rounded-pill px-4 fw-bold <?= $current_tab === 'active' ? 'btn-primary shadow-sm' : 'btn-light text-muted' ?>">
            <i class="fas fa-box-open me-2"></i> Active Tasks 
            <?php if($total_active > 0): ?>
                <span class="badge bg-warning text-dark rounded-pill ms-1"><?= $total_active ?></span>
            <?php endif; ?>
        </a>
        <a href="rider_dashboard.php?tab=completed" class="btn rounded-pill px-4 fw-bold <?= $current_tab === 'completed' ? 'btn-primary shadow-sm' : 'btn-light text-muted' ?>">
            <i class="fas fa-check-double me-2"></i> Completed Deliveries (<?= $total_delivered ?>)
        </a>
    </div>

    <!-- Client-side quick filter -->
    <div style="min-width: 250px;">
        <div class="input-group">
            <span class="input-group-text bg-white border-end-0 text-muted"><i class="fas fa-search"></i></span>
            <input type="text" id="order_filter_input" class="form-control bg-white border-start-0" placeholder="Filter by customer or order #...">
        </div>
    </div>
</div>

<!-- Order Delivery Cards List -->
<?php if(empty($orders)): ?>
    <div class="card border-0 shadow-sm rounded-4 p-5 text-center bg-white my-4">
        <div class="mb-3">
            <i class="fas fa-clipboard-check fa-4x text-muted opacity-50"></i>
        </div>
        <h4 class="fw-bold text-dark mb-2">
            <?= $current_tab === 'completed' ? 'No completed deliveries yet' : "You're all caught up!" ?>
        </h4>
        <p class="text-muted mb-0">
            <?= $current_tab === 'completed' ? 'Delivered orders will appear here for your delivery records.' : 'No active orders assigned right now. When the store manager assigns packages to you, they will appear here.' ?>
        </p>
    </div>
<?php else: ?>
    <div class="row g-4" id="riderOrdersGrid">
    <?php foreach($orders as $o): 
        $order_code = $o['order_number'] ?: ('Ord-' . $o['id']);
        $clean_phone = preg_replace('/[^0-9]/', '', $o['shipping_phone'] ?? '');
        if (str_starts_with($clean_phone, '0')) {
            $clean_phone = '250' . substr($clean_phone, 1);
        }
        $items = $items_by_order[$o['id']] ?? [];
        $is_shipped = ($o['status'] === 'Shipped');
        $is_delivered = in_array($o['status'], ['Delivered', 'Delivery Requested']);
        
        // Full destination string for navigation
        $dest_address = trim($o['shipping_address'] . ', ' . $o['shipping_city'] . ', ' . $o['shipping_state'] . ', Rwanda');
        $maps_url = "https://www.google.com/maps/search/?api=1&query=" . urlencode($dest_address);
        
        // WhatsApp greeting message
        $wa_msg = urlencode("Hello " . $o['shipping_name'] . ", this is your Zora Delivery Rider. I have your order (" . $order_code . "). Are you available for delivery at " . $o['shipping_address'] . "?");
        $wa_url = "https://wa.me/" . $clean_phone . "?text=" . $wa_msg;
    ?>
        <div class="col-lg-6 order-item-card" data-search="<?= strtolower($order_code . ' ' . $o['shipping_name'] . ' ' . $o['shipping_phone'] . ' ' . $o['shipping_city']) ?>">
            <div class="card h-100 rider-order-card shadow-sm border-0 rounded-4 overflow-hidden d-flex flex-column">
                
                <!-- Card Header: Order Code, Time & Status -->
                <div class="p-3 bg-white border-bottom d-flex justify-content-between align-items-center">
                    <div>
                        <span class="badge bg-light text-primary border border-primary border-opacity-25 px-2 py-1 rounded-pill fw-bold" style="font-size:0.85rem;">
                            <i class="fas fa-hashtag me-1"></i><?= htmlspecialchars($order_code) ?>
                        </span>
                        <small class="text-muted ms-2"><i class="far fa-clock me-1"></i><?= date('M d, H:i', strtotime($o['created_at'])) ?></small>
                    </div>

                    <div>
                        <?php if($o['status'] === 'Delivered'): ?>
                            <span class="badge bg-success rounded-pill px-3 py-2 fw-bold"><i class="fas fa-check-circle me-1"></i> Delivered</span>
                        <?php elseif($o['status'] === 'Delivery Requested'): ?>
                            <span class="badge bg-primary rounded-pill px-3 py-2 fw-bold"><i class="fas fa-hourglass-half me-1"></i> Pending Approval</span>
                        <?php elseif($o['status'] === 'Shipped'): ?>
                            <span class="badge bg-info text-dark rounded-pill px-3 py-2 fw-bold"><i class="fas fa-motorcycle me-1"></i> Out for Delivery</span>
                        <?php elseif($o['status'] === 'Failed'): ?>
                            <span class="badge bg-danger rounded-pill px-3 py-2 fw-bold"><i class="fas fa-exclamation-circle me-1"></i> Delivery Issue</span>
                        <?php else: ?>
                            <span class="badge bg-warning text-dark rounded-pill px-3 py-2 fw-bold"><i class="fas fa-box me-1"></i> Ready for Dispatch</span>
                        <?php endif; ?>
                    </div>
                </div>

                <div class="card-body p-4 d-flex flex-column gap-3">
                    
                    <!-- Customer Contact & Quick Actions -->
                    <div class="p-3 rounded-3 bg-light border">
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <div>
                                <small class="text-muted text-uppercase fw-bold" style="font-size:0.7rem;">Customer Details</small>
                                <h5 class="fw-bold text-dark mb-0"><?= htmlspecialchars($o['shipping_name']) ?></h5>
                            </div>
                        </div>

                        <div class="d-flex flex-wrap gap-2 mt-2">
                            <!-- Direct Call -->
                            <?php if(!empty($o['shipping_phone'])): ?>
                                <a href="tel:<?= htmlspecialchars($o['shipping_phone']) ?>" class="btn btn-outline-success fw-bold rounded-pill px-3 py-1 flex-grow-1 text-center shadow-xs">
                                    <i class="fas fa-phone-alt me-1"></i> Call <?= htmlspecialchars($o['shipping_phone']) ?>
                                </a>
                                <!-- WhatsApp Message -->
                                <a href="<?= $wa_url ?>" target="_blank" class="btn btn-success fw-bold rounded-pill px-3 py-1 shadow-xs" title="Chat on WhatsApp">
                                    <i class="fab fa-whatsapp me-1"></i> WhatsApp
                                </a>
                            <?php endif; ?>
                        </div>
                    </div>

                    <!-- Delivery Address & Google Maps Navigation -->
                    <div class="p-3 rounded-3 bg-light border">
                        <div class="d-flex justify-content-between align-items-start mb-1">
                            <small class="text-muted text-uppercase fw-bold" style="font-size:0.7rem;">
                                <i class="fas fa-map-marker-alt text-danger me-1"></i> Delivery Location
                            </small>
                            <a href="<?= $maps_url ?>" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill px-3 py-1 fw-bold shadow-xs">
                                <i class="fas fa-directions me-1"></i> Open in Maps
                            </a>
                        </div>
                        <div class="fw-bold text-dark mt-1">
                            <?= htmlspecialchars($o['shipping_address']) ?>
                        </div>
                        <div class="text-muted small">
                            <?= htmlspecialchars($o['shipping_city'] . ($o['shipping_state'] ? ', ' . $o['shipping_state'] : '')) ?>
                        </div>

                        <?php if(!empty($o['shipping_gate'])): ?>
                            <div class="alert alert-warning py-1 px-2 mt-2 mb-0 small rounded-2 fw-semibold border-warning">
                                <i class="fas fa-door-closed me-1"></i> Gate / Notes: <?= htmlspecialchars($o['shipping_gate']) ?>
                            </div>
                        <?php endif; ?>
                    </div>

                    <!-- Package Items to Deliver (Visual Inventory Check) -->
                    <div class="border rounded-3 p-3 bg-white">
                        <small class="text-muted text-uppercase fw-bold d-block mb-2" style="font-size:0.7rem;">
                            <i class="fas fa-shopping-bag text-primary me-1"></i> Package Items (<?= count($items) ?>)
                        </small>
                        
                        <?php if(empty($items)): ?>
                            <p class="text-muted small mb-0">No item details available.</p>
                        <?php else: ?>
                            <div class="d-flex flex-column gap-2">
                                <?php foreach($items as $it): ?>
                                    <div class="d-flex align-items-center gap-3 py-1 border-bottom border-light">
                                        <?php if(!empty($it['product_image'])): ?>
                                            <img src="../uploads/<?= htmlspecialchars($it['product_image']) ?>" class="item-thumbnail shadow-xs">
                                        <?php else: ?>
                                            <div class="item-thumbnail d-flex align-items-center justify-content-center text-muted">
                                                <i class="fas fa-box"></i>
                                            </div>
                                        <?php endif; ?>
                                        <div class="flex-grow-1">
                                            <div class="fw-bold text-dark small"><?= htmlspecialchars($it['product_name'] ?? 'Product') ?></div>
                                            <div class="text-muted" style="font-size:0.75rem;">
                                                <?= !empty($it['color']) ? '<span class="me-2">Color: ' . htmlspecialchars($it['color']) . '</span>' : '' ?>
                                                <?= !empty($it['size']) ? '<span>Size: ' . htmlspecialchars($it['size']) . '</span>' : '' ?>
                                            </div>
                                        </div>
                                        <div class="text-end">
                                            <span class="badge bg-light text-dark border fw-bold px-2 py-1">Qty: <?= (int)$it['quantity'] ?></span>
                                        </div>
                                    </div>
                                <?php endforeach; ?>
                            </div>
                        <?php endif; ?>
                    </div>

                    <!-- Payment Collection Banner -->
                    <div class="d-flex justify-content-between align-items-center p-3 rounded-3 <?= $o['payment_method'] === 'cod' ? 'bg-warning bg-opacity-15 border border-warning' : 'bg-light border' ?>">
                        <div>
                            <small class="text-muted text-uppercase fw-bold" style="font-size:0.7rem;">Payment Method</small>
                            <div class="fw-bold text-dark">
                                <?= $o['payment_method'] === 'cod' ? '<i class="fas fa-money-bill-wave text-success me-1"></i> Cash on Delivery' : '<i class="fas fa-mobile-alt text-primary me-1"></i> Paid / Online (MoMo)' ?>
                            </div>
                        </div>
                        <div class="text-end">
                            <small class="text-muted text-uppercase fw-bold" style="font-size:0.7rem;">Total to Collect</small>
                            <div class="fs-5 fw-bold text-dark">
                                <?= number_format($o['total_amount'], 0) ?> <span class="fs-6 text-muted">RWF</span>
                            </div>
                        </div>
                    </div>

                    <!-- Delivery Proof Preview if already uploaded -->
                    <?php if(!empty($o['delivery_proof'])): ?>
                        <div class="alert alert-success d-flex align-items-center justify-content-between p-2 mb-0 rounded-3">
                            <div class="d-flex align-items-center gap-2 small">
                                <i class="fas fa-check-circle text-success fs-5"></i>
                                <span class="fw-bold text-dark">Delivery Proof Uploaded</span>
                            </div>
                            <a href="../uploads/<?= htmlspecialchars($o['delivery_proof']) ?>" target="_blank" class="btn btn-sm btn-outline-success rounded-pill px-3 py-1 fw-bold">
                                View Proof
                            </a>
                        </div>
                    <?php endif; ?>

                    <!-- Action Controls for Rider (What Rider is Allowed to Do) -->
                    <div class="mt-auto pt-2">
                        <?php if($o['status'] === 'Delivered'): ?>
                            <div class="btn btn-success w-100 py-2 fw-bold rounded-3 disabled shadow-xs">
                                <i class="fas fa-check-double me-2"></i> Delivery Successfully Completed
                            </div>
                        <?php elseif($o['status'] === 'Delivery Requested'): ?>
                            <div class="btn btn-secondary w-100 py-2 fw-bold rounded-3 disabled shadow-xs">
                                <i class="fas fa-clock me-2"></i> Submitted for Admin Review
                            </div>
                        <?php elseif($o['status'] === 'Shipped'): ?>
                            <!-- Rider has picked up package and can confirm delivery with photo proof -->
                            <div class="d-flex flex-column gap-2">
                                <button type="button" class="btn btn-success rider-action-btn w-100 shadow-sm" onclick="openDeliverModal(<?= $o['id'] ?>, '<?= htmlspecialchars($order_code, ENT_QUOTES) ?>')">
                                    <i class="fas fa-camera me-2"></i> Complete Delivery & Upload Proof
                                </button>
                                <button type="button" class="btn btn-outline-danger btn-sm rounded-pill fw-bold" onclick="openIssueModal(<?= $o['id'] ?>, '<?= htmlspecialchars($order_code, ENT_QUOTES) ?>')">
                                    <i class="fas fa-exclamation-triangle me-1"></i> Report Delivery Issue / Customer Unavailable
                                </button>
                            </div>
                        <?php else: ?>
                            <!-- Order is assigned or pending: Rider clicks to Start Delivery -->
                            <form method="POST" action="rider_dashboard.php">
                                <input type="hidden" name="action" value="update_status">
                                <input type="hidden" name="order_id" value="<?= $o['id'] ?>">
                                <input type="hidden" name="status" value="Shipped">
                                <button type="submit" class="btn btn-primary rider-action-btn w-100 shadow-sm">
                                    <i class="fas fa-motorcycle me-2"></i> Start Delivery (Pick Up Package)
                                </button>
                            </form>
                        <?php endif; ?>
                    </div>

                </div>
            </div>
        </div>
    <?php endforeach; ?>
    </div>
<?php endif; ?>

<!-- Delivery Confirmation & Photo Proof Modal -->
<div class="modal fade" id="deliverOrderModal" tabindex="-1">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content border-0 shadow-lg rounded-4 overflow-hidden" method="POST" action="rider_dashboard.php" enctype="multipart/form-data">
            <input type="hidden" name="action" value="update_status">
            <input type="hidden" name="status" value="Delivered">
            <input type="hidden" name="order_id" id="modal_deliver_order_id" value="">

            <div class="modal-header bg-success text-white p-4">
                <h5 class="modal-title fw-bold">
                    <i class="fas fa-check-circle me-2"></i> Confirm Delivery
                </h5>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            
            <div class="modal-body p-4">
                <div class="text-center mb-3">
                    <div class="badge bg-light text-success border border-success px-3 py-2 rounded-pill fw-bold fs-6" id="modal_deliver_order_code">
                        Order #
                    </div>
                </div>

                <div class="mb-3">
                    <label class="form-label fw-bold text-dark">
                        <i class="fas fa-camera text-primary me-2"></i> Take Photo / Proof of Handover
                    </label>
                    <input type="file" name="proof" class="form-control form-control-lg bg-light" accept="image/*" capture="environment">
                    <small class="text-muted">Take a photo of the delivered package or handover to the customer as proof.</small>
                </div>

                <div class="p-3 bg-light rounded-3 border">
                    <div class="d-flex align-items-center gap-2 text-muted small">
                        <i class="fas fa-shield-alt text-success fs-5"></i>
                        <span>Once submitted, your delivery is recorded and your delivery fee will be credited.</span>
                    </div>
                </div>
            </div>

            <div class="modal-footer bg-light p-3 border-top">
                <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-success rounded-pill px-4 fw-bold shadow-sm">
                    <i class="fas fa-check-double me-1"></i> Submit Delivery
                </button>
            </div>
        </form>
    </div>
</div>

<!-- Delivery Issue / Failed Modal -->
<div class="modal fade" id="issueOrderModal" tabindex="-1">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content border-0 shadow-lg rounded-4 overflow-hidden" method="POST" action="rider_dashboard.php">
            <input type="hidden" name="action" value="update_status">
            <input type="hidden" name="status" value="Failed">
            <input type="hidden" name="order_id" id="modal_issue_order_id" value="">

            <div class="modal-header bg-danger text-white p-4">
                <h5 class="modal-title fw-bold">
                    <i class="fas fa-exclamation-triangle me-2"></i> Report Delivery Issue
                </h5>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            
            <div class="modal-body p-4">
                <div class="mb-3">
                    <label class="form-label fw-bold text-dark">Reason for Issue</label>
                    <select name="fail_reason" class="form-select form-select-lg" required>
                        <option value="Customer phone unreachable">Customer phone unreachable / switched off</option>
                        <option value="Customer not at destination">Customer not at address / requested reschedule</option>
                        <option value="Wrong delivery address provided">Wrong delivery address provided</option>
                        <option value="Customer refused package">Customer refused package</option>
                        <option value="Bad weather / road blocked">Bad weather / road inaccessible</option>
                    </select>
                </div>
                <small class="text-muted">The store manager will be notified to follow up with the customer.</small>
            </div>

            <div class="modal-footer bg-light p-3 border-top">
                <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-danger rounded-pill px-4 fw-bold shadow-sm">
                    Submit Issue Report
                </button>
            </div>
        </form>
    </div>
</div>

<script>
function openDeliverModal(orderId, orderCode) {
    document.getElementById('modal_deliver_order_id').value = orderId;
    document.getElementById('modal_deliver_order_code').innerText = '#' + orderCode;
    let modal = new bootstrap.Modal(document.getElementById('deliverOrderModal'));
    modal.show();
}

function openIssueModal(orderId, orderCode) {
    document.getElementById('modal_issue_order_id').value = orderId;
    let modal = new bootstrap.Modal(document.getElementById('issueOrderModal'));
    modal.show();
}

// Client-side quick filter for rider orders
document.getElementById('order_filter_input')?.addEventListener('input', function() {
    const term = this.value.toLowerCase().trim();
    const cards = document.querySelectorAll('.order-item-card');
    cards.forEach(card => {
        const text = card.getAttribute('data-search') || '';
        card.style.display = text.includes(term) ? '' : 'none';
    });
});
</script>

<?php require_once 'includes/rider_footer.php'; ?>
