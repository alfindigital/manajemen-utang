# Lunaskan (Manajemen Utang)

Aplikasi web lokal yang **gratis dan open source (lisensi MIT)** untuk mencatat utang/piutang, memeriksa kapan kas mulai kurang, dan mensimulasikan urutan bayar — seluruh data pengguna tetap terenkripsi di perangkat sendiri.

- **Situs resmi:** [lunaskan.web.id](https://lunaskan.web.id/)
- **Coba demo instan:** [lunaskan.web.id/?demo](https://lunaskan.web.id/?demo)
- **Lisensi:** [MIT License](LICENSE)

## Uji lokal

Node 24 dan npm.

~~~sh
npm ci --ignore-scripts
npm test
npm run build
~~~

Uji hanya dengan data contoh. Jangan simpan catatan keuangan, ekspor pengguna atau hasil tes peramban ke Git.

## Cara kerja

Gunakan cabang kerja dan tinjau perubahan sebelum digabungkan. Lihat [panduan pengembangan](AGENTS.md).

---

## Ringkasan fitur

Catat utang dan piutang, periksa kapan kas mulai kurang, lalu lihat tagihan yang memicunya.
Aplikasi ini gratis, open source (MIT), tanpa akun, iklan, atau sinkronisasi otomatis.

**Gunakan data rekaan selama mencoba demo.**
Nama publiknya **Lunaskan**. Kode aplikasi berlisensi [MIT](LICENSE).

## Coba tanpa mengisi data

Ketuk **Coba data demo** di layar awal atau layar **Buka buku**. [Tautan demo](https://lunaskan.web.id/?demo) langsung membuka contoh Usaha.
Kamu bisa mencoba semua langkah berikut tanpa akun dan tanpa sandi.

1. Pada rentang **30 hari**, kas Usaha Rp2.000.000 kurang Rp400.000 lusa saat tagihan Kopi Merapi jatuh tempo.
2. Ketuk **Bandingkan urutan** untuk melihat dampak mendahulukan pasokan kopi. Menyimpan urutan tidak memindahkan uang.
3. Ketuk **Coba terima Rp800.000**, lalu **Tinjau transaksi** dan **Konfirmasi pencatatan**. Sisa kas menjadi Rp150.000 setelah seluruh kebutuhan.
4. Ketuk **Usaha** lalu **Pribadi**. Total kas cukup, tetapi Bank Motor kurang Rp400.000 untuk autodebet besok.
5. Ketuk **Ulangi** untuk memulai lagi. **Keluar** mengembalikanmu ke layar awal atau buku terkunci.

Tanggal contoh mengikuti hari saat demo dibuka dalam WIB. Perubahan demo hanya berlaku di tab itu sampai dimuat ulang atau ditinggalkan.
Demo tidak membuka atau menimpa buku perangkat. Cadangan dan pemulihan hanya tersedia di luar demo.

## Buka di Windows

1. Ekstrak seluruh paket ke satu folder. Gunakan Node.js 24 seperti pada pengujian.
2. Klik dua kali [buka-aplikasi.cmd](buka-aplikasi.cmd).
3. Buka [aplikasi lokal](http://127.0.0.1:4185/) di peramban utama bila tidak terbuka sendiri.
4. Gunakan peramban, profil peramban dan alamat yang sama setiap kali kembali.

Paket yang sudah berisi folder `dist` bisa berjalan tanpa mengunduh dependensi.
Dari kode sumber, peluncur memasang paket yang belum tersedia lalu menyiapkan aplikasi.

Jangan memakai mode privat. Penghapusan data peramban dapat menghilangkan buku.
Tulisan **Siap dipakai luring** berarti berkas aplikasi tersedia. Cadangkan buku secara terpisah.

Alamat lokal hanya bisa dibuka di komputer yang menjalankan peluncur.
Buku di alamat uji terpisah dari buku di alamat lokal.

## Pencatatan sehari-hari

| Kebutuhan | Cara memakai |
|---|---|
| Pribadi dan usaha | Ketuk nama profil di atas. Buat profil kedua atau berpindah kapan saja. |
| Satu rekening bersama | Di profil kedua pilih **Pakai rekening yang sudah ada**. Bagi saldo bank antara kedua profil. |
| Rekening khusus satu profil | Kosongkan bagian profil lain. Isi Rp0 hanya jika rekening juga digunakan profil itu. |
| Uang yang belum masuk | Gaji terjadwal dan janji bayar hanya menjadi pengingat. Catat penerimaan setelah dana benar-benar masuk. |
| Tagihan resmi | Buka **Catatan** lalu pilih **Utang** atau **Piutang**. Rincian pokok, bunga, dan biaya bersifat opsional. |
| Pelunasan sebagian | Buka tagihan terkait, isi nominal sebenarnya, periksa saldo sesudahnya lalu konfirmasi. |
| Pembayaran keliru | Buka **Riwayat**, pilih **Koreksi**, lalu periksa dampaknya. Alasan dan transaksi awal tetap tersedia. |
| Pembayaran awal keliru | Pilih **Ubah tagihan**. Perbaiki jumlah yang terbayar saat mulai dan isi alasan. Bukti yang sudah ditautkan tetap berlaku. |
| Autodebet | Pilih **Rekening wajib** pada tagihan. Kekurangan rekening itu tampil terpisah dari kecukupan kas seluruh profil. |
| Saldo berubah di luar aplikasi | Buka **Rekening** lalu **Periksa saldo**. Isi saldo bank penuh dan jelaskan selisihnya. |
| Perpindahan uang | Catat kiriman setelah mengirim sendiri. Tandai diterima setelah uang tiba. Periksa dulu jika saldo sudah mencakup kiriman. |
| Bukti pembayaran lama | Di **Rekening**, pilih **Tautkan bukti**. Pilih **Sudah ada di riwayat** bila pembayarannya sudah dicatat. |

Saat mengisi data bertahap, pilih **Lanjutkan nanti** untuk melihat bagian yang masih kosong.
Jika satu rekening perlu dicocokkan, kesimpulan kas yang bergantung padanya ditahan.

Aplikasi hanya membantu pencatatan dan simulasi. Aplikasi tidak mengirim uang, memberikan pinjaman atau menghitung bunga otomatis.

## Pindah perangkat atau pulihkan data

1. Buka **Pengaturan** lalu **Buat cadangan**. Tetapkan sandi cadangan dan simpan berkas `cadangan.buku` secara pribadi.
2. Pilih **Periksa cadangan**. Pilih ulang berkas dan masukkan sandi cadangan.
3. Periksa waktu, profil, sisa, pembagian saldo dan transaksi terakhir. Simpan berkas terpisah dari sandi.
4. Di perangkat kosong, pilih **Pulihkan cadangan**, periksa isinya dan buat sandi lokal baru.
5. Bila tujuan sudah terisi, buka dengan sandi lokal tujuan. Cadangkan buku tujuan terlebih dahulu.
6. Bandingkan kedua buku. Hanya lanjutkan bila seluruh isi tujuan boleh diganti.
7. Sesudah pemulihan, cocokkan kembali saldo dan riwayat. Periksa rekening yang masih bertanda selisih.

Satu cadangan memuat semua profil. Perubahan setelah waktu pembuatan berkas tetap berada di perangkat asal.
Dua buku dari perangkat berbeda tidak digabungkan.

Jika penanda pemeriksaan gagal tersimpan, baca hasil perbandingan di layar dan simpan berkasnya.
Jika buku berubah di tab lain, muat ulang. Buat cadangan baru dari versi terbaru.

**Jangan hapus data peramban asal saat buku terlihat kosong dari ikon baru.**
Kembali ke peramban asal, buat cadangan, lalu pulihkan dari ikon.

Jika sandi lokal terlupa, salinan yang bisa dibuka dapat dipulihkan pada peramban lain yang masih kosong.
Pengembang tidak memiliki salinan atau fasilitas pengaturan ulang sandi.

## Menjalankan dari sumber

Gunakan Node.js 22.14 atau versi baru yang kompatibel. Pengujian lokal memakai Node.js 24 dan npm 11.

```sh
npm ci
npm run build
npm run local
```

Untuk pengembangan dengan data rekaan, gunakan `npm run dev`.
Jalankan ulang `npm run build` sesudah perubahan kode. Tutup peluncur lama sebelum membuka versi baru.

## Memeriksa perubahan

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:local
npm run test:notices
npx playwright install chromium webkit
npm run test:e2e
```

Pengujian peramban menggunakan hasil produksi. Semua data pengujian dibuat di lingkungan terpisah.
Jika mengukur kinerja secara tersendiri, jalankan `npm run test:e2e -- e2e/performance.spec.ts --workers 1`.

- `src/domain` memuat aturan kas, jadwal, tagihan, pencocokan dan prioritas.
- `src/application` menangani perubahan buku, sesi, cadangan, dan pemulihan.
- `src/storage` mengelola validasi, enkripsi, dan transaksi IndexedDB.
- `src/features` dan `src/ui` berisi tampilan. `src/offline` mengatur berkas luring.
- `tests` memeriksa logika. `e2e` memeriksa alur di peramban.

Acuan susunan proyek adalah ZakatCal. Implementasi pencatatan, antarmuka, dan ilustrasi dibuat untuk aplikasi ini.
Lihat [batas keamanan](SECURITY.md) dan [pemberitahuan pihak ketiga](THIRD_PARTY_NOTICES.md).
