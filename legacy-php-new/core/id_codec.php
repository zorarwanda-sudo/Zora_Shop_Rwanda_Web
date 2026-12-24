<?php
/**
 * Deterministic, tamper-evident public product identifiers.
 *
 * This is an opaque routing identifier, not an authorization mechanism.
 */

if (!defined('ID_CODEC_MAGIC')) {
    define('ID_CODEC_MAGIC', "ZRPD");
}

function id_codec_secret(): ?string
{
    $secret = $_ENV['ID_CODEC_SECRET'] ?? getenv('ID_CODEC_SECRET') ?: '';
    $secret = is_string($secret) ? trim($secret) : '';

    // A missing or weak secret must fail closed rather than expose numeric IDs.
    return strlen($secret) >= 32 ? $secret : null;
}

function id_codec_key(): ?string
{
    $secret = id_codec_secret();
    return $secret === null ? null : substr(hash('sha256', $secret, true), 0, 16);
}

function id_codec_pack_uint64(int $id): ?string
{
    if ($id < 1) {
        return null;
    }

    $high = intdiv($id, 4294967296);
    $low = $id % 4294967296;
    return pack('N2', $high, $low);
}

function id_codec_unpack_uint64(string $bytes): ?int
{
    if (strlen($bytes) !== 8) {
        return null;
    }

    $parts = unpack('Nhigh/Nlow', $bytes);
    if ($parts === false) {
        return null;
    }

    $id = ($parts['high'] * 4294967296) + $parts['low'];
    if ($id < 1 || $id > PHP_INT_MAX) {
        return null;
    }

    return (int) $id;
}

function encode_id(int $id): string
{
    $key = id_codec_key();
    $idBytes = id_codec_pack_uint64($id);
    if ($key === null || $idBytes === null || !extension_loaded('openssl')) {
        return '';
    }

    $mac = substr(hash_hmac('sha256', $idBytes, id_codec_secret(), true), 0, 4);
    $plaintext = ID_CODEC_MAGIC . $idBytes . $mac;
    $ciphertext = openssl_encrypt($plaintext, 'aes-128-ecb', $key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING);
    if (!is_string($ciphertext) || strlen($ciphertext) !== 16) {
        return '';
    }

    $hex = bin2hex($ciphertext);
    return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4) . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20, 12);
}

function decode_id(string $uuid): ?int
{
    if (!preg_match('/\A[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\z/', $uuid)) {
        return null;
    }

    $key = id_codec_key();
    if ($key === null || !extension_loaded('openssl')) {
        return null;
    }

    $ciphertext = hex2bin(str_replace('-', '', $uuid));
    if ($ciphertext === false || strlen($ciphertext) !== 16) {
        return null;
    }

    $plaintext = openssl_decrypt($ciphertext, 'aes-128-ecb', $key, OPENSSL_RAW_DATA | OPENSSL_ZERO_PADDING);
    if (!is_string($plaintext) || strlen($plaintext) !== 16) {
        return null;
    }

    $magic = substr($plaintext, 0, 4);
    $idBytes = substr($plaintext, 4, 8);
    $mac = substr($plaintext, 12, 4);
    $secret = id_codec_secret();
    if ($secret === null || !hash_equals(ID_CODEC_MAGIC, $magic)) {
        return null;
    }

    $expectedMac = substr(hash_hmac('sha256', $idBytes, $secret, true), 0, 4);
    if (!hash_equals($expectedMac, $mac)) {
        return null;
    }

    return id_codec_unpack_uint64($idBytes);
}

function product_url(int $id): string
{
    $uuid = encode_id($id);
    if ($uuid === '') {
        return '';
    }

    $basePath = defined('BASE_URL') ? parse_url(BASE_URL, PHP_URL_PATH) : '/';
    $basePath = is_string($basePath) ? rtrim($basePath, '/') : '';
    return $basePath . '/products/' . $uuid;
}

function product_absolute_url(int $id): string
{
    $uuid = encode_id($id);
    if ($uuid === '') {
        return '';
    }

    $baseUrl = defined('BASE_URL') ? rtrim(BASE_URL, '/') : '';
    return $baseUrl === '' ? '/products/' . $uuid : $baseUrl . '/products/' . $uuid;
}

function order_success_url(int $id): string
{
    $code = encode_id($id);
    return $code === '' ? 'order_success' : 'order_success?code=' . rawurlencode($code);
}

function order_track_url(int $id, string $order_number = ''): string
{
    if (!empty($order_number)) {
        return 'order_track?order_number=' . rawurlencode($order_number);
    }
    $code = encode_id($id);
    return $code === '' ? 'order_track' : 'order_track?code=' . rawurlencode($code);
}

/**
 * Public link for viewing or printing an order without exposing its database ID.
 */
function order_print_url(int $id): string
{
    $code = encode_id($id);
    return $code === '' ? 'print_order' : 'print_order?code=' . rawurlencode($code);
}
