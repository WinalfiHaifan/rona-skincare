<?php
declare(strict_types=1);

namespace Rona;

use InvalidArgumentException;

/**
 * The visitor supplies temporary IDs, selected ingredient IDs, unknown counts and sessions.
 * Names, source labels, original unknown terms and local UUIDs stay in the browser.
 *
 * @param list<array{id:string,ingredients:list<int>,unknown?:int,sessions?:list<string>}> $cards
 * @param array $ingredients Catalog entries, keyed internally by their immutable ID.
 * @param array $versions Public versions from versions($store, true), including their evidence.
 */
function analyze(array $cards, array $ingredients, array $versions): array
{
    $names = [];
    foreach ($ingredients as $item) {
        if ($item['active']) {
            $names[$item['id']] = $item['name'];
        }
    }
    $cards = normalizeAnalysisCards($cards, $names);
    $sources = $gaps = $repeats = $schedule = [];
    $mappedCards = $mapped = $unknown = 0;
    foreach ($cards as $card) {
        $id = $card['id'];
        $schedule[$id] = $card['sessions'];
        $count = count($card['ingredients']);
        $mapped += $count;
        $mappedCards += (int) ($count > 0);
        $unknown += $card['unknown'];
        if ($card['unknown']) {
            $gaps[] = ['card' => $id, 'unknown' => $card['unknown'], 'mapped' => $count];
        }
        foreach ($card['ingredients'] as $ingredient) {
            $sources[$ingredient][] = $id;
        }
    }
    ksort($sources, SORT_NUMERIC);
    foreach ($sources as $id => $origins) {
        if (count($origins) > 1) {
            $repeats[] = ['id' => $id, 'name' => $names[$id], 'cards' => $origins];
        }
    }

    // The repository requires a recorded approval. Never evaluate draft or retired versions.
    $index = [];
    $published = 0;
    foreach ($versions as $version) {
        if ($version['status'] !== 'published' || !$version['references']
            || !isset($names[$version['a']], $names[$version['b']])) {
            continue;
        }
        $index[ingredientPairKey($version['a'], $version['b'])][] = $version;
        $published++;
    }

    // Match each product pair once. A shared lookup key does not erase the two origins.
    $raw = $identical = $evaluated = 0;
    $productPairs = $pairs = [];
    foreach ($cards as $i => $left) {
        for ($j = $i + 1; $j < count($cards); $j++) {
            $right = $cards[$j];
            $contextKey = $left['id'] . ':' . $right['id'];
            $productPairs[$contextKey] = [$left['id'], $right['id']];
            foreach ($left['ingredients'] as $x) {
                foreach ($right['ingredients'] as $y) {
                    $raw++;
                    if ($x === $y) {
                        $identical++;
                        continue;
                    }
                    // Keep one uncovered record when no published rule has this pair.
                    foreach ($index[ingredientPairKey($x, $y)] ?? [null] as $version) {
                        $flip = $version && $version['a'] === $y;
                        [$a, $b] = $flip ? [$y, $x] : [$x, $y];
                        [$cardA, $cardB] = $flip ? [$right['id'], $left['id']] : [$left['id'], $right['id']];
                        $evaluated += (int) ($version !== null);
                        $pairs[] = [
                            'cardA' => $cardA, 'cardB' => $cardB, 'a' => $a, 'b' => $b,
                            'nameA' => $names[$a], 'nameB' => $names[$b],
                            'contextKey' => $contextKey,
                            'version' => $version ? array_intersect_key($version, array_flip([
                                'id', 'ruleId', 'number', 'conditions', 'finding', 'limits', 'references', 'signal',
                            ])) : null,
                        ];
                    }
                }
            }
        }
    }
    [$contexts, $rounds, $findings] = inferFacts($productPairs, $schedule, $pairs);
    $candidates = $raw - $identical;
    return [
        'demo' => false,
        'status' => $mappedCards < 2 ? 'insufficient' : ($candidates ? 'ok' : 'repetition_only'),
        'stats' => [
            'products' => count($cards), 'productPairs' => count($productPairs),
            'mapped' => $mapped, 'unknown' => $unknown, 'raw' => $raw,
            'identical' => $identical, 'candidates' => $candidates, 'published' => $published,
            'evaluated' => $evaluated, 'findings' => $findings, 'rounds' => count($rounds),
        ],
        'repeats' => $repeats, 'gaps' => $gaps, 'contexts' => $contexts,
        'pairs' => $pairs, 'rounds' => $rounds,
    ];
}

function ingredientPairKey(int $a, int $b): string
{
    return min($a, $b) . ':' . max($a, $b);
}

function normalizeAnalysisCards(array $cards, array $names): array
{
    if (!array_is_list($cards) || count($cards) < 2 || count($cards) > 5) {
        throw new InvalidArgumentException('Pilih 2 hingga 5 kartu produk berbeda.');
    }
    $normalized = [];
    $allowed = ['Pagi', 'Siang', 'Malam'];
    foreach ($cards as $row) {
        if (!is_array($row) || array_diff(array_keys($row), ['id', 'ingredients', 'unknown', 'sessions'])) {
            throw new InvalidArgumentException('Kirim hanya ID sementara, ID bahan, jumlah istilah belum terpetakan, dan sesi.');
        }
        $row += ['id' => null, 'ingredients' => null, 'unknown' => 0, 'sessions' => []];
        $id = $row['id'];
        if (!is_string($id) || !preg_match('/^[a-zA-Z0-9_-]{1,64}$/D', $id)) {
            throw new InvalidArgumentException('ID sementara kartu tidak valid.');
        }
        if (isset($normalized[$id])) {
            throw new InvalidArgumentException('Kartu yang sama hanya dapat dipilih sekali.');
        }
        $known = $row['ingredients'];
        $unknown = $row['unknown'];
        if (!is_array($known) || !array_is_list($known) || !is_int($unknown) || $unknown < 0
            || count($known) + $unknown < 1 || count($known) + $unknown > 30) {
            throw new InvalidArgumentException('Setiap kartu harus berisi 1 hingga 30 entri bahan.');
        }
        foreach ($known as $ingredient) {
            if (!is_int($ingredient) || !isset($names[$ingredient])) {
                throw new InvalidArgumentException('Bahan tidak dikenali atau sudah nonaktif. Periksa kembali isi kartu.');
            }
        }
        $sessions = $row['sessions'];
        if (!is_array($sessions) || !array_is_list($sessions) || count($sessions) > 3) {
            throw new InvalidArgumentException('Sesi harus berupa daftar Pagi, Siang, atau Malam.');
        }
        foreach ($sessions as $session) {
            if (!in_array($session, $allowed, true)) {
                throw new InvalidArgumentException('Pilih sesi Pagi, Siang, atau Malam.');
            }
        }
        $row['ingredients'] = array_values(array_unique($known));
        sort($row['ingredients'], SORT_NUMERIC);
        $row['sessions'] = array_values(array_intersect($allowed, $sessions));
        $normalized[$id] = $row;
    }
    ksort($normalized, SORT_STRING);
    return array_values($normalized);
}

/**
 * Forward chaining over two fact types. Each round reads the previous round's
 * facts, then commits new consequences together. Missing session data yields
 * no context fact. It must never be interpreted as a disjoint schedule.
 */
function inferFacts(array $productPairs, array $schedule, array &$pairs): array
{
    $contextFacts = $findingFacts = $rounds = [];
    do {
        $newContexts = $newFindings = [];
        foreach ($productPairs as $key => [$left, $right]) {
            if (isset($contextFacts[$key]) || !$schedule[$left] || !$schedule[$right]) {
                continue;
            }
            $shared = array_values(array_intersect($schedule[$left], $schedule[$right]));
            $newContexts[$key] = ['relation' => $shared ? 'same' : 'different', 'shared' => $shared];
        }
        foreach ($pairs as &$pair) {
            $context = $contextFacts[$pair['contextKey']] ?? ['relation' => 'unknown', 'shared' => []];
            $pair['relation'] = $context['relation'];
            $pair['shared'] = $context['shared'];
            $pair['checks'] = [];
            $version = $pair['version'];
            if (!$version) {
                $pair['status'] = 'uncovered';
                continue;
            }
            $status = 'matched';
            foreach ($version['conditions'] as $condition) {
                $met = checkPremise($condition, $pair, $schedule);
                $pair['checks'][] = $condition + ['met' => $met];
                // A known false premise takes precedence over missing data.
                if ($met === false) {
                    $status = 'inapplicable';
                } elseif ($met === null && $status === 'matched') {
                    $status = 'insufficient';
                }
            }
            $pair['status'] = $status;
            if ($status === 'matched') {
                $fact = implode(':', [$version['id'], $pair['cardA'], $pair['a'], $pair['cardB'], $pair['b']]);
                if (!isset($findingFacts[$fact])) {
                    $newFindings[$fact] = true;
                }
            }
        }
        unset($pair);
        $contextFacts += $newContexts;
        $findingFacts += $newFindings;
        $rounds[] = ['context' => count($newContexts), 'findings' => count($newFindings)];
    } while ($newContexts || $newFindings);
    $contexts = [];
    foreach ($productPairs as $key => $ids) {
        $contexts[] = ['cards' => $ids] + ($contextFacts[$key] ?? ['relation' => 'unknown', 'shared' => []]);
    }
    foreach ($pairs as &$pair) {
        unset($pair['contextKey']);
        if ($pair['status'] !== 'matched' && $pair['version'] !== null) unset($pair['version']['signal']);
    }
    unset($pair);
    return [$contexts, $rounds, count($findingFacts)];
}

function checkPremise(array $condition, array $pair, array $schedule): ?bool
{
    $predicate = $condition['predicate'];
    if ($predicate === 'session') {
        $sessions = $schedule[$pair['card' . $condition['role']]];
        return $sessions ? in_array($condition['value'], $sessions, true) : null;
    }
    if (!in_array($predicate, ['same', 'different'], true)) {
        throw new \LogicException('Predikat aturan belum tersedia.');
    }
    return $pair['relation'] === 'unknown' ? null : $pair['relation'] === $predicate;
}

/** Isolated synthetic fixture from the proposal. No staff account, publication or medical assertion. */
function demo(array $cards = []): array
{
    $cards = $cards ?: [
        ['id' => 'A', 'ingredients' => [1, 3], 'sessions' => ['Pagi']],
        ['id' => 'B', 'ingredients' => [2, 4], 'sessions' => ['Pagi', 'Siang']],
        ['id' => 'C', 'ingredients' => [1, 5], 'sessions' => ['Malam']],
    ];
    $ingredients = [];
    foreach (['X', 'Y', 'Z', 'W', 'V'] as $i => $name) {
        $ingredients[] = ['id' => $i + 1, 'name' => $name, 'active' => true];
    }
    $result = analyze($cards, $ingredients, [[
        'id' => 'R-X1-v1', 'ruleId' => 'R-X1', 'number' => 1, 'status' => 'published',
        'a' => 1, 'b' => 2, 'conditions' => [['predicate' => 'same', 'role' => null, 'value' => null]],
        'finding' => 'Bahan X dan Y pada dua kartu berbeda memiliki sesi pemakaian yang sama.',
        'limits' => 'Simulasi ini memakai simbol bahan untuk menguji logika. Hasilnya tidak menilai produk nyata.',
        'references' => [[
            'authors' => 'Winalfi Haifan Hafidzh', 'year' => 2026, 'publisher' => 'Proposal RPL',
            'title' => 'Kasus acuan pencocokan dan inferensi', 'location' => 'Lampiran D, kasus D-01',
            'note' => 'Data sintetis untuk menguji aturan R-X1.', 'doi' => '', 'url' => '',
        ]],
    ]]);
    $result['demo'] = true;
    return $result;
}
