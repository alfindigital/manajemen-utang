# Keamanan dan batas pemakaian

Versi uji bisa dibuka melalui HTTPS dan peluncur lokal. Gunakan data rekaan selama evaluasi.
Belum ada audit keamanan eksternal atau pengesahan untuk menyimpan data keuangan nyata.

## Data demo

Tautan `/?demo` membuat buku contoh baru dalam memori tab. Demo tidak membuka penyimpanan buku atau sesi buku perangkat.
Muat ulang untuk mengembalikan contoh awal. Keluar untuk menggunakan buku sendiri. Hindari memasukkan informasi pribadi selama mencoba.

Seperti halaman awal, demo dapat menyimpan berkas aplikasi untuk akses luring.
Penyedia hosting dapat menerima informasi teknis kunjungan seperti alamat IP dan jenis peramban.

## Yang disimpan

- Buku, identitas operasi dan riwayat disimpan terenkripsi di IndexedDB pada alamat peramban yang digunakan.
- Satu sandi lokal membuka seluruh buku. Pemisahan Pribadi dan Usaha mengatur perhitungan. Keduanya dimiliki orang yang sama.
- Sesi terkunci setelah lima menit tanpa aktivitas. Gunakan **Kunci sekarang** sebelum meninggalkan perangkat.
- Proses lokal hanya menyajikan berkas statis di `127.0.0.1:4185`. Tidak ada layanan penerima catatan keuangan.
- Cache luring hanya berisi berkas aplikasi yang didaftarkan saat kompilasi. Pemeriksaan ulang cadangan menghasilkan tanda terenkripsi pada perangkat itu.
- Jika ada tab yang menyimpan perubahan lebih dahulu, muat ulang dan periksa catatan terbaru sebelum mengulangi tindakan.

Kunci sesi berada dalam memori sewaktu buku terbuka. Perlindungan ini tidak mengatasi perangkat terinfeksi, ekstensi berbahaya, atau pengintipan layar.
Penguncian tidak menjamin penghapusan fisik memori.

## Sandi dan cadangan

Gunakan frasa unik sepanjang 15–128 karakter. Simpan sandi dengan pengelola sandi tepercaya.
Jangan memasukkan PIN, kata sandi bank, atau nomor rekening ke label dan keterangan.

Buku menggunakan [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API).
PBKDF2-HMAC-SHA-256 memakai 600.000 iterasi dan garam acak 16 byte. Setiap ekspor menghasilkan garam tersendiri.

AES-256-GCM menggunakan IV acak 12 byte untuk tiap enkripsi dan penanda autentikasi 128 bit.
Parameter format menjadi data autentikasi tambahan. Kunci sesi dibuat tanpa izin ekspor.

Cadangan mencakup kedua profil, kiriman, pencocokan tertunda dan riwayat. Nama unduhan dibuat generik.
Ukuran maksimum berkas 32 MiB dengan kepala maksimal 4 KiB. Peringatan muncul mulai 80% batas.

Pemeriksaan cadangan memvalidasi autentikasi, struktur dan relasi sebelum menampilkan isi.
Saat pemulihan, buku lama tetap tersedia sebagai salinan sementara terenkripsi sampai buku pengganti berhasil dibaca ulang.

Jika proses terputus, buka lagi memakai sandi lokal tujuan. Jangan hapus data aplikasi.
Jika ruang tidak cukup, buat dan periksa cadangan dari versi terakhir sebelum membebaskan ruang lain.

## Perangkat dan pemasangan

Alamat, port, profil peramban, atau ikon aplikasi yang berbeda bisa memiliki penyimpanan sendiri.
[Peramban dapat membatasi ruang penyimpanan](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).
[WebKit menjelaskan batas penyalinan data ke ikon layar utama](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/).

Untuk penyajian daring, gunakan alamat HTTPS khusus dengan kebijakan keamanan yang sama seperti keluaran `dist/_headers`.
Jangan mencampur kode lain dalam alamat penyimpanan buku. Tinjau pengelola hosting dan lisensinya sebelum distribusi.

## Melaporkan masalah

Gunakan contoh rekaan. Sertakan versi peramban, langkah yang bisa diulang dan hasil yang diharapkan.
Jangan lampirkan buku, sandi, angka keuangan nyata atau tangkapan layar pribadi. Laporkan secara privat kepada pengelola proyek.
