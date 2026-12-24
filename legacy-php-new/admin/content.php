<?php
require_once 'includes/header.php';

$query = mysqli_query($conn, "SELECT * FROM pages ORDER BY created_at DESC");
?>
<div class="d-flex justify-content-end align-items-center mb-2">
    <button class="btn btn-sm btn-primary" onclick="document.getElementById('addPageForm').toggleAttribute('hidden')"><i class="fas fa-plus me-1"></i> New Page</button>
</div>

<div id="addPageForm" class="admin-card p-4 mb-4" hidden>
    <form action="actions.php" method="POST">
        <input type="hidden" name="action" value="add_page">
        <div class="row g-3">
            <div class="col-md-6">
                <label class="form-label">Page Title</label>
                <input type="text" name="title" class="form-control" required>
            </div>
            <div class="col-md-6">
                <label class="form-label">Slug (URL)</label>
                <input type="text" name="slug" class="form-control" placeholder="e.g. about-us" required>
            </div>
            <div class="col-12">
                <label class="form-label">Content (HTML allowed)</label>
                <textarea name="content" class="form-control" rows="8" required></textarea>
            </div>
            <div class="col-12 text-end">
                <button type="submit" class="btn btn-success px-4">Save Page</button>
            </div>
        </div>
    </form>
</div>

<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_pages', 'Move selected pages to Trash?')">
            <i class="fas fa-trash-alt me-1"></i> Delete Selected
        </button>
    </div>
</div>

<div class="admin-card p-4">
    <table class="table admin-table">
        <thead>
            <tr>
                <th style="width:40px;"><input type="checkbox" class="form-check-input select-all-checkbox" title="Select All"></th>
                <th style="width:50px;">No</th>
                <th>Title</th>
                <th>URL Slug</th>
                <th>Last Updated</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody>
            <?php if(mysqli_num_rows($query) == 0): ?>
            <tr><td colspan="6" class="text-center text-muted py-4">No custom pages created yet.</td></tr>
            <?php else: $row_count = 1; while($row = mysqli_fetch_assoc($query)): ?>
            <tr>
                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= $row['id'] ?>"></td>
                <td class="text-muted fw-bold"><?= $row_count++ ?></td>
                <td class="fw-bold"><?= htmlspecialchars($row['title']) ?></td>
                <td><span class="badge bg-light text-dark border">/page/<?= htmlspecialchars($row['slug']) ?></span></td>
                <td class="text-muted"><?= date('M d, Y', strtotime($row['updated_at'])) ?></td>
                <td>
                    <div class="dropdown">
                        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                            <li>
                                <button type="button" class="dropdown-item" onclick='editPage(<?= htmlspecialchars(json_encode($row), ENT_QUOTES, "UTF-8") ?>)'>
                                    <i class="fas fa-edit me-2 text-primary" style="width: 16px;"></i> Edit Page
                                </button>
                            </li>
                            <li>
                                <button type="button" class="dropdown-item" onclick="navigator.clipboard.writeText('/page/<?= htmlspecialchars($row['slug']) ?>'); customAlert('Page slug /page/<?= htmlspecialchars($row['slug']) ?> copied to clipboard!');">
                                    <i class="fas fa-link me-2 text-info" style="width: 16px;"></i> Copy Slug URL
                                </button>
                            </li>
                            <li><hr class="dropdown-divider"></li>
                            <li>
                                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Move this page to Trash?')">
                                    <input type="hidden" name="action" value="delete_page">
                                    <input type="hidden" name="id" value="<?= $row['id'] ?>">
                                    <button type="submit" class="dropdown-item text-danger">
                                        <i class="fas fa-trash me-2" style="width: 16px;"></i> Delete Page
                                    </button>
                                </form>
                            </li>
                        </ul>
                    </div>
                </td>
            </tr>
            <?php endwhile; endif; ?>
        </tbody>
    </table>
</div>

<!-- Edit Page Modal -->
<div class="modal fade" id="editPageModal" tabindex="-1">
  <div class="modal-dialog modal-lg">
    <div class="modal-content" style="background:var(--bg2); color:var(--text)">
      <form action="actions.php" method="POST">
        <div class="modal-header border-0">
          <h5 class="modal-title">Edit Page</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
            <input type="hidden" name="action" value="update_page">
            <input type="hidden" name="id" id="edit_page_id">
            <div class="row g-3">
                <div class="col-md-6">
                    <label class="form-label">Title</label>
                    <input type="text" name="title" id="edit_page_title" class="form-control" required>
                </div>
                <div class="col-md-6">
                    <label class="form-label">Slug</label>
                    <input type="text" name="slug" id="edit_page_slug" class="form-control" required>
                </div>
                <div class="col-12">
                    <label class="form-label">Content</label>
                    <textarea name="content" id="edit_page_content" class="form-control" rows="10" required></textarea>
                </div>
            </div>
        </div>
        <div class="modal-footer border-0">
          <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </div>
      </form>
    </div>
  </div>
</div>

<script>
function editPage(page) {
    document.getElementById('edit_page_id').value = page.id;
    document.getElementById('edit_page_title').value = page.title;
    document.getElementById('edit_page_slug').value = page.slug;
    document.getElementById('edit_page_content').value = page.content;
    new bootstrap.Modal(document.getElementById('editPageModal')).show();
}
</script>
<?php require_once 'includes/footer.php'; ?>
