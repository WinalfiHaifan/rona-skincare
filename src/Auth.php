<?php
declare(strict_types=1);

namespace Rona;

function openSession(): void
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_name('rona_session');
        session_start([
            'use_strict_mode' => 1,
            'use_only_cookies' => 1,
            'cookie_httponly' => true,
            'cookie_secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'cookie_samesite' => 'Strict',
            'cookie_path' => '/api',
            'gc_maxlifetime' => 3600,
        ]);
    }
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
    if (isset($_SESSION['staffId']) && ($_SESSION['lastActive'] ?? 0) + 3600 < time()) {
        renewSession();
    }
}

function renewSession(?array $account = null): void
{
    session_regenerate_id(true);
    // Visitor and staff sessions are independent even when the same browser uses both.
    $_SESSION = ['csrf' => bin2hex(random_bytes(32))] +
        array_intersect_key($_SESSION, array_flip(['memberId', 'memberKey', 'memberSeen']));
    if ($account) {
        $_SESSION['staffId'] = (int) $account['id'];
        $_SESSION['lastActive'] = time();
        $_SESSION['accountKey'] = hash('sha256', $account['password_hash']);
    }
}

function currentUser(Storage $store): ?array
{
    if (!isset($_SESSION['staffId'])) {
        return null;
    }
    $row = $store->one('SELECT * FROM staff WHERE id = ? AND active = 1', [$_SESSION['staffId']]);
    if (!$row || !hash_equals($_SESSION['accountKey'], hash('sha256', $row['password_hash']))) {
        renewSession();
        return null;
    }
    $_SESSION['lastActive'] = time();
    return ['id' => (int) $row['id'], 'name' => $row['name'], 'email' => $row['email'], 'role' => $row['role']];
}

function login(Storage $store, array $data): void
{
    $email = strtolower(cleanText($data['email'] ?? '', 254, 'email', true));
    $password = $data['password'] ?? '';
    if (!is_string($password) || strlen($password) > 72 || str_contains($password, "\0")) {
        throw new ApiError('Email atau kata sandi tidak sesuai.', 401);
    }
    $key = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'cli') . '|' . $email);
    $store->query('DELETE FROM login_failures WHERE attempted_at < ?', [time() - 300]);
    if ($store->query('SELECT COUNT(*) FROM login_failures WHERE client_key = ?', [$key])->fetchColumn() >= 8) {
        throw new ApiError('Terlalu banyak percobaan. Coba lagi dalam lima menit.', 429);
    }
    $row = $store->one('SELECT * FROM staff WHERE email = ? AND active = 1', [$email]);
    // Keep the password verification work similar for missing and existing accounts.
    $dummy = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
    if (!password_verify($password, $row['password_hash'] ?? $dummy) || !$row) {
        $store->query('INSERT INTO login_failures (client_key,attempted_at) VALUES (?,?)', [$key, time()]);
        throw new ApiError('Email atau kata sandi tidak sesuai.', 401);
    }
    $store->query('DELETE FROM login_failures WHERE client_key = ?', [$key]);
    renewSession($row);
}

function checkRole(array $user, string $role): void
{
    if ($user['role'] !== $role) {
        throw new ApiError('Peran Anda tidak dapat menjalankan tindakan ini.', 403);
    }
}
