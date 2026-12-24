<?php
declare(strict_types=1);

namespace Rona;

require_once __DIR__.'/Products.php';

function productsFeed(Storage $store): array
{
    $core = productLibrary();
    $file = dirname(__DIR__).'/data/extended-products.json';
    $other = is_file($file) ? json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR) : [];
    $local = [];
    foreach ($store->query('SELECT slug,payload,LENGTH(image_data) AS bytes_count FROM local_products ORDER BY slug') as $row) {
        $item = json_decode($row['payload'],true,flags: JSON_THROW_ON_ERROR);
        if ($row['bytes_count']) $item['image'] = '/api/photo/'.$row['slug'];
        $local[]=$item;
    }
    return ['products'=>[...$core,...$local,...$other], 'coreCount'=>count($core)];
}

function recordEvaluation(Storage $db, array $body): array
{
    $answers=listField($body['answers']??[],10,'jawaban');
    $tasks=listField($body['tasks']??[],5,'tugas');
    if (($body['consent']??null)!==true || count($answers)!==10 || count($tasks)!==5) {
        throw new ApiError('Periksa persetujuan serta semua jawaban.',422);
    }
    $total=0;
    foreach ($answers as $index=>$value) {
        if (!is_int($value) || $value<1 || $value>5) throw new ApiError('Nilai harus antara 1 dan 5.',422);
        $total+=($index%2===0 ? $value-1 : 5-$value);
    }
    foreach ($tasks as $t) if (!is_bool($t)) throw new ApiError('Hasil tugas harus ya atau tidak.',422);
    $receipt = hash('sha256',$_SESSION['evaluation_id']??=bin2hex(random_bytes(24)));
    $db->transaction(function () use ($db,$receipt,$answers,$tasks,$total) {
        if ($db->one('SELECT id FROM evaluations WHERE receipt=?',[$receipt])) throw new ApiError('Sesi ini sudah mengirim evaluasi.',409);
        $db->query('INSERT INTO evaluations (receipt,answers,score,accepted,recorded_on) VALUES (?,?,?,?,?)',
            [$receipt,json_encode([$answers,$tasks]),$total*2.5,array_sum($tasks),date('Y-m-d')]);
    });
    return ['score'=>$total*2.5,'accepted'=>array_sum($tasks)];
}

function localCatalog(Storage $db): array
{
    $items=[];
    foreach ($db->query('SELECT * FROM local_products ORDER BY slug') as $row) {
        $items[$row['slug']]=json_decode($row['payload'],true,flags: JSON_THROW_ON_ERROR)+['photo'=>$row['image_data']];
    }
    return $items;
}

function checkProduct(array $row, array $existing, bool $restoring): array
{
    $data=[];
    foreach (['brand'=>80,'name'=>180,'category'=>60,'url'=>500,'scope'=>12,'market'=>80,
        'sourceSection'=>150,'barcode'=>14,'size'=>50] as $key=>$max) {
        $data[$key]=cleanText($row[$key]??'', $max, $key, !in_array($key,['size','barcode'],true));
    }
    if (!in_array($data['scope'], ['full','highlights'],true) ||
        !filter_var($data['url'],FILTER_VALIDATE_URL) || !str_starts_with($data['url'],'https://') || parse_url($data['url'],PHP_URL_USER)!==null) {
        throw new ApiError('Gunakan cakupan full atau highlights dan tautan sumber HTTPS valid.',422);
    }
    if ($data['barcode']!=='' && !preg_match('/^(?:\d{8}|\d{12,14})$/D',$data['barcode'])) throw new ApiError('Kode batang harus 8, 12, 13 atau 14 digit.',422);
    $terms=listField($row['ingredients']??null,300,'bahan');
    if (!$terms) throw new ApiError('Komposisi belum diisi.',422);
    $data['ingredients']=array_values(array_unique(array_map(fn($v)=>cleanText($v,300,'nama bahan',true),$terms)));
    $slug=cleanText($row['slug']??'',50,'kode produk');
    if ($slug==='') $slug='lokal-'.bin2hex(random_bytes(10));
    elseif (!preg_match('/^lokal-[a-f0-9]{20}$/D',$slug) || (!$restoring && !isset($existing[$slug]))) {
        throw new ApiError('Kode harus merujuk pada produk lokal yang tersedia. Kosongkan kode untuk menambah produk.',422);
    }
    $data+=['slug'=>$slug,'source'=>'Katalog lokal','reviewed'=>false,'local'=>true,'checked'=>date('Y-m-d')];
    if ($restoring && is_string($row['checked']??null) && preg_match('/^\d{4}-\d{2}-\d{2}$/D',$row['checked'])) $data['checked']=$row['checked'];
    $image=$row['photo']??($existing[$slug]['photo']??'');
    if ($image!=='') {
        if (!is_string($image) || strlen($image)>300000 || !str_starts_with($image,'data:image/jpeg;base64,')) throw new ApiError('Gunakan gambar JPEG kecil.',422);
        $raw=base64_decode(substr($image,23),true);
        $info=$raw ? @getimagesizefromstring($raw) : false;
        if (!$info || $info[2]!==IMAGETYPE_JPEG || max($info[0],$info[1])>900) throw new ApiError('Berkas gambar tidak valid atau terlalu besar.',422);
    }
    return $data+['photo'=>$image];
}

function manage(Storage $db,string $method,string $path,array $body,int $staff): array
{
    $items=localCatalog($db);
    $rev=hash('sha256',json_encode($items,JSON_THROW_ON_ERROR));
    if ($method==='GET' && $path==='/api/admin/summary') {
        return [
            'revision'=>$rev,
            'events'=>$db->query('SELECT e.change_note, e.logged_at, s.name FROM product_events e JOIN staff s ON s.id=e.staff_id ORDER BY e.id DESC LIMIT 25')->fetchAll(),
            'evaluations'=>$db->query('SELECT recorded_on,score,accepted,answers FROM evaluations ORDER BY id DESC')->fetchAll(),
        ];
    }
    if ($method==='GET' && $path==='/api/admin/backup') return ['format'=>'rona.products.2','products'=>array_values($items),'created'=>date(DATE_ATOM)];
    if ($method!=='POST' || !in_array($path,['/api/admin/restore','/api/admin/delete','/api/admin/product','/api/admin/import'],true)) throw new ApiError('Layanan tidak ditemukan.',404);
    if (($body['revision']??null)!==$rev) throw new ApiError('Data berubah di tab lain. Muat ulang panel sebelum melanjutkan.',409);
    $restore=$path==='/api/admin/restore';
    if ($restore && (($body['format']??null)!=='rona.products.2' || ($body['confirm']??null)!=='PULIHKAN')) throw new ApiError('Periksa format dan konfirmasi pemulihan.',422);
    if ($path==='/api/admin/delete') {
        $slug=cleanText($body['slug']??'',50,'kode');
        if (!isset($items[$slug])) throw new ApiError('Produk tidak ada.',404);
        $note='Hapus · '.$items[$slug]['name'];
        $db->query('DELETE FROM local_products WHERE slug=?',[$slug]);
    } else {
        $rows=$path==='/api/admin/product'?[$body['product']??null]:listField($body['products']??null,1000,'produk');
        if (!$rows && !$restore) throw new ApiError('Tidak ada produk.',422);
        $updates=[];
        foreach ($rows as $i=>$row) {
            if (!is_array($row)) throw new ApiError('Entri produk tidak sesuai.',422);
            try { $product=checkProduct($row,$restore?[]:$items,$restore); }
            catch (ApiError $e) {throw new ApiError('Produk '.($i+1).' · '.$e->getMessage(),422);}
            if (isset($updates[$product['slug']])) throw new ApiError('Ada kode produk ganda.',422);
            $updates[$product['slug']]=$product;
        }
        $new=$restore?$updates:$updates+$items;
        if (count($new)>1000 || strlen(json_encode(array_values($new),JSON_THROW_ON_ERROR))>3980000) throw new ApiError('Katalog lokal melebihi kapasitas cadangan 3,98 MB atau 1.000 produk. Kurangi ukuran foto.',422);
        $codes=$names=[];
        foreach (productsFeed($db)['products'] as $p) if (empty($p['local']) && !empty($p['barcode'])) $codes[$p['barcode']]=true;
        foreach ($new as $p) {
            $k=mb_strtolower($p['brand'].'|'.$p['name'].'|'.$p['size']);
            if (isset($names[$k]) || ($p['barcode']!=='' && isset($codes[$p['barcode']]))) throw new ApiError('Produk atau barcode ganda pada '.$p['name'].'.',422);
            $codes[$p['barcode']]=$names[$k]=true;
        }
        if ($restore) $db->query('DELETE FROM local_products');
        foreach ($updates as $slug=>$product) {
            $photo=$product['photo'];unset($product['photo']);
            if (!$restore && isset($items[$slug])) $db->query('DELETE FROM local_products WHERE slug=?',[$slug]);
            $db->query('INSERT INTO local_products (slug,payload,image_data) VALUES (?,?,?)',[$slug,json_encode($product,JSON_THROW_ON_ERROR),$photo]);
        }
        $note=($restore?'Pulihkan':($path==='/api/admin/import'?'Impor':'Simpan')).' · '.count($updates).' produk';
        if (count($updates)===1) $note.=' · '.reset($updates)['name'];
    }
    $db->query('INSERT INTO product_events (staff_id,change_note,logged_at) VALUES (?,?,?)',[$staff,$note,date(DATE_ATOM)]);
    return ['message'=>$note];
}
