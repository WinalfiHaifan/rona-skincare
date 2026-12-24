<?php
declare(strict_types=1);

namespace Rona\SignalTest;

use Rona\ApiError;
use Rona\Storage;
use function Rona\handle;

require_once dirname(__DIR__) . '/src/Api.php';

// Even if the launcher is configured for MySQL, all test rules stay in this temporary SQLite file.
$file = tempnam(sys_get_temp_dir(), 'rona-signals-');
if (!$file) {
    throw new \RuntimeException('Tidak dapat membuat basis data uji.');
}
putenv('RONA_DSN=sqlite:' . $file);
$ok = [];

function ensure(bool $value, string $why): void
{
    if (!$value) {
        throw new \RuntimeException($why);
    }
}

function request(string $endpoint, ?array $data = null): array
{
    $result = handle($data === null ? 'GET' : 'POST', '/api/' . $endpoint, $data ?? []);
    if (isset($result['csrf'])) {
        $_SERVER['HTTP_X_CSRF_TOKEN'] = $result['csrf'];
    }
    return $result;
}

function expectError(string $endpoint, array $data, int $status): void
{
    try {
        request($endpoint, $data);
    } catch (ApiError $e) {
        ensure($e->getCode() === $status, 'Kode galat berbeda untuk ' . $endpoint);
        return;
    }
    throw new \RuntimeException('Permintaan seharusnya ditolak pada ' . $endpoint);
}

function inspect(?string $signal, array $sessionB = ['Pagi'], bool $reverse = false): array
{
    $cards = [
        ['id' => 'A', 'ingredients' => [1], 'sessions' => ['Pagi']],
        ['id' => 'B', 'ingredients' => [2], 'sessions' => $sessionB],
    ];
    $result = request('analyze', ['cards' => $reverse ? array_reverse($cards) : $cards]);
    $pair = $result['pairs'][0];
    $matched = $signal !== null;
    ensure($result['stats']['findings'] === (int) $matched, 'Jumlah temuan tidak sesuai.');
    ensure(($pair['status'] === 'matched') === $matched, 'Status temuan tidak sesuai.');
    if ($matched) {
        ensure(($pair['version']['signal'] ?? null) === $signal, 'Kategori temuan yang cocok tidak tepat.');
    } else {
        ensure(!array_key_exists('signal', $pair['version'] ?? []), 'Kategori bocor pada status ' . $pair['status']);
    }
    return $pair;
}

try {
    $store = new Storage();
    $store->install();
    $accounts = [];
    foreach (['admin','reviewer'] as $role) {
        $email = $role . '@example.test';
        $password = bin2hex(random_bytes(12));
        $accounts[$role] = compact('email', 'password');
        $store->query('INSERT INTO staff (name,email,password_hash,role,active) VALUES (?,?,?,?,1)',
            [$role, $email, password_hash($password, PASSWORD_DEFAULT), $role]);
    }
    request('catalog');
    request('login', $accounts['admin']);
    $ref = [
        'authors' => 'Tim uji', 'title' => 'Aturan X dan Y', 'publisher' => 'Uji perangkat lunak',
        'year' => 2026, 'url' => 'https://example.test/aturan', 'location' => 'Skenario sintetis',
    ];
    foreach (['X','Y'] as $name) {
        request('ingredients', ['name' => $name, 'source' => $ref]);
    }
    $draft = [
        'a' => 1, 'b' => 2, 'finding' => 'Temuan uji', 'limits' => 'Hanya data sintetis.',
        'conditions' => [['predicate' => 'same']], 'references' => [$ref],
    ];
    expectError('versions', ['signal' => 'other'] + $draft, 422);
    expectError('versions', ['signal' => ['info']] + $draft, 422);
    ensure(!request('staff')['versions'] && !$store->one('SELECT id FROM rules LIMIT 1'), 'Draf tak sah menyisakan data.');
    $ok[] = 'Kategori tidak dikenal dan tipe data salah ditolak tanpa meninggalkan aturan.';
    $previous = null;
    $lastSignal = null;
    foreach (['info', 'supported', 'caution', 'avoid'] as $index => $signal) {
        $v = request('versions', ['previousId' => $previous, 'signal' => $signal] + $draft)['versions'][0];
        $id = $v['id'];
        ensure($v['signal'] === $signal && $v['status'] === 'draft', 'Kategori draf tidak tersimpan.');
        inspect($lastSignal);
        request("versions/$id/submit", []);
        expectError('versions', ['id' => $id, 'signal' => 'caution'] + $draft, 409);
        request('login', $accounts['reviewer']);
        ensure(request('staff')['versions'][0]['signal'] === $signal, 'Kategori tidak terlihat oleh penelaah.');
        request("versions/$id/review", ['decision' => 'approved', 'reason' => 'Sesuai skenario perangkat lunak.']);
        expectError("versions/$id/publish", [], 403);
        inspect($lastSignal);
        request('login', $accounts['admin']);
        $versions = request("versions/$id/publish", [])['versions'];
        if ($index > 0) {
            ensure($versions[1]['signal'] === $lastSignal && $versions[1]['status'] === 'archived',
                'Kategori versi sebelumnya berubah.');
        }
        $pair = inspect($signal, ['Pagi'], true);
        ensure($pair['version']['number'] === $index + 1 && $pair['version']['id'] === $id
            && $pair['version']['references'][0]['location'] === $ref['location'], 'Versi atau sumber salah.');
        $ok[] = "$signal hanya tampil setelah persetujuan dan publikasi versi " . ($index + 1) . '.';
        ensure(inspect(null, ['Malam'])['status'] === 'inapplicable', 'Sesi berbeda tidak dikenali.');
        ensure(inspect(null, [])['status'] === 'insufficient', 'Sesi kosong tidak dikenali.');
        $ok[] = "$signal tidak tampil jika sesi berbeda atau belum ditentukan.";
        $previous = $id;
        $lastSignal = $signal;
    }
    request("versions/$previous/archive", ['reason' => 'Pengujian selesai.']);
    ensure(inspect(null)['status'] === 'uncovered', 'Sinyal aturan yang sudah ditarik masih dipakai.');
    $ok[] = 'Setelah penarikan, pasangan kembali belum tercakup.';
    $v = request('versions', $draft)['versions'][0];
    ensure($v['signal'] === 'info', 'Kategori bawaan seharusnya info.');
    $store->query('DELETE FROM version_signals WHERE version_id = ?', [$v['id']]);
    ensure(request('staff')['versions'][0]['signal'] === 'info', 'Draf lama gagal dibaca.');
    $ok[] = 'Draf tanpa kategori dan versi lama menggunakan info.';
} finally {
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
    unset($store);
    gc_collect_cycles();
    unlink($file);
}
foreach ($ok as $i => $line) {
    printf("S-%02d LULUS %s\n", $i + 1, $line);
}
echo count($ok) . ' pemeriksaan kategori temuan lulus.' . PHP_EOL;
