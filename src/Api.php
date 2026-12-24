<?php
declare(strict_types=1);

namespace Rona;

require_once __DIR__ . '/Storage.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Catalog.php';
require_once __DIR__ . '/Versions.php';
require_once __DIR__ . '/Personal.php';
require_once __DIR__ . '/Management.php';

function analyzeRequest(Storage $store, array $data, bool $isDemo): array
{
    require_once __DIR__ . '/Engine.php';
    if (array_diff(array_keys($data), ['cards'])) {
        throw new ApiError('Kirim hanya data kartu yang diperlukan untuk analisis.', 422);
    }
    $cards = listField($data['cards'] ?? [], 5, 'kartu');
    foreach ($cards as $card) {
        if (!is_array($card) || array_diff(array_keys($card), ['id', 'ingredients', 'sessions', 'unknown'])) {
            throw new ApiError('Kirim hanya ID sementara, ID bahan, jumlah istilah tak terpetakan, dan sesi.', 422);
        }
    }
    try {
        if ($isDemo) {
            return demo($cards);
        }
        // One snapshot keeps ingredients, references and versions consistent during publication.
        [$ingredients, $rules] = $store->transaction(fn() => [catalog($store), versions($store, true)], false);
        return analyze($cards, $ingredients, $rules);
    } catch (\InvalidArgumentException $error) {
        throw new ApiError($error->getMessage(), 422, $error);
    }
}

function staffAction(Storage $store, array $user, string $path, array $body): void
{
    if ($path === '/api/ingredients') {
        checkRole($user, 'admin');
        saveIngredient($store, $body);
    } elseif ($path === '/api/versions') {
        checkRole($user, 'admin');
        saveVersion($store, $body, $user['id']);
    } elseif (preg_match('~^/api/versions/([1-9]\d*)/(submit|review|publish|archive)$~D', $path, $matches)) {
        $action = $matches[2];
        checkRole($user, $action === 'review' ? 'reviewer' : 'admin');
        updateStatus($store, positiveId($matches[1]), $action, $body, $user['id']);
    } else {
        throw new ApiError('Layanan tidak ditemukan.', 404);
    }
}

function handle(string $method, string $path, array $body): array
{
    openSession();
    if (!in_array($method, ['GET', 'POST'], true)) {
        throw new ApiError('Metode tidak didukung.', 405);
    }
    if ($method === 'POST' && !hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
        throw new ApiError('Sesi halaman telah berubah. Muat ulang halaman lalu coba lagi.', 419);
    }
    $store = new Storage();
    if (str_starts_with($path, '/api/personal/')) return personalApi($store,$method,$path,$body);
    if ($method === 'POST' && $path === '/api/evaluation') return recordEvaluation($store,$body);
    if ($method === 'POST' && ($path === '/api/analyze' || $path === '/api/demo')) {
        return analyzeRequest($store, $body, $path === '/api/demo');
    }
    if ($method === 'POST' && ($path === '/api/login' || $path === '/api/logout')) {
        if ($path === '/api/login') {
            login($store, $body);
        } else {
            renewSession();
        }
        return ['user' => currentUser($store), 'csrf' => $_SESSION['csrf']];
    }

    $user = currentUser($store);
    $member = personalMember($store);
    $auth = ['user' => $user, 'csrf' => $_SESSION['csrf']];
    if ($method === 'GET' && $path === '/api/catalog') {
        return $store->transaction(fn() => $auth + [
            'ingredients' => catalog($store), 'publishedCount' => count(versions($store, true)), 'member'=>$member,
        ], false);
    }
    if (!$user) {
        throw new ApiError('Masuk sebagai staf untuk melanjutkan.', 401);
    }
    if (str_starts_with($path, '/api/admin/')) {
        checkRole($user, 'admin');
        return $store->transaction(fn()=>manage($store,$method,$path,$body,(int)$user['id']), $method === 'POST');
    }
    if ($method === 'GET' && $path !== '/api/staff') {
        throw new ApiError('Layanan tidak ditemukan.', 404);
    }
    return $store->transaction(function () use ($method, $store, $user, $auth, $path, $body) {
        if ($method === 'POST') {
            staffAction($store, $user, $path, $body);
        }
        return $auth + ['ingredients' => catalog($store, true), 'versions' => versions($store)];
    }, $method === 'POST');
}
