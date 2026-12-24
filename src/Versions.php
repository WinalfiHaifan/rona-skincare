<?php
declare(strict_types=1);

namespace Rona;

/** No author identifiers, comments or non-public versions cross the inference boundary. */
function versions(Storage $store, bool $publicOnly = false, ?int $onlyId = null): array
{
    $sql = 'SELECT v.*, r.a, r.b, u.name AS author, sig.signal_name
            FROM versions v JOIN rules r ON r.id = v.rule_id JOIN staff u ON u.id = v.author_id
            LEFT JOIN version_signals sig ON sig.version_id=v.id';
    if ($publicOnly) {
        $sql .= " JOIN reviews w ON w.version_id = v.id
                  JOIN ingredients ia ON r.a = ia.id JOIN ingredients ib ON r.b = ib.id
                  WHERE v.status = 'published' AND v.public_slot = 1 AND w.decision = 'approved'
                    AND ia.active = 1 AND ib.active = 1
                    AND EXISTS (SELECT 1 FROM version_references f WHERE f.version_id = v.id)";
    } elseif ($onlyId !== null) {
        $sql .= ' WHERE v.id = ?';
    }
    $items = [];
    foreach ($store->query($sql . ' ORDER BY v.id DESC', $onlyId === null ? [] : [$onlyId]) as $row) {
        $id = (int) $row['id'];
        $items[$id] = [
            'id' => $id, 'ruleId' => (int) $row['rule_id'], 'number' => (int) $row['version_no'],
            'a' => (int) $row['a'], 'b' => (int) $row['b'], 'status' => $row['status'],
            'previousId' => $row['previous_id'] === null ? null : (int) $row['previous_id'],
            'finding' => $row['finding'], 'limits' => $row['limits_text'],
            'signal' => $row['signal_name'] ?? 'info',
            'conditions' => [], 'references' => [],
        ];
        if (!$publicOnly) {
            $items[$id] += ['author' => $row['author'], 'history' => []];
        }
    }
    if (!$items) {
        return [];
    }
    // All IDs are integers from the query above. Batch the three one-to-many relations.
    $ids = implode(',', array_keys($items));
    foreach ($store->query("SELECT * FROM conditions_list WHERE version_id IN ($ids) ORDER BY id") as $row) {
        $items[$row['version_id']]['conditions'][] = [
            'predicate' => $row['predicate'], 'role' => $row['side'], 'value' => $row['expected'],
        ];
    }
    foreach ($store->query("SELECT f.*, s.* FROM version_references f JOIN sources s ON s.id = f.source_id
                            WHERE f.version_id IN ($ids) ORDER BY f.id") as $row) {
        $items[$row['version_id']]['references'][] = readSource($row) + [
            'location' => $row['location'], 'note' => $row['note'],
        ];
    }
    if (!$publicOnly) {
        foreach ($store->query("SELECT h.*, u.name AS actor FROM status_history h JOIN staff u ON u.id = h.staff_id
                                WHERE h.version_id IN ($ids) ORDER BY h.id") as $row) {
            $items[$row['version_id']]['history'][] = [
                'from' => $row['old_status'], 'to' => $row['new_status'], 'actor' => $row['actor'],
                'reason' => $row['reason'], 'time' => $row['changed_at'],
            ];
        }
    }
    return array_values($items);
}

function versionById(Storage $store, int $id): array
{
    return versions($store, false, $id)[0] ?? throw new ApiError('Versi aturan tidak ditemukan.', 404);
}

function requireActivePair(Storage $store, int $a, int $b): void
{
    if ($a === $b || (int) $store->query('SELECT COUNT(*) FROM ingredients WHERE active = 1 AND id IN (?,?)',
        [$a, $b])->fetchColumn() !== 2) {
        throw new ApiError('Pilih dua bahan berbeda yang masih aktif dalam katalog.', 422);
    }
}

function ruleConditions(mixed $input): array
{
    $result = [];
    $relation = null;
    $byRole = ['A' => [], 'B' => []];
    foreach (listField($input, 7, 'kondisi') as $row) {
        if (!is_array($row)) {
            throw new ApiError('Kondisi tidak valid.', 422);
        }
        $predicate = $row['predicate'] ?? null;
        $role = $value = null;
        if ($predicate === 'session') {
            $role = $row['role'] ?? null;
            $value = $row['value'] ?? null;
            if (!in_array($role, ['A', 'B'], true) || !in_array($value, ['Pagi', 'Siang', 'Malam'], true)) {
                throw new ApiError('Periksa peran bahan dan sesi yang dipilih.', 422);
            }
            $byRole[$role][] = $value;
        } elseif ($predicate === 'same' || $predicate === 'different') {
            if ($relation !== null) {
                throw new ApiError('Gunakan hanya satu syarat hubungan sesi.', 422);
            }
            $relation = $predicate;
        } else {
            throw new ApiError('Predikat kondisi belum dikenali.', 422);
        }
        $condition = compact('predicate', 'role', 'value');
        if (in_array($condition, $result, true)) {
            throw new ApiError('Ada syarat yang dicantumkan dua kali.', 422);
        }
        $result[] = $condition;
    }
    if ($relation === 'different' && (array_intersect($byRole['A'], $byRole['B'])
        || count($byRole['A']) === 3 || count($byRole['B']) === 3)) {
        throw new ApiError('Syarat sesi berbeda bertentangan dengan sesi wajib kedua bahan.', 422);
    }
    return $result;
}

function logTransition(Storage $store, int $versionId, int $staffId, ?string $from, string $to, string $reason): void
{
    $store->query('INSERT INTO status_history (version_id,staff_id,old_status,new_status,reason,changed_at)
                   VALUES (?,?,?,?,?,?)', [$versionId, $staffId, $from, $to, $reason, gmdate('c')]);
}

function saveVersion(Storage $store, array $data, int $staffId): int
{
    $id = isset($data['id']) ? positiveId($data['id']) : null;
    $previous = isset($data['previousId']) ? positiveId($data['previousId']) : null;
    $base = $id !== null || $previous !== null ? versionById($store, $id ?? $previous) : null;
    if ($id !== null && $base['status'] !== 'draft') {
        throw new ApiError('Isi versi yang sudah diajukan terkunci. Buat versi baru untuk koreksi.', 409);
    }
    $a = positiveId($data['a'] ?? null);
    $b = positiveId($data['b'] ?? null);
    requireActivePair($store, $a, $b);
    $finding = cleanText($data['finding'] ?? '', 5000, 'temuan');
    $limits = cleanText($data['limits'] ?? '', 5000, 'batas penerapan');
    $conditions = ruleConditions($data['conditions'] ?? []);
    $references = listField($data['references'] ?? [], 20, 'rujukan');

    if ($base && ($base['a'] !== $a || $base['b'] !== $b)) {
        if ($id === null || $base['number'] !== 1) {
            throw new ApiError('Pasangan dan peran pada aturan ini tetap. Buat aturan lain untuk pasangan baru.', 409);
        }
        $store->query('UPDATE rules SET a = ?, b = ? WHERE id = ?', [$a, $b, $base['ruleId']]);
    }
    if ($id !== null) {
        $store->query('UPDATE versions SET finding = ?, limits_text = ? WHERE id = ?', [$finding, $limits, $id]);
        $store->query('DELETE FROM conditions_list WHERE version_id = ?', [$id]);
        $store->query('DELETE FROM version_references WHERE version_id = ?', [$id]);
    } else {
        if (!$base) {
            $ruleId = $store->insert('INSERT INTO rules (a,b) VALUES (?,?)', [$a, $b]);
            $number = 1;
        } else {
            $ruleId = $base['ruleId'];
            $latest = $store->one('SELECT id FROM versions WHERE rule_id = ? ORDER BY version_no DESC LIMIT 1', [$ruleId]);
            if ((int) $latest['id'] !== $previous || in_array($base['status'], ['draft', 'submitted'], true)) {
                throw new ApiError('Gunakan versi terakhir yang selesai ditelaah sebagai dasar revisi.', 409);
            }
            $number = $base['number'] + 1;
        }
        $id = $store->insert("INSERT INTO versions
            (rule_id,version_no,previous_id,author_id,finding,limits_text,status) VALUES (?,?,?,?,?,?,'draft')",
            [$ruleId, $number, $previous, $staffId, $finding, $limits]);
        logTransition($store, $id, $staffId, null, 'draft', $previous ? 'Draf revisi' : 'Draf awal');
    }
    $signal = $data['signal'] ?? 'info';
    if (!in_array($signal, ['info','supported','caution','avoid'],true)) throw new ApiError('Kategori temuan tidak valid.',422);
    $store->query('DELETE FROM version_signals WHERE version_id=?',[$id]);
    $store->query('INSERT INTO version_signals (version_id,signal_name) VALUES (?,?)',[$id,$signal]);
    foreach ($conditions as $item) {
        $store->query('INSERT INTO conditions_list (version_id,predicate,side,expected) VALUES (?,?,?,?)',
            [$id, $item['predicate'], $item['role'], $item['value']]);
    }
    foreach ($references as $reference) {
        $sourceId = sourceId($store, referenceFields($reference, false));
        $location = cleanText($reference['location'] ?? '', 255, 'lokasi bukti');
        $note = cleanText($reference['note'] ?? '', 5000, 'catatan bukti');
        $store->query('INSERT INTO version_references (version_id,source_id,location,note) VALUES (?,?,?,?)',
            [$id, $sourceId, $location, $note]);
    }
    return $id;
}

function checkSubmission(Storage $store, array $version): void
{
    requireActivePair($store, $version['a'], $version['b']);
    if (!$version['finding'] || !$version['limits'] || !$version['references']) {
        throw new ApiError('Lengkapi temuan, batas penerapan, dan sedikitnya satu rujukan.', 422);
    }
    foreach ($version['references'] as $ref) {
        cleanText($ref['location'], 255, 'lokasi bukti pada rujukan', true);
        referenceFields($ref, true, true);
    }
}

function transition(Storage $store, array $v, int $actor, string $to, string $reason): void
{
    $changed = $store->query('UPDATE versions SET status = ?, public_slot = ? WHERE id = ? AND status = ?',
        [$to, $to === 'published' ? 1 : null, $v['id'], $v['status']]);
    if ($changed->rowCount() !== 1) {
        throw new ApiError('Status versi telah berubah. Muat ulang daftar.', 409);
    }
    logTransition($store, $v['id'], $actor, $v['status'], $to, $reason);
}

/** Called inside the same write transaction as the status log and any replacement. */
function updateStatus(Storage $store, int $id, string $action, array $data, int $actor): void
{
    $v = versionById($store, $id);
    $expected = ['submit' => 'draft', 'review' => 'submitted', 'publish' => 'approved', 'archive' => 'published'];
    if ($v['status'] !== $expected[$action]) {
        throw new ApiError('Tindakan ini tidak tersedia pada status versi saat ini.', 409);
    }
    if ($action === 'archive') {
        $reason = cleanText($data['reason'] ?? '', 5000, 'alasan penarikan', true);
        transition($store, $v, $actor, 'archived', $reason);
        return;
    }
    if ($action === 'review') {
        $decision = $data['decision'] ?? '';
        if (!in_array($decision, ['approved', 'revision'], true)) {
            throw new ApiError('Pilih keputusan penelaahan.', 422);
        }
        $reason = cleanText($data['reason'] ?? '', 5000, 'alasan keputusan', true);
        if ($decision === 'approved') {
            checkSubmission($store, $v);
        }
        $store->query('INSERT INTO reviews (version_id,reviewer_id,decision,reason,reviewed_at) VALUES (?,?,?,?,?)',
            [$id, $actor, $decision, $reason, gmdate('c')]);
        transition($store, $v, $actor, $decision, $reason);
        return;
    }
    checkSubmission($store, $v);
    if ($action === 'submit') {
        transition($store, $v, $actor, 'submitted', 'Diajukan untuk ditelaah');
        return;
    }
    if (!$store->one("SELECT version_id FROM reviews WHERE version_id = ? AND decision = 'approved'", [$id])) {
        throw new ApiError('Keputusan persetujuan belum tersedia.', 409);
    }
    if ($store->one('SELECT id FROM versions WHERE rule_id = ? AND version_no > ?', [$v['ruleId'], $v['number']])) {
        throw new ApiError('Sudah ada revisi lebih baru. Periksa versi terakhir.', 409);
    }
    $old = $store->one('SELECT id,status FROM versions WHERE rule_id = ? AND public_slot = 1', [$v['ruleId']]);
    if ($old) {
        transition($store, $old, $actor, 'archived', 'Digantikan versi ' . $v['number']);
    }
    transition($store, $v, $actor, 'published', 'Diterbitkan setelah disetujui');
}
