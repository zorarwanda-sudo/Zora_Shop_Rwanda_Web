<?php
require_once 'includes/header.php';

// Helper function to cascade delivery fee updates to sub-tiers
if (!function_exists('cascade_delivery_fee_update')) {
    function cascade_delivery_fee_update($conn, $loc_ids, $fee) {
        if (!is_array($loc_ids)) {
            $loc_ids = [(int)$loc_ids];
        }
        $loc_ids = array_filter(array_map('intval', $loc_ids));
        if (empty($loc_ids)) return 0;
        
        $fee = (float)$fee;
        $total_updated = 0;
        
        // Update root targets
        $in = implode(',', $loc_ids);
        mysqli_query($conn, "UPDATE rwanda_locations SET delivery_fee = $fee WHERE id IN ($in)");
        $total_updated += mysqli_affected_rows($conn);
        
        // Iteratively cascade to children (district -> sector -> cell -> village)
        $current_parents = $loc_ids;
        for ($depth = 0; $depth < 4; $depth++) {
            if (empty($current_parents)) break;
            $parent_in = implode(',', $current_parents);
            $res = mysqli_query($conn, "SELECT id FROM rwanda_locations WHERE parent_id IN ($parent_in)");
            $child_ids = [];
            while ($r = mysqli_fetch_assoc($res)) {
                $child_ids[] = (int)$r['id'];
            }
            if (empty($child_ids)) break;
            
            $child_in = implode(',', $child_ids);
            mysqli_query($conn, "UPDATE rwanda_locations SET delivery_fee = $fee WHERE id IN ($child_in)");
            $total_updated += mysqli_affected_rows($conn);
            $current_parents = $child_ids;
        }
        return $total_updated;
    }
}

// Handle Update Location Fee POST Request
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'save_location_fee') {
    $loc_id = (int)($_POST['location_id'] ?? 0);
    $new_fee = (float)($_POST['delivery_fee'] ?? 0);
    $cascade = !empty($_POST['cascade_sub']);
    
    if ($loc_id <= 0) {
        $error = "Please select a valid location to update.";
    } else {
        $loc_q = mysqli_query($conn, "SELECT name, type FROM rwanda_locations WHERE id = $loc_id");
        $loc_info = mysqli_fetch_assoc($loc_q);
        $loc_name = $loc_info ? ($loc_info['name'] . ' (' . ucfirst($loc_info['type']) . ')') : "Location #$loc_id";
        
        if ($cascade) {
            $count = cascade_delivery_fee_update($conn, $loc_id, $new_fee);
            $msg = "Delivery fee for <strong>$loc_name</strong> and all its sub-locations updated to <strong>" . number_format($new_fee, 0) . " RWF</strong> ($count locations updated).";
        } else {
            mysqli_query($conn, "UPDATE rwanda_locations SET delivery_fee = $new_fee WHERE id = $loc_id");
            $msg = "Delivery fee for <strong>$loc_name</strong> updated to <strong>" . number_format($new_fee, 0) . " RWF</strong>.";
        }
    }
}
// Handle Set Flat Delivery Fee for All Destinations
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'save_all_destinations_fee') {
    $flat_fee = (float)($_POST['flat_delivery_fee'] ?? 0);
    if ($flat_fee < 0) {
        $error = "Please enter a valid delivery fee.";
    } else {
        mysqli_query($conn, "UPDATE rwanda_locations SET delivery_fee = $flat_fee");
        $affected = mysqli_affected_rows($conn);
        $total_res = mysqli_query($conn, "SELECT COUNT(*) as total FROM rwanda_locations");
        $total_count = (int)(mysqli_fetch_assoc($total_res)['total'] ?? 0);
        $msg = "Global Shipping Rate Updated: Successfully applied <strong>" . number_format($flat_fee, 0) . " RWF</strong> to all <strong>" . number_format($total_count) . "</strong> destinations across Rwanda.";
    }
}

// Calculate current destination fee statistics
$common_fee_res = mysqli_query($conn, "SELECT delivery_fee, COUNT(*) as cnt FROM rwanda_locations GROUP BY delivery_fee ORDER BY cnt DESC LIMIT 1");
$common_fee_row = mysqli_fetch_assoc($common_fee_res);
$current_common_fee = $common_fee_row ? (float)$common_fee_row['delivery_fee'] : 0;

$distinct_fee_res = mysqli_query($conn, "SELECT COUNT(DISTINCT delivery_fee) as d_cnt, COUNT(*) as total_cnt FROM rwanda_locations");
$distinct_fee_row = mysqli_fetch_assoc($distinct_fee_res);
$distinct_fee_count = (int)($distinct_fee_row['d_cnt'] ?? 0);
$total_destinations_count = (int)($distinct_fee_row['total_cnt'] ?? 0);
$is_uniform = ($distinct_fee_count <= 1);
?>

<?php if(isset($msg)): ?>
    <div class="alert alert-success alert-dismissible fade show shadow-sm rounded-3 mb-4" role="alert">
        <i class="fas fa-check-circle me-2"></i><?= $msg ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
<?php endif; ?>

<?php if(isset($error)): ?>
    <div class="alert alert-danger alert-dismissible fade show shadow-sm rounded-3 mb-4" role="alert">
        <i class="fas fa-exclamation-triangle me-2"></i><?= htmlspecialchars($error) ?>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
<?php endif; ?>

<!-- Universal Flat Shipping Fee for All Destinations Card -->
<div class="admin-card p-3 shadow-sm border-0 mb-3 bg-white" style="border-left: 4px solid var(--accent, #3b82f6) !important;">
    <div class="row align-items-center g-3">
        <div class="col-lg-6">
            <div class="d-flex align-items-center gap-2 mb-1">
                <div class="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
                    <i class="fas fa-globe-africa"></i>
                </div>
                <div>
                    <h5 class="fw-bold text-dark mb-0">Universal Shipping Fee (All Destinations)</h5>
                    <span class="text-muted small">Set the exact same delivery price across all destinations in Rwanda</span>
                </div>
            </div>
            <p class="text-muted small mb-0" style="line-height: 1.6;">
                Use this field to apply a single uniform delivery fee across all <?= number_format($total_destinations_count) ?> locations (provinces, districts, sectors, cells, and villages). You can also override individual destinations below if needed.
            </p>
        </div>
        <div class="col-lg-6">
            <form method="POST" action="shipping.php" onsubmit="return customConfirm(event, 'Are you sure you want to apply this shipping price to ALL <?= number_format($total_destinations_count) ?> destinations in Rwanda?');">
                <input type="hidden" name="action" value="save_all_destinations_fee">
                <label class="form-label text-dark fw-bold small mb-1">
                    Flat Delivery Fee for All Destinations <span class="text-danger">*</span>
                </label>
                <div class="input-group input-group-lg shadow-xs mb-2">
                    <span class="input-group-text bg-white border fw-bold text-muted">RWF</span>
                    <input type="number" step="50" min="0" name="flat_delivery_fee" id="flat_delivery_fee_input" class="form-control fw-bold" style="min-width: 0; flex: 1 1 auto;" placeholder="e.g. 2000" value="<?= $current_common_fee > 0 ? (int)$current_common_fee : '' ?>" required>
                    <button type="submit" class="btn btn-primary px-3 fw-bold text-nowrap" title="Apply to all destinations">
                        <i class="fas fa-check-double me-1"></i> Apply
                    </button>
                </div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                    <?php if($is_uniform): ?>
                        <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-2 py-1 rounded-pill small">
                            <i class="fas fa-check-circle me-1"></i> Uniform Rate Active: <?= number_format($current_common_fee, 0) ?> RWF everywhere
                        </span>
                    <?php else: ?>
                        <span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 px-2 py-1 rounded-pill small">
                            <i class="fas fa-info-circle me-1"></i> Current Most Common Rate: <?= number_format($current_common_fee, 0) ?> RWF (Multiple regional rates exist)
                        </span>
                    <?php endif; ?>
                </div>
            </form>
        </div>
    </div>
</div>

<div class="row g-4">
    <!-- LEFT COLUMN: Location-Based Delivery Fees & Search Destination -->
    <div class="col-lg-8">
        <div class="admin-card p-4 rounded-4 shadow-sm border-0 mb-4 bg-white">
            <h4 class="fw-bold text-dark mb-2">Location-Based Delivery Fees</h4>
            <p class="text-muted small mb-4" style="line-height: 1.6;">
                Select a specific location level to set its delivery fee. A sub-location will inherit the fee from its parent (e.g., a Village inherits from its Cell, Sector, District, or Province) unless you set a specific fee for it.
            </p>

            <!-- 5 Location Level Dropdowns in 2-Column Grid -->
            <div class="row g-3 mb-4">
                <div class="col-md-6">
                    <label class="form-label text-muted small fw-bold">Province</label>
                    <select id="province_select" class="form-select form-select-lg">
                        <option value="">Select Province</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label text-muted small fw-bold">District</label>
                    <select id="district_select" class="form-select form-select-lg" disabled>
                        <option value="">Select District</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label text-muted small fw-bold">Sector</label>
                    <select id="sector_select" class="form-select form-select-lg" disabled>
                        <option value="">Select Sector</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label text-muted small fw-bold">Cell</label>
                    <select id="cell_select" class="form-select form-select-lg" disabled>
                        <option value="">Select Cell</option>
                    </select>
                </div>
                <div class="col-md-6">
                    <label class="form-label text-muted small fw-bold">Village</label>
                    <select id="village_select" class="form-select form-select-lg" disabled>
                        <option value="">Select Village</option>
                    </select>
                </div>
            </div>

            <!-- Dynamic Fee Configuration Box (Appears when any location is selected) -->
            <div id="fee_config_box" class="p-3 bg-light rounded-3 border mb-4" style="display:none;">
                <form method="POST" action="shipping.php">
                    <input type="hidden" name="action" value="save_location_fee">
                    <input type="hidden" name="location_id" id="config_location_id" value="">

                    <div class="d-flex flex-wrap justify-content-between align-items-center mb-3">
                        <div>
                            <span class="text-muted small fw-bold text-uppercase d-block" style="font-size:0.75rem;">Selected Location</span>
                            <span class="fs-5 fw-bold text-dark" id="config_location_name">-</span>
                            <span class="badge bg-primary bg-opacity-10 text-primary ms-2" id="config_location_type">PROVINCE</span>
                        </div>
                        <div>
                            <span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-3 py-2 rounded-pill fw-bold" id="config_current_fee_badge">
                                Current: 0 RWF
                            </span>
                        </div>
                    </div>

                    <div class="row g-3 align-items-end">
                        <div class="col-md-6">
                            <label class="form-label fw-bold text-dark small">New Delivery Fee (RWF) <span class="text-danger">*</span></label>
                            <div class="input-group">
                                <span class="input-group-text bg-white border fw-bold text-muted">RWF</span>
                                <input type="number" step="100" min="0" name="delivery_fee" id="config_delivery_fee" class="form-control form-control-lg fw-bold" placeholder="e.g. 1500" required>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <button type="submit" class="btn btn-primary btn-lg w-100 fw-bold shadow-sm">
                                <i class="fas fa-save me-2"></i> Save Delivery Fee
                            </button>
                        </div>
                        <div class="col-12">
                            <div class="form-check">
                                <input class="form-check-input" type="checkbox" name="cascade_sub" id="config_cascade" value="1" checked>
                                <label class="form-check-label text-dark small fw-semibold" for="config_cascade">
                                    <i class="fas fa-sitemap text-primary me-1"></i> Apply this fee to all sub-locations under this destination
                                </label>
                            </div>
                        </div>
                    </div>
                </form>
            </div>

            <hr class="my-4" style="opacity: 0.1;">

            <!-- Search Destination Section -->
            <div class="p-4 bg-light rounded-4 border">
                <h5 class="fw-bold text-dark mb-3">Search Destination</h5>
                <label class="form-label text-muted small fw-bold">Destination Name</label>
                <div class="input-group input-group-lg mb-3">
                    <input type="text" id="destination_search_input" class="form-control bg-white" placeholder="Search (e.g. Kigali)..." autocomplete="off">
                    <button class="btn btn-primary px-4 fw-bold" id="search_btn" type="button">
                        <i class="fas fa-search me-1"></i> Search
                    </button>
                </div>

                <!-- Live Results Area -->
                <div id="search_results_area" style="display:none;"></div>
            </div>
        </div>
    </div>

    <!-- RIGHT COLUMN: Delivery Methods & How It Works -->
    <div class="col-lg-4">
        <!-- Delivery Methods Card -->
        <div class="admin-card p-4 rounded-4 shadow-sm border-0 mb-4 bg-white">
            <h5 class="fw-bold text-dark mb-2">Delivery Methods</h5>
            <p class="text-muted small mb-4" style="line-height: 1.6;">
                Manage the delivery methods available to customers at checkout, such as Express delivery or Store Pickup.
            </p>
            <a href="delivery_methods.php" class="btn btn-outline-primary fw-bold rounded-3 px-3 py-2 w-100 d-inline-flex align-items-center justify-content-center gap-2">
                <i class="fas fa-cog"></i> Configure Delivery Methods
            </a>
        </div>

        <!-- How it works Box (Dashed Blue Card) -->
        <div style="background: #f0f7ff; border: 1.5px dashed #3b82f6; border-radius: 14px; padding: 20px;">
            <div class="d-flex align-items-center gap-2 mb-2">
                <div class="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center shadow-xs" style="width:24px;height:24px;font-size:11px;flex-shrink:0;">
                    <i class="fas fa-info"></i>
                </div>
                <h6 class="fw-bold text-primary mb-0">How it works</h6>
            </div>
            <p class="small text-muted mb-0" style="line-height: 1.6;">
                The final shipping cost at checkout is calculated by combining the Base Location Fee (based on the user's selected location chain) with any extra cost defined by their chosen Delivery Method (e.g. Express).
            </p>
        </div>
    </div>
</div>

<script>
// Cascading Dropdowns Logic
const provinceSelect = document.getElementById('province_select');
const districtSelect = document.getElementById('district_select');
const sectorSelect = document.getElementById('sector_select');
const cellSelect = document.getElementById('cell_select');
const villageSelect = document.getElementById('village_select');

const feeConfigBox = document.getElementById('fee_config_box');
const configLocationId = document.getElementById('config_location_id');
const configLocationName = document.getElementById('config_location_name');
const configLocationType = document.getElementById('config_location_type');
const configCurrentFeeBadge = document.getElementById('config_current_fee_badge');
const configDeliveryFee = document.getElementById('config_delivery_fee');

// Populate dropdown helper
function populateDropdown(selectElem, items, defaultText) {
    selectElem.innerHTML = `<option value="">${defaultText}</option>`;
    if (items && items.length > 0) {
        items.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.textContent = item.name;
            opt.dataset.fee = item.delivery_fee || 0;
            opt.dataset.name = item.name;
            opt.dataset.type = item.type || '';
            selectElem.appendChild(opt);
        });
        selectElem.disabled = false;
    } else {
        selectElem.disabled = true;
    }
}

// Show Fee Configuration Box for Selected Location
function showFeeConfig(id, name, type, fee) {
    configLocationId.value = id;
    configLocationName.textContent = name;
    configLocationType.textContent = (type || 'LOCATION').toUpperCase();
    configCurrentFeeBadge.textContent = 'Current: ' + Number(fee).toLocaleString() + ' RWF';
    configDeliveryFee.value = fee;
    feeConfigBox.style.display = 'block';
}

// 1. Load Provinces on Init
fetch('../api_locations.php?type=province')
    .then(r => r.json())
    .then(res => {
        if (res.status === 'success') {
            populateDropdown(provinceSelect, res.data, 'Select Province');
        }
    })
    .catch(console.error);

// 2. Province change -> Load Districts
provinceSelect.addEventListener('change', function() {
    districtSelect.innerHTML = '<option value="">Select District</option>';
    sectorSelect.innerHTML = '<option value="">Select Sector</option>';
    cellSelect.innerHTML = '<option value="">Select Cell</option>';
    villageSelect.innerHTML = '<option value="">Select Village</option>';
    districtSelect.disabled = true;
    sectorSelect.disabled = true;
    cellSelect.disabled = true;
    villageSelect.disabled = true;

    const opt = this.options[this.selectedIndex];
    if (this.value) {
        showFeeConfig(this.value, opt.dataset.name, 'Province', opt.dataset.fee);
        fetch('../api_locations.php?type=district&parent_id=' + this.value)
            .then(r => r.json())
            .then(res => {
                if (res.status === 'success') {
                    populateDropdown(districtSelect, res.data, 'Select District');
                }
            });
    } else {
        feeConfigBox.style.display = 'none';
    }
});

// 3. District change -> Load Sectors
districtSelect.addEventListener('change', function() {
    sectorSelect.innerHTML = '<option value="">Select Sector</option>';
    cellSelect.innerHTML = '<option value="">Select Cell</option>';
    villageSelect.innerHTML = '<option value="">Select Village</option>';
    sectorSelect.disabled = true;
    cellSelect.disabled = true;
    villageSelect.disabled = true;

    const opt = this.options[this.selectedIndex];
    if (this.value) {
        showFeeConfig(this.value, opt.dataset.name, 'District', opt.dataset.fee);
        fetch('../api_locations.php?type=sector&parent_id=' + this.value)
            .then(r => r.json())
            .then(res => {
                if (res.status === 'success') {
                    populateDropdown(sectorSelect, res.data, 'Select Sector');
                }
            });
    }
});

// 4. Sector change -> Load Cells
sectorSelect.addEventListener('change', function() {
    cellSelect.innerHTML = '<option value="">Select Cell</option>';
    villageSelect.innerHTML = '<option value="">Select Village</option>';
    cellSelect.disabled = true;
    villageSelect.disabled = true;

    const opt = this.options[this.selectedIndex];
    if (this.value) {
        showFeeConfig(this.value, opt.dataset.name, 'Sector', opt.dataset.fee);
        fetch('../api_locations.php?type=cell&parent_id=' + this.value)
            .then(r => r.json())
            .then(res => {
                if (res.status === 'success') {
                    populateDropdown(cellSelect, res.data, 'Select Cell');
                }
            });
    }
});

// 5. Cell change -> Load Villages
cellSelect.addEventListener('change', function() {
    villageSelect.innerHTML = '<option value="">Select Village</option>';
    villageSelect.disabled = true;

    const opt = this.options[this.selectedIndex];
    if (this.value) {
        showFeeConfig(this.value, opt.dataset.name, 'Cell', opt.dataset.fee);
        fetch('../api_locations.php?type=village&parent_id=' + this.value)
            .then(r => r.json())
            .then(res => {
                if (res.status === 'success') {
                    populateDropdown(villageSelect, res.data, 'Select Village');
                }
            });
    }
});

// 6. Village change
villageSelect.addEventListener('change', function() {
    const opt = this.options[this.selectedIndex];
    if (this.value) {
        showFeeConfig(this.value, opt.dataset.name, 'Village', opt.dataset.fee);
    }
});

// Destination Search Functionality
const searchInput = document.getElementById('destination_search_input');
const searchBtn = document.getElementById('search_btn');
const resultsArea = document.getElementById('search_results_area');

function executeSearch() {
    const q = searchInput.value.trim();
    if (q.length < 2) {
        resultsArea.innerHTML = '<div class="alert alert-warning py-2 mb-0 small rounded-3">Please enter at least 2 characters to search.</div>';
        resultsArea.style.display = 'block';
        return;
    }

    resultsArea.innerHTML = '<div class="text-center py-3 text-muted"><i class="fas fa-spinner fa-spin me-2"></i> Searching destinations...</div>';
    resultsArea.style.display = 'block';

    fetch('../api_locations.php?search=' + encodeURIComponent(q))
        .then(r => r.json())
        .then(res => {
            if (!res || res.status !== 'success' || !res.data || res.data.length === 0) {
                resultsArea.innerHTML = '<div class="alert alert-secondary py-2 mb-0 small rounded-3">No matching destinations found for "<strong>' + q + '</strong>".</div>';
                return;
            }

            let html = '<div class="list-group rounded-3 shadow-xs mt-2 overflow-auto" style="max-height: 320px;">';
            res.data.forEach(item => {
                html += `
                    <div class="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center py-2 px-3 gap-2">
                        <div>
                            <span class="fw-bold text-dark">${item.name}</span>
                            <span class="badge bg-light text-muted border ms-2">${(item.type || '').toUpperCase()}</span>
                            ${item.hierarchy ? `<div class="small text-muted">${item.hierarchy}</div>` : ''}
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary bg-opacity-10 text-primary fw-bold px-3 py-2">
                                ${Number(item.delivery_fee || 0).toLocaleString()} RWF
                            </span>
                            <button type="button" class="btn btn-sm btn-outline-primary fw-bold rounded-pill px-3" onclick="showFeeConfig(${item.id}, '${item.name.replace(/'/g, "\\'")}', '${item.type || 'Destination'}', ${item.delivery_fee || 0})">
                                <i class="fas fa-edit me-1"></i> Edit Fee
                            </button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            resultsArea.innerHTML = html;
        })
        .catch(err => {
            resultsArea.innerHTML = '<div class="alert alert-danger py-2 mb-0 small">Error performing search. Please try again.</div>';
        });
}

searchBtn.addEventListener('click', executeSearch);
searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        executeSearch();
    }
});
</script>

<?php require_once 'includes/footer.php'; ?>
