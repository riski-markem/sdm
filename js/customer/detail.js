import { hitungRingkasanCustomer, hitungRingkasanTagihanCustomer } from './analisis.js';
import { crmDate, crmTrend, htmlTren, labelPantau, teksHariLalu } from './daftar.js';
import {
  cocokKlien,
  getRiwayatFollowUp,
  getRiwayatInvoiceCustomer,
  getRiwayatOrderCustomer,
  getRiwayatServisCustomer,
  urutTanggalMenurun,
} from './riwayat.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from '../dokumen/format.js';
import { isPenawaranKedaluwarsa } from '../dokumen/penawaran.js';
import { badgeStatus, htmlTombol } from '../inti/elemen.js';
import { bukaModal, laporkanGagal } from '../inti/modal.js';
import { badgeInvoice } from '../invoice/daftar.js';
import { formatAngka, tanggalHariIni } from '../produksi/perhitungan.js';
import { lksCondition, lksFollowBadge } from '../servis/detail.js';

function itemDetail(label, nilaiHtml) {
  return (
    '<div class="detail-item"><div class="detail-label">' +
    escapeHtml(label) +
    '</div><div>' +
    nilaiHtml +
    '</div></div>'
  );
}

function bukaDetailCustomer(id, tab) {
  const c = cariRecord('customers', id);
  if (!c) return laporkanGagal('Customer tidak ditemukan');
  const m = hitungRingkasanCustomer(c, tanggalHariIni());
  const aktif = c.aktif !== false;
  const quotes = dataApp.quotations
    .filter(function (q) {
      return cocokKlien(c, q);
    })
    .sort(urutTanggalMenurun);
  const orders = getRiwayatOrderCustomer(c.id);
  const services = getRiwayatServisCustomer(c.id);
  const follow = getRiwayatFollowUp(c.id);
  const invoices = getRiwayatInvoiceCustomer(c.id);
  const tagihan = hitungRingkasanTagihanCustomer(c);
  const kecil = 'tombol-kecil';
  const list = function (rows, kosong) {
    return rows.length
      ? '<div class="crm-history">' + rows.join('') + '</div>'
      : '<div class="kosong">' + kosong + '</div>';
  };
  const entry = function (judul, sub, isi, aksi) {
    return (
      '<article class="crm-entry"><div><strong>' +
      judul +
      '</strong><div class="sub">' +
      sub +
      '</div></div><div class="crm-entry-body">' +
      isi +
      '</div>' +
      (aksi || '') +
      '</article>'
    );
  };
  const bagian = function (label, jumlah, isi) {
    return (
      '<section class="crm-section"><h3>' +
      label +
      ' <span class="crm-count">' +
      jumlah +
      '</span></h3>' +
      isi +
      '</section>'
    );
  };

  const grid =
    '<div class="detail-grid">' +
    itemDetail(
      'Order terakhir',
      m.terakhirOrder
        ? formatTanggalIndonesia(m.terakhirOrder) +
            ' (' +
            escapeHtml(teksHariLalu(m.hariSejak)) +
            ')'
        : '-'
    ) +
    itemDetail(
      'Jadwal order berikut',
      m.jadwalOrderBerikut ? formatTanggalIndonesia(m.jadwalOrderBerikut) : '-'
    ) +
    itemDetail('Batas tanpa order', m.interval + ' hari') +
    itemDetail('Pantau', escapeHtml(labelPantau(c.pantau))) +
    itemDetail('Jumlah order', escapeHtml(m.jumlahOrder)) +
    itemDetail('Tren 90 hari', htmlTren(m.tren)) +
    itemDetail('Telepon', escapeHtml(c.telepon || '-')) +
    itemDetail('NPWP', escapeHtml(c.npwp || '-')) +
    itemDetail('NITKU', escapeHtml(c.nitku || '-')) +
    itemDetail('Alamat', escapeHtml(c.alamat || '-')) +
    itemDetail('Alias', escapeHtml(c.alias || '-')) +
    '</div>' +
    (c.catatan ? '<p class="info">' + escapeHtml(c.catatan) + '</p>' : '');

  const quoteList = list(
    quotes.slice(0, 10).map(function (q) {
      return entry(
        escapeHtml(q.noSph || 'Draft'),
        crmDate(q.tanggal),
        badgeStatus(q.status, isPenawaranKedaluwarsa(q)) +
          ' <strong>' +
          formatRupiah(q.grandTotal) +
          '</strong>',
        htmlTombol('Cetak', 'sph-cetak', { id: q.id }, kecil)
      );
    }),
    'Belum ada penawaran'
  );
  const orderList = list(
    orders.slice(0, 10).map(function (o) {
      return entry(
        escapeHtml(o.noSj || '-'),
        crmDate(o.tanggal),
        escapeHtml(
          (o.items || [])
            .map(function (i) {
              return i.nama + ' × ' + formatAngka(i.qty);
            })
            .join(', ')
        ),
        htmlTombol('Cetak ulang', 'sj-cetak', { id: o.id }, kecil)
      );
    }),
    'Belum ada Surat Jalan final'
  );
  const invoiceList = list(
    invoices.slice(0, 10).map(function (i) {
      return entry(
        escapeHtml(i.noInvoice || 'DRAFT'),
        crmDate(i.tanggal) + ' · Jatuh tempo: ' + crmDate(i.jatuhTempo),
        badgeInvoice(i) + ' <strong>' + formatRupiah(i.grandTotal) + '</strong>',
        htmlTombol('Detail', 'inv-detail', { id: i.id }, kecil)
      );
    }),
    'Belum ada Invoice'
  );
  const tagihanHtml =
    '<div class="detail-grid">' +
    itemDetail('Total tagihan', formatRupiah(tagihan.totalTagihan)) +
    itemDetail('Lunas', formatRupiah(tagihan.totalLunas)) +
    itemDetail('Piutang', formatRupiah(tagihan.totalBelumLunas)) +
    itemDetail('Lewat jatuh tempo', formatRupiah(tagihan.totalJatuhTempo)) +
    '</div>';
  const serviceList = list(
    services.slice(0, 10).map(function (l) {
      return entry(
        escapeHtml(l.noLaporan || 'DRAFT'),
        crmDate(l.tanggal) + ' · ' + escapeHtml(l.jenisKunjungan || '-'),
        escapeHtml(l.unitMesin || '-') +
          ' ' +
          badgeStatus(l.status) +
          ' ' +
          lksCondition(l) +
          ' ' +
          lksFollowBadge(l),
        htmlTombol('Detail', 'lks-detail', { id: l.id }, kecil)
      );
    }),
    'Belum ada laporan servis'
  );
  const followList = list(
    follow.map(function (f) {
      return entry(
        escapeHtml(f.alasan),
        crmDate(f.tanggal) + ' · ' + escapeHtml(f.petugas || '-'),
        escapeHtml(f.hasil || '-') +
          (f.tanggalFollowUpBerikut
            ? '<div class="sub">Jadwal berikut: ' +
              crmDate(f.tanggalFollowUpBerikut) +
              '</div>'
            : ''),
        htmlTombol(
          'Hapus',
          'followup-hapus',
          { id: f.id, customer: c.id },
          kecil + ' tombol-bahaya'
        )
      );
    }),
    'Belum ada catatan follow up'
  );

  const panel = {
    ringkasan: crmTrend(m.tren) + grid,
    follow: followList,
    dokumen:
      '<p class="crm-hint">Hingga 10 dokumen terbaru per jenis. Order berasal dari ' +
      'Surat Jalan final, bukan pembayaran.</p>' +
      bagian('Penawaran', quotes.length, quoteList) +
      bagian('Pengiriman final', orders.length, orderList) +
      bagian('Invoice', invoices.length, tagihanHtml + invoiceList),
    servis: serviceList,
  };
  const label = {
    ringkasan: 'Ringkasan',
    follow: 'Follow up (' + follow.length + ')',
    dokumen: 'Dokumen (' + (quotes.length + orders.length + invoices.length) + ')',
    servis: 'Servis (' + services.length + ')',
  };
  const awal = panel[tab] ? tab : 'ringkasan';
  const tombolTab = Object.keys(panel)
    .map(function (k) {
      return (
        '<button type="button" class="dok-chip" aria-pressed="' +
        (k === awal) +
        '" data-aksi="cust-tab" data-cust-tab="' +
        k +
        '">' +
        escapeHtml(label[k]) +
        '</button>'
      );
    })
    .join('');
  const isiPanel = Object.keys(panel)
    .map(function (k) {
      return (
        '<div data-cust-panel="' +
        k +
        '"' +
        (k === awal ? '' : ' hidden') +
        '>' +
        panel[k] +
        '</div>'
      );
    })
    .join('');

  const aksi =
    '<div class="aksi-grup">' +
    htmlTombol(
      'Catat Follow Up',
      'followup-baru',
      { id: c.id, detail: '1' },
      'tombol-utama'
    ) +
    htmlTombol('Ubah', 'customer-ubah', { id: c.id, detail: '1' }) +
    '</div>' +
    '<details class="crm-lainnya"><summary>Lainnya</summary><div class="aksi-grup">' +
    htmlTombol('Buat Laporan Servis', 'lks-baru', { customer: c.id }) +
    htmlTombol('Buat Invoice', 'inv-baru', { customer: c.id }) +
    htmlTombol(aktif ? 'Nonaktifkan' : 'Aktifkan', 'customer-aktif', {
      id: c.id,
      aktif: aktif ? '0' : '1',
    }) +
    htmlTombol('Hapus', 'customer-hapus', { id: c.id }, 'tombol-bahaya') +
    '</div></details>';

  const html =
    '<div class="crm-detail"><div class="crm-profile-head"><div><strong>' +
    escapeHtml(c.nama) +
    '</strong><div class="sub">' +
    escapeHtml(c.pic || 'PIC belum diisi') +
    '</div></div>' +
    badgeStatus(m.status) +
    '</div>' +
    aksi +
    '<div class="dok-chip-baris crm-tab">' +
    tombolTab +
    '</div>' +
    isiPanel +
    '</div>';
  bukaModal(c.nama, html, { jenis: 'customer-detail', id: c.id }, 'besar');
}

export { bukaDetailCustomer, itemDetail };
