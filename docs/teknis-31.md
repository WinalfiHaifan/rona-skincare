# Panduan teknis Rona 3.1

## 1. Menjalankan demonstrasi

- [Buka Rona](https://rona-skincare-lab-3.opalescenteave2048.chatgpt.site/) di peramban. Pilih **Analisis kombinasi** pada dua kartu contoh. Buka garis pada peta untuk melihat bahan yang berulang, simpan hasil, lalu buka Arsip. Ulangi dengan satu sesi berbeda. Gunakan data contoh selama demonstrasi.
- Dari **Semua alat**, bandingkan dua produk. Masukkan harga kemasan dan lama pemakaian, lalu buka Anggaran. Estimasi 30 hari dihitung dari harga kemasan dikali 30 dibagi lama pemakaian dalam hari. Simulasi memilih biaya terendah per kategori dari harga yang sudah dicatat. Hasil mengikuti data yang tersedia.
- Pilih **EN** untuk antarmuka utama berbahasa Inggris dan **ID** untuk kembali. Perubahan bahasa memuat ulang halaman. Simpan isian sebelum berpindah bahasa. Nama bahan, merek, kutipan sumber, sebagian pesan rinci, jawaban asisten, dan administrasi tertentu tetap dalam bahasa asal.
- Foto label diproses di peramban. Cocokkan hasil pemindaian dengan kemasan. Ubah teks yang keliru dan beri tanda konfirmasi. Pada hasil analisis, gunakan **Unduh PDF** untuk menyiapkan ringkasan.
- Untuk menjalankan Laravel di Windows, ikuti [README](../README.md). Edisi lokal menggunakan server PHP dan database yang dikonfigurasi sendiri. Edisi daring memakai katalog saat publikasi dan basis data terpisah. Akun, aturan dan hasil penelitian tidak berpindah otomatis antarlingkungan.

## 2. Layanan daring dan data akun

Rute antarmuka memakai fragmen URL, misalnya `/#profil`. Analisis tamu berjalan di perangkat menggunakan modul pemetaan dan katalog publik. Permintaan data akun melewati `/cloud/*` pada asal situs yang sama. Aplikasi membaca identitas melalui adaptor server dari platform. Tidak ada formulir untuk meminta kata sandi ChatGPT.

- **Aktivasi.** Buka Profil, masuk lewat ChatGPT, masukkan nama panggilan dan setujui penyimpanan profil. Pada perangkat bersama, gunakan profil peramban terpisah. Pilih Salin data tamu hanya jika data tersebut memang milik Anda.
- **Perpindahan perangkat.** Di perangkat pertama pilih Unggah dan masukkan frasa rahasia minimal 12 karakter. Pada perangkat kedua masuk ke akun yang sama, pilih Unduh lalu isikan frasa tadi. Unduhan mengganti catatan akun di perangkat kedua. Perubahan lokal belum tentu ada di server. Simpan frasa secara terpisah karena aplikasi tidak menyediakan pemulihan.
- **Penyimpanan.** Web Crypto mengenkripsi satu salinan dengan AES-GCM dan kunci turunan PBKDF2. Foto jurnal tidak disertakan secara otomatis. Batas aplikasi adalah 3.050.000 byte sebelum enkripsi. Server menerima bagian teks paling banyak 480.000 karakter per baris. Kode membandingkan revisi sebelum menulis dan memeriksa penanda penulis dalam satu transaksi. Jika ada konflik, periksa salinan pada tiap perangkat sebelum mengunduh ulang.
- **Penghapusan.** Hapus salinan server untuk mempertahankan data perangkat. Hapus akun Rona untuk menghapus profil, salinan, dan data akun pada peramban aktif. Bersihkan perangkat lain secara terpisah. Keluar tanpa opsi pembersihan dapat menyisakan catatan lokal. Data evaluasi dan pekerjaan penelaah diperlakukan terpisah.
- **Batas privasi.** Penyimpanan peramban dapat diakses dari profil peramban yang sama. Sistem menyimpan nama panggilan, pengenal akun tersamar, revisi dan waktu. Pembandingan email pemilik dilakukan di server. Jaringan hosting dapat memiliki log teknis tersendiri. Hindari data pasien dan foto identitas saat mendemonstrasikan aplikasi.

## 3. Evaluasi dan telaah pakar

Sesi dimulai dalam keadaan tertutup. Susun prosedur pengambilan sampel, persetujuan dan masa penyimpanan dengan pembimbing sebelum membuka sesi. Pisahkan data uji perangkat lunak dari data penelitian. Jangan gunakan situs publik untuk mengirim respons latihan.

- **Pemilik situs.** Buka [Ruang staf](https://rona-skincare-lab-3.opalescenteave2048.chatgpt.site/#staf) melalui akun pemilik. Buka sesi hanya untuk periode penelitian. Muat ulang halaman evaluasi setelah perubahan status. Tutup setelah selesai lalu ekspor CSV. Halaman publik dapat diakses siapa pun saat sesi aktif. Verifikasi kelayakan peserta secara terpisah.
- **Partisipan dewasa.** Minta peserta melakukan kelima tugas di [Evaluasi](https://rona-skincare-lab-3.opalescenteave2048.chatgpt.site/#evaluasi). Peserta dapat membatalkan sebelum mengirim. Server mencatat jawaban, skor, waktu, bahasa, versi, dan hash penanda acak dari kuki. Tabel tidak memuat nama, email atau ID profil. Pembatasan per kuki tidak membuktikan satu orang hanya mengirim satu kali. Peramban bersama dapat memblokir respons berikutnya.
- **Analisis.** Setiap butir SUS adaptasi memakai skala 1–5. Kontribusi butir ganjil adalah jawaban dikurangi 1, butir genap adalah 5 dikurangi jawaban. Kalikan jumlah kontribusi dengan 2,5 untuk memperoleh skor 0–100. Skor bukan persentase keberhasilan. Untuk UAT, laporkan jumlah peserta yang berhasil per tugas dibagi jumlah peserta yang sah. Verifikasi redaksi kedua bahasa sebelum menggabungkan kelompok.
- **Penelaah.** Verifikasi kompetensi dan kesediaan secara terpisah. Buat satu undangan per penelaah. Kode muncul sekali, berlaku hingga 30 hari sejak diterbitkan, dan terikat pada akun pertama yang menerimanya. Berikan secara pribadi bersama alamat [Telaah pakar](https://rona-skincare-lab-3.opalescenteave2048.chatgpt.site/#telaah). Pemilik dapat mencabut akses. Hasil yang sudah tersimpan tetap tersedia untuk ekspor.
- **Bukti.** Kelima puluh pasangan diprioritaskan dari frekuensi dalam 30 produk acuan. Setiap entri memerlukan keputusan, konteks beserta batasan, dan referensi atau keterangan kekurangan bukti. Penelaah dapat memperbarui entri selama penugasan aktif. Tidak ada publikasi aturan otomatis. Pengelolaan versi aturan tetap tersedia pada Laravel lokal. Simpan hasil penelitian di lokasi terbatas di luar Git.

## 4. Menyiapkan lingkungan pengembangan

Gunakan Node.js 24, PHP 8.2, Python 3 dan proyek Vinext yang diinisialisasi dengan dukungan Cloudflare Workers, D1 serta adaptor autentikasi platform. Skrip menyusun berkas publik dari daftar aset dan dataset yang diizinkan. Gunakan salinan kerja tersendiri. Pengembangan PHP biasa tidak perlu menjalankan langkah ini.

- Buat proyek Vinext dengan binding D1 bernama `DB`. Gunakan modul identitas tepercaya yang menyediakan `getChatGPTUser`, `chatGPTSignInPath` dan `chatGPTSignOutPath` di `app/chatgpt-auth.ts`. Pastikan lapisan hosting memverifikasi identitas dan tidak menerima header identitas dari klien secara langsung.
- Jalankan `python tools/make_online.py ../nama-proyek-vinext php` dari akar repositori. Skrip menyalin modul layanan, memasang adaptor di `app/cloud/[action]/route.ts`, menyiapkan berkas HTML dan aset, lalu menyalin skema ke `db/schema.ts`. Komponen khusus hosting ada di `online`. Repositori tidak berisi kredensial atau basis data pengguna.
- Pada proyek baru, hasilkan migrasi dengan `npm run db:generate`. Periksa terhadap `online/migration.sql`. Bangun aplikasi dan jalankan migrasi lokal menggunakan Wrangler pada database latihan. Pertahankan riwayat migrasi yang telah diterapkan. Perubahan skema berikutnya memerlukan migrasi tambahan.
- Tetapkan `RONA_OWNER_EMAIL` sebagai rahasia server sesuai akun pemilik situs. Bila rahasia belum ada, akses pemilik ditolak. Untuk penerapan, gunakan alur build dan publikasi platform. Periksa rute sesi, akses tamu, aset OCR dan pembatasan staf setelah penerapan.
- Pengujian domain lain memerlukan adaptor identitas yang sesuai. URL login bawaan ditangani platform hosting. Jangan menyalin token, akun, file lingkungan atau data penelitian ke repositori.

## 5. Skema dan pemeriksaan teknis

Skema SQL mempunyai enam tabel. `members` mencatat profil dan revisi. `snapshot_parts` menyimpan potongan salinan terurut dan dihapus bersama profil. `feedback` menampung respons tanpa relasi dengan profil. `controls` mencatat status sesi. `assignments` mencatat digest undangan, pengenal penelaah tersamar, batas waktu dan status. `reviews` memakai kunci gabungan penugasan dan posisi pasangan.

- Jalankan `node tests/online.mjs` dari akar repositori untuk 47 skenario layanan pada SQLite dalam memori. Pengujian memeriksa ukuran, data tidak sah, kontrol asal permintaan, pemisahan akun, konflik revisi, penghapusan, skor, kode sekali pakai, kedaluwarsa dan pencabutan.
- Untuk uji antarmuka, pastikan pratinjau online lokal berjalan di `http://127.0.0.1:18873/`. Pasang Playwright dan Chrome, lalu jalankan `node tests/online-ui.mjs`. Skrip mencegat permintaan akun pada pratinjau lokal dan memakai identitas rekaan. Kelima alur mencakup aktivasi, pemulihan di dua konteks, telaah, evaluasi dan antarmuka Inggris.
- Jalankan `python tests/extended.py` untuk memeriksa pasangan secara independen dan `python tools/analyze_overlap.py` untuk menilai pengaruh satu ID dominan. Gunakan `node tests/real-ocr31.cjs ../evidence/ocr` untuk pengujian 12 foto. Sumber, GTIN dan sidik berkas tercatat pada `tests/real-ocr-sources.json`.
- Hasil uji lokal tidak membuktikan keandalan login akun riil, beban pengguna serentak atau representativitas sampel. Pemeriksaan akses dan masukan merupakan uji fungsional terbatas. Pengujian keamanan independen dan persetujuan penelitian masih diperlukan sebelum penggunaan yang melibatkan data sensitif.

Acuan implementasi meliputi [pencegahan CSRF dari OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [batas Cloudflare D1](https://developers.cloudflare.com/d1/platform/limits/), [perhitungan SUS](https://measuringu.com/sus/), dan [catatan sumber data Rona](../data/SOURCES.md).
