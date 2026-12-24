<?php
declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Rona\ApiError;

require_once __DIR__.'/../src/Api.php';
require_once __DIR__.'/../src/Products.php';

Route::get('/', static fn() => response(file_get_contents(resource_path('index.html')), 200, [
    'Content-Security-Policy' => "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; img-src 'self' blob: data: https://images.openfoodfacts.org https://images.openbeautyfacts.org; connect-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'Referrer-Policy' => 'no-referrer',
    'X-Content-Type-Options' => 'nosniff',
    'Cache-Control' => 'no-cache'
]));

Route::get('/api/products', static fn() => response()->json(\Rona\productsFeed(new \Rona\Storage()), 200, ['Cache-Control'=>'no-cache']));
Route::get('/api/photo/{slug}', static function (string $slug) {
    $row=(new \Rona\Storage())->one('SELECT image_data FROM local_products WHERE slug=?',[$slug]);
    if (empty($row['image_data'])) abort(404);
    return response(base64_decode(substr($row['image_data'],23)),200,['Content-Type'=>'image/jpeg','Cache-Control'=>'no-cache','X-Content-Type-Options'=>'nosniff']);
})->where('slug','lokal-[a-f0-9]{20}');
Route::get('/api/data/{file}', static function (string $file) {
    if (!in_array($file,['extended-products','glossary','indonesia-index'],true)) abort(404);
    $path = base_path('data/'.$file.'.json');
    return is_file($path) ? response()->file($path, ['Content-Type'=>'application/json']) : response()->json([]);
});

Route::get('/api/product-pairs', static fn() => response()->json(\Rona\productPairs(), 200, ['Cache-Control'=>'no-store']));

Route::match(['get', 'post'], '/api/{route}', static function (Request $request) {
    $body = [];
    if ($request->isMethod('POST')) {
        if (!$request->isJson()) {
            throw new ApiError('Gunakan format JSON.', 415);
        }
        $limit = match ($request->path()) {
            'api/personal/sync', 'api/admin/import', 'api/admin/restore' => 4194304,
            'api/admin/product' => 524288,
            default => 262144
        };
        if (strlen($request->getContent()) > $limit) {
            throw new ApiError('Ukuran permintaan melebihi batas.', 413);
        }
        try {
            $body = json_decode($request->getContent(), true, 32, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new ApiError('Data yang dikirim tidak terbaca.', 400);
        }
        if (!is_array($body)) {
            throw new ApiError('Format permintaan tidak sesuai.', 400);
        }
    }
    $result = \Rona\handle($request->method(), '/'.$request->path(), $body);
    return response()->json($result, 200, ['Cache-Control' => 'no-store']);
})->where('route', '.*');
