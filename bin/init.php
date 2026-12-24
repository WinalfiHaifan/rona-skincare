<?php
declare(strict_types=1);

namespace Rona;

if (PHP_SAPI !== 'cli') {
    exit(1);
}
require_once dirname(__DIR__) . '/src/Storage.php';
require_once dirname(__DIR__) . '/src/Catalog.php';
require_once dirname(__DIR__) . '/src/Versions.php';
require_once dirname(__DIR__) . '/src/Personal.php';

$root = dirname(__DIR__);
$dir = $root . '/storage';
if (!is_dir($dir) && !mkdir($dir, 0700, true)) {
    throw new \RuntimeException('Direktori penyimpanan belum dapat dibuat.');
}
$credentialPath = setting('RONA_CREDENTIALS') ?: $dir . '/akun-staf.txt';
$newFile = false;
try {
    $store = new Storage();
    $store->install();
    installPersonal($store);
    $store->transaction(function () use ($root, $store, $credentialPath, &$newFile) {
        if (!$store->one('SELECT id FROM ingredients LIMIT 1')) {
            $ingredients = json_decode(file_get_contents($root . '/data/ingredients.json'), true, flags: JSON_THROW_ON_ERROR);
            if (!is_array($ingredients) || !$ingredients) {
                throw new \RuntimeException('Katalog awal kosong.');
            }
            foreach ($ingredients as $ingredient) {
                unset($ingredient['id']);
                saveIngredient($store, $ingredient);
            }
        }
        if ($store->one('SELECT id FROM staff LIMIT 1')) {
            return;
        }
        $accounts = [
            ['Admin Rona', 'admin@rona.test', 'admin'],
            ['Penelaah Materi', 'penelaah@rona.test', 'reviewer'],
        ];
        $text = "Rona | Akun staf lokal\r\nSimpan secara pribadi. Jangan sertakan berkas ini dalam laporan atau repositori.\r\n";
        foreach ($accounts as [$name, $email, $role]) {
            $password = bin2hex(random_bytes(12));
            $store->query('INSERT INTO staff (name,email,password_hash,role,active) VALUES (?,?,?,?,1)',
                [$name, $email, password_hash($password, PASSWORD_DEFAULT), $role]);
            $text .= "\r\n$name\r\nEmail: $email\r\nKata sandi: $password\r\n";
        }
        // Proposal, table 3.2. No daily session predicate can represent this weekly regimen.
        $byName = array_column(catalog($store), 'id', 'name');
        if (isset($byName['Retinol'], $byName['Glycolic Acid'])) {
            $admin = $store->one("SELECT id FROM staff WHERE role = 'admin'");
            saveVersion($store, [
                'a' => $byName['Retinol'], 'b' => $byName['Glycolic Acid'], 'conditions' => [],
                'finding' => 'DiNatale dkk. meneliti pemakaian bergiliran antara formulasi retinol dan formulasi asam glikolat yang juga mengandung phytol. Perubahan tanda penuaan akibat cahaya dilaporkan dalam kondisi penelitian tersebut.',
                'limits' => 'Pertahankan sebagai draf. Sesi Pagi, Siang, dan Malam tidak membuktikan adanya rotasi mingguan, kesamaan formulasi, atau kadar bahan. Studi ini tidak menetapkan kecocokan dua produk yang dimasukkan pengguna.',
                'references' => [[
                    'authors' => 'L. DiNatale dkk.', 'year' => 2021,
                    'title' => 'Novel Rotational Combination Regimen of Skin Topicals Improves Facial Photoaging: Efficacy Demonstrated in Double-Blinded Clinical Trials and Laboratory Validation',
                    'publisher' => 'Frontiers in Medicine, 8, 724344',
                    'doi' => '10.3389/fmed.2021.724344', 'url' => 'https://doi.org/10.3389/fmed.2021.724344',
                    'location' => 'Methods dan Results, termasuk Gambar 7–9',
                    'note' => 'Penilaian dibatasi pada formulasi dan pola rotasi yang diteliti. Jangan menafsirkan pemakaian pada sesi berbeda sebagai bukti rotasi mingguan.',
                ]],
            ], (int) $admin['id']);
        }
        $file = @fopen($credentialPath, 'xb');
        if (!$file) {
            throw new \RuntimeException('Berkas akun sudah ada atau tidak dapat dibuat. Tentukan lokasi baru lewat RONA_CREDENTIALS.');
        }
        $newFile = true;
        try {
            chmod($credentialPath, 0600);
            if (fwrite($file, $text) !== strlen($text) || !fflush($file)) {
                throw new \RuntimeException('Berkas akun tidak dapat disimpan.');
            }
        } finally {
            fclose($file);
        }
    });
} catch (\Throwable $error) {
    if ($newFile) {
        unlink($credentialPath);
    }
    fwrite(STDERR, 'Inisialisasi Rona gagal. ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
echo 'Rona siap. Katalog berisi ' . count(catalog($store)) . ' bahan aktif.' . PHP_EOL;
if ($newFile) {
    echo 'Simpan berkas akun secara pribadi di ' . $credentialPath . PHP_EOL;
}
