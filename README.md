# Rona 3.1

**[Coba Rona langsung di peramban](https://rona-skincare-lab-3.opalescenteave2048.chatgpt.site)** · [Kode QR demo](docs/qr-rona.png)

Tanpa instalasi dan tanpa akun. Dari beranda, pilih **Analisis kombinasi** untuk melihat dua produk contoh, lalu pilih garis pada peta hasil. Coba juga menu **Produk** untuk memilih produk sendiri.

Rona terbuka untuk tamu. Catatan tersimpan di peramban sampai pemilik profil memilih mengunggah salinan terenkripsi. Gunakan data contoh di perangkat bersama. Untuk memakai akun, buka [Profil](https://rona-skincare-lab-3.opalescenteave2048.chatgpt.site/#profil) dan masuk lewat ChatGPT. Baca [panduan teknis edisi online](docs/teknis-31.md) untuk memahami batas layanan, penyiapan server, persetujuan, ekspor data, dan uji lokal.

Rona membantu pengguna dewasa membandingkan bahan dari dua hingga lima produk perawatan wajah. Aplikasi menampilkan asal tiap bahan, sesi pemakaian, nama yang berulang, dan cakupan pemeriksaan. Hasil tidak menentukan keamanan pribadi, diagnosis, dosis, atau terapi.

![Beranda Rona dengan alat untuk memindai label, membandingkan produk, dan melihat anggaran](docs/beranda.png)

[Video demonstrasi 75 detik](docs/demo.mp4) · [Pemasangan Windows](#pemasangan-windows) · [Pengujian](#reproduksi-pengujian) · [Sumber dan lisensi data](data/SOURCES.md)

## Meninjau proyek

Untuk melihat alur tanpa memasang aplikasi, buka video di atas atau unduh melalui **Download raw file** di GitHub. Video menggunakan data contoh dan teks penjelas. Untuk menjalankan aplikasi lengkap, gunakan PHP 8.2, Composer dan MySQL atau SQLite. Pada instalasi Windows yang sudah disiapkan, buka **Mulai Rona.cmd**.

| Bagian | Isi |
| --- | --- |
| [Analisis](src/Engine.php) | Pemetaan pasangan, pengulangan dan penalaran berdasarkan aturan terbit |
| [Antarmuka](public/assets) | Kuis, pemindai lokal, kalender, jurnal dan asisten berbasis pencarian |
| [Data dan metode](data/SOURCES.md) | Asal komposisi, batas penggunaan, atribusi, lisensi data dan foto |
| [Pengujian](tests) | Kasus PHP dan peramban untuk mesin, akun, pemindai dan fitur personal |

Katalog awal berisi 2.094 produk. Dari jumlah itu, 159 memiliki keterangan pasar Indonesia. Glosarium pencarian mencakup 5.000 nama. Analisis kombinasi menggunakan 80 identitas bahan dan 20 alias. Belum ada aturan klinis yang diterbitkan. Indeks registrasi bersumber dari arsip sekunder. Periksa kembali di [Cek BPOM](https://cekbpom.pom.go.id/produk-kosmetika/).

<details>
<summary>Pratinjau perbandingan produk dan tampilan ponsel</summary>

![Perbandingan dua produk dengan harga simulasi](docs/banding.png)

<img src="docs/ponsel.png" alt="Beranda Rona pada lebar 360 piksel" width="300">

</details>

## Mengambil kode dari GitHub

**Untuk mencoba fitur tamu**, jalankan dua perintah pertama, lalu ikuti [petunjuk edisi tamu statis](#membuat-edisi-tamu-statis). Jalur ini memerlukan Python dan PHP CLI saja. **Untuk aplikasi lengkap**, jalankan juga perintah Composer. Siapkan ekstensi ZIP pada PHP CLI atau sediakan `unzip` atau `7z` di PATH agar Composer dapat mengekstrak paket.

```powershell
git clone https://github.com/WinalfiHaifan/rona-skincare.git
Set-Location rona-skincare
composer install --no-dev --prefer-dist --no-interaction
```

Jika PHP XAMPP memiliki `ext\php_zip.dll` tetapi ekstensi tersebut belum aktif, gunakan alternatif berikut untuk satu kali instalasi. Sesuaikan jalur berkas dengan komputer yang dipakai. Opsi `-d` berlaku hanya selama proses berjalan.

```powershell
& 'D:\XAMPP\php\php.exe' -d extension=zip 'C:\lokasi\composer.phar' install --no-dev --prefer-dist --no-interaction
```

Ikuti [pemasangan Windows](#pemasangan-windows) setelah dependensi tersedia. Repositori ini memuat kode dan katalog bawaan. Data pengguna, kredensial instalasi, basis data aktif, dan dokumen akademik berada di luar repositori. Berkas pada folder `Bukti Uji` dan `Laporan` yang disebut dalam petunjuk hanya tersedia di paket TA terpisah.

## Mencoba analisis pertama

1. Tunggu hingga [Beranda Rona](http://127.0.0.1:8751/) muncul. Pengunjung dapat langsung memakai aplikasi tanpa akun.
2. Pada profil peramban baru, dua contoh sudah terpilih. Tekan **Analisis kombinasi**. Cetaphil Gentle Skin Cleanser dan The Ordinary Niacinamide 10% + Zinc 1% memuat satu ID yang sama, yaitu Niacinamide. Dari 4 × 2 kandidat mentah, tersisa 7 kandidat berbeda. Sesi contoh dibiarkan kosong.
3. Pilih garis pada **Peta kombinasi** untuk melihat pasangan asal. Gunakan **Simpan hasil** untuk menambahkannya ke [Arsip](http://127.0.0.1:8751/#arsip) atau **Unduh PDF** untuk memperoleh ringkasan di perangkat. Pilih **Cetak / PDF** untuk mencetak rincian.
4. Untuk mencoba alur aturan, pilih **Cara kerja Rona** lalu **Coba simulasi aturan** di beranda. Simulasi D-01 memakai tiga kartu dan lima simbol. Dari 12 kandidat mentah, satu pengulangan dipisahkan, 11 kandidat berbeda diperiksa dan satu temuan uji muncul untuk A–B. Simulasi tidak mengubah katalog.
5. Selesai memakai aplikasi, klik [Hentikan Rona.cmd](<Hentikan Rona.cmd>). Menutup tab hanya menutup tampilan. Kedua server tetap hidup sampai perintah berhenti dijalankan.

**Instalasi awal memiliki nol aturan terbit.** Pengulangan bahan tetap bisa ditemukan. Tidak adanya temuan tidak membuktikan suatu pasangan aman atau berbahaya. Sumber, wilayah, dan komposisi pada kemasan perlu diperiksa kembali.

## Pemasangan Windows

Paket lengkap berisi folder `skincare` dengan dependensi Laravel di `vendor`, aset siap pakai di `public/assets` dan data bawaan di `data`. Folder `Laporan`, `Bukti Uji` dan arsip pasangan berada di luar aplikasi. PHP serta MySQL dipasang terpisah di komputer.

1. Ekstrak seluruh paket ke folder yang dapat ditulis, misalnya `C:\Rona3`. Buka folder `skincare` yang berisi `Mulai Rona.cmd`. Hindari menjalankan langsung dari ZIP. Jangan menimpa folder `storage` milik instalasi yang sudah digunakan.
2. Pastikan perangkat lunak di bawah tersedia. Lokasi peluncur harus sesuai dengan instalasi komputer. Gunakan PowerShell dari folder `skincare` untuk semua contoh perintah di sini.
3. Jalankan pemeriksaan berkas, lalu pilih jalur **MySQL** untuk penggunaan biasa atau **SQLite** untuk percobaan terpisah.

| Kebutuhan | Konfigurasi yang diuji dan cara menyesuaikan |
| --- | --- |
| PHP CLI | PHP 8.2.12 di `D:\XAMPP\php\php.exe`. Jika lokasinya berbeda, ubah `$RonaPhp` di [bin/web.ps1](bin/web.ps1) dan nilai `$php` pada contoh perintah. Periksa PHP CLI yang benar dengan `--ini`. |
| Ekstensi | Laravel 12.78.0 memerlukan antara lain `mbstring`, `openssl`, `fileinfo`, `DOM` dan `session`. Rona memakai PDO. Aktifkan `pdo_mysql` untuk MySQL serta `pdo_sqlite` untuk percobaan dan uji layanan. |
| MySQL lokal | MySQL Server 8.0.41. [bin/mysql.ps1](bin/mysql.ps1) mencari `mysqld.exe`, `mysql.exe` dan `mysqladmin.exe` di `C:\Program Files\MySQL\MySQL Server 8.0\bin`. Jika berbeda, sesuaikan nilai bawaan `$MySqlHome` ke direktori induk `bin`. `mysqldump.exe` diperlukan untuk cadangan. |
| Peramban | Chrome digunakan pada pengujian. Pemakaian kamera bersifat opsional. Foto dapat dipilih dari berkas. |
| Dependensi | Jika `vendor/autoload.php` sudah tersedia, pemasangan Composer dapat dilewati. Node.js dan Python hanya diperlukan untuk alat tertentu, pengujian, dan pembuatan edisi tamu. |

```powershell
$php = 'D:\XAMPP\php\php.exe'
& $php --version
& $php --ini
& $php -m
Test-Path -LiteralPath '.\vendor\autoload.php'
New-Item -ItemType Directory -Force -Path '.\bootstrap\cache', '.\storage' | Out-Null
```

Jika hanya memperoleh kode sumber tanpa `vendor`, jalankan `composer install --no-dev --prefer-dist --no-interaction` dari folder ini dengan PHP yang sesuai. Perintah memakai [composer.lock](composer.lock) untuk mempertahankan versi dependensi. Setelah itu, periksa dengan `composer check-platform-reqs --no-dev`. Aset web dapat langsung dipakai tanpa proses build npm.

### MySQL untuk aplikasi lengkap

Klik dua kali **Mulai Rona.cmd**. Untuk menyalakan layanan tanpa membuka tab, gunakan perintah pertama di bawah. Jalankan perintah kedua untuk memeriksa respons katalog.

```powershell
& '.\Mulai Rona.cmd' -NoBrowser
(Invoke-RestMethod -Uri 'http://127.0.0.1:8751/api/catalog').ingredients.Count
```

Nilai awal yang diharapkan adalah `80`. Peluncur memeriksa port, menjalankan MySQL khusus di `127.0.0.1:33861`, menyiapkan tabel, membuat dua akun staf bila instalasi baru, dan membuka server PHP di `127.0.0.1:8751`. Tidak perlu menyalakan Apache atau MySQL pada panel XAMPP. Menjalankan perintah mulai lagi akan memakai proses Rona yang telah aktif.

Kredensial MySQL dibuat untuk instalasi ini dan dilindungi Windows DPAPI. Gunakan akun Windows yang sama untuk menjalankan serta menghentikan layanan. Peluncur tidak mengubah layanan MySQL lain. Untuk berhenti dari PowerShell, jalankan `& '.\Hentikan Rona.cmd'`.

### SQLite untuk latihan tanpa MySQL

Gunakan jendela PowerShell baru. Jalur ini tetap membutuhkan PHP, `pdo_sqlite` dan `vendor`. Contoh berikut memakai basis data terpisah di port `18752`, yang juga sesuai untuk pengujian modul pribadi. Jangan menjalankannya pada port milik layanan lain.

```powershell
$php = 'D:\XAMPP\php\php.exe'
New-Item -ItemType Directory -Force -Path '.\bootstrap\cache', '.\storage' | Out-Null
$env:RONA_DSN = 'sqlite:' + (Join-Path $PWD 'storage\latihan.sqlite')
$env:RONA_CREDENTIALS = Join-Path $PWD 'storage\akun-latihan.txt'
& $php .\bin\init.php
if ($LASTEXITCODE -eq 0) { & $php -S 127.0.0.1:18752 -t public router.php }
```

Buka [Rona latihan](http://127.0.0.1:18752/) pada profil peramban tersendiri. Biarkan terminal ini terbuka saat berlatih. Hentikan dengan **Ctrl+C** lalu tutup terminal agar variabel lingkungan latihan tidak terbawa ke peluncuran lain. Untuk latihan yang benar-benar baru, ganti kedua nama berkas bersama-sama. Inisialisasi tidak menimpa berkas akun yang sudah ada.

## Mencatat dan membandingkan produk

| Tujuan | Langkah |
| --- | --- |
| Memakai katalog | Buka [Produk](http://127.0.0.1:8751/#produk), cari merek, varian, komposisi atau barcode. Periksa cakupan serta sumbernya. Pilih 2–5 produk. **Bandingkan** membuka tampilan berdampingan. **Tinjau pilihan** mengatur sesi serta penyimpanan kartu. **Analisis** menjalankan pemeriksaan. |
| Menyalin label sendiri | Gunakan **Tambah produk**. Ketik nama dan kategori, lalu pilih bahan atau tempel komposisi dan tekan **Petakan komposisi**. Pemetaan mengganti pilihan bahan pada formulir. Tinjau hasil sebelum menyimpan. |
| Membaca satu kemasan | Pilih **Pindai label** di beranda atau **Pindai kemasan** di editor. Pilih gambar atau izinkan kamera. Jika komposisi sulit terbaca, pilih **Potong**, tandai area bahan, terapkan lalu **Baca ulang**. Bandingkan dengan gambar awal. |
| Membaca beberapa kemasan | Di [Pindai](http://127.0.0.1:8751/#pindai), pilih satu gambar per produk, tambahkan melalui kamera atau ketik manual. Berkas JPEG, PNG dan WebP dibatasi 12 MiB per foto. Periksa teks dan centang konfirmasi tiap kartu. Setelah teks diubah, konfirmasikan lagi. |
| Mencari dengan kode | Gunakan **Pindai barcode** di katalog. Cocokkan nama, varian dan ukuran dengan kemasan. Kode atau tautan QR yang tidak dikenal tidak menetapkan komposisi. Gunakan salinan label bila perlu. |
| Memeriksa istilah | Buka [Bahan](http://127.0.0.1:8751/#katalog) untuk melihat nama, alias, fungsi umum dan sumber. **Nikotinamida** merupakan alias **Niacinamide**. Bila bentuk suatu bahan belum jelas, tandai **Belum Terpetakan**. |
| Memeriksa anggaran | Di [Banding](http://127.0.0.1:8751/#banding), catat harga, isi dan lama pemakaian. [Anggaran](http://127.0.0.1:8751/#anggaran) menghitung `harga kemasan × 30 / lama pemakaian dalam hari`. Contoh Rp90.000 untuk 60 hari menghasilkan Rp45.000 per 30 hari. Bandingkan harga per satuan sejenis. |
| Menelusuri registrasi | Gunakan [Cek BPOM](http://127.0.0.1:8751/#bpom), lalu cocokkan nomor, produk dan pendaftar pada [portal resmi BPOM](https://cekbpom.pom.go.id/produk-kosmetika/). Indeks lokal memakai salinan data dan tidak menetapkan status izin hari ini. |
| Bertanya tentang aplikasi | [Tanya Rona](http://127.0.0.1:8751/#asisten) menerima nama bahan, kode, atau pertanyaan tentang fitur. Coba “Apa arti bahan berulang?” Jawaban diambil dari panduan dan katalog. Pertanyaan di luar cakupan dapat ditolak. |

**Pemindaian perlu diperiksa.** Tesseract.js memakai model Indonesia dan Inggris lokal. ZXing membaca kode. Pemrosesan gambar berlangsung di perangkat. Pengguna memilih sendiri setiap saran koreksi. Pada 12 foto uji, 107 dari 171 nama acuan ditemukan pada gambar utuh dan 129 setelah pemotongan manual. Dua foto menghasilkan lebih sedikit nama sesudah dipotong. Cakupan nama acuan tidak menghitung istilah tambahan yang salah. Periksa teks sebelum digunakan.

## Menafsirkan hasil

Mesin membandingkan 2–5 kartu berbeda, masing-masing dengan 1–30 entri yang dikirim untuk analisis. Daftar sumber bisa lebih panjang. Pindai beberapa produk menerima 1–300 istilah per label dan memerlukan 1–30 ID bahan terpetakan per kartu. Hanya nama baku atau alias yang cocok tepat masuk ke pencocokan ID. Istilah lain pada label tetap dapat ditinjau. Pilih Pagi, Siang, Malam atau gabungannya bila diketahui. Sesi kosong menandai waktu yang belum diketahui.

| Hasil | Cara membacanya |
| --- | --- |
| Bahan berulang | Satu identitas muncul pada beberapa produk, sekalipun sesinya berbeda. Jumlah dan kadar tidak diketahui. |
| Belum Tercakup | Belum ada aturan terbit untuk pasangan tersebut. |
| Data Belum Memadai | Informasi bahan atau sesi yang dibutuhkan belum lengkap. |
| Tidak Berlaku pada Konteks | Sedikitnya satu kondisi aturan tidak sesuai dengan informasi yang diketahui. |
| Temuan | Pasangan dan seluruh syarat cocok dengan versi aturan yang disetujui dan diterbitkan. Baca konteks, batas serta rujukannya. |

Pada peta, pilih garis untuk meninjau pasangan. Kategori informasi, dukungan sesuai konteks, perhatian atau anjuran menghindari sesuai konteks memerlukan versi aturan yang berlaku. Pengulangan ditampilkan tersendiri. Bagian **Nama yang sama pada daftar komposisi** memeriksa teks lengkap setelah penyeragaman spasi dan huruf, termasuk nama di luar katalog.

## Profil, rutinitas dan jurnal

- Di [Kuis dan rekomendasi](http://127.0.0.1:8751/#cerdas), tinjau jawaban tiga tahap. Jenis kulit dan fokus disimpan sebagai deskripsi pengguna. Daftar saran mengutamakan jumlah nama yang dicari, kategori yang dipilih, kelengkapan sumber, kemudian abjad. Produk dengan istilah perhatian dipisahkan. Gunakan **Cek label** untuk menelusuri daftar itu. Preferensi tidak mengubah hasil mesin aturan.
- Di [Profil](http://127.0.0.1:8751/#profil), atur preferensi, pantau favorit dan kelola akun opsional. Akun pengunjung terpisah dari staf. Menyalin catatan tamu ke akun kosong tidak menghapus data aslinya.
- Di [Rutinitas](http://127.0.0.1:8751/#rutinitas), pilih hari, sesi dan produk. Susunan awal bisa diubah. Tinjau kombinasi lagi setelah mengganti sesi. Centang langkah yang selesai dan catat tanggal pembukaan atau kedaluwarsa sesuai kemasan.
- Pengingat dalam tab bergantung pada halaman aktif dan izin perangkat. Tersedia tunda 10 menit. Impor berkas `.ics` ke kalender bila memerlukan pengingat di luar Rona. Hindari mengimpor jadwal yang sama berulang kali.
- Di [Jurnal](http://127.0.0.1:8751/#jurnal), pilih tanggal, catat skor dan tambahkan foto bila perlu. Gunakan kalender untuk membuka dua entri lalu geser pembanding foto. Skor berasal dari pengguna. Pencahayaan dan sudut pengambilan dapat mengubah penampilan gambar.
- Gunakan ikon tema atau **Pasang Rona** bila tersedia. PWA menyimpan aset antarmuka serta halaman bantuan luring. Jalankan layanan lokal untuk menggunakan seluruh fitur. Alamat `127.0.0.1` pada laptop tidak dapat dipakai langsung oleh ponsel lain.

## Data dan batas cakupan

Angka berikut merujuk pada data bawaan tanggal 24 Desember 2026, sebelum penambahan produk lokal. Lihat [asal, lisensi, metode seleksi dan batas data](data/SOURCES.md) serta [bukti validasi katalog](data/catalog-evidence.json).

| Kelompok | Cakupan |
| --- | --- |
| Katalog komposisi | 2.094 produk, 690 nama merek setelah penyamaan huruf, 159 mencantumkan pasar Indonesia. Sebanyak 58.165 kemunculan istilah tercatat. |
| Acuan TA | 30 produk dari 8 merek. Sebanyak 28 daftar mencakup seluruh istilah pada halaman bahan dan 2 entri Somethinc memuat bahan pilihan. |
| Data tambahan | 53 daftar bahan pilihan dari merek Indonesia, 1.224 produk Open Beauty Facts, 82 dari sampel Rama Yuda dan 705 dari data Nessa Green. Tersedia 1.224 kode GTIN, 820 gambar depan lokal dan 819 tautan foto label. |
| Katalog analisis | 80 ID bahan dan 20 padanan eksplisit, cocok dengan 10.378 kemunculan istilah. |
| Glosarium INCI | 5.000 nama dan 2.228 istilah alternatif untuk penelusuran. Sebanyak 49.648 istilah cocok dengan nama baku kamus. Cakupan glosarium beririsan dengan katalog analisis. |
| Indeks registrasi | 19.202 nomor berbeda dari 5.428 nama merek pada arsip sekunder. Entri tanpa komposisi ini dikecualikan dari analisis. |

Nama bahan disusun menurut abjad. Urutan tidak menunjukkan konsentrasi. Formula bisa berbeda menurut varian, wilayah dan waktu. Halaman sumber serta foto eksternal memerlukan internet.

[Acuan TA](http://127.0.0.1:8751/#pasangan) memeriksa 435 pasangan dari 30 produk dengan sesi kosong. Ada 247 pasangan yang memiliki sedikitnya satu ID bahan sama. Pencocokan teks seluruh label memberi 318 pasangan yang memuat nama sama, termasuk istilah di luar katalog.

[Semua pasangan](http://127.0.0.1:8751/#jelajah) menghitung irisan ID secara lokal. Katalog bawaan menghasilkan 2.191.371 pasangan, terdiri atas 1.817.143 dengan pengulangan dan 374.228 tanpa pengulangan. Terdapat 50.822.723 kemunculan kandidat bahan berbeda. Unduhan CSV dibagi hingga 100.000 baris per bagian, sehingga katalog penuh memiliki 22 bagian. Pilih **Analisis** pada satu pasangan untuk menjalankan pemeriksaan kondisi aturan.

## Staf dan penelaahan materi

Buka **`storage/akun-staf.txt`** di laptop ini untuk melihat akun Admin dan Penelaah Materi. Pilih [Ruang staf](http://127.0.0.1:8751/#staf) di bagian bawah halaman dan masukkan kredensial sesuai peran. Pada server latihan gunakan berkas akun yang ditetapkan melalui `RONA_CREDENTIALS`. Kata sandi acak dibuat pada inisialisasi pertama. Simpan berkas itu secara pribadi. Jangan ikutkan folder `storage` dalam repositori, paket distribusi, lampiran TA, atau tangkapan layar. Pengunjung tidak perlu masuk.

- **Admin** memelihara bahan, sinonim dan sumber. Gunakan satu identitas baku untuk tiap bahan. Simpan draf berisi pasangan, kondisi, temuan, batas penerapan, serta rujukan. Sebelum pengajuan, lengkapi penulis, judul, terbitan, tahun, DOI atau URL, serta letak bukti.
- **Penelaah Materi** memeriksa bukti, kesesuaian formula, batas penerapan dan syarat yang dapat diukur. Catat keputusan **Disetujui** atau **Perlu perbaikan** beserta alasannya. Isi yang sudah diajukan terkunci. Koreksi disimpan sebagai versi baru.
- **Admin** menerbitkan versi yang disetujui atau menarik aturan dengan alasan. Penerbitan pengganti dan pengarsipan versi sebelumnya dilakukan dalam satu transaksi. Riwayat mencatat pelaku, waktu, dan alasan.

Draf awal **Retinol + Glycolic Acid** merangkum [DiNatale dkk. (2021)](https://doi.org/10.3389/fmed.2021.724344). Penelitian tersebut melibatkan formulasi yang juga mengandung phytol serta rotasi mingguan. Pilihan Pagi, Siang, dan Malam tidak cukup untuk membuktikan pola itu. Pertahankan catatan ini sebagai draf. Sebelum menerbitkan aturan substantif, minta telaah dari orang yang kompeten di bidang terkait. Akun bawaan hanya memfasilitasi alur kerja, tanpa bukti validasi ahli.

## Pengelolaan produk dan evaluasi

Masuk sebagai admin, lalu buka [Produk & statistik](http://127.0.0.1:8751/#kelola). Tambahkan produk lokal beserta sumber HTTPS, komposisi dan foto yang boleh ditampilkan. Ukuran foto otomatis diperkecil. Impor hanya berkas XLSX tepercaya dari templat **Ekspor Excel**. Pertahankan kode lokal saat memperbarui, kosongkan saat menambahkan produk. Jangan mengubah judul kolom. Bila satu baris gagal, transaksi impor dibatalkan. Maksimal 1.000 produk lokal dengan ukuran JSON gabungan hingga 3,98 MB. Cadangan JSON berisi produk lokal dan foto. Pemulihan mengganti katalog lokal setelah konfirmasi. Untuk cadangan basis data MySQL, lihat [BACKUP.md](BACKUP.md).

Antrean awal berisi 463 pasangan identitas bahan berbeda di antara produk acuan, diurutkan menurut frekuensi. Klik **Siapkan draf** untuk mengisi kedua nama bahan. Tautan label hanya menunjukkan asal nama. Frekuensi tidak membuktikan interaksi. Penerbitan tetap memerlukan rujukan ilmiah, pemeriksaan konteks serta keputusan penelaah.

Formulir [Evaluasi](http://127.0.0.1:8751/#evaluasi) memuat lima tugas dan sepuluh pernyataan SUS adaptasi. Redaksi perlu diperiksa sebelum penelitian. Uji coba teknis menggunakan basis data terpisah. Penyimpanan jawaban memerlukan persetujuan partisipan. Satu sesi peramban menerima satu kiriman. Gunakan sesi terpisah untuk tiap partisipan. Ekspor evaluasi di panel admin mencantumkan jawaban, tanggal dan hasil tanpa nama atau email. Peneliti tetap perlu memeriksa keabsahan partisipasi. Untuk [perhitungan SUS](https://measuringu.com/sus/), kurangi satu dari nilai butir ganjil dan kurangi nilai butir genap dari lima, lalu kalikan total dengan 2,5. Skor 0–100 tidak ditafsirkan sebagai persentase keberhasilan tugas.

## Privasi dan arsitektur

Gunakan alamat, port dan profil peramban yang sama. Kartu, arsip, jadwal, jurnal, harga dan pilihan disimpan dalam ruang data peramban. Menghapus data situs atau menutup sesi privat dapat menghilangkannya. Pengguna perangkat yang memakai profil sama bisa melihat catatan tersebut. Jangan memakai foto pribadi dalam bukti uji.

Sinkronisasi manual akun pengunjung dapat mengunggah atau mengunduh salinan terenkripsi ke server Rona yang sedang dihubungi. Baca arah penggantian sebelum mengonfirmasi. Simpan frasa rahasia terpisah dari kata sandi akun. Batas data sekitar 3 MB sebelum enkripsi dan foto hanya disertakan bila dipilih. Cadangan MySQL tidak mencakup data tamu peramban.

| Bagian | Tanggung jawab |
| --- | --- |
| [Antarmuka](resources/index.html) dan [modul peramban](public/assets) | Kartu, pemindaian, pencarian, perbandingan, profil, grafik dan ekspor PDF. |
| [Rute Laravel](routes/web.php) dan [layanan API](src/Api.php) | HTTP, validasi, sesi, token CSRF, hak akses dan layanan katalog. |
| [Mesin analisis](src/Engine.php) | Pencocokan berpasangan, pemisahan ID sama dan inferensi maju atas versi terbit. Permintaan analisis membawa ID kartu sementara, ID bahan, jumlah entri belum terpetakan dan sesi. |
| [Penyimpanan](src/Storage.php) dan [akun pengunjung](src/Personal.php) | Tujuh belas tabel lokal untuk katalog bahan, staf, aturan, riwayat, produk tambahan, evaluasi dan akun. |
| [Data bawaan](data/SOURCES.md) | Produk acuan dan tambahan, kamus serta indeks registrasi di berkas terpisah. `GET /api/products` juga memuat produk yang dikelola staf. `GET /api/product-pairs` khusus untuk pasangan acuan. |

## Reproduksi pengujian

Untuk layanan online gunakan Node.js 24 dan perintah `node tests/online.mjs`. Uji ini berjalan dalam memori dengan identitas buatan. Jalur uji antarmuka terdapat dalam [panduan teknis](docs/teknis-31.md).

Semua perintah berikut dijalankan dari folder `skincare` di PowerShell. Gunakan instalasi uji yang bersih dengan data bawaan dan tanpa aturan publik. Data tambahan atau perubahan status aturan dapat mengubah hasil. Jangan gunakan basis data berisi akun pengguna untuk uji tulis. Simpan log atau gambar uji hanya dari data buatan dan contoh berlisensi.

### Mesin, transaksi, data dan pasangan

Gunakan PHP CLI dengan `pdo_sqlite` dan Python 3.12. Pemeriksaan ini tidak memerlukan server yang aktif. Skrip layanan dan kategori memakai SQLite sementara.

```powershell
$php = 'D:\XAMPP\php\php.exe'
New-Item -ItemType Directory -Force -Path '.\storage\qa' | Out-Null
& $php .\tests\engine.php
& $php .\tests\backend.php
& $php .\tests\signals.php
python .\tools\import_catalog.py --check
python .\tests\extended.py
python .\tools\analyze_overlap.py
python .\tests\pairs.py $php | Out-File -Encoding utf8 '.\storage\qa\pairs.json'
```

- Pada konfigurasi acuan terdapat 29 pemeriksaan mesin, 18 layanan dan 11 kategori. `signals.php` hanya memakai aturan sintetis pada data uji.
- `import_catalog.py --check` memeriksa berkas lokal. Untuk membangun ulang dari sumber yang sama, ikuti [prosedur data](data/SOURCES.md). Pengunduhan arsip asli memerlukan internet.
- `extended.py` menghitung seluruh pasangan bawaan. `analyze_overlap.py` memeriksa kepekaan hasil terhadap bahan paling sering muncul. `pairs.py` membandingkan 435 pasangan acuan dengan implementasi PHP dan menulis hasil ke keluaran standar.
- Untuk memeriksa berkas 435 pasangan yang diunduh dari halaman **Acuan TA**, jalankan `python .\tests\csv-test.py 'lokasi-berkas-acuan.csv' '.\storage\qa\pairs.json'`. Ganti argumen pertama dengan jalur CSV sebenarnya. Gunakan ekspor acuan yang lengkap tanpa filter.

### Aplikasi dan peramban

Lingkungan acuan memakai Node.js 24.22.3, Playwright 1.62.1 dan Google Chrome. Pastikan `node -p "require.resolve('playwright')"` menemukan modulnya. Bila belum, jalankan `npm install --no-save --no-package-lock playwright@1.62.1` di folder `skincare`. Pengujian membutuhkan Chrome terpasang. Nyalakan aplikasi lokal pada `http://127.0.0.1:8751/` lebih dahulu.

```powershell
$env:RONA_PHP = 'D:\XAMPP\php\php.exe'
New-Item -ItemType Directory -Force -Path '.\storage\qa' | Out-Null
node .\tests\browser.cjs .\storage\qa\screens
node .\tests\partial.cjs .\storage\qa\screens
node .\tests\products.cjs .\storage\qa\products
node .\tests\scan.cjs .\storage\qa\scan
node .\tests\staff.cjs
node .\tests\rona2.cjs
node .\tests\rona3.cjs .\storage\qa\rona3
node .\tests\benchmark.cjs .\storage\qa\benchmark.json
```

| Skrip | Bukti dan cara membaca |
| --- | --- |
| `browser.cjs`, `partial.cjs`, `products.cjs` | Alur pengunjung, data parsial T-12, katalog P-01 sampai P-05, dan tampilan sempit. |
| `staff.cjs`, `rona2.cjs` | Membuat server serta basis data sementara untuk uji staf, penerbitan, evaluasi, impor serta pemulihan produk lokal. |
| `scan.cjs` | Sepuluh pemeriksaan S-01 sampai S-10 memakai [sampel sintetis](tests/scan-fixtures/README.md) dan kamera virtual. |
| `rona3.cjs` | Sepuluh skenario R-01 sampai R-10. Periksa `rona3.json`, `Contoh_Hasil_Rona.pdf` dan `classifier.json` di folder hasil. Bandingkan kelas acuan pada kolom pertama dengan keluaran pada kolom terakhir setiap baris. |
| `benchmark.cjs` | T-21C mengirim 30 permintaan lokal berturut-turut dengan 5 kartu dan 40 kandidat per permintaan. P95 adalah nilai ke-29 dari urutan menaik. Pada 24 Desember 2026 pukul 11.26 WIB, hasilnya 64,9 ms tanpa aturan terbit. Waktu ini tidak mencakup OCR, pemuatan katalog, penguraian JSON atau tampilan. |

Tanya Rona memakai klasifikasi satu tetangga terdekat berbobot TF-IDF dan kemiripan kosinus untuk panduan, serta pencarian nama dan alias untuk katalog. Kode terakhir memakai ambang cakupan kata 40% dan skor 0,34. Hasil internal 10/12, 11/12, lalu 12/12 berasal dari pengulangan pertanyaan yang sama selama pengembangan. Kode terkini mereproduksi konfigurasi terakhir. Pengukuran tersebut belum menguji generalisasi terhadap pertanyaan pengguna baru.

### Dua belas foto label nyata

Pada paket lengkap, folder `Bukti Uji` berada sejajar dengan `skincare`. Foto label ada di dalam `Bukti Uji\ocr\labels`. Jalankan server utama sebelum menguji. Pertahankan nama berkas JPG sesuai GTIN lengkap termasuk angka nol di depan.

```powershell
New-Item -ItemType Directory -Force -Path '.\storage\qa\ocr' | Out-Null
node .\tests\real-ocr31.cjs '.\storage\qa\ocr'
```

Lihat `real-ocr.json` untuk membandingkan transkripsi, teks awal, teks hasil pemotongan, serta jumlah nama lengkap yang ditemukan. Koordinat pemotongan dan daftar pembanding tersimpan di [skrip OCR](tests/real-ocr31.cjs). Foto berasal dari kontributor Open Beauty Facts dengan lisensi CC BY-SA 3.0. Kredit serta tautan foto tersedia pada [daftar sumber](tests/real-ocr-sources.json).

### Modul pribadi di server latihan

Jalankan server SQLite pada port `18752` sesuai petunjuk di atas. Di jendela PowerShell kedua dari folder `skincare` jalankan perintah berikut. Skrip akun membuat dan menghapus akun uji sementara. Gunakan data latihan tersendiri.

```powershell
$env:RONA_PERSONAL_URL = 'http://127.0.0.1:18752/'
node .\tests\personal.cjs .\storage\qa\personal
node .\tests\personal-smart.cjs .\storage\qa\personal
```

Pengujian pertama memeriksa 15 alur profil, rutinitas, jurnal dan sinkronisasi. Pengujian kedua memeriksa 11 kasus C-01 sampai C-11 yang mencakup kuis, alias, penanda bahan, urutan pemakaian, kalender, pengingat, foto dan layar sempit. C-07 memakai respons API buatan. Hasil otomatis tidak menggantikan penerimaan pengguna atau validasi pakar.

## Membuat edisi tamu statis

[tools/make_guest.py](tools/make_guest.py) menyalin aset tampilan dan lima kumpulan data bawaan, lalu menggunakan PHP untuk menghasilkan keluaran demonstrasi D-01. Edisi ini membandingkan ID dan sesi di peramban dengan nol aturan publik. Panel staf, akun, sinkronisasi dan formulir evaluasi hanya tersedia di aplikasi lengkap. Edisi tamu tidak mengambil materi yang ditambahkan ke MySQL.

Gunakan Python 3.12 dan PHP CLI. Tujuan harus bernama `dist`. Pilih folder keluaran baru agar tidak ada berkas lama yang ikut dilayani. Contoh ini membuat lokasi unik pada folder sementara Windows, lalu menjalankan server statis yang hanya dapat diakses di komputer ini.

```powershell
$php = 'D:\XAMPP\php\php.exe'
$dist = Join-Path ([System.IO.Path]::GetTempPath()) ('Rona-' + [guid]::NewGuid().ToString('N') + '\dist')
python .\tools\make_guest.py $dist $php
if ($LASTEXITCODE -eq 0) {
    Write-Output $dist
    python -m http.server 8753 --bind 127.0.0.1 --directory $dist
}
```

Buka [pratinjau tamu](http://127.0.0.1:8753/), lalu coba analisis awal. Jalankan sebagai situs HTTP dari akar `dist` karena aset serta sumber data memakai jalur absolut. Membuka `index.html` langsung dari pengelola berkas tidak memuat semua sumber. Tekan **Ctrl+C** untuk menghentikan pratinjau. Perintah ini tidak memublikasikan aplikasi.

Untuk menguji fitur personal edisi statis melalui Playwright, gunakan server latihan pada port 18873. Jalankan `python -m http.server 18873 --bind 127.0.0.1 --directory $dist` dari jendela yang memuat variabel `$dist`. Pada jendela kedua, dari folder `skincare` jalankan `node .\tests\guest-personal.cjs`. Pengujian menggunakan profil sementara. G-01 sampai G-15 memeriksa alur tamu, data peramban, pengingat simulasi, ukuran layar, dan permintaan jaringan.

## Memeriksa ekspor seluruh pasangan

Arsip `Pasangan_Rona_31.zip` memuat tiga CSV pasangan, tabel pencarian produk dan bahan serta sumber. Impor kolom ID sebagai teks di Excel. Gunakan perintah berikut dari direktori `skincare` untuk memeriksa seluruh baris dari paket.

```powershell
python .\tools\export_pairs.py --check --output '..\Pasangan_Rona_31.zip'
```

Untuk membuat ulang ekspor tanpa menimpa berkas asli, hilangkan `--check` dan ganti tujuan dengan nama ZIP baru. Statistik bergantung pada data bawaan. Dua produk yang memiliki bahan sama belum tentu menimbulkan interaksi.

## Pemecahan masalah

| Gejala | Langkah pemeriksaan |
| --- | --- |
| Peluncur tidak menemukan PHP atau MySQL | Periksa jalur di `bin/web.ps1` dan `bin/mysql.ps1`. Periksa kembali `php.ini` pada PHP CLI. |
| Dependensi hilang atau halaman gagal dimuat | Periksa `vendor/autoload.php`, hak tulis `bootstrap/cache` dan `storage`, serta `storage/web.err`. Pastikan kode diekstrak lengkap. |
| Port dipakai proses lain | Peluncur mempertahankan layanan lain. Periksa proses pemakai port sebelum mengubahnya atau gunakan server latihan pada port terpisah. |
| MySQL gagal dibuka | Lihat `storage/mysql/server.err` dan gunakan akun Windows pembuat instalasi. Pertahankan data dan berkas kredensial instalasi. Lihat [panduan cadangan](BACKUP.md). |
| Sesi atau akses staf ditolak | Muat ulang halaman dan gunakan peran yang benar. Hindari percobaan sandi berulang dan tunggu jika pembatasan masuk aktif. |
| Kartu atau arsip hilang | Periksa profil peramban, alamat, port, akun, filter dan izin penyimpanan. Server latihan, edisi tamu dan instalasi utama memakai ruang data peramban yang berbeda. |
| Kamera tidak tersedia | Gunakan unggah foto atau pengetikan manual. Cek izin kamera di peramban dan perangkat. |
| Hasil tidak mempunyai temuan | Periksa sesi, identitas terpetakan dan status aturan terbit. Gunakan simulasi D-01 untuk memeriksa jalur aturan. |

Gunakan `public` sebagai satu-satunya akar web instalasi Laravel. Simpan `storage`, basis data, berkas akun, log dan cadangan di luar berkas yang dibagikan. Kedua server contoh di sini disiapkan untuk pengembangan lokal.
