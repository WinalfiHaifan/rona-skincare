# Cadangan basis data Rona

Gunakan perintah ini untuk membuat salinan pribadi basis data MySQL Rona dan memastikan salinannya dapat dibaca kembali. Verifikasi selalu memakai server baru di port 33862. Perintah ini tidak menyediakan pemulihan ke basis data aktif.

## Membuat cadangan

1. Selesaikan perubahan di panel staf. Minta pengguna lain menunda perubahan sampai pencadangan selesai.
2. Buka PowerShell di folder `skincare`. Jalankan kedua perintah berikut dalam jendela yang sama.

```powershell
& .\bin\mysql.ps1 -Action Start
& 'D:\XAMPP\php\php.exe' .\bin\backup.php create
```

3. Simpan kedua berkas di `storage\backups`. Berkas `.rona` berisi hasil ekspor SQL yang diproteksi Windows. Berkas `.rona.json` menyimpan waktu UTC, jumlah tabel serta nilai SHA-256 salinan dan isi tabel. Nama berkas baru dibuat setiap kali perintah dijalankan.

Kredensial MySQL dibaca dari lingkungan proses yang disiapkan peluncur. Jika eksekusi skrip dibatasi, buka jendela sementara dengan `powershell.exe -NoProfile -ExecutionPolicy Bypass` di folder proyek sebelum menjalankan perintah di atas.

## Memeriksa pemulihan

Perintah berikut memilih cadangan terbaru di folder proyek, lalu memeriksa pemulihannya pada server uji baru.

```powershell
$cadangan = Get-ChildItem -LiteralPath .\storage\backups -Filter '*.rona' -File |
    Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
if ($cadangan) {
    & 'D:\XAMPP\php\php.exe' .\bin\backup.php verify $cadangan.Name
    if ($LASTEXITCODE -ne 0) { throw 'Verifikasi cadangan belum berhasil.' }
}
```

Untuk memeriksa cadangan yang lebih lama, ganti `$cadangan.Name` dengan nama lengkap berakhiran `.rona` tanpa menyertakan jalur folder. Gunakan hanya berkas dari instalasi Rona sendiri.

Verifikasi memeriksa checksum berkas, membuka proteksi Windows, membuat instance MySQL kosong pada `127.0.0.1:33862`, lalu memuat data ke basis `rona_test`. Skrip membandingkan jumlah tabel dan ringkasan isi semua baris menurut urutan kunci utama. Setelah selesai, skrip menghentikan server uji dan membersihkan direktori sementara. Hasil berhasil harus disertai kode keluar 0.

## Data dan batas penggunaan

- Sumber dibatasi ke basis `rona` pada `127.0.0.1:33861`. Skrip memeriksa direktori data sebelum membaca tabel. Proses memakai [mysqldump](https://dev.mysql.com/doc/refman/8.0/en/mysqldump.html) dengan satu transaksi, tanpa penguncian tabel. Jika isi berubah selama ekspor, ulangi pencadangan.
- Salinan mencakup semua tabel aplikasi pada saat ekspor, termasuk akun, hash kata sandi, katalog, versi, hasil penelaahan, evaluasi serta salinan terenkripsi pengunjung yang pernah diunggah. Salinan tidak mencakup akun internal server MySQL, prosedur tersimpan, pemicu, kode aplikasi, berkas luar basis data, atau data yang hanya tersimpan di peramban.
- Proteksi Windows DPAPI membatasi pembukaan cadangan ke akun Windows dan lingkungan mesin pembuatnya. Pertahankan akses ke profil Windows tersebut. Berkas ini tidak dirancang untuk memindahkan instalasi ke komputer lain.
- Cadangan lama tetap memuat data yang ada saat dibuat, termasuk data akun yang kemudian dihapus. Batasi akses, tentukan masa simpan sesuai kebutuhan, dan jangan membagikan isi folder `storage`.
- Jika port 33862 sedang digunakan atau ruang disk tidak cukup, verifikasi dapat gagal. Proses lain dibiarkan berjalan. Saat cadangan dibuat atau diuji, direktori sementara dapat memuat SQL yang belum diproteksi. Jika proses terputus, perlakukan sisa direktori `temp-*` sebagai data pribadi.
