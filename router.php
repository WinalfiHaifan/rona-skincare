<?php
// Route only static web assets directly through the development server.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (($path === '/sw.js' || $path === '/manifest.webmanifest' ||
    preg_match('~^/assets/(?:[\w-]+/)*[\w.-]+\.(?:js|woff2|ttf|css|svg|png|txt|jpg|webp|wasm|gz)$~D', $path))
    && is_file(__DIR__.'/public'.$path)) {
    if ($path === '/manifest.webmanifest' || str_ends_with($path, '.wasm') || str_ends_with($path, '.gz')) {
        header('Content-Type: ' . ($path === '/manifest.webmanifest' ? 'application/manifest+json' :
            (str_ends_with($path, '.wasm') ? 'application/wasm' : 'application/octet-stream')));
        readfile(__DIR__.'/public'.$path);
        return true;
    }
    return false;
}
require __DIR__.'/public/index.php';
