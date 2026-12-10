const VERSI_CACHE = 'sdm-operasional-v7-13';
const HOST_SDK = 'www.gstatic.com';

const FILE_INTI = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './css/print.css',
  './js/data-master.js',
  './js/storage.js',
  './js/stok-produksi.js',
  './js/penawaran.js',
  './js/surat-jalan.js',
  './js/customer.js',
  './js/servis.js',
  './js/bagikan.js',
  './js/invoice.js',
  './js/keuangan.js',
  './js/data-riwayat.js',
  './js/angka.js',
  './js/app-inti.js',
  './js/app-beranda.js',
  './js/app-stok.js',
  './js/app-produksi.js',
  './js/app-invoice.js',
  './js/app-dokumen.js',
  './js/app-formdok.js',
  './js/app-servis.js',
  './js/app-customer.js',
  './js/app-bagikan.js',
  './js/app-keuangan.js',
  './js/app-mulai.js',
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
        return n !== VERSI_CACHE;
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
