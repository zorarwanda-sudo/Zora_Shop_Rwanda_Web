</div> <!-- container -->

<!-- Bottom App Navigation Bar for Riders on Mobile -->
<nav class="rider-nav">
    <a href="rider_dashboard.php" class="<?= (!isset($_GET['tab']) || $_GET['tab'] === 'active') ? 'active' : '' ?>">
        <i class="fas fa-clipboard-list"></i>
        <span>Active Tasks</span>
    </a>
    <a href="rider_dashboard.php?tab=completed" class="<?= (isset($_GET['tab']) && $_GET['tab'] === 'completed') ? 'active' : '' ?>">
        <i class="fas fa-check-circle"></i>
        <span>Completed</span>
    </a>
    <a href="tel:+250785242513">
        <i class="fas fa-headset"></i>
        <span>Dispatch Help</span>
    </a>
</nav>

<script src="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/js/bootstrap.bundle.min.js"></script>
</body>
</html>
