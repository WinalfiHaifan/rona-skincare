"""Export and verify the Rona 3.1 reference pairs. No user database or network access."""
from __future__ import annotations
import argparse
import csv
import hashlib
import io
import json
from contextlib import contextmanager
from itertools import combinations
from math import comb
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

APP = Path(__file__).resolve().parents[1]
DATA = APP / 'data'
DEST = APP.parent / 'output' / 'Rona31' / 'Pasangan_Rona_31.zip'
CHUNK = 700_000
EXPECTED = (2_191_371, 1_817_143, 374_228, 50_822_723)
SOURCES = ['products.json', 'extended-products.json', 'ingredients.json', 'id-label-facts.json', 'SOURCES.md']
HEAD = ['id_produk_a', 'id_produk_b', 'jumlah_irisan', 'id_bahan_irisan', 'jumlah_kandidat']
PRODUCT_HEAD = ['id_produk', 'slug', 'merek', 'nama', 'kategori', 'pasar', 'cakupan',
                'jenis_sumber', 'jumlah_id_bahan', 'id_bahan', 'bagian_sumber', 'url']
INGREDIENT_HEAD = ['id_bahan', 'nama', 'alias', 'rujukan', 'url']


def require(test, message):
    if not test:
        raise ValueError(message)


def norm(text):
    return ' '.join(text.lower().split())


def safe(text):
    text = str(text)
    return "'" + text if text.lstrip().startswith(('=', '+', '-', '@')) else text


def read(path):
    return json.loads((DATA / path).read_text(encoding='utf8'))


def lookup_tables():
    core = read(SOURCES[0])
    products = core + read(SOURCES[1])
    ingredients = read(SOURCES[2])
    require(len(core) == 30 and len(products) == 2094 and len(ingredients) == 80,
            'Rilis ini memerlukan berkas acuan Rona 3.1.')
    lookup, itable, ptable, sets = {}, [INGREDIENT_HEAD], [PRODUCT_HEAD], []
    for item in ingredients:
        ident = item['id']
        for term in [item['name'], *item['aliases']]:
            require(lookup.setdefault(norm(term), ident) == ident, 'Nama bahan ambigu.')
        itable.append([safe(v) for v in (ident, item['name'], ' | '.join(item['aliases']),
                                         item['source']['title'], item['source']['url'])])
    for pid, item in enumerate(products, 1):
        ids = frozenset(lookup[norm(t)] for t in item['ingredients'] if norm(t) in lookup)
        require(1 <= len(ids) <= 30, 'Periksa pemetaan ' + item['slug'])
        sets.append(ids)
        ptable.append([safe(v) for v in (
            pid, item['slug'], item['brand'], item['name'], item['category'], item['market'],
            'Pilihan' if item['scope'] == 'highlights' else 'Daftar di sumber',
            item.get('source', 'Acuan dari merek'), len(ids), '|'.join(map(str, sorted(ids))),
            item['sourceSection'], item['url'])])
    require(sum(map(len, sets)) == 10378, 'Jumlah pemetaan berubah.')
    return ptable, itable, sets


def parts(size):
    total = comb(size, 2)
    return [(f'pasangan_{i + 1:02d}.csv', min(CHUNK, total - start))
            for i, start in enumerate(range(0, total, CHUNK))]


@contextmanager
def csvfile(z, filename, mode):
    with z.open(filename, mode) as binary:
        with io.TextIOWrapper(binary, encoding='utf-8-sig', newline='') as text:
            if mode == 'w':
                yield csv.writer(text, delimiter=';', lineterminator='\r\n')
            else:
                yield csv.reader(text, delimiter=';', strict=True)


def readme():
    return """RONA 3.1
Pasangan produk per 24 Desember 2026

1. Cara membaca
Ekstrak ZIP, buka produk.csv dan bahan.csv, lalu pilih satu berkas pasangan.
Jika kolom menyatu di Excel, impor dari Teks/CSV. Gunakan UTF-8 dan pemisah titik koma.
Pertahankan kolom daftar ID sebagai teks. Setiap bagian memiliki satu baris judul.
Tanda | memisahkan ID dalam satu daftar. Kolom daftar kosong berarti tidak ada irisan ID.
Nomor produk 1 sampai 2.094 ditetapkan menurut urutan rilis. ID 1 sampai 2.041 sama dengan rilis 3.0.
Kolom slug pada produk.csv menghubungkan nomor ini dengan entri aplikasi.
Pada entri Open Beauty Facts, kode GTIN mengikuti awalan obf- dalam slug.

2. Isi ekspor
pasangan_01.csv berisi 700.000 pasangan.
pasangan_02.csv berisi 700.000 pasangan.
pasangan_03.csv berisi 700.000 pasangan.
pasangan_04.csv berisi 91.371 pasangan.
Sebanyak 2.191.371 pasangan unik mencakup seluruh kombinasi dua produk yang berbeda.
Urutan menaik menurut ID produk pertama kemudian kedua. A selalu lebih kecil dari B.
Pemisahan berkas dapat terjadi di tengah rangkaian untuk produk A yang sama.
Jangan menumpuk seluruh baris dalam satu lembar Excel.

3. Cara memeriksa satu baris
Cari id_produk_a dan id_produk_b di produk.csv. Bandingkan daftar id_bahan keduanya.
Kolom jumlah_irisan menghitung identitas yang ada pada kedua produk.
Kolom id_bahan_irisan berisi daftar ID tersebut. Cari namanya di bahan.csv.
Kolom jumlah_kandidat = jumlah ID produk A dikali jumlah ID produk B dikurangi jumlah_irisan.
Contoh pertama memakai produk 1 dan 2. Irisannya ID 2 (Niacinamide).
Terdapat 4 × 2 − 1 = 7 kandidat bahan berbeda pada pasangan ini.

4. Hasil dan batas penafsiran
Dari 2.191.371 pasangan, 1.817.143 berbagi satu atau lebih identitas bahan.
Sebanyak 374.228 pasangan tidak memiliki irisan di kamus analisis awal.
Total 50.822.723 kandidat menghitung ulang pasangan bahan pada asal produk yang berbeda.
Kamus analisis awal memuat 80 identitas dan 20 alias. Glosarium tidak dipakai sebagai kamus analisis.
Sebanyak 55 produk memuat bahan pilihan, termasuk 53 tambahan dari halaman merek Indonesia.
Rekaman komunitas dan bahan pilihan tambahan belum ditinjau ahli.
Label yang berbeda ejaan, tidak terpetakan atau tidak lengkap dapat mengubah hasil.

Pada pemasangan awal Rona 3.1 ada 0 aturan diterbitkan untuk pasangan bahan nyata.
Ekspor ini menghitung irisan dan kandidat tanpa membaca sesi, akun atau basis data pengguna.
Jumlah kandidat tidak menyatakan interaksi, keamanan produk, tingkat risiko atau rekomendasi.
Hasil dapat berbeda setelah katalog pribadi ditambah. Periksa kembali kemasan produk.

5. Verifikasi
Dari direktori skincare, jalankan python tools/export_pairs.py --check --output LOKASI_ZIP.
Pemeriksa membuka semua baris, mencocokkan ID, urutan, irisan dan hitungan kandidat.
Lihat SUMBER_DAN_LISENSI.txt untuk atribusi serta berkas sumber di folder data dalam ZIP.
"""


def credits():
    return """Sumber dan lisensi ekspor Rona 3.1, 24 Desember 2026

Ekspor memuat data kontributor Open Beauty Facts dan turunannya.
https://world.openbeautyfacts.org/data
Basis data hasil transformasi dan tabel pasangan dibagikan menurut Open Database License 1.0.
https://opendatacommons.org/licenses/odbl/1.0/
Isi individual dari Open Beauty Facts tersedia menurut Database Contents License 1.0.
https://opendatacommons.org/licenses/dbcl/1.0/
Cantumkan atribusi, pertahankan pemberitahuan lisensi dan berikan akses ke basis data turunan
sesuai ODbL jika membagikan atau memakai hasilnya secara publik. Foto tidak disertakan.

Komposisi tambahan bersumber dari dua arsip berlisensi CC0 1.0 menurut metadata Kaggle.
Rama Yuda, Indonesian Skincare Sample Dataset, versi 4, 20 Desember 2025.
https://www.kaggle.com/datasets/rama87/indonesian-skincare-sample-dataset
Nessa Green, Comparing Cosmetics By Ingredients, versi 1, 7 Maret 2023.
https://www.kaggle.com/datasets/venessagreen/comparing-cosmetics-by-ingredients
https://creativecommons.org/publicdomain/zero/1.0/

Sebanyak 30 produk acuan dan 53 produk tambahan memiliki tautan merek per baris produk.csv.
Rona mencatat nama faktual bahan pilihan dari halaman Somethinc, Avoskin, Wardah dan Kahf.
Hak atas halaman web, logo dan gambar merek tetap pada pihak terkait.
Tabel bahan.csv mencantumkan sumber identitas dan alias. Detail ada di data/ingredients.json.
Penggunaan nama merek hanya untuk identifikasi. Hak pihak lain tetap berlaku.
Rona memilih istilah dari sumber, merapikan spasi dan kapitalisasi untuk pencocokan, lalu membentuk
himpunan ID unik per produk. Setiap irisan diperoleh dari dua himpunan ID produk berbeda.
Periksa deskripsi sumber, wilayah dan keterbatasan formula tiap produk sebelum menggunakan data.
Angka 19.202 nomor registrasi pada indeks Indonesia terpisah tidak ikut perhitungan pasangan.

Sidik SHA-256 berkas sumber
""" + ''.join(hashlib.sha256((DATA / path).read_bytes()).hexdigest() + '  data/' + path + '\n'
              for path in SOURCES)


def build(path, ptable, itable, sets):
    with ZipFile(path, 'w', compression=ZIP_DEFLATED, compresslevel=6) as z:
        z.writestr('BACA_SAYA.txt', readme().replace('\n','\r\n').encode('utf-8-sig'))
        z.writestr('SUMBER_DAN_LISENSI.txt', credits().replace('\n','\r\n').encode('utf-8-sig'))
        for name, records in [('produk.csv', ptable), ('bahan.csv', itable)]:
            with csvfile(z, name, 'w') as writer:
                writer.writerows(records)
        pairs = combinations(enumerate(sets, 1), 2)
        for name, count in parts(len(sets)):
            with csvfile(z, name, 'w') as writer:
                writer.writerow(HEAD)
                for _ in range(count):
                    (a, left), (b, right) = next(pairs)
                    shared = left & right
                    writer.writerow((a, b, len(shared), '|'.join(map(str, sorted(shared))),
                                     len(left) * len(right) - len(shared)))
        require(next(pairs, None) is None, 'Pembagian baris tidak lengkap.')
        for source in SOURCES:
            z.write(DATA / source, 'data/' + source)


def verify(path, ptable, itable, sets):
    rows = repeated = candidates = 0
    prev_a, prev_b = 1, 1
    with ZipFile(path) as z:
        for name, body in [('BACA_SAYA.txt',readme()), ('SUMBER_DAN_LISENSI.txt',credits())]:
            require(z.read(name).decode('utf-8-sig').replace('\r\n','\n') == body, name + ' berubah.')
        for source in SOURCES:
            require(z.read('data/' + source) == (DATA / source).read_bytes(), source + ' berubah.')
        for name, records in [('produk.csv', ptable), ('bahan.csv', itable)]:
            with csvfile(z, name, 'r') as csvrows:
                require(list(csvrows) == records, 'Tabel berbeda: ' + name)
        for name, count in parts(len(sets)):
            with csvfile(z, name, 'r') as csvrows:
                require(next(csvrows) == HEAD, 'Judul kolom tidak sesuai.')
                n = 0
                for a, b, overlap, labels, different in csvrows:
                    if prev_b == len(sets):
                        prev_a += 1
                        prev_b = prev_a
                    prev_b += 1
                    n += 1
                    rows += 1
                    if int(a) != prev_a or int(b) != prev_b:
                        raise ValueError(f'{name} baris {n + 1} tidak berurutan.')
                    left, right = sets[prev_a - 1], sets[prev_b - 1]
                    actual = sorted(i for i in left if i in right)
                    listed = [int(x) for x in labels.split('|')] if labels else []
                    other = len(left) * len(right) - len(actual)
                    if listed != actual or int(overlap) != len(actual) or int(different) != other:
                        raise ValueError(f'{name} baris {n + 1} tidak cocok dengan sumber.')
                    repeated += bool(actual)
                    candidates += other
                require(n == count and n + 1 <= 1_048_576, 'Ukuran bagian tidak sesuai.')
    totals = (rows, repeated, rows - repeated, candidates)
    require(totals == EXPECTED, 'Jumlah berbeda: ' + repr(totals))
    print('PASS', 'pairs, repeated, without, candidates =', totals, 'ZIP bytes =', path.stat().st_size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=DEST)
    parser.add_argument('--check', action='store_true', help='Only validate an existing ZIP')
    args = parser.parse_args()
    tables = lookup_tables()
    if args.check:
        verify(args.output, *tables)
        return
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temp = args.output.with_suffix('.zip.part')
    build(temp, *tables)
    verify(temp, *tables)
    temp.replace(args.output)


if __name__ == '__main__':
    main()
