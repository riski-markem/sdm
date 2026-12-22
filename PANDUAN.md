# SDM Operasional

## Memasang versi modular

1. Simpan salinan proyek lama. Ekstrak ZIP dan buka folder sdm-modular.
2. Unggah **isi** folder ke direktori sumber GitHub Pages tempat index.html lama berada. Sertakan semua subfolder. Bila ada perubahan di repositori setelah versi Hapus Stok, cocokkan dahulu konfigurasi dan kode yang bersangkutan.
3. Publikasikan melalui cabang GitHub Pages yang biasa digunakan. Setelah selesai, tutup semua tab aplikasi, termasuk PWA, lalu buka kembali supaya cache diperbarui.

Aplikasi memakai ES modules bawaan browser. Tidak perlu npm atau proses build untuk memasang aplikasi. Untuk uji lokal, jalankan perintah berikut dari folder yang berisi index.html bila Python 3 tersedia.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Buka http://127.0.0.1:8000/ di browser. Membuka index.html dengan klik ganda melalui file:// dapat membuat browser memblokir modul. Aplikasi tetap memakai Firebase yang dikonfigurasi. Gunakan proyek Firebase uji untuk mencoba perubahan data. Folder memuat konfigurasi, data riwayat dan aset tanda tangan asli. Tinjau izin akses sebelum publikasi.

## Menemukan kode

| Tujuan | Lokasi |
| --- | --- |
| Titik masuk dan event browser | js/main.js |
| Pemuatan awal, navigasi, status layar, modal | js/inti/ |
| Pemetaan tombol, form dan filter | js/inti/registrasi.js dan js/aksi/ |
| Firebase, profil perusahaan dan penandatangan | js/config/ |
| Data awal, sinkronisasi, transaksi dan backup | js/data/ |
| Ringkasan beranda dan pemulihan backup | js/beranda/ |
| Daftar, detail, formulir dan operasi stok | js/stok/ |
| Resep, perhitungan produksi, proses batch dan riwayat | js/produksi/ |
| Pencarian dokumen, penawaran dan surat jalan | js/dokumen/ |
| Invoice, servis, pelanggan dan keuangan | js/invoice/, js/servis/, js/customer/, js/keuangan/ |
| Pratinjau, PDF, unduh dan bagikan | js/bagikan/ |
| Aturan visual komponen dan urutan pemuatan | css/komponen/ dan css/style.css |
| Tata letak per ukuran layar | css/layout/ dan css/responsive.css |
| Format cetak dan sumber CSS untuk PDF | css/print.css |
| Versi dan daftar cache PWA | sw.js |

## Contoh perubahan tombol Hapus Stok

1. Tampilan tombol dibuat oleh barisStok di js/stok/daftar.js. Ikon tempat sampah ada di kanan nama barang.
2. Gaya tombol dan aturan layar kecil ada di css/layout/hapus-stok.css.
3. Aksi hapus-barang di js/aksi/stok.js menampilkan konfirmasi beserta sisa stok. Pilih Batal untuk kembali. Hapus menghapus barang dan sisa stok secara permanen. Untuk mengurangi jumlah saja, gunakan Atur Barang.
4. Fungsi getAlasanBarangTidakBisaDihapus dan hapusBarang di js/stok/operasi.js memeriksa resep serta dokumen aktif sebelum memanggil hapusRecord di js/data/transaksi.js.

## Perawatan

- Gunakan import relatif dengan ekstensi .js. Daftarkan aksi tambahan di modul fitur terkait. Hindari mengimpor balik modul pemanggil.
- Tambahkan CSS baru melalui salah satu berkas pengatur urutan impor. Pertahankan css/print.css sebagai satu berkas karena pembuat PDF membaca teks aturan cetaknya.
- Saat menambah atau mengganti nama berkas, sesuaikan FILE_INTI dan naikkan VERSI_CACHE di sw.js. Berkas lama js/app.js tidak dimuat dan tidak diperlukan.
- Jika Node.js 20 atau lebih baru tersedia, jalankan `node tools/cek-modul.mjs` dari folder utama. Pemeriksaan lokal ini menelusuri impor statis, mendeteksi siklus dan memeriksa daftar cache tanpa koneksi Firebase.
- Setelah memasang versi baru, cek navigasi, pencarian stok, pembatalan hapus, filter dokumen, formulir, dan cetak pada data uji.
