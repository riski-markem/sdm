import { bagikanLangsung, bukaPratinjauPdf, jalankanBagikan } from '../bagikan/dialog.js';
import { cariRecord } from '../data/penyimpanan.js';
import { cetakSuratJalan } from '../dokumen/cetak-surat-jalan.js';
import { cetakPenawaran } from '../dokumen/cetak.js';
import { bukaMenuBuatDokumen } from '../dokumen/daftar.js';
import { barisBaru, renderBarisEditor } from '../dokumen/editor-item.js';
import { bukaFormPenawaran, bukaModalStatusPenawaran } from '../dokumen/form-penawaran.js';
import { aksiTerbitSuratJalan, bukaFormSuratJalan } from '../dokumen/form-surat-jalan.js';
import { JENIS_DOKUMEN } from '../dokumen/model-daftar.js';
import { hapusPenawaran } from '../dokumen/penawaran.js';
import { perbaruiRingkasanForm } from '../dokumen/ringkasan.js';
import { hapusSuratJalan } from '../dokumen/surat-jalan.js';
import { pindahTab, segarkanTab } from '../inti/halaman.js';
import { aksiHapus } from '../inti/konfirmasi.js';
import { laporkanGagal, modalState } from '../inti/modal.js';
import { uiState } from '../inti/state.js';

const AKSI_DOKUMEN = {
  'dok-buat': function () {
    bukaMenuBuatDokumen();
  },
  'sub-dokumen': function (el) {
    uiState.dokumen.sub = el.dataset.sub;
    uiState.invoice.pembayaran = '';
    uiState.invoice.jatuhTempo = false;
    uiState.laporanServis.follow = '';
    segarkanTab();
  },
  'dok-draft': function () {
    uiState.dokumen.draft = !uiState.dokumen.draft;
    segarkanTab();
  },
  'dok-inv-bayar': function () {
    uiState.invoice.pembayaran =
      uiState.invoice.pembayaran === 'Belum Lunas' ? '' : 'Belum Lunas';
    segarkanTab();
  },
  'dok-inv-lewat': function () {
    uiState.invoice.jatuhTempo = !uiState.invoice.jatuhTempo;
    segarkanTab();
  },
  'dok-lks-perhatian': function () {
    uiState.laporanServis.follow =
      uiState.laporanServis.follow === 'perhatian' ? '' : 'perhatian';
    segarkanTab();
  },
  'tambah-baris': function () {
    if (!modalState || !modalState.items) return;
    modalState.items.push(barisBaru(modalState.jenis));
    renderBarisEditor();
    perbaruiRingkasanForm();
  },
  'hapus-baris': function (el) {
    if (!modalState || !modalState.items) return;
    modalState.items.splice(Number(el.dataset.idx), 1);
    if (!modalState.items.length) modalState.items.push(barisBaru(modalState.jenis));
    renderBarisEditor();
    perbaruiRingkasanForm();
  },
  'bagikan-langsung': function (el) {
    return bagikanLangsung(el);
  },
  'bagikan-wa': function () {
    return jalankanBagikan('wa');
  },
  'bagikan-email': function () {
    return jalankanBagikan('email');
  },
  'bagikan-pratinjau': function () {
    bukaPratinjauPdf();
  },
  'sph-baru': function () {
    bukaFormPenawaran(null);
  },
  'sph-ubah': function (el) {
    bukaFormPenawaran(el.dataset.id);
  },
  'sph-status': function (el) {
    bukaModalStatusPenawaran(el.dataset.id);
  },
  'sph-cetak': function (el) {
    const hasil = cetakPenawaran(el.dataset.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'sph-hapus': function (el) {
    const q = cariRecord('quotations', el.dataset.id);
    if (!q) return;
    return aksiHapus(
      'Hapus Penawaran',
      'Hapus penawaran ' + q.noSph + ' untuk ' + q.klien + '?',
      function () {
        return hapusPenawaran(q.id);
      }
    );
  },
  'sph-buat-sj': function (el) {
    const q = cariRecord('quotations', el.dataset.id);
    if (!q) return;
    bukaSubDokumen('surat-jalan');
    bukaFormSuratJalan({ noSph: q.noSph });
  },
  'sj-baru': function () {
    bukaFormSuratJalan({});
  },
  'sj-ubah': function (el) {
    bukaFormSuratJalan({ id: el.dataset.id });
  },
  'sj-terbit': function (el) {
    return aksiTerbitSuratJalan(el.dataset.id);
  },
  'sj-cetak': function (el) {
    const hasil = cetakSuratJalan(el.dataset.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'sj-hapus': function (el) {
    const sj = cariRecord('deliveryOrders', el.dataset.id);
    if (!sj) return;
    return aksiHapus(
      'Hapus Draft Surat Jalan',
      'Hapus draft Surat Jalan untuk ' + sj.klien + '?',
      function () {
        return hapusSuratJalan(sj.id);
      }
    );
  },
};
function bukaSubDokumen(sub) {
  if (sub && !JENIS_DOKUMEN[sub]) return;
  uiState.dokumen.sub = sub;
  pindahTab('dokumen');
}

export { AKSI_DOKUMEN, bukaSubDokumen };
