const VERSI_CACHE = 'sdm-operasional-v9-01';
const HOST_SDK = 'www.gstatic.com';

const FILE_INTI = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/komponen/bagikan.css',
  './css/komponen/beranda.css',
  './css/komponen/customer.css',
  './css/komponen/daftar-customer.css',
  './css/komponen/dasar.css',
  './css/komponen/dokumen.css',
  './css/komponen/form-dokumen.css',
  './css/komponen/form-produksi.css',
  './css/komponen/form.css',
  './css/komponen/inventaris.css',
  './css/komponen/invoice.css',
  './css/komponen/keuangan.css',
  './css/komponen/layar-kecil.css',
  './css/komponen/media.css',
  './css/komponen/modal.css',
  './css/komponen/navigasi.css',
  './css/komponen/panel.css',
  './css/komponen/produksi.css',
  './css/komponen/servis.css',
  './css/komponen/stok.css',
  './css/komponen/tema.css',
  './css/layout/aplikasi.css',
  './css/layout/beranda.css',
  './css/layout/dokumen.css',
  './css/layout/hapus-stok.css',
  './css/layout/penyesuaian.css',
  './css/layout/ponsel.css',
  './css/print.css',
  './css/responsive.css',
  './css/style.css',
  './js/aksi/customer.js',
  './js/aksi/dokumen.js',
  './js/aksi/invoice.js',
  './js/aksi/produksi.js',
  './js/aksi/servis.js',
  './js/aksi/stok.js',
  './js/aksi/umum.js',
  './js/bagikan/dialog.js',
  './js/bagikan/dokumen.js',
  './js/bagikan/kirim.js',
  './js/bagikan/pdf.js',
  './js/beranda/backup.js',
  './js/beranda/dashboard.js',
  './js/config/firebase.js',
  './js/config/penandatangan.js',
  './js/config/perusahaan.js',
  './js/customer/analisis.js',
  './js/customer/daftar.js',
  './js/customer/detail.js',
  './js/customer/form.js',
  './js/customer/operasi.js',
  './js/customer/riwayat.js',
  './js/data/backup.js',
  './js/data/barang.js',
  './js/data/inisialisasi.js',
  './js/data/kategori-biaya.js',
  './js/data/penyimpanan.js',
  './js/data/resep.js',
  './js/data/riwayat.js',
  './js/data/sinkronisasi.js',
  './js/data/transaksi.js',
  './js/dokumen/cetak-penawaran.js',
  './js/dokumen/cetak-surat-jalan.js',
  './js/dokumen/cetak.js',
  './js/dokumen/daftar.js',
  './js/dokumen/editor-item.js',
  './js/dokumen/form-penawaran.js',
  './js/dokumen/form-surat-jalan.js',
  './js/dokumen/format.js',
  './js/dokumen/model-daftar.js',
  './js/dokumen/pajak.js',
  './js/dokumen/penawaran.js',
  './js/dokumen/pencarian.js',
  './js/dokumen/pilih-customer.js',
  './js/dokumen/ringkasan.js',
  './js/dokumen/surat-jalan.js',
  './js/dokumen/terbit-surat-jalan.js',
  './js/inti/angka.js',
  './js/inti/elemen.js',
  './js/inti/event.js',
  './js/inti/halaman.js',
  './js/inti/ikon-garis.js',
  './js/inti/ikon.js',
  './js/inti/instal.js',
  './js/inti/konfirmasi.js',
  './js/inti/modal.js',
  './js/inti/navigasi.js',
  './js/inti/registrasi.js',
  './js/inti/startup.js',
  './js/inti/state.js',
  './js/invoice/aturan.js',
  './js/invoice/cetak.js',
  './js/invoice/daftar.js',
  './js/invoice/detail.js',
  './js/invoice/editor.js',
  './js/invoice/form.js',
  './js/invoice/skema.js',
  './js/invoice/transaksi.js',
  './js/invoice/validasi.js',
  './js/keuangan/aksi.js',
  './js/keuangan/biaya.js',
  './js/keuangan/daftar.js',
  './js/keuangan/form-biaya.js',
  './js/keuangan/form-pembelian.js',
  './js/keuangan/form-periode.js',
  './js/keuangan/laporan.js',
  './js/keuangan/pembelian.js',
  './js/keuangan/perhitungan.js',
  './js/keuangan/periode.js',
  './js/keuangan/riwayat.js',
  './js/keuangan/tutup-bulan.js',
  './js/main.js',
  './js/produksi/aksi.js',
  './js/produksi/bahan.js',
  './js/produksi/batch.js',
  './js/produksi/form.js',
  './js/produksi/log.js',
  './js/produksi/perhitungan.js',
  './js/produksi/pratinjau.js',
  './js/produksi/proses.js',
  './js/produksi/riwayat.js',
  './js/servis/cetak.js',
  './js/servis/daftar.js',
  './js/servis/detail.js',
  './js/servis/form.js',
  './js/servis/simpan.js',
  './js/servis/transaksi.js',
  './js/servis/validasi.js',
  './js/stok/daftar.js',
  './js/stok/form.js',
  './js/stok/operasi.js',
  './js/stok/simpan.js',
  './assets/logo-cv.png',
  './assets/ttd-yudi.png',
  './assets/ttd-andi.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSI_CACHE).then(function (cache) {
      return Promise.all(FILE_INTI.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (nama) {
      return Promise.all(nama.filter(function (n) {
        return n.startsWith('sdm-operasional-') && n !== VERSI_CACHE;
      }).map(function (n) {
        return caches.delete(n);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function simpanKeCache(request, response) {
  if (response && response.ok) {
    const salinan = response.clone();
    caches.open(VERSI_CACHE).then(function (cache) {
      cache.put(request, salinan);
    });
  }
  return response;
}

function jaringanDulu(request) {
  return fetch(request).then(function (response) {
    return simpanKeCache(request, response);
  }).catch(function () {
    return caches.match(request).then(function (cocok) {
      return cocok || caches.match('./index.html');
    });
  });
}

function cacheDulu(request) {
  return caches.match(request).then(function (cocok) {
    if (cocok) return cocok;
    return fetch(request).then(function (response) {
      return simpanKeCache(request, response);
    });
  });
}

function segarkanDiLatarBelakang(request) {
  return caches.match(request).then(function (cocok) {
    const jaringan = fetch(request).then(function (response) {
      return simpanKeCache(request, response);
    }).catch(function () {
      return cocok;
    });
    return cocok || jaringan;
  });
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sama = url.origin === self.location.origin;
  const sdk = url.hostname === HOST_SDK && url.pathname.indexOf('/firebasejs/') === 0;
  if (!sama && !sdk) return;

  if (request.mode === 'navigate') {
    event.respondWith(jaringanDulu(request));
    return;
  }

  if (sdk) {
    event.respondWith(cacheDulu(request));
    return;
  }

  event.respondWith(segarkanDiLatarBelakang(request));
});
