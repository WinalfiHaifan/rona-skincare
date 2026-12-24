<?php
declare(strict_types=1);

namespace Rona\Tests;

use function Rona\analyze;
use function Rona\demo;

require_once __DIR__ . '/../src/Engine.php';

// This runner deliberately avoids PHP assert(), which may be disabled in production.
$passed = 0;
function verify(bool $condition, string $message): void
{
    global $passed;
    if (!$condition) {
        throw new \RuntimeException("GAGAL — $message");
    }
    echo "LULUS — $message\n";
    $passed++;
}

function invalid(array $cards): bool
{
    try {
        demo($cards);
    } catch (\InvalidArgumentException) {
        return true;
    }
    return false;
}

function card(string $id, array $ingredients, array $sessions = [], int $unknown = 0): array
{
    return compact('id', 'ingredients', 'sessions', 'unknown');
}

function pairForRule(array $result, string $a, string $b): array
{
    foreach ($result['pairs'] as $pair) {
        if ($pair['cardA'] === $a && $pair['cardB'] === $b && $pair['version']) {
            return $pair;
        }
    }
    throw new \RuntimeException("Pasangan $a dengan $b tidak ditemukan.");
}

$catalog = json_decode(file_get_contents(__DIR__ . '/../data/ingredients.json'), true, flags: JSON_THROW_ON_ERROR);
$terms = [];
foreach ($catalog as $index => $item) {
    if ($item['id'] !== $index + 1 || !$item['active'] || !$item['source']['title']
        || !filter_var($item['source']['url'], FILTER_VALIDATE_URL)) {
        throw new \RuntimeException("Identitas atau sumber data awal tidak lengkap pada baris $index.");
    }
    foreach ([$item['name'], ...$item['aliases']] as $name) {
        $key = mb_strtolower(trim($name));
        if (isset($terms[$key])) {
            throw new \RuntimeException("Identitas bahan bertabrakan pada istilah $name.");
        }
        $terms[$key] = $item['id'];
    }
}
verify($terms['niacinamide'] === $terms['nicotinamide'] && $terms['nikotinamida'] === $terms['niasinamida']
    && $terms['niacinamide'] === $terms['nikotinamida'] && $terms['salicylic acid'] === $terms['asam salisilat']
    && $terms['ascorbic acid'] === $terms['asam askorbat'] && $terms['retinol'] === $terms['all-trans-retinol']
    && $terms['glycolic acid'] === $terms['asam glikolat'] && !isset($terms['vitamin c']),
    'T-01 · Pemetaan istilah, keunikan dan sumber data katalog awal');

// D-01 uses abstract identities. It is intentionally independent of real product data.
$items = [];
foreach (['X', 'Y', 'Z', 'W', 'V'] as $key => $name) {
    $items[] = ['id' => $key + 1, 'name' => $name, 'active' => true];
}
$same = ['predicate' => 'same', 'role' => null, 'value' => null];
$different = ['predicate' => 'different', 'role' => null, 'value' => null];
$rule = [
    'id' => 101, 'ruleId' => 'R-X1', 'number' => 1, 'status' => 'published', 'a' => 1, 'b' => 2,
    'conditions' => [$same], 'finding' => 'Temuan contoh', 'limits' => 'Simulasi',
    'references' => [['title' => 'Acuan uji', 'location' => 'Lampiran D-01']],
];
$a = card('A', [1, 3], ['Pagi']);
$b = card('B', [2, 4], ['Pagi', 'Siang']);
$c = card('C', [1, 5], ['Malam']);
$cards = [$a, $b, $c];
$d01 = demo($cards);
verify($d01 === demo() && $d01['stats']['raw'] === 12 && $d01['stats']['productPairs'] === 3
    && $d01['stats']['identical'] === 1 && $d01['stats']['candidates'] === 11 && count($d01['pairs']) === 11
    && $d01['repeats'] === [['id' => 1, 'name' => 'X', 'cards' => ['A', 'C']]],
    'T-07 / D-01 · 3 pasangan produk, 12 kandidat mentah, X berulang, 11 kandidat berbeda');
$ab = pairForRule($d01, 'A', 'B');
$cb = pairForRule($d01, 'C', 'B');
verify($d01['stats']['evaluated'] === 2 && $d01['stats']['findings'] === 1 && $ab['status'] === 'matched'
    && $ab['shared'] === ['Pagi'] && $ab['relation'] === 'same' && $ab['checks'][0]['met'] === true
    && $ab['version']['ruleId'] === 'R-X1' && $ab['version']['number'] === 1
    && $ab['version']['references'][0]['location'] === 'Lampiran D, kasus D-01',
    'T-27 / D-01 · Satu temuan X–Y pada A–B disertai syarat, versi dan sumber');
verify($cb['relation'] === 'different' && $cb['status'] === 'inapplicable' && $cb['checks'][0]['met'] === false,
    'T-10B · Aturan sesi sama tidak berlaku pada konteks C–B');
verify(count(array_filter($d01['pairs'], fn($p) => $p['status'] === 'uncovered' && !$p['version'])) === 9,
    'T-10A · Sembilan kandidat tidak memiliki aturan publik');
verify(demo(array_reverse($cards)) === $d01 && demo([$b, $a, $c]) === $d01,
    'T-08 / D-03 · Hasil tetap sama sesudah urutan kartu dibalik atau ditukar');
verify($d01['rounds'] === [
    ['context' => 3, 'findings' => 0],
    ['context' => 0, 'findings' => 1],
    ['context' => 0, 'findings' => 0],
], 'T-11 / D-05 · Semua fakta unik dan proses berhenti pada putaran kosong');
$d02 = demo([$a, card('B', [2, 4]), $c]);
$missing = pairForRule($d02, 'A', 'B');
verify($missing['status'] === 'insufficient' && $missing['relation'] === 'unknown'
    && $missing['checks'][0]['met'] === null && !$d02['stats']['findings'] && $d02['rounds'][0]['context'] === 1,
    'T-09 / D-02 · Sesi B kosong menghasilkan status data belum memadai');
$d04 = analyze($cards, $items, [array_replace($rule, ['status' => 'draft'])]);
verify(!$d04['stats']['published'] && !$d04['stats']['findings'] && $d04['stats']['raw'] === 12
    && array_unique(array_column($d04['pairs'], 'status')) === ['uncovered'],
    'T-26 / D-04 · Versi draf tidak digunakan');
$d06 = analyze($cards, $items, [
    array_replace($rule, ['status' => 'archived']),
    array_replace($rule, ['number' => 2, 'id' => 102]),
    array_replace($rule, ['number' => 3, 'id' => 103, 'status' => 'approved']),
]);
verify($d06['stats']['published'] === 1 && $d06['stats']['findings'] === 1
    && pairForRule($d06, 'A', 'B')['version']['number'] === 2,
    'D-06 · Hanya versi terbit yang dievaluasi untuk satu aturan induk');
$d07 = demo([card('A', [1]), card('B', [], [], 1)]);
verify($d07['status'] === 'insufficient' && !$d07['stats']['raw'] && !$d07['pairs']
    && $d07['gaps'] === [['card' => 'B', 'unknown' => 1, 'mapped' => 0]],
    'T-23 / D-07 · Hanya satu kartu terpetakan dan keterbatasan menunjuk B');
$partial = demo([$a, card('B', [2], ['Pagi'], 1)]);
verify($partial['status'] === 'ok' && $partial['stats']['unknown'] === 1 && $partial['stats']['findings'] === 1
    && $partial['gaps'][0]['card'] === 'B' && pairForRule($partial, 'A', 'B')['version']['references'],
    'T-12 · Data parsial tetap menyertakan temuan, rujukan dan batas cakupan');
$dupe = demo([card('A', [1, 1]), card('B', [1])]);
verify($dupe['stats']['mapped'] === 2 && $dupe['stats']['raw'] === 1
    && $dupe['repeats'] === [['id' => 1, 'name' => 'X', 'cards' => ['A', 'B']]],
    'T-06 · Dua entri X dalam satu kartu dihitung sekali');
verify($dupe['status'] === 'repetition_only' && !$dupe['pairs'] && !$dupe['stats']['evaluated'],
    'T-24 · Pasangan seidentitas tidak dievaluasi oleh aturan kombinasi');

$morning = card('A', [1], ['Malam', 'Pagi']);
$day = card('B', [2], ['Siang']);
$shared = card('B', [2], ['Pagi']);
verify(demo([$morning, $day])['contexts'][0]['relation'] === 'different'
    && demo([$morning, $shared])['contexts'][0]['relation'] === 'same',
    'T-04 · Sesi berbeda berubah menjadi sesi sama setelah data B diganti');
verify(invalid([$a]), 'T-05A · Satu kartu ditolak');
verify(demo([$a, $b])['stats']['products'] === 2, 'T-05B · Dua kartu diterima');
$five = [$a, $b, $c, card('D', [4]), card('E', [3])];
verify(demo($five)['stats']['productPairs'] === 10, 'T-05C · Lima kartu membentuk sepuluh pasangan produk');
verify(invalid([...$five, card('F', [5])]), 'T-05D · Enam kartu ditolak');
verify(invalid([$a, $b, $a]), 'T-05E · ID ganda ditolak');

// Rule roles are set by ingredient identity, independently of lexical card order.
$oriented = array_replace($rule, ['conditions' => [
    ['predicate' => 'session', 'role' => 'A', 'value' => 'Pagi'],
    ['predicate' => 'session', 'role' => 'B', 'value' => 'Malam'],
    $different,
]]);
$roleCards = [card('Beta', [1], ['Pagi']), card('Alfa', [2], ['Malam'])];
$forward = analyze($roleCards, $items, [$oriented]);
verify($forward === analyze(array_reverse($roleCards), $items, [$oriented])
    && pairForRule($forward, 'Beta', 'Alfa')['status'] === 'matched'
    && $forward['pairs'][0]['nameA'] === 'X' && $forward['pairs'][0]['nameB'] === 'Y',
    'T-22 · Peran dan kondisi spesifik tetap pada kartu asal saat urutan dibalik');
$falseUnknown = analyze([card('A', [1]), card('B', [2], ['Siang'])], $items, [$oriented]);
verify($falseUnknown['pairs'][0]['status'] === 'inapplicable'
    && array_column($falseUnknown['pairs'][0]['checks'], 'met') === [null, false, null],
    'BR-09 · Satu syarat gagal menentukan hasil pada kondisi majemuk yang belum lengkap');
$always = array_replace($rule, ['conditions' => []]);
$noTimes = analyze([card('A', [1]), card('B', [2])], $items, [$always]);
verify($noTimes['stats']['findings'] === 1 && $noTimes['stats']['rounds'] === 2,
    'Aturan tanpa syarat waktu tetap berlaku ketika sesi kosong');
$double = analyze([card('A', [1, 2], ['Pagi']), card('B', [1, 2], ['Pagi'])], $items, [$rule]);
verify($double['stats']['findings'] === 2 && $double['stats']['identical'] === 2
    && $double['pairs'][0]['cardA'] !== $double['pairs'][1]['cardA'],
    'Dua orientasi X–Y yang berbeda mempertahankan asal meskipun berbagi kunci pencarian');
$extra = array_replace($rule, ['ruleId' => 'R-X2', 'id' => 104, 'conditions' => [$different]]);
$twoRules = analyze([$a, $b], $items, [$rule, $extra]);
verify($twoRules['stats']['evaluated'] === 2 && $twoRules['stats']['findings'] === 1
    && $twoRules['stats']['candidates'] === 4 && count($twoRules['pairs']) === 5
    && $twoRules['rounds'][0]['context'] === 1,
    'Beberapa aturan pada satu kandidat berbagi satu fakta konteks');

$powerset = [[], ['Pagi'], ['Siang'], ['Pagi', 'Siang'], ['Malam'], ['Pagi', 'Malam'],
    ['Siang', 'Malam'], ['Pagi', 'Siang', 'Malam']];
foreach ($powerset as $x => $xs) {
    foreach ($powerset as $y => $ys) {
        $r = analyze([card('1', [1], $xs), card('2', [2], $ys)], $items, [$rule, $extra]);
        $expect = (!$x || !$y) ? ['insufficient', 'insufficient']
            : (($x & $y) ? ['matched', 'inapplicable'] : ['inapplicable', 'matched']);
        if (array_column($r['pairs'], 'status') !== $expect || count($r['rounds']) > 3) {
            throw new \RuntimeException("Periksa irisan sesi $x dan $y.");
        }
    }
}
verify(true, 'Seluruh 64 pasangan himpunan sesi diperiksa dengan acuan bitmask independen');
foreach ([
    card('B', []), card('B', [0]), card('B', ['1']), card('B', [6]), card('B', [null]),
    card('B', [1], ['Minggu']), card('B', [1], [[]]), card('B', [1], [], -1),
    card('B', [1], [], 30), card('B:', [1]), card('', [1]), $b + ['name' => 'Lokal'],
] as $bad) {
    if (!invalid([$a, $bad])) {
        throw new \RuntimeException('Masukan tidak valid diterima.');
    }
}
verify(true, 'Validasi menolak isian kosong, identitas asing, jumlah berlebih, format salah dan data pribadi tambahan');
verify(demo([$a, card('B', [2], [], 29)])['stats']['unknown'] === 29,
    'Batas tepat 30 entri bahan diterima');
$items[1]['active'] = false;
$blocked = false;
try {
    analyze([$a, $b], $items, [$rule]);
} catch (\InvalidArgumentException) {
    $blocked = true;
}
verify($blocked, 'Bahan nonaktif tidak dapat dipakai untuk inferensi baru');
echo "\n$passed pemeriksaan mesin lulus.\n";
