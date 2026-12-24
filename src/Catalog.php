<?php
declare(strict_types=1);

namespace Rona;

function cleanText(mixed $value, int $limit, string $field, bool $required = false): string
{
    if (!is_string($value) && $value !== null) {
        throw new ApiError("Isian $field harus berupa teks.", 422);
    }
    $text = trim($value ?? '');
    if ($required && $text === '') {
        throw new ApiError("Lengkapi $field.", 422);
    }
    if (mb_strlen($text) > $limit || preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f]/u', $text)) {
        throw new ApiError("Periksa $field. Batasnya $limit karakter.", 422);
    }
    return $text;
}

function listField(mixed $items, int $limit, string $field): array
{
    if (!is_array($items) || !array_is_list($items) || count($items) > $limit) {
        throw new ApiError("Daftar $field harus berisi paling banyak $limit entri.", 422);
    }
    return $items;
}

function positiveId(mixed $value): int
{
    if (!(is_int($value) || is_string($value)) || !filter_var($value, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1],
    ])) {
        throw new ApiError('Identitas data tidak valid.', 422);
    }
    return (int) $value;
}

function referenceFields(mixed $raw, bool $requireLink, bool $article = false): array
{
    if (!is_array($raw)) {
        throw new ApiError('Lengkapi rujukan.', 422);
    }
    $year = $raw['year'] ?? null;
    if ($year === '') {
        $year = null;
    }
    if ($year !== null && (!(is_string($year) || is_int($year))
        || !preg_match('/^[1-9]\d{3}$/D', (string) $year) || (int) $year > (int) date('Y') + 1)) {
        throw new ApiError('Periksa tahun terbit pada rujukan.', 422);
    }
    if ($article && $year === null) {
        throw new ApiError('Lengkapi tahun terbit artikel.', 422);
    }
    $doi = cleanText($raw['doi'] ?? '', 255, 'DOI');
    $doi = preg_replace('~^https?://(?:dx\.)?doi\.org/~i', '', $doi);
    if ($doi !== '' && !preg_match('~^10\.\d{4,9}/[^\s<>"\x27]+$~iD', $doi)) {
        throw new ApiError('Format DOI tidak valid.', 422);
    }
    $url = cleanText($raw['url'] ?? '', 2048, 'tautan sumber');
    if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL)
        || !in_array(strtolower((string) parse_url($url, PHP_URL_SCHEME)), ['http', 'https'], true)
        || parse_url($url, PHP_URL_USER) !== null)) {
        throw new ApiError('Masukkan tautan sumber HTTP atau HTTPS yang valid.', 422);
    }
    if ($requireLink && $url === '' && $doi === '') {
        throw new ApiError('Lengkapi URL atau DOI sumber.', 422);
    }
    return [
        'authors' => cleanText($raw['authors'] ?? '', 2000, 'penulis', $article),
        'title' => cleanText($raw['title'] ?? '', 500, 'judul sumber', $requireLink),
        'year' => $year === null ? null : (int) $year,
        'publisher' => cleanText($raw['publisher'] ?? '', 255, 'terbitan', $article),
        'doi' => $doi,
        'url' => $url,
    ];
}

/** Reuse exact citations. An edited citation never mutates evidence on an earlier version. */
function sourceId(Storage $store, array $source): int
{
    $key = hash('sha256', json_encode($source, JSON_THROW_ON_ERROR));
    $row = $store->one('SELECT id FROM sources WHERE fingerprint = ?', [$key]);
    if ($row) {
        return (int) $row['id'];
    }
    return $store->insert(
        'INSERT INTO sources (fingerprint,authors,title,pub_year,publisher,doi,url) VALUES (?,?,?,?,?,?,?)',
        [$key, ...array_values($source)]
    );
}

function readSource(array $row): array
{
    return [
        'authors' => $row['authors'], 'title' => $row['title'],
        'year' => $row['pub_year'] === null ? null : (int) $row['pub_year'],
        'publisher' => $row['publisher'], 'doi' => $row['doi'], 'url' => $row['url'],
    ];
}

function catalog(Storage $store, bool $includeInactive = false): array
{
    $items = [];
    $query = 'SELECT i.id AS item_id, i.name, i.active, s.*, t.term
              FROM ingredients i JOIN sources s ON i.source_id = s.id
              LEFT JOIN ingredient_terms t ON t.ingredient_id = i.id AND t.canonical = 0 '
              . ($includeInactive ? '' : 'WHERE i.active = 1 ') . 'ORDER BY i.id, t.id';
    foreach ($store->query($query) as $row) {
        $id = (int) $row['item_id'];
        $items[$id] ??= [
            'id' => $id, 'name' => $row['name'], 'active' => (bool) $row['active'],
            'aliases' => [], 'source' => readSource($row),
        ];
        if ($row['term'] !== null) {
            $items[$id]['aliases'][] = $row['term'];
        }
    }
    return array_values($items);
}

function saveIngredient(Storage $store, array $data): int
{
    $id = isset($data['id']) ? positiveId($data['id']) : null;
    $active = $data['active'] ?? true;
    if (!is_bool($active)) {
        throw new ApiError('Status bahan tidak valid.', 422);
    }
    $name = cleanText($data['name'] ?? '', 160, 'nama bahan', true);
    $aliases = listField($data['aliases'] ?? [], 50, 'sinonim');
    $source = referenceFields($data['source'] ?? null, true);
    $terms = [];
    foreach ([$name, ...$aliases] as $position => $raw) {
        $term = cleanText($raw, 160, 'istilah bahan', true);
        $normalized = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $term)));
        if ($normalized === '' || mb_strlen($normalized) > 160) {
            throw new ApiError('Istilah bahan tidak valid.', 422);
        }
        if (in_array($normalized, ['vitamin c', 'retinoid', 'aha', 'bha'], true)) {
            throw new ApiError("Istilah $term masih umum. Gunakan bentuk bahan yang spesifik.", 422);
        }
        if (isset($terms[$normalized])) {
            throw new ApiError("Istilah $term tercatat lebih dari sekali.", 422);
        }
        $match = $store->one('SELECT ingredient_id FROM ingredient_terms WHERE normalized = ?', [$normalized]);
        if ($match && (int) $match['ingredient_id'] !== $id) {
            throw new ApiError("Istilah $term sudah terhubung ke bahan lain. Periksa sumber padanannya.", 409);
        }
        $terms[$normalized] = [$term, (int) ($position === 0)];
    }
    $sourceId = sourceId($store, $source);
    if ($id === null) {
        $id = $store->insert('INSERT INTO ingredients (name,active,source_id) VALUES (?,?,?)',
            [$name, (int) $active, $sourceId]);
    } else {
        $previous = $store->one('SELECT name FROM ingredients WHERE id = ?', [$id]);
        if (!$previous) {
            throw new ApiError('Bahan tidak ditemukan.', 404);
        }
        $used = $store->query('SELECT v.status FROM rules r JOIN versions v ON v.rule_id = r.id
                               WHERE r.a = ? OR r.b = ?', [$id, $id])->fetchAll(\PDO::FETCH_COLUMN);
        if ($previous['name'] !== $name && array_diff($used, ['draft'])) {
            throw new ApiError('Nama baku sudah dipakai dalam riwayat aturan. Tambahkan identitas baru jika perlu.', 409);
        }
        if (!$active && in_array('published', $used, true)) {
            throw new ApiError('Tarik aturan publik yang memakai bahan ini sebelum menonaktifkannya.', 409);
        }
        $store->query('UPDATE ingredients SET name = ?, active = ?, source_id = ? WHERE id = ?',
            [$name, (int) $active, $sourceId, $id]);
        $store->query('DELETE FROM ingredient_terms WHERE ingredient_id = ?', [$id]);
    }
    foreach ($terms as $normalized => [$term, $canonical]) {
        $store->query('INSERT INTO ingredient_terms (ingredient_id,term,normalized,canonical,source_id)
                       VALUES (?,?,?,?,?)', [$id, $term, $normalized, $canonical, $sourceId]);
    }
    return $id;
}
