<?php
require_once 'includes/header.php';

$query = mysqli_query($conn, "SELECT * FROM support_tickets ORDER BY created_at DESC");
?>
<div class="bulk-action-bar d-none align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm" style="background: var(--bg3); border: 1px solid var(--border);">
    <div class="d-flex align-items-center gap-2">
        <i class="fas fa-check-square text-primary"></i>
        <span class="fw-bold count-selected">0 selected</span>
    </div>
    <div>
        <button type="button" class="btn btn-sm btn-danger rounded-pill px-3" onclick="submitBulkAction('bulk_delete_tickets', 'Delete selected support tickets?')">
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
                <th>Ticket ID</th>
                <th>Customer</th>
                <th>Subject</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody>
            <?php if(mysqli_num_rows($query) == 0): ?>
            <tr><td colspan="8" class="text-center text-muted py-5">
                <i class="fas fa-check-circle fa-3x text-success opacity-50 mb-3 d-block"></i>
                No active support tickets! You're all caught up.
            </td></tr>
            <?php else: $row_count = 1; while($row = mysqli_fetch_assoc($query)): 
                $status_class = $row['status'] == 'open' ? 'bg-danger' : ($row['status'] == 'in_progress' ? 'bg-warning' : 'bg-success');
            ?>
            <tr>
                <td><input type="checkbox" class="form-check-input row-checkbox" value="<?= $row['id'] ?>"></td>
                <td class="text-muted fw-bold"><?= $row_count++ ?></td>
                <td class="text-muted fw-bold">#TK-<?= str_pad($row['id'], 4, '0', STR_PAD_LEFT) ?></td>
                <td>
                    <div class="fw-bold"><?= htmlspecialchars($row['customer_name']) ?></div>
                    <small class="text-muted"><?= htmlspecialchars($row['customer_email']) ?></small>
                </td>
                <td class="fw-bold text-dark"><?= htmlspecialchars($row['subject']) ?></td>
                <td><span class="badge <?= $status_class ?> text-uppercase"><?= str_replace('_', ' ', $row['status']) ?></span></td>
                <td class="text-muted"><?= date('M d, H:i', strtotime($row['created_at'])) ?></td>
                <td>
                    <div class="dropdown">
                        <button class="btn btn-sm btn-action-dots" type="button" data-bs-toggle="dropdown" data-bs-boundary="viewport" aria-expanded="false" title="Actions">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                            <li>
                                <button type="button" class="dropdown-item" onclick='viewTicket(<?= htmlspecialchars(json_encode($row), ENT_QUOTES, "UTF-8") ?>)'>
                                    <i class="fas fa-reply me-2 text-primary" style="width: 16px;"></i> View / Reply
                                </button>
                            </li>
                            <?php if(!empty($row['customer_email'])): ?>
                            <li>
                                <a class="dropdown-item" href="mailto:<?= htmlspecialchars($row['customer_email']) ?>?subject=Re:%20<?= urlencode($row['subject']) ?>">
                                    <i class="fas fa-envelope me-2 text-info" style="width: 16px;"></i> Direct Email
                                </a>
                            </li>
                            <?php endif; ?>
                            <li><hr class="dropdown-divider"></li>
                            <li>
                                <form action="actions.php" method="POST" class="m-0" onsubmit="return customConfirm(event, 'Delete this ticket?');">
                                    <input type="hidden" name="action" value="delete_ticket">
                                    <input type="hidden" name="id" value="<?= $row['id'] ?>">
                                    <button type="submit" class="dropdown-item text-danger">
                                        <i class="fas fa-trash me-2" style="width: 16px;"></i> Delete Ticket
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

<!-- Ticket Modal -->
<div class="modal fade" id="ticketModal" tabindex="-1">
  <div class="modal-dialog">
    <div class="modal-content" style="background:var(--bg2); color:var(--text)">
      <form action="actions.php" method="POST">
        <div class="modal-header border-0">
          <h5 class="modal-title" id="modal_subject">Ticket Subject</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
            <input type="hidden" name="action" value="update_ticket">
            <input type="hidden" name="id" id="ticket_id">
            
            <div class="mb-4 p-3 rounded" style="background: var(--bg3);">
                <div class="fw-bold text-accent mb-2" id="modal_customer"></div>
                <div id="modal_message" class="text-muted" style="white-space: pre-wrap;"></div>
            </div>
            
            <div class="mb-3">
                <label class="form-label">Update Status</label>
                <select name="status" id="ticket_status" class="form-select">
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="closed">Closed</option>
                </select>
            </div>
            <div class="mb-3">
                <label class="form-label">Send Email Reply (coming soon)</label>
                <textarea class="form-control" rows="3" placeholder="Type your reply here..." disabled></textarea>
            </div>
        </div>
        <div class="modal-footer border-0">
          <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
          <button type="submit" class="btn btn-primary">Save Status</button>
        </div>
      </form>
    </div>
  </div>
</div>

<script>
function viewTicket(ticket) {
    document.getElementById('ticket_id').value = ticket.id;
    document.getElementById('modal_subject').innerText = ticket.subject;
    document.getElementById('modal_customer').innerText = ticket.customer_name + ' (' + ticket.customer_email + ')';
    document.getElementById('modal_message').innerText = ticket.message;
    document.getElementById('ticket_status').value = ticket.status;
    new bootstrap.Modal(document.getElementById('ticketModal')).show();
}
</script>
<?php require_once 'includes/footer.php'; ?>
