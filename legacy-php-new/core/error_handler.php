<?php

/** Render a safe error response without exposing server or database details. */
function render_site_error_page(int $status = 500): never
{
    if (!headers_sent()) {
        http_response_code($status);
    }

    $requestUri = $_SERVER['REQUEST_URI'] ?? '';
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    $isJsonRequest = str_contains($requestUri, '/api') || str_contains($accept, 'application/json');

    if ($isJsonRequest) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['status' => 'error', 'message' => 'The service is temporarily unavailable.']);
        exit;
    }

    $homeUrl = defined('BASE_URL') ? rtrim((string) BASE_URL, '/') . '/' : '/';
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>We&rsquo;ll be right back | ZORA</title>'
        . '<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:Arial,sans-serif;background:#f8fafc;color:#1e293b}.error-card{width:min(560px,100%);padding:48px 34px;text-align:center;background:#fff;border:1px solid #fed7aa;border-radius:24px;box-shadow:0 20px 55px rgba(15,23,42,.12)}.mark{width:72px;height:72px;margin:0 auto 22px;display:grid;place-items:center;border-radius:50%;font-size:31px;font-weight:800;color:#fff;background:#fb7c00}.code{margin:0 0 8px;color:#fb7c00;font-size:13px;font-weight:700;letter-spacing:1.5px}h1{margin:0 0 12px;font-size:30px}p{margin:0 auto 25px;max-width:410px;line-height:1.65;color:#64748b}a{display:inline-block;padding:12px 20px;border-radius:999px;background:#fb7c00;color:#fff;text-decoration:none;font-weight:700}</style></head><body><main class="error-card"><div class="mark">!</div><p class="code">ERROR '
        . (int) $status
        . '</p><h1>Something went wrong</h1><p>We&rsquo;re working to restore this page. Please try again shortly.</p><a href="'
        . htmlspecialchars($homeUrl, ENT_QUOTES, 'UTF-8')
        . '">Return home</a></main></body></html>';
    exit;
}

function configure_site_error_handling(): void
{
    ini_set('display_errors', '0');
    ini_set('display_startup_errors', '0');
    error_reporting(E_ALL);

    set_exception_handler(function (Throwable $exception): void {
        error_log('Unhandled exception: ' . $exception->getMessage());
        render_site_error_page(500);
    });

    register_shutdown_function(function (): void {
        $error = error_get_last();
        $fatalErrors = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR];
        if ($error !== null && in_array($error['type'], $fatalErrors, true)) {
            error_log('Fatal PHP error: ' . $error['message'] . ' in ' . $error['file'] . ':' . $error['line']);
            render_site_error_page(500);
        }
    });
}
