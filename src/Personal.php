<?php
declare(strict_types=1);

namespace Rona;

/** A visitor account never conveys a staff role. The optional backup is an encrypted browser snapshot. */
function installPersonal(Storage $store): void
{
    $mysql = $store->db->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'mysql';
    $tail = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin' : '';
    $store->db->exec("CREATE TABLE IF NOT EXISTS members (
        id VARCHAR(32) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, display_name VARCHAR(72) NOT NULL,
        password_hash VARCHAR(255) NOT NULL, created_at VARCHAR(32) NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
        synced_at VARCHAR(32), snapshot MEDIUMTEXT
    )$tail");
}

function memberSession(?array $row): void
{
    session_regenerate_id(true);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    unset($_SESSION['memberId'], $_SESSION['memberKey'], $_SESSION['memberSeen']);
    if ($row !== null) {
        $_SESSION['memberId'] = $row['id'];
        $_SESSION['memberKey'] = hash('sha256', $row['password_hash']);
        $_SESSION['memberSeen'] = time();
    }
}

function personalMember(Storage $store): ?array
{
    if (!isset($_SESSION['memberId'])) {
        return null;
    }
    $row = $store->one('SELECT id, email, display_name, password_hash, revision, synced_at FROM members WHERE id = ?',
        [$_SESSION['memberId']]);
    if (!$row || ($_SESSION['memberSeen'] ?? 0) < time() - 3600 ||
        !hash_equals($_SESSION['memberKey'], hash('sha256', $row['password_hash']))) {
        memberSession(null);
        return null;
    }
    $_SESSION['memberSeen'] = time();
    return [
        'id' => $row['id'], 'email' => $row['email'], 'name' => $row['display_name'],
        'revision' => (int) $row['revision'], 'syncedAt' => $row['synced_at'],
    ];
}

function memberLogin(Storage $store, array $body, bool $register): void
{
    $email = strtolower(cleanText($body['email'] ?? '', 254, 'email', true));
    $password = $body['password'] ?? '';
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !is_string($password)
        || str_contains($password, "\0") || strlen($password) > 72 || mb_strlen($password) < 10) {
        throw new ApiError('Periksa alamat email dan kata sandi. Gunakan minimal 10 karakter dan maksimal 72 bita.', 422);
    }
    $key = hash('sha256', 'member|' . ($_SERVER['REMOTE_ADDR'] ?? 'cli') . '|' . $email);
    $store->query('DELETE FROM login_failures WHERE attempted_at < ?', [time() - 300]);
    if ((int) $store->query('SELECT COUNT(*) FROM login_failures WHERE client_key = ?', [$key])->fetchColumn() >= 8) {
        throw new ApiError('Batas percobaan tercapai. Coba lagi dalam lima menit.', 429);
    }
    if ($register) {
        $name = cleanText($body['name'] ?? '', 72, 'nama panggilan', true);
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $store->transaction(function () use ($store, $email, $hash, $name) {
            if ($store->one('SELECT id FROM members WHERE email = ?', [$email])) {
                throw new ApiError('Email ini sudah terdaftar. Gunakan menu Masuk.', 409);
            }
            $store->query('INSERT INTO members (id,email,display_name,password_hash,created_at) VALUES (?,?,?,?,?)',
                [bin2hex(random_bytes(16)), $email, $name, $hash, gmdate('c')]);
        });
    }
    $row = $store->one('SELECT id,password_hash FROM members WHERE email = ?', [$email]);
    if (!password_verify($password, $row['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.') || !$row) {
        $store->query('INSERT INTO login_failures (client_key,attempted_at) VALUES (?,?)', [$key, time()]);
        throw new ApiError('Email atau kata sandi tidak sesuai.', 401);
    }
    $store->query('DELETE FROM login_failures WHERE client_key = ?', [$key]);
    memberSession($row);
}

function validateSnapshot(mixed $value): string
{
    if (!is_array($value) || ($value['format'] ?? null) !== 1
        || array_diff(array_keys($value), ['format','salt','iv','data'])) {
        throw new ApiError('Format salinan tidak dikenali.', 422);
    }
    foreach (['iv' => 12, 'salt' => 16, 'data' => 0] as $key => $expected) {
        $encoded = $value[$key] ?? '';
        $binary = is_string($encoded) ? base64_decode($encoded, true) : false;
        if ($binary === false || base64_encode($binary) !== $encoded ||
            ($expected ? strlen($binary) !== $expected : strlen($binary) < 17)) {
            throw new ApiError('Salinan terenkripsi tidak lengkap.', 422);
        }
    }
    $json = json_encode($value, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    if (strlen($json) > 4100000) {
        throw new ApiError('Salinan terlalu besar. Coba lagi tanpa foto.', 413);
    }
    return $json;
}

function personalApi(Storage $store, string $method, string $path, array $body): array
{
    $op = substr($path, strlen('/api/personal/'));
    $member = personalMember($store);
    $extra = [];
    if ($method === 'POST' && in_array($op, ['login', 'register'], true)) {
        if ($member) {
            throw new ApiError('Keluar dari akun pengunjung sebelum berganti akun.', 409);
        }
        memberLogin($store, $body, $op === 'register');
    } elseif ($method === 'GET' && $op === 'session') {
        // Session status only. Never preload a snapshot without an explicit request.
    } elseif (!$member) {
        throw new ApiError('Masuk kembali untuk menggunakan akun ini.', 401);
    } elseif ($method === 'GET' && $op === 'sync') {
        $row = $store->one('SELECT snapshot,revision FROM members WHERE id = ?', [$member['id']]);
        if (!$row || !$row['snapshot']) {
            throw new ApiError('Belum ada salinan di server.', 404);
        }
        $extra = ['snapshot' => json_decode($row['snapshot'], true, flags: JSON_THROW_ON_ERROR),
            'snapshotRevision' => (int) $row['revision']];
    } elseif ($method === 'POST' && ($body['owner'] ?? '') !== $member['id']) {
        throw new ApiError('Akun aktif berbeda. Muat ulang sebelum melanjutkan.', 409);
    } elseif ($method === 'POST' && $op === 'logout') {
        memberSession(null);
    } elseif ($method === 'POST' && $op === 'sync') {
        $snapshot = validateSnapshot($body['snapshot'] ?? null);
        $revision = $body['revision'] ?? null;
        if (!is_int($revision) || $revision < 0) {
            throw new ApiError('Nomor revisi tidak valid.', 422);
        }
        $update = $store->query('UPDATE members SET snapshot = ?, synced_at = ?, revision = revision + 1
                                 WHERE id = ? AND revision = ?', [$snapshot, gmdate('c'), $member['id'], $revision]);
        if ($update->rowCount() !== 1) {
            throw new ApiError('Salinan di server lebih baru. Unduh versi terbaru sebelum mengunggah.', 409);
        }
    } elseif ($method === 'POST' && in_array($op, ['delete','clear','account'], true)) {
        $id = $member['id'];
        $row = $store->one('SELECT id,password_hash FROM members WHERE id = ?', [$id]);
        $password = $body['password'] ?? '';
        if (!is_string($password) || strlen($password) > 72 || !$row || !password_verify($password, $row['password_hash'])) {
            throw new ApiError('Periksa kata sandi akun.', 403);
        }
        if ($op === 'delete') {
            $store->query('DELETE FROM members WHERE id = ?', [$id]);
            memberSession(null);
        } elseif ($op === 'clear') {
            $store->query('UPDATE members SET snapshot = NULL, synced_at = NULL, revision = revision + 1 WHERE id = ?', [$id]);
        } else {
            $name = cleanText($body['name'] ?? '', 72, 'nama panggilan', true);
            $newPassword = $body['newPassword'] ?? '';
            if (!is_string($newPassword) || str_contains($newPassword, "\0") || strlen($newPassword) > 72 ||
                ($newPassword !== '' && mb_strlen($newPassword) < 10)) {
                throw new ApiError('Gunakan kata sandi baru minimal 10 karakter dan maksimal 72 bita.', 422);
            }
            if ($newPassword !== '') {
                $row['password_hash'] = password_hash($newPassword, PASSWORD_DEFAULT);
            }
            $store->query('UPDATE members SET display_name = ?, password_hash = ? WHERE id = ?', [$name, $row['password_hash'], $id]);
            memberSession($row);
        }
    } else {
        throw new ApiError('Layanan akun tidak ditemukan.', 404);
    }
    return ['member' => personalMember($store), 'csrf' => $_SESSION['csrf']] + $extra;
}
