<?php
require_once 'core/config.php';

if (isset($_SESSION['user_id']) && isset($_SESSION['role'])) {
    $user_role = strtolower(trim($_SESSION['role']));
    if (in_array($user_role, ['admin', 'store_manager'])) {
        header("Location: admin/index.php");
        exit;
    } elseif ($user_role === 'rider') {
        header("Location: admin/rider_dashboard.php");
        exit;
    } else {
        header("Location: user_panel.php");
        exit;
    }
}

$query_string = !empty($_SERVER['QUERY_STRING']) ? '&' . $_SERVER['QUERY_STRING'] : '';
header("Location: ./?auth=1" . $query_string);
exit;
