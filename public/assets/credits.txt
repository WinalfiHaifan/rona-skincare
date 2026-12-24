# Katalog tambahan Rona 3.1

Data dicatat pada **24 Desember 2026**. Himpunan tambahan membantu penelusuran. `reviewed: false` menandai entri yang belum ditinjau ahli. Hasil pemeriksaan program tercatat di [catalog-evidence.json](catalog-evidence.json).

| Berkas | Isi | Asal |
|---|---|---|
| [products.json](products.json) | 30 produk acuan, 28 daftar lengkap di sumber dan dua daftar bahan pilihan | Halaman merek pada kolom `url` dan `sourceSection` masing-masing produk |
| [ingredients.json](ingredients.json) | 80 nama pokok dan 20 alias awal untuk analisis | Rujukan per bahan pada kolom `source` |
| [extended-products.json](extended-products.json) | 2.064 produk tambahan dengan komposisi atau bahan pilihan dari sumber | Open Beauty Facts, Rama Yuda, Nessa Green dan halaman merek |
| [id-label-facts.json](id-label-facts.json) | 53 catatan bahan pilihan Indonesia yang sudah termasuk dalam katalog tambahan | Halaman produk Somethinc, Avoskin, Wardah dan Kahf |
| [obf-selection.tsv.gz](obf-selection.tsv.gz) | Ekstrak 520 baris × 11 kolom generasi pertama | Kontributor Open Beauty Facts |
| [obf-more.tsv.gz](obf-more.tsv.gz) | Ekstrak 704 baris × 11 kolom tambahan | Kontributor Open Beauty Facts |
| [indonesia-index.json](indonesia-index.json) | Indeks terpisah 19.202 nomor registrasi tanpa komposisi | Isra Nurul Habibi, arsip sekunder dari Cek BPOM |
| [glossary.json](glossary.json) | 5.000 nama bahan, 2.228 istilah alternatif dan fungsi umum | Uni Eropa, arsip CosIng dan lampiran EU 2025/1175 |

## Perubahan Rona 3.1

Rilis ini memuat 2.094 produk dari 690 label merek (683 sesudah normalisasi). Jumlah tersebut mencakup 2.039 daftar bahan yang dilaporkan lengkap di sumber dan 55 daftar bahan pilihan. Terdapat 159 entri dengan rujukan pasar Indonesia, termasuk 53 tambahan. Cakupan ini masih di bawah sasaran 500 produk Indonesia. Tidak ada penetapan pasar berdasarkan kode batang atau kecocokan nama dengan arsip registrasi. Indeks 19.202 nomor tetap terpisah.

Tambahan Indonesia memuat 23 produk [Somethinc](https://www.somethinc.com/id/product/detail/ceraplumptm-hydralift-moisturizer-gel), 12 [Avoskin](https://www.avoskinbeauty.com/product/toner-avoskin-miraculous-refining-100-ml-aha-bha-pha-eksfoliasi-kulit), sembilan [Wardah](https://www.wardahbeauty.com/id/product/skincare/c-defense-face-mist) dan sembilan [Kahf](https://www.kahfeveryday.com/product/kahf-acne-clear-post-acne-repair-niosome-serum/). Setiap baris dalam [catatan fakta](id-label-facts.json) berisi URL varian, merek, nama, kategori untuk pencarian dan pilihan istilah bahan. Nama varian diringkas dengan menghapus pengulangan merek atau frasa promosi. Rona hanya mencatat fakta dari daftar komposisi pada halaman berbahasa Indonesia atau situs merek untuk Indonesia. Tidak ada foto, uraian pemasaran, harga atau ulasan yang disalin dari halaman ini. Produsen tetap memegang hak atas materi mereknya. Pencantuman alamat sumber tidak memberikan izin umum untuk menyalin halaman atau gambarnya.

Penelusuran dimulai dari peta situs dan tautan varian produk perawatan wajah. Halaman tanpa daftar bahan yang dapat dipisahkan, varian tidak jelas, paket dan kecocokan dengan katalog sebelumnya disisihkan. Dari daftar pada halaman produk, hanya istilah yang cocok dengan nama glosarium sesudah penyamaan spasi dan kapitalisasi dipilih. Nama pokok didahulukan, diikuti istilah lain menurut abjad. Catatan memuat paling banyak 12 nama per varian dan setidaknya satu nama pokok. Seluruh 53 produk memakai `scope=highlights` dan `reviewed=false`. Ketiadaan suatu nama di catatan ini tidak membuktikan bahwa produk bebas bahan tersebut. Periksa komposisi pada kemasan dan varian setempat. Foto tambahan lokal seluruhnya berasal dari Open Beauty Facts.

Urutan 2.041 produk sebelumnya tetap sama, termasuk 30 produk untuk 435 kombinasi acuan. Penambahan dimulai pada nomor 2.042. Pengimpor mempertahankan kamus analisis dan glosarium 3.0, menambahkan catatan Indonesia menggunakan ID stabil dari URL dan memeriksa kembali cakupan. Dari 58.165 kemunculan istilah, 49.648 cocok dengan nama glosarium dan 10.378 dengan nama atau alias analisis. Ada 2.086 himpunan istilah unik. Jumlah tersebut mencakup daftar parsial dan tidak menunjukkan banyaknya formula berbeda.

## Produk dan foto komunitas

**Sumber data dan foto © kontributor [Open Beauty Facts](https://world.openbeautyfacts.org/).** Mengikuti [ketentuan penggunaan ulang](https://world.openbeautyfacts.org/data), Rona menyediakan basis data turunannya dalam `extended-products.json`, `obf-selection.tsv.gz` dan `obf-more.tsv.gz` dengan [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1.0/). Isi individual tersedia menurut [Database Contents License 1.0](https://opendatacommons.org/licenses/dbcl/1.0/). Paket memuat berkas yang dapat dibaca langsung dan [kode transformasi](../tools/import_catalog.py). Pertahankan atribusi serta tautan lisensi saat mendistribusikan data. Jika mengumumkan atau menggunakan turunannya secara publik, sediakan juga basis data turunan tersebut sesuai ODbL.

Foto produk dari kontributor Open Beauty Facts tersedia dengan [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Berkas `public/assets/obf-<GTIN>.jpg` merupakan salinan thumbnail depan dari sumber tanpa penyuntingan. Untuk setiap foto, cocokkan GTIN pada nama berkas dengan `barcode` dalam [indeks produk](extended-products.json). Kolom `url` mengarah ke halaman produk dan riwayat kontribusinya. Kolom `image` menyimpan URL foto depan dan `ingredientImage` menyimpan URL foto label bahan. Dari 1.224 GTIN, sebanyak 1.162 memiliki URL foto depan, 819 memiliki URL foto label dan 810 memiliki keduanya. Sebanyak 820 foto depan juga terpasang secara lokal, termasuk 300 tambahan pada rilis 3.1. Kolom kosong berarti foto atau GTIN tidak tersedia untuk entri tersebut. Keberadaan tautan tidak menjamin akses selamanya. Jumlah salinan lokal tercatat pada `community.localFrontJpegs`. Merek, logo, desain grafis pada kemasan dan hak pihak lain dapat memiliki ketentuan tersendiri. Penggunaan nama atau gambar produk tidak menyatakan dukungan dari produsen.

### Pemilihan generasi pertama

1. Ekspor [TSV terkompresi Open Beauty Facts](https://static.openbeautyfacts.org/data/en.openbeautyfacts.org.products.csv.gz) pada 24 Desember 2026 pukul 01.24.13 UTC memuat 84.738 baris. Tautan ekspor diperbarui berkala. Ekstrak lokal menyimpan hanya kolom yang digunakan, tanpa identitas penyunting.
2. Pemilihan memerlukan nomor GTIN yang lulus pemeriksaan digit, merek, nama, negara, URL foto depan dan label, penanda `en:ingredients-completed`, serta kolom galat mutu yang kosong. Nama dan tag dipakai untuk menentukan kategori tampilan. Kandidat di luar perawatan wajah atau dengan isi yang sulit dipilah disisihkan. Daftar akhir dipilih dari kandidat, termasuk pemeriksaan manual nama, dan dikunci memakai 520 GTIN di ekstrak. Dua produk komunitas menyebut Indonesia pada daftar pasar di sumber, di samping 21 produk acuan dari pasar Indonesia. Untuk negara lain ditampilkan negara pertama yang tercatat.
3. Istilah label dipisahkan menurut koma, dengan pengecualian angka seperti `1,2-Hexanediol`. Tanda baca awal atau akhir dibersihkan. Untuk sembilan istilah, catatan kaki, kode produksi atau ukuran kemasan yang melekat ikut dibersihkan. Istilah gabungan yang ambigu dipertahankan. Istilah unik diurutkan menurut abjad. Daftar yang diterima memiliki 7–70 istilah, minimal 60% istilah cocok literal dengan nama pada baris 10 kolom arsip CosIng dan sedikitnya satu cocok dengan nama pokok awal Rona. Kapitalisasi diabaikan. Hasil aktual memuat 7–62 istilah per produk. Rumus pemilihan mengutamakan kecocokan istilah, kategori, ketersediaan ukuran dan pasar Indonesia. Ejaan beberapa merek dan negara diseragamkan.
4. Pada ekspor komunitas, `scope` bernilai `full` jika daftar istilah diambil dari kolom komposisi yang ditandai lengkap oleh komunitas. Salinan atau transkripsi dapat memuat kesalahan. Rona menandai sumber ini sebagai data komunitas. Urutan dalam aplikasi tidak menyatakan kadar. Periksa kembali kemasan, varian, negara penjualan serta formula yang berlaku.
### Perluasan katalog Rona 3.0

Katalog bertambah dari 550 menjadi 2.041 produk. Urutan dan isi 30 produk acuan, 520 produk awal dari Open Beauty Facts dan 2.000 entri awal glosarium tetap dipertahankan.

| Kontribusi baru | Jumlah | Kriteria dan batasan |
|---|---:|---|
| Sampel Indonesia | 82 | [Rama Yuda, Indonesian Skincare Sample Dataset, versi 4](https://www.kaggle.com/datasets/rama87/indonesian-skincare-sample-dataset), 20 Desember 2025. Menyeleksi daftar bahan dari 91 baris lembar product.xlsx yang memiliki tautan Sociolla Indonesia. Nama telah dibersihkan oleh pengunggah. Rona tidak mengambil deskripsi, harga, ulasan atau kategori fungsi hasil pemodelan sumber. |
| Open Beauty Facts | 704 | Memakai ekspor yang sama. Foto bersifat opsional. Nomor harus lulus pemeriksaan GTIN, kolom galat kosong, komposisi ditandai selesai, 6–85 istilah unik dan setidaknya 55% istilah cocok dengan arsip CosIng. Pemilahan nama dan tag multibahasa mengutamakan perawatan wajah. Sejumlah nama ambigu, produk rambut atau tubuh, dan varian ukuran dikeluarkan setelah peninjauan nama. |
| Perbandingan kosmetik | 705 | [Nessa Green, Comparing Cosmetics By Ingredients, versi 1](https://www.kaggle.com/datasets/venessagreen/comparing-cosmetics-by-ingredients), 7 Maret 2023. Memakai label kategori, merek, nama dan komposisi dari 1.472 baris cosmetics.csv. Nomor baris dicatat pada `sourceSection`. Pasar tidak ditentukan. |

Kedua arsip Kaggle di atas dan arsip registrasi berikut mencantumkan [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) pada metadata versi yang diunduh. Data yang digunakan terbatas pada informasi faktual. Hak atas merek, desain, foto produk dan materi pihak lain tetap terpisah. Rona tidak menyertakan gambar dari Kaggle. Salinan impor, versi, URL dan sidik SHA-256 dapat ditelusuri melalui [bukti validasi](catalog-evidence.json).

Untuk sampel Yuda dan Green, importir memerlukan 6–90 istilah yang dapat dipisahkan serta padanan literal nama CosIng masing-masing minimal 45% dan 60%. Batas berbeda mengakomodasi variasi penulisan sampel Indonesia. Angka ini merupakan pilihan pemilahan teknis dan belum diuji sebagai ukuran mutu. Seluruh tambahan harus memiliki minimal satu padanan dari 80 nama pokok. Kriteria ini memengaruhi proporsi bahan berulang dalam katalog. Katalog tidak mewakili sampel acak industri.

Dalam penambahan, importir menolak kemiripan setelah normalisasi merek, nama, ukuran dan istilah varian, serta daftar bahan identik dalam merek yang sama. Daftar pengecualian manual ada pada `REJECTED`. Sebanyak 2.041 kombinasi merek dan nama unik lolos pemeriksaan akhir. Pemeriksaan merek menghasilkan 690 label dengan mengabaikan kapitalisasi dan 683 sesudah normalisasi aksen, spasi serta tanda baca. Angka tersebut tidak menghitung perusahaan induk. Ada 2.033 himpunan istilah berbeda setelah normalisasi. Perbedaan nama atau kode tidak menjamin perbedaan formula.

Terdapat 106 produk berkomposisi yang mencantumkan Indonesia melalui halaman produk acuan (21), pasar tercatat Open Beauty Facts (3) atau sampel dari Sociolla Indonesia (82). Awalan GTIN tidak dipakai untuk menetapkan pasar. Penilaian atas seluruh produk hanya mencakup informasi dalam sumber masing-masing. Komposisi, kategori, negara pemasaran serta tautan produk berpotensi berubah. Periksa kembali kemasan dan sumber resmi sebelum menyimpulkan identitas suatu varian.

### Indeks nomor registrasi Indonesia

Sumber sekunder [Isra Nurul Habibi, BPOM Indonesia Product Registry Clean Dataset, versi 1](https://www.kaggle.com/datasets/israhabibi/bpom-indonesia-product-registry), 10 Agustus 2026. Dari ekspor tersebut dipilih nomor kosmetik dengan pola N, huruf A sampai E dan 11 angka, status tercatat berlaku, tanggal akhir tercatat paling awal 24 Desember 2026, serta merek dan nama yang mengarah ke kategori perawatan wajah. Nama yang mengarah ke produk lain disisihkan. Untuk beberapa rekaman dengan merek dan nama sama, prioritas diberikan pada tanggal akhir yang lebih baru.

Indeks memuat 19.202 nomor unik dan 5.428 label merek. Nomor ini berasal dari cuplikan arsip. Rona tidak menyatakan bahwa izin tersebut masih berlaku atau bahwa setiap produk beredar. Periksa nomor registrasi melalui [Cek Produk Kosmetika BPOM](https://cekbpom.pom.go.id/produk-kosmetika/). Kolom `recordedExpiry` menunjukkan tanggal yang tertulis dalam arsip, bukan tanggal kedaluwarsa barang. Indeks tidak memuat komposisi, informasi pengaju atau alamat, dan tidak digabungkan dengan katalog analisis.

## Nama dan fungsi bahan

**© European Union, [CosIng](https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en) dan [Commission Implementing Decision (EU) 2025/1175](https://eur-lex.europa.eu/eli/dec_impl/2025/1175/oj/eng).** Rona menyeleksi, memadankan, mengurutkan dan memformat ulang data, menerjemahkan fungsi, serta menambahkan kategori dan batasan dalam bahasa Indonesia. Atribusi dan perubahan mengikuti [kebijakan Komisi Eropa](https://commission.europa.eu/legal-notice_en), [kebijakan EUR-Lex](https://eur-lex.europa.eu/content/legal-notice/legal-notice.html?locale=en) serta [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) untuk materi Uni Eropa yang dicakup lisensi tersebut.

- Nomor `entry` dan nama berasal dari [lampiran EU 2025/1175](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32025D1175). Kolom `cosingId`, fungsi, nomor CAS dan istilah alternatif dilacak lewat [arsip Ingredients/Fragrance Inventory, CosIng 2](https://raw.githubusercontent.com/openfoodfacts/openbeautyfacts/7497cea8a8a90687d2e5175e9ecb46b7ca75a60b/cosing/COSING_Ingredients-Fragrance.Inventory_v2.csv), diperbarui 15 Februari 2016 dan dibuat 20 Februari 2016. Repositori Open Beauty Facts menyimpan arsip tersebut. Importir memulihkan satu kolom kosong berlebih pada baris 92513, Palmitoyl Tripeptide-1. Baris lain dengan jumlah kolom yang menyimpang disisihkan.
- Nama dicocokkan lintas sumber setelah merapikan spasi dan menyamakan kapitalisasi. Pemeringkatan mengutamakan 80 nama pokok, kemunculan dalam daftar bahan produk, ketersediaan istilah alternatif dan fungsi terkait. Setelah 2.000 urutan awal, dipilih 3.000 tambahan dengan prioritas yang sama terhadap katalog baru. Dari 57.558 kemunculan istilah dalam 2.041 produk, 49.041 cocok dengan nama glosarium dan 10.093 cocok dengan nama atau alias awal analisis. Satu kemunculan dapat tercakup pada keduanya.
- Untuk 2.099 entri terdapat 2.228 nama alternatif dari tiga kolom inventaris. Sebanyak 178 berasal dari INN, 167 dari Ph. Eur., dan 1.883 dari kolom nama kimia atau uraian. Indeks `aliasFields` sejajar dengan `aliases`. Penyaringan membuang kalimat deskriptif, nama terlalu umum, benturan dengan nama lampiran, serta alternatif yang terhubung ke lebih dari satu nama. Istilah dari kolom kimia mensyaratkan satu nomor CAS dengan digit pemeriksa yang valid. Arsip dapat memiliki salah eja, istilah terkait bentuk tertentu, atau informasi yang sudah berubah. Nama alternatif ini membantu pencarian tanpa otomatis menambah alias mesin inferensi.
- Kategori tampilan dipilih dari fungsi pertama yang sesuai dengan prioritas di kode impor. Seluruh fungsi yang diterjemahkan tetap ditampilkan. Inventaris bersejarah tidak menunjukkan peran aktual suatu bahan dalam produk tertentu. Pencantuman nama bahan tidak menyatakan izin edar di Indonesia, kecocokan individual, keamanan, konsentrasi, efektivitas atau anjuran pemakaian.

## Memeriksa dan mereproduksi data

Jalankan dari direktori `skincare` dengan Python 3.11 atau lebih baru. Aplikasi web dapat memakai hasil JSON langsung. Importir hanya memakai pustaka standar Python.

```powershell
python tools/import_catalog.py --check
python tools/import_catalog.py --rebuild --check
```

Perintah pertama memeriksa struktur, kewajaran, cakupan, berkas JPEG lokal, serta sidik SHA-256 terhadap [catatan validasi](catalog-evidence.json) tanpa jaringan. Perintah kedua mengulang pemrosesan dari ekstrak produk, tiga arsip Kaggle, arsip CosIng dan lampiran EUR-Lex lalu membandingkan data tanpa menulis ulang JSON. Jika arsip belum ada, importir mengunduh dua sumber Eropa dan tiga arsip publik ke direktori sementara. Gunakan `--cache <folder>` untuk memilih folder lain berisi `cosing.csv` dan `eu.html`. Gunakan `--source-zips <folder>` untuk menunjuk folder berisi arsip asli bernama `reg.zip` (Habibi), `indo.zip` (Yuda) dan `cc0.zip` (Green). Arsip lengkap BPOM dari pengunggah memuat informasi di luar cakupan aplikasi. Simpan di luar direktori publik. Sidik lampiran dihitung atas pasangan nama dan nomor yang dinormalisasi karena markup HTML dapat berubah.

Untuk membandingkan ekstrak dengan ekspor penuh asli, tambahkan `--dump <lokasi-arsip-24-Desember-2026.csv.gz>` ke perintah kedua. Importir memeriksa SHA-256 arsip dan mengekstrak ulang 11 kolom dari kedua ekstrak 520 serta 704 GTIN. Ekstrak kedua dibandingkan terlepas dari urutan baris. Ekspor harian yang lebih baru akan ditolak demi konsistensi.

```powershell
python tools/import_catalog.py --rebuild
python tools/import_catalog.py --rebuild --photos 820
python tools/export_pairs.py
python tools/export_pairs.py --check
```

Tanpa `--check`, impor menulis ulang tiga JSON tambahan dan catatan validasi. Pilihan `--photos` meminta thumbnail yang belum tersedia secara berurutan, mengikuti [panduan unduhan gambar](https://openfoodfacts.github.io/openfoodfacts-server/api/how-to-download-images/). Akses jaringan atau kondisi server dapat membatasi pengunduhan. Jangan mengubah `products.json`, `ingredients.json` atau data pengguna saat memperbarui ekstrak. Ekspor pasangan memeriksa seluruh 2.191.371 baris dalam empat CSV. Pemeriksaan ini menguji konsistensi teknis. Peninjauan ahli, verifikasi kemasan dan pengujian pengguna merupakan kegiatan terpisah.
