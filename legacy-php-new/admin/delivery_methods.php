<?php
require_once 'includes/header.php';

// Handle Add/Edit
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action'])) {
    if ($_POST['action'] === 'save') {
        $id = isset($_POST['id']) ? (int)$_POST['id'] : 0;
        $name = clean_input($conn, $_POST['name']);
        $price = (float)$_POST['price'];
        $is_active = isset($_POST['is_active']) ? 1 : 0;

        if ($id > 0) {
            $sql = "UPDATE delivery_methods SET name='$name', price='$price', is_active='$is_active' WHERE id=$id";
        } else {
            $sql = "INSERT INTO delivery_methods (name, price, is_active) VALUES ('$name', '$price', '$is_active')";
        }
        mysqli_query($conn, $sql);
        echo "<script>window.location.href='delivery_methods.php?msg=" . urlencode("Saved successfully") . "';</script>";
        exit;
    }
    
    if ($_POST['action'] === 'delete') {
        $id = (int)$_POST['id'];
        trash_archive_delivery_method($conn, $id);
        echo "<script>window.location.href='delivery_methods.php?msg=" . urlencode("Delivery method moved to Trash.") . "';</script>";
        exit;
    }

    if ($_POST['action'] === 'bulk_delete') {
        $ids = isset($_POST['selected_ids']) ? (array)$_POST['selected_ids'] : [];
        $count = 0;
        foreach ($ids as $id) {
            $id = (int)$id;
            if ($id > 0 && trash_archive_delivery_method($conn, $id)) {
                $count++;
            }
        }
        echo "<script>window.location.href='delivery_methods.php?msg=" . urlencode("$count delivery methods moved to Trash.") . "';</script>";
        exit;
    }
}

$query = "SELECT * FROM delivery_methods ORDER BY id ASC";
$result = mysqli_query($conn, $query);
$methods = [];
if ($result) {
    while($row = mysqli_fetch_assoc($result)){
        $methods[] = $row;
    }
}
?>
<div class="d-flex justify-content-end align-items-center mb-2">
    <button class="btn btn-sm btn-primary" data-bs-toggle="modal" data-bs-target="#editModal" onclick="editMethod(0, '', 0, 1)">
        <i class="fas fa-plus me-1"></i> Add Method
    </button>
</div>

<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete', 'Delete selected delivery methods?', 'delivery_methods.php')">
            <i class="fas fa-trash-alt me-1"></i> Delete Selected
        </button>
    </div>
</div>

<div class="admin-card p-4">
    <table class="table admin-table align-middle">
        <thead>
            <tr>
                <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
                <th style="width:50px;">No</th>
                <th>ID</th>
                <th>Name</th>
                <th>Price (RFW)</th>
                <th>Status</th>
                <th>Actions</th>
            </tr>
        </thead>
        <tbody>
            <?php $row_count = 1; foreach($methods as $m): ?>
            <tr>
                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= $m['id'] ?>"></td>
                <td class="text-muted fw-bold"><?= $row_count++ ?></td>
                <td class="text-muted fw-bold">#<?= $m['id'] ?></td>
                <td class="fw-bold"><?= htmlspecialchars($m['name']) ?></td>
                <td class="text-success fw-bold"><?= number_format($m['price'], 0) ?></td>
                <td>
                    <?php if($m['is_active']): ?>
                        <span class="badge bg-success">Active</span>
                    <?php else: ?>
                        <span class="badge bg-secondary">Inactive</span>
                    <?php endif; ?>
                </td>
                <td>
                    <div class="dropdown">
                        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                            <li>
                                <button type="button" class="dropdown-item" onclick="editMethod(<?= $m['id'] ?>, '<?= htmlspecialchars(addslashes($m['name'])) ?>', <?= $m['price'] ?>, <?= $m['is_active'] ?>)" data-bs-toggle="modal" data-bs-target="#editModal">
                                    <i class="fas fa-edit me-2 text-primary" style="width: 16px;"></i> Edit Method
                                </button>
                            </li>
                            <li>
                                <form action="" method="POST" class="m-0">
                                    <input type="hidden" name="action" value="save">
                                    <input type="hidden" name="id" value="<?= $m['id'] ?>">
                                    <input type="hidden" name="name" value="<?= htmlspecialchars($m['name']) ?>">
                                    <input type="hidden" name="price" value="<?= $m['price'] ?>">
                                    <?php if (!$m['is_active']): ?>
                                        <input type="hidden" name="is_active" value="1">
                                        <button type="submit" class="dropdown-item text-success">
                                            <i class="fas fa-toggle-on me-2" style="width: 16px;"></i> Activate
                                        </button>
                                    <?php else: ?>
                                        <button type="submit" class="dropdown-item text-warning">
                                            <i class="fas fa-toggle-off me-2" style="width: 16px;"></i> Deactivate
                                        </button>
                                    <?php endif; ?>
                                </form>
                            </li>
                            <li><hr class="dropdown-divider"></li>
                            <li>
                                <form action="" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Delete this delivery method?');">
                                    <input type="hidden" name="action" value="delete">
                                    <input type="hidden" name="id" value="<?= $m['id'] ?>">
                                    <button type="submit" class="dropdown-item text-danger">
                                        <i class="fas fa-trash me-2" style="width: 16px;"></i> Delete Method
                                    </button>
                                </form>
                            </li>
                        </ul>
                    </div>
                </td>
            </tr>
            <?php endforeach; ?>
            <?php if(empty($methods)): ?>
            <tr><td colspan="7" class="text-center py-4 text-muted">No delivery methods found.</td></tr>
            <?php endif; ?>
        </tbody>
    </table>
</div>

<!-- Add/Edit Modal -->
<div class="modal fade" id="editModal" tabindex="-1">
  <div class="modal-dialog">
    <div class="modal-content" style="background:var(--bg2); color:var(--text)">
      <div class="modal-header border-0">
        <h5 class="modal-title" id="modalTitle">Add Delivery Method</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
      </div>
      <form action="" method="POST">
      <div class="modal-body">
          <input type="hidden" name="action" value="save">
          <input type="hidden" name="id" id="methodId" value="0">
          
          <div class="mb-3">
              <label class="form-label">Method Name</label>
              <input type="text" class="form-control" name="name" id="methodName" required>
          </div>
          <div class="mb-3">
              <label class="form-label">Price (RFW)</label>
              <input type="number" class="form-control" name="price" id="methodPrice" step="0.01" required>
          </div>
          <div class="mb-3 form-check">
              <input type="checkbox" class="form-check-input" name="is_active" id="methodActive" value="1" checked>
              <label class="form-check-label">Active</label>
          </div>
      </div>
      <div class="modal-footer border-0">
        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
      </form>
    </div>
  </div>
</div>

<script>
function editMethod(id, name, price, isActive) {
    document.getElementById('methodId').value = id;
    document.getElementById('methodName').value = name;
    document.getElementById('methodPrice').value = price;
    document.getElementById('methodActive').checked = (isActive == 1);
    document.getElementById('modalTitle').innerText = id > 0 ? 'Edit Delivery Method' : 'Add Delivery Method';
}
</script>

<?php require_once 'includes/footer.php'; ?>
