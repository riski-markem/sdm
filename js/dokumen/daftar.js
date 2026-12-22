import { escapeHtml, formatTanggalIndonesia } from './format.js';
import { JENIS_DOKUMEN, getDaftarDokumen } from './model-daftar.js';
import { isiElemen } from '../inti/elemen.js';
import { ikonGaris } from '../inti/ikon-garis.js';
import { bukaModal } from '../inti/modal.js';
import { SUB_DOKUMEN, uiState } from '../inti/state.js';
import { ringkasanInvoiceHtml } from '../invoice/daftar.js';
import { getDaftarInvoice } from '../invoice/transaksi.js';

function htmlChipDokumen(label, aksi, data, aktif) {
  const atribut = Object.keys(data || {})
    .map(function (k) {
      return ' data-' + k + '="' + escapeHtml(data[k]) + '"';
    })
    .join('');
  return (
    '<button type="button" class="dok-chip" aria-pressed="' +
    (aktif ? 'true' : 'false') +
    '" data-aksi="' +
    aksi +
    '"' +
    atribut +
    '>' +
    escapeHtml(label) +
    '</button>'
  );
}

function htmlFilterDokumen() {
  const st = uiState.dokumen;
  const jenis = [{ id: '', label: 'Semua' }]
    .concat(SUB_DOKUMEN)
    .map(function (t) {
      return htmlChipDokumen(t.label, 'sub-dokumen', { sub: t.id }, st.sub === t.id);
    })
    .join('');
  const lanjut = [htmlChipDokumen('Draft', 'dok-draft', null, st.draft)];
  if (st.sub === 'invoice') {
    lanjut.push(
      htmlChipDokumen(
        'Belum lunas',
        'dok-inv-bayar',
        null,
        uiState.invoice.pembayaran === 'Belum Lunas'
      )
    );
    lanjut.push(
      htmlChipDokumen('Lewat jatuh tempo', 'dok-inv-lewat', null, uiState.invoice.jatuhTempo)
    );
  }
  if (st.sub === 'laporan-servis') {
    lanjut.push(
      htmlChipDokumen(
        'Perlu perhatian',
        'dok-lks-perhatian',
        null,
        uiState.laporanServis.follow === 'perhatian'
      )
    );
  }
  return (
    '<div class="dok-filter"><div class="dok-chip-baris">' +
    jenis +
    '</div><div class="dok-chip-baris dok-chip-lanjut">' +
    lanjut.join('') +
    '</div></div>'
  );
}

function htmlKartuDokumen(d) {
  const rincian = d.rincian
    .map(function (r) {
      return '<div><dt>' + escapeHtml(r[0]) + '</dt><dd>' + r[1] + '</dd></div>';
    })
    .join('');
  return (
    '<details class="dok-item"><summary class="dok-ringkas">' +
    '<span class="doc-id"><span class="doc-icon jenis-' +
    d.jenis +
    '">' +
    ikonGaris(d.jenis) +
    '</span>' +
    '<span class="dok-info"><span class="dok-nomor">' +
    escapeHtml(d.nomor) +
    '</span><span class="dok-sub">' +
    escapeHtml(JENIS_DOKUMEN[d.jenis]) +
    '</span></span></span>' +
    '<span class="dok-klien">' +
    escapeHtml(d.klien || '—') +
    '</span>' +
    '<span class="doc-date">' +
    formatTanggalIndonesia(d.tanggal) +
    '</span>' +
    '<strong class="dok-nilai">' +
    (d.nilai || '<span class="doc-null">—</span>') +
    '</strong>' +
    '<span class="dok-status-list">' +
    d.badge +
    '</span><span class="doc-arrow">' +
    ikonGaris('bawah') +
    '</span></summary><div class="dok-rinci"><dl class="dok-meta">' +
    rincian +
    '</dl>' +
    d.aksi +
    '</div></details>'
  );
}

function bukaMenuBuatDokumen() {
  const opsi = [
    ['Penawaran', 'Surat penawaran harga ke customer', 'sph-baru'],
    ['Surat Jalan', 'Pengiriman barang, stok berkurang saat terbit', 'sj-baru'],
    ['Laporan Servis', 'Kunjungan dan tindakan teknisi', 'lks-baru'],
    ['Invoice', 'Tagihan dengan barang dan harga diisi sendiri', 'inv-baru'],
    [
      'Invoice dari Surat Jalan',
      'Barang dan jumlah mengikuti Surat Jalan Final',
      'inv-pilih-sj',
    ],
  ];
  const html =
    '<div class="dok-buat-daftar">' +
    opsi
      .map(function (o) {
        return (
          '<button type="button" class="dok-buat-opsi" data-aksi="' +
          o[2] +
          '"><strong>' +
          escapeHtml(o[0]) +
          '</strong><small>' +
          escapeHtml(o[1]) +
          '</small></button>'
        );
      })
      .join('') +
    '</div>';
  bukaModal('Buat dokumen', html, { jenis: 'dok-buat' }, 'kecil');
}

function shellDokumen() {
  return (
    '<section class="doc-panel"><div class="doc-search">' +
    ikonGaris('cari') +
    ('<input type="search" class="input" aria-label="Cari dokumen" placeholder="Cari ' +
      'nomor, customer, referensi" data-filter="dok-cari" value="') +
    escapeHtml(uiState.dokumen.cari) +
    '"></div><div id="isi-dokumen"></div></section>'
  );
}

function isiDokumen() {
  const st = uiState.dokumen;
  const daftar = getDaftarDokumen();
  const ringkasan =
    st.sub === 'invoice'
      ? '<details class="dok-ringkasan"><summary>Ringkasan tagihan</summary>' +
        ringkasanInvoiceHtml(getDaftarInvoice()) +
        '</details>'
      : '';
  const kolom =
    '<div class="doc-columns" aria-hidden="true"><span>Dokumen</span><span>' +
    'Customer</span><span>Tanggal</span><span>Nilai</span><span>Status</span></div>';
  const kosong =
    '<div class="kosong">' +
    (st.cari || st.draft || st.sub
      ? 'Tidak ada dokumen sesuai pencarian atau filter.'
      : 'Belum ada dokumen. Ketuk Buat untuk memulai.') +
    '</div>';
  isiElemen(
    'isi-dokumen',
    htmlFilterDokumen() +
      ringkasan +
      '<p class="dok-hitung" aria-live="polite">' +
      daftar.length +
      ' dokumen</p>' +
      (daftar.length
        ? '<div class="dok-daftar">' +
          kolom +
          daftar.map(htmlKartuDokumen).join('') +
          '</div>'
        : kosong)
  );
}

export { bukaMenuBuatDokumen, isiDokumen, shellDokumen };
