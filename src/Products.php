<?php
declare(strict_types=1);

namespace Rona;

require_once __DIR__.'/Api.php';
require_once __DIR__.'/Engine.php';

function productLibrary(): array
{
    return json_decode(file_get_contents(dirname(__DIR__).'/data/products.json'), true, flags: JSON_THROW_ON_ERROR);
}

/** One catalog snapshot, two products per analysis. Nothing is stored on the server. */
function productPairs(): array
{
    $db = new Storage();
    [$ingredients, $versions] = $db->transaction(fn() => [catalog($db), versions($db, true)], false);
    $normalize = static fn(string $text): string => mb_strtolower(trim(preg_replace('/\s+/u', ' ', $text)));
    $lookup = [];
    foreach ($ingredients as $ingredient) {
        foreach ([$ingredient['name'], ...$ingredient['aliases']] as $name) {
            $lookup[$normalize($name)] = $ingredient['id'];
        }
    }
    $products = [];
    foreach (productLibrary() as $p) {
        $ids = [];
        foreach ($p['ingredients'] as $term) {
            $id = $lookup[$normalize($term)] ?? null;
            if ($id !== null) {
                $ids[$id] = $id;
            }
        }
        $products[] = ['id' => $p['slug'], 'ingredients' => array_values($ids), 'sessions' => []];
    }
    $results = [];
    foreach ($products as $i => $left) {
        foreach (array_slice($products, $i+1) as $right) {
            $row = ['first' => $left['id'], 'second' => $right['id']];
            if (!$left['ingredients'] || !$right['ingredients'] || max(count($left['ingredients']), count($right['ingredients'])) > 30) {
                $results[] = $row + ['status'=>'unavailable', 'shared'=>[], 'candidates'=>0, 'findings'=>0];
                continue;
            }
            $r = analyze([$left, $right], $ingredients, $versions);
            $results[] = $row + ['status' => $r['status'], 'shared' => array_column($r['repeats'],'name'),
                'candidates' => $r['stats']['candidates'], 'findings' => $r['stats']['findings']];
        }
    }
    return ['pairs' => $results, 'publishedCount' => count($versions)];
}
