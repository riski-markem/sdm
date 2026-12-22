import { isiDashboard, shellDashboard } from '../beranda/dashboard.js';
import { isiCustomer, shellCustomer } from '../customer/daftar.js';
import { isiDokumen, shellDokumen } from '../dokumen/daftar.js';
import { escapeHtml } from '../dokumen/format.js';
import { elById } from './elemen.js';
import { ikonGaris } from './ikon-garis.js';
import { uiIcon } from './ikon.js';
import { renderNavigasi } from './navigasi.js';
import { uiState } from './state.js';
import { isiKeuangan } from '../keuangan/daftar.js';
import { shellKeuangan } from '../keuangan/laporan.js';
import { isiProduksi } from '../produksi/aksi.js';
import { shellProduksi } from '../produksi/form.js';
import { isiStok, shellStok } from '../stok/daftar.js';

let refreshTerjadwal = false;
const TAB_VIEW = {
  dashboard: { shell: shellDashboard, isi: isiDashboard },
  stok: { shell: shellStok, isi: isiStok },
  produksi: { shell: shellProduksi, isi: isiProduksi },
  dokumen: { shell: shellDokumen, isi: isiDokumen },
  customer: { shell: shellCustomer, isi: isiCustomer },
  keuangan: { shell: shellKeuangan, isi: isiKeuangan },
};

function renderTab() {
  const konten = elById('konten');
  const view = TAB_VIEW[uiState.tab];
  if (!konten || !view) return;
  const meta = {
    dashboard: ['Beranda', 'Pantau aktivitas dan prioritas perusahaan'],
    stok: ['Manajemen Stok', 'Cari dan kelola inventaris barang'],
    produksi: ['Produksi', 'Kelola produksi, repacking, dan riwayat'],
    dokumen: ['Dokumen', 'Penawaran, surat jalan, laporan servis, dan invoice'],
    customer: ['Customer', 'Pantau pelanggan dan tindak lanjut'],
    keuangan: ['Keuangan', 'Laba rugi, pembelian, dan biaya'],
  }[uiState.tab];
  konten.dataset.halaman = uiState.tab;
  const alat =
    uiState.tab === 'dokumen'
      ? '<button type="button" class="tombol tombol-utama buat-doc" data-aksi="dok-buat">' +
        uiIcon('plus') +
        'Buat<span> Dokumen</span></button>'
      : '<span class="tgl-hari">' +
        ikonGaris('kalender') +
        new Date().toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }) +
        '</span>';
  konten.innerHTML =
    '<div class="page-heading"><div><h1>' +
    escapeHtml(meta[0]) +
    '</h1><p>' +
    escapeHtml(meta[1]) +
    '</p></div>' +
    alat +
    '</div>' +
    view.shell();
  view.isi();
}

function segarkanTab() {
  if (!uiState.siap) return;
  const view = TAB_VIEW[uiState.tab];
  if (view) view.isi();
}

function pindahTab(id) {
  if (!TAB_VIEW[id]) return;
  uiState.tab = id;
  renderNavigasi();
  renderTab();
  window.scrollTo(0, 0);
}

function jadwalkanRefresh() {
  if (!uiState.siap || refreshTerjadwal) return;
  refreshTerjadwal = true;
  setTimeout(function () {
    refreshTerjadwal = false;
    segarkanTab();
  }, 80);
}

export { jadwalkanRefresh, pindahTab, renderTab, segarkanTab };
