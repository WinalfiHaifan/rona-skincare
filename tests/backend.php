<?php
declare(strict_types=1);

namespace Rona;

require_once dirname(__DIR__) . '/src/Api.php';

// The suite deliberately ignores the configured database. Never inject synthetic rules into the live catalog.
$filename = tempnam(sys_get_temp_dir(), 'rona');
if (!$filename) {
    throw new \RuntimeException('Basis data uji sementara tidak dapat dibuat.');
}
putenv('RONA_DSN=sqlite:' . $filename);
$passed = [];

function verify(bool $condition, string $message): void
{
    if (!$condition) {
        throw new \RuntimeException($message);
    }
}

function callApi(string $path, ?array $data = null): array
{
    $response = handle($data === null ? 'GET' : 'POST', '/api/' . $path, $data ?? []);
    if (isset($response['csrf'])) {
        $_SERVER['HTTP_X_CSRF_TOKEN'] = $response['csrf'];
    }
    return $response;
}

function rejected(string $path, ?array $body, int $status): void
{
    try {
        callApi($path, $body);
    } catch (ApiError $e) {
        verify($e->getCode() === $status, "Kode HTTP $path seharusnya $status. " . $e->getMessage());
        return;
    }
    throw new \RuntimeException("$path seharusnya ditolak.");
}

function pass(string $id, string $message): void
{
    global $passed;
    $passed[$id] = $message;
}

try {
    $db = new Storage();
    $db->install();
    $db->install();
    $accounts = [];
    foreach (['admin', 'reviewer'] as $role) {
        $password = bin2hex(random_bytes(8));
        $email = $role . '@test.invalid';
        $db->query('INSERT INTO staff (name,email,password_hash,role,active) VALUES (?,?,?,?,1)',
            [$role, $email, password_hash($password, PASSWORD_DEFAULT), $role]);
        $accounts[$role] = compact('email', 'password');
    }
    $catalog = callApi('catalog');
    verify($catalog['user'] === null && $catalog['ingredients'] === [], 'Katalog uji semestinya kosong.');
    rejected('staff', null, 401);
    unset($_SERVER['HTTP_X_CSRF_TOKEN']);
    rejected('login', $accounts['admin'], 419);
    $_SERVER['HTTP_X_CSRF_TOKEN'] = $catalog['csrf'];
    pass('CSRF', 'Mutasi tanpa token ditolak.');
    rejected('login', ['email' => 'admin@test.invalid', 'password' => 'bukan-kata-sandi'], 401);
    rejected('staff', null, 401);
    pass('T-15B', 'Kata sandi keliru ditolak, panel tetap tertutup.');
    $auth = callApi('login', $accounts['admin']);
    verify($auth['user']['role'] === 'admin' && $auth['csrf'] !== $catalog['csrf']
        && callApi('staff')['user']['role'] === 'admin', 'Sesi Admin tidak valid.');
    pass('T-15A', 'Admin masuk dan dapat membaca panel.');

    $source = [
        'authors' => 'Tim uji', 'title' => 'Acuan sintetis', 'year' => 2026,
        'publisher' => 'Laboratorium uji', 'doi' => '', 'url' => 'https://example.test/acuan',
    ];
    foreach (['X', 'Y', 'Z', 'W', 'V'] as $name) {
        callApi('ingredients', ['name' => $name, 'source' => $source, 'aliases' => ["Alias $name"]]);
    }
    $another = ['name' => 'U', 'aliases' => ['  ALIAS   x '], 'source' => $source];
    rejected('ingredients', $another, 409);
    rejected('ingredients', ['name' => 'alias y', 'source' => $source], 409);
    verify(count(callApi('catalog')['ingredients']) === 5, 'Konflik tidak boleh tersimpan.');
    pass('T-16', 'Konflik alias terhadap sinonim dan nama baku ditolak setelah normalisasi.');
    rejected('ingredients', ['name' => 'U', 'source' => ['title' => 'X', 'url' => 'javascript:void(0)']], 422);
    $item = callApi('catalog')['ingredients'][2];
    $item['active'] = false;
    callApi('ingredients', $item);
    verify(count(callApi('catalog')['ingredients']) === 4, 'Bahan nonaktif harus disembunyikan.');
    $item['active'] = true;
    callApi('ingredients', $item);
    pass('CAT', 'URL tidak valid ditolak. Status nonaktif dan pemulihan bahan bekerja.');

    $input = ['cards' => [
        ['id' => 'A', 'ingredients' => [1, 3], 'sessions' => ['Pagi']],
        ['id' => 'B', 'ingredients' => [2, 4], 'sessions' => ['Pagi', 'Siang']],
        ['id' => 'C', 'ingredients' => [1, 5], 'sessions' => ['Malam']],
    ]];
    $draft = [
        'a' => 1, 'b' => 2, 'finding' => 'X dan Y satu sesi.', 'limits' => 'Contoh uji.',
        'conditions' => [['predicate' => 'same']],
        'references' => [$source + ['location' => '', 'note' => 'Khusus pengujian.']],
    ];
    $v1 = callApi('versions', $draft)['versions'][0];
    verify($v1['status'] === 'draft' && $v1['number'] === 1, 'Gagal membuat draf.');
    rejected('versions/1/submit', [], 422);
    verify(callApi('staff')['versions'][0]['status'] === 'draft', 'Pengajuan tidak lengkap lolos.');
    pass('T-17', 'Lokasi bukti kosong menahan pengajuan. Status tetap Draf.');
    $result = callApi('analyze', $input);
    verify($result['stats']['raw'] === 12 && $result['stats']['published'] === 0
        && array_unique(array_column($result['pairs'], 'status')) === ['uncovered'], 'Draf digunakan untuk analisis.');
    pass('T-26', 'D-01 dengan draf saja membentuk 12 kandidat mentah, semua pasangan berbeda belum tercakup.');
    $draft['references'][0]['location'] = 'Lampiran D-01';
    callApi('versions', ['id' => 1] + $draft);
    callApi('versions/1/submit', []);
    rejected('versions', ['id' => 1, 'conditions' => []] + $draft, 409);
    $v1 = callApi('staff')['versions'][0];
    verify($v1['status'] === 'submitted' && $v1['conditions'][0]['predicate'] === 'same', 'Versi berubah saat telaah.');
    pass('T-18B', 'Versi Diajukan tetap terkunci setelah permintaan perubahan.');
    $approval = ['decision' => 'approved', 'reason' => 'Sesuai kasus acuan sintetis.'];
    rejected('versions/1/review', $approval, 403);
    $oldId = session_id();
    $oldToken = $_SERVER['HTTP_X_CSRF_TOKEN'];
    callApi('logout', []);
    verify($oldId !== session_id() && $oldToken !== $_SESSION['csrf'], 'Sesi lama masih sama.');
    rejected('staff', null, 401);
    session_write_close();
    session_id($oldId);
    rejected('staff', null, 401);
    callApi('catalog');
    pass('T-15D', 'Akses setelah keluar dan penggunaan ulang ID sesi lama ditolak.');
    callApi('login', $accounts['reviewer']);
    rejected('versions/1/review', ['decision' => 'approved', 'reason' => ''], 422);
    $v1 = callApi('versions/1/review', $approval)['versions'][0];
    verify($v1['status'] === 'approved' && $v1['history'][2]['reason'] === $approval['reason']
        && $v1['history'][2]['actor'] === 'reviewer', 'Keputusan tidak tercatat.');
    rejected('versions/1/review', $approval, 409);
    pass('T-18A', 'Persetujuan beserta alasan dan penelaah tercatat sekali pada versi 1.');
    rejected('versions/1/publish', [], 403);
    verify(callApi('staff')['versions'][0]['status'] === 'approved', 'Status versi berubah saat lintas peran.');
    pass('T-15C', 'Penelaah tidak dapat menerbitkan. Status tetap Disetujui.');
    callApi('login', $accounts['admin']);
    callApi('versions/1/publish', []);
    $result = callApi('analyze', $input);
    $matches = array_values(array_filter($result['pairs'], fn($p) => $p['status'] === 'matched'));
    $other = array_values(array_filter($result['pairs'], fn($p) => $p['status'] === 'inapplicable'));
    verify(count($matches) === 1 && count($other) === 1 && $matches[0]['cardA'] === 'A'
        && $matches[0]['cardB'] === 'B' && $matches[0]['relation'] === 'same'
        && $matches[0]['version']['references'][0]['location'] === 'Lampiran D-01'
        && $other[0]['cardA'] === 'C' && $other[0]['cardB'] === 'B', 'Jejak D-01 tidak sesuai.');
    pass('T-27', 'D-01 setelah penerbitan memicu A–B, C–B tidak berlaku, versi dan lokasi bukti terbaca.');
    $second = ['previousId' => 1, 'finding' => 'Temuan pengganti.'] + $draft;
    callApi('versions', $second);
    rejected('versions/2/publish', [], 409);
    verify(callApi('analyze', $input)['pairs'][0]['version']['number'] === 1, 'Publikasi draf mengubah versi publik.');
    pass('T-19A', 'Draf versi 2 gagal diterbitkan. Versi 1 tetap digunakan.');
    callApi('versions/2/submit', []);
    callApi('login', $accounts['reviewer']);
    callApi('versions/2/review', $approval);
    callApi('login', $accounts['admin']);

    // Fail the second write, after v1 was archived, inside the same SQL transaction.
    $db->db->exec("CREATE TRIGGER reject_v2 BEFORE UPDATE OF status ON versions
        WHEN NEW.id = 2 AND NEW.status = 'published' BEGIN SELECT RAISE(ABORT, 'test_rollback'); END");
    try {
        callApi('versions/2/publish', []);
        throw new \RuntimeException('Kegagalan terkontrol tidak terpicu.');
    } catch (\PDOException $e) {
        verify(str_contains($e->getMessage(), 'test_rollback'), 'Kesalahan berbeda dari simulasi.');
        unset($e); // Release the exception trace (and SQLite handle) before cleanup on Windows.
    }
    $db->db->exec('DROP TRIGGER reject_v2');
    [$v2, $v1] = callApi('staff')['versions'];
    verify($v1['status'] === 'published' && count($v1['history']) === 4 && $v2['status'] === 'approved'
        && callApi('analyze', $input)['pairs'][0]['version']['number'] === 1, 'Rollback transaksi tidak lengkap.');
    pass('T-20', 'Pemicu SQLite membatalkan penulisan kedua. Status dan riwayat versi 1 utuh, versi 2 tetap Disetujui.');
    [$v2, $v1] = callApi('versions/2/publish', [])['versions'];
    $result = callApi('analyze', $input);
    verify($v1['status'] === 'archived' && $v2['status'] === 'published'
        && $result['stats']['published'] === 1 && $result['pairs'][0]['version']['number'] === 2,
        'Penggantian versi gagal.');
    pass('T-19B', 'Versi 1 diarsipkan dan hanya versi 2 menjadi sumber analisis baru.');
    rejected('versions/2/archive', ['reason' => ''], 422);
    $reason = 'Pengujian selesai.';
    $v2 = callApi('versions/2/archive', ['reason' => $reason])['versions'][0];
    verify(end($v2['history'])['reason'] === $reason && $v2['status'] === 'archived'
        && callApi('analyze', $input)['stats']['published'] === 0, 'Penarikan aturan gagal.');
    pass('T-19C', 'Versi 2 ditarik dengan alasan. Tidak ada versi diterapkan pada analisis baru.');
    callApi('versions', ['previousId' => 2] + $draft);
    callApi('versions/3/submit', []);
    callApi('login', $accounts['reviewer']);
    callApi('versions/3/review', ['decision' => 'revision', 'reason' => 'Periksa sumber.']);
    callApi('login', $accounts['admin']);
    [$v4, $v3] = callApi('versions', ['previousId' => 3] + $draft)['versions'];
    verify($v4['previousId'] === 3 && $v3['status'] === 'revision' && $v4['status'] === 'draft',
        'Rantai perbaikan hilang.');
    pass('REV', 'Keputusan Perlu Perbaikan tetap tersimpan dan draf revisi menunjuk versi pendahulu.');
    $input['cards'][0]['name'] = 'Nama lokal';
    rejected('analyze', $input, 422);
    verify(callApi('demo', [])['demo'] && callApi('catalog')['publishedCount'] === 0, 'Simulasi mengubah publikasi.');
    pass('PRIV', 'Nama lokal ditolak. Simulasi tidak menambah aturan publik.');
} finally {
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
    unset($db);
    gc_collect_cycles();
    if (is_file($filename)) {
        unlink($filename);
    }
}
foreach ($passed as $id => $message) {
    echo "$id OK — $message", PHP_EOL;
}
echo count($passed) . ' pemeriksaan backend lulus.' . PHP_EOL;
