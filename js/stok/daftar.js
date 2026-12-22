import { escapeHtml } from '../dokumen/format.js';
import { htmlTombol, isiElemen, masterUrut, namaLengkap } from '../inti/elemen.js';
import { uiIcon } from '../inti/ikon.js';
import { uiState } from '../inti/state.js';
import { formatAngka } from '../produksi/perhitungan.js';
import { getStokMenipis } from './operasi.js';

function statusInventaris(item) {
  const stok = Number(item.stok || 0);
  const min = Number(item.minStok || 0);
  if (stok <= 0) return 'habis';
  if (min > 0 && stok <= min) return 'menipis';
  return 'aman';
}

function labelStatusInventaris(status) {
  return { aman: 'Aman', menipis: 'Menipis', habis: 'Habis' }[status];
}

function badgeInventaris(item) {
  const status = statusInventaris(item);
  return (
    '<span class="inv-badge inv-' +
    status +
    '"><span aria-hidden="true"></span>' +
    labelStatusInventaris(status) +
    '</span>'
  );
}

function shellStok() {
  const st = uiState.stok;
  const chip = [
    ['', 'Semua', 'semua'],
    ['minimum', 'Menipis', 'minimum'],
  ]
    .map(function (c) {
      return (
        '<button type="button" class="stok-chip" data-aksi="stok-status" data-status="' +
        c[0] +
        '" aria-pressed="false">' +
        c[1] +
        ' <span data-inv-count="' +
        c[2] +
        '">0</span></button>'
      );
    })
    .join('');
  return (
    '<div class="stok-atas"><div class="inv-search">' +
    uiIcon('search') +
    ('<input type="search" class="input" aria-label="Cari kode, nama atau seri ' +
      'barang" placeholder="Cari barang…" data-filter="stok-cari" value="') +
    escapeHtml(st.cari) +
    '"></div>' +
    ('<button type="button" class="tombol tombol-utama stok-tambah" ' +
      'data-aksi="barang-baru" aria-label="Tambah barang">') +
    uiIcon('plus') +
    '<span>Tambah</span></button></div>' +
    '<div class="stok-chip-baris">' +
    chip +
    ('<button type="button" class="stok-chip" style="margin-left:auto" ' +
      'data-aksi="keu-pembelian-baru">+ Pembelian</button></div><div id="isi-stok">' +
      '</div>')
  );
}

function barisStok(item) {
  const status = statusInventaris(item);
  const peringatan =
    status === 'aman'
      ? ''
      : '<span class="stok-peringatan stok-' +
        status +
        '">' +
        labelStatusInventaris(status) +
        '</span>';
  const label = escapeHtml('Hapus stok ' + item.kode + ' — ' + namaLengkap(item));
  return (
    '<div class="stok-entri"><button type="button" class="stok-baris" data-aksi="' +
    'detail-barang" data-id="' +
    escapeHtml(item.id) +
    '">' +
    '<span class="stok-info"><span class="stok-nama">' +
    escapeHtml(namaLengkap(item)) +
    '</span><span class="stok-sub">' +
    escapeHtml(item.kode) +
    peringatan +
    '</span></span><span class="stok-jumlah stok-' +
    status +
    '">' +
    formatAngka(item.stok || 0) +
    ' <small>' +
    escapeHtml(item.satuan || '') +
    '</small></span></button>' +
    '<button type="button" class="stok-hapus" data-aksi="hapus-barang" data-id="' +
    escapeHtml(item.id) +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    ('<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
      'stroke-linejoin="round">') +
    ('<path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7"/>' +
      '</svg><span>Hapus</span></button></div>')
  );
}

function isiStok() {
  const st = uiState.stok;
  const kata = st.cari.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const semua = masterUrut();
  const jumlah = { semua: semua.length, minimum: getStokMenipis().length };
  document.querySelectorAll('[data-inv-count]').forEach(function (el) {
    el.textContent = jumlah[el.dataset.invCount];
  });
  document.querySelectorAll('[data-aksi="stok-status"]').forEach(function (el) {
    el.setAttribute('aria-pressed', String(el.dataset.status === st.status));
  });
  const daftar = semua.filter(function (item) {
    if (st.status === 'minimum') {
      if (!(Number(item.minStok || 0) > 0 && Number(item.stok || 0) <= Number(item.minStok)))
        return false;
    } else if (st.status && statusInventaris(item) !== st.status) return false;
    const teks = [item.kode, item.nama, item.seri, item.kategori].join(' ').toLowerCase();
    return kata.every(function (k) {
      return teks.includes(k);
    });
  });
  if (st.status === 'minimum') {
    const rank = { habis: 0, menipis: 1, aman: 2 };
    daftar.sort(function (a, b) {
      return (
        rank[statusInventaris(a)] - rank[statusInventaris(b)] || a.kode.localeCompare(b.kode)
      );
    });
  }
  const kosong =
    '<div class="inv-empty">' +
    uiIcon('search') +
    '<h3>' +
    (semua.length ? 'Barang tidak ditemukan' : 'Belum ada barang') +
    '</h3><p>' +
    (semua.length
      ? 'Coba kata kunci yang berbeda.'
      : 'Tambahkan barang pertama ke inventaris.') +
    '</p>' +
    (semua.length
      ? htmlTombol('Reset filter', 'stok-reset', null, '')
      : htmlTombol('Tambah Barang', 'barang-baru', null, 'tombol-utama')) +
    '</div>';
  isiElemen(
    'isi-stok',
    daftar.length
      ? '<p class="stok-hitung" role="status">' +
          daftar.length +
          ' dari ' +
          semua.length +
          ' barang</p><div class="stok-daftar">' +
          daftar.map(barisStok).join('') +
          '</div>'
      : kosong
  );
}

export { badgeInventaris, isiStok, shellStok };
