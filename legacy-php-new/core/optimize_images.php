<?php
// core/optimize_images.php
// Batch optimizer and WebP converter for Zora Shop uploads

set_time_limit(600);
ini_set('memory_limit', '512M');

$upload_dir = __DIR__ . '/../uploads';
if (!is_dir($upload_dir)) {
    die("Uploads directory not found.\n");
}

$files = scandir($upload_dir);
$total = 0;
$converted = 0;
$skipped = 0;
$bytes_saved = 0;

echo "Starting image optimization for: $upload_dir\n";

foreach ($files as $file) {
    if ($file === '.' || $file === '..' || is_dir($upload_dir . '/' . $file)) {
        continue;
    }

    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    if (!in_array($ext, ['jpg', 'jpeg', 'png'])) {
        continue;
    }

    $total++;
    $source_path = $upload_dir . '/' . $file;
    $filename_no_ext = pathinfo($file, PATHINFO_FILENAME);
    $webp_target = $upload_dir . '/' . $filename_no_ext . '.webp';
    $webp_companion = $upload_dir . '/' . $file . '.webp'; // For Apache rewrite rule matching

    // If WebP target already exists and is newer than source, skip
    if (file_exists($webp_target) && filemtime($webp_target) >= filemtime($source_path)) {
        $skipped++;
        continue;
    }

    $orig_size = filesize($source_path);
    if ($orig_size < 1000) {
        $skipped++;
        continue;
    }

    $im = null;
    if ($ext === 'png') {
        $im = @imagecreatefrompng($source_path);
    } elseif ($ext === 'jpg' || $ext === 'jpeg') {
        $im = @imagecreatefromjpeg($source_path);
    }

    if (!$im) {
        echo "Failed to load: $file\n";
        continue;
    }

    $w = imagesx($im);
    $h = imagesy($im);

    // Max dimension 1200px (standard crisp retina display resolution)
    $maxDim = 1200;
    if ($w > $maxDim || $h > $maxDim) {
        $ratio = min($maxDim / $w, $maxDim / $h);
        $nw = max(1, (int)round($w * $ratio));
        $nh = max(1, (int)round($h * $ratio));
        $dst = imagecreatetruecolor($nw, $nh);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagecopyresampled($dst, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
        imagedestroy($im);
        $im = $dst;
    }

    // Save high quality WebP
    if (@imagewebp($im, $webp_target, 82)) {
        // Also save companion for Apache .htaccess rewrite: file.ext.webp
        if (!file_exists($webp_companion)) {
            @copy($webp_target, $webp_companion);
        }
        $new_size = filesize($webp_target);
        $saved = max(0, $orig_size - $new_size);
        $bytes_saved += $saved;
        $converted++;
        echo "Converted: $file (" . round($orig_size / 1024, 1) . "KB -> " . round($new_size / 1024, 1) . "KB)\n";
    }

    imagedestroy($im);
}

echo "\n--- Summary ---\n";
echo "Total processed: $total\n";
echo "Converted: $converted\n";
echo "Skipped: $skipped\n";
echo "Total bandwidth saved per page load batch: " . round($bytes_saved / (1024 * 1024), 2) . " MB\n";
