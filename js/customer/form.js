import { hitungRingkasanCustomer } from './analisis.js';
import { teksHariLalu } from './daftar.js';
import { bukaDetailCustomer } from './detail.js';
import { simpanCustomer, simpanFollowUp } from './operasi.js';
import { ALASAN_FOLLOW_UP, INTERVAL_ORDER_DEFAULT, OPSI_PANTAU } from './riwayat.js';
import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatTanggalIndonesia } from '../dokumen/format.js';
import { fieldHtml, kakiFormHtml, opsiSelect } from '../inti/elemen.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  bukaModal,
  laporkanGagal,
  modalState,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function bukaFormCustomer(id, dariDetail) {
  const c = id ? cariRecord('customers', id) : null;
  if (id && !c) return laporkanGagal('Customer tidak ditemukan');
  const d = c || {
    nama: '',
    alias: '',
    alamat: '',
    pic: '',
    telepon: '',
    npwp: '',
    nitku: '',
    catatan: '',
    intervalOrderHari: INTERVAL_ORDER_DEFAULT,
    pantau: 'cairan',
    aktif: true,
  };
  const html =
    '<form data-form="customer" class="doc-form crm-form"><p class="doc-form-intro">' +
    'Lengkapi identitas customer dan aturan pemantauan order.</p>' +
    '<h3 class="doc-form-section">1 · Identitas & kontak</h3>' +
    fieldHtml(
      'Nama customer',
      '<input class="input" type="text" name="nama" required maxlength="120" value="' +
        escapeHtml(d.nama) +
        '">'
    ) +
    fieldHtml(
      'Alias (nama lain di dokumen)',
      '<input class="input" type="text" name="alias" maxlength="300" ' +
        'placeholder="Pisahkan dengan koma, contoh: Pabrik A, PT Pabrik A" value="' +
        escapeHtml(d.alias || '') +
        '">'
    ) +
    fieldHtml(
      'Alamat',
      '<textarea class="input" name="alamat" rows="2">' +
        escapeHtml(d.alamat || '') +
        '</textarea>'
    ) +
    '<div class="baris-form">' +
    fieldHtml(
      'PIC',
      '<input class="input" type="text" name="pic" maxlength="120" value="' +
        escapeHtml(d.pic || '') +
        '">'
    ) +
    fieldHtml(
      'Telepon',
      '<input class="input" type="tel" name="telepon" maxlength="40" value="' +
        escapeHtml(d.telepon || '') +
        '">'
    ) +
    '</div>' +
    '<div class="baris-form">' +
    fieldHtml(
      'NPWP (16 digit)',
      '<input class="input" type="text" name="npwp" inputmode="numeric" ' +
        'maxlength="24" placeholder="Opsional" value="' +
        escapeHtml(d.npwp || '') +
        '">'
    ) +
    fieldHtml(
      'NITKU (22 digit)',
      '<input class="input" type="text" name="nitku" inputmode="numeric" ' +
        'maxlength="30" placeholder="Opsional, untuk cabang atau pabrik" value="' +
        escapeHtml(d.nitku || '') +
        '">'
    ) +
    '</div>' +
    ('<p class="info">NPWP dan NITKU dicetak di Invoice agar cocok dengan Faktur ' +
      'Pajak. NITKU terdiri dari NPWP 16 digit ditambah 6 digit.</p>') +
    '<h3 class="doc-form-section">2 · Aturan monitoring</h3><div class="baris-form">' +
    fieldHtml(
      'Batas hari tanpa order',
      '<input class="input" type="number" name="interval" min="1" max="365" step="1" ' +
        'required value="' +
        escapeHtml(d.intervalOrderHari || INTERVAL_ORDER_DEFAULT) +
        '">'
    ) +
    fieldHtml(
      'Barang yang dipantau',
      '<select class="input" name="pantau">' +
        opsiSelect(OPSI_PANTAU, d.pantau || 'cairan') +
        '</select>'
    ) +
    '</div>' +
    fieldHtml(
      'Catatan',
      '<textarea class="input" name="catatan" rows="2">' +
        escapeHtml(d.catatan || '') +
        '</textarea>'
    ) +
    '<label class="cek"><input type="checkbox" name="aktif"' +
    (d.aktif !== false ? ' checked' : '') +
    '> Customer aktif</label>' +
    (c
      ? '<p class="info">Bila nama diubah, nama lama otomatis masuk ke alias agar ' +
        'dokumen lama tetap terhubung.</p>'
      : '') +
    kakiFormHtml('Simpan') +
    '</form>';
  bukaModal(
    c ? 'Ubah Customer' : 'Tambah Customer',
    html,
    { jenis: 'customer', id: c ? c.id : null, dariDetail: !!dariDetail },
    'kecil'
  );
}

async function simpanFormCustomer(form) {
  const f = form.elements;
  const id = modalState.id;
  const kembali = modalState.dariDetail;
  const hasil = await simpanCustomer({
    id: id || undefined,
    nama: f.nama.value,
    alias: f.alias.value,
    alamat: f.alamat.value,
    pic: f.pic.value,
    telepon: f.telepon.value,
    npwp: f.npwp.value,
    nitku: f.nitku.value,
    catatan: f.catatan.value,
    intervalOrderHari: f.interval.value,
    pantau: f.pantau.value,
    aktif: f.aktif.checked,
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Customer ' + hasil.data.nama + ' tersimpan', 'ok');
  segarkanTab();
  if (kembali) bukaDetailCustomer(hasil.data.id);
}

function bukaFormFollowUp(customerId, dariDetail) {
  const c = cariRecord('customers', customerId);
  if (!c) return laporkanGagal('Customer tidak ditemukan');
  const m = hitungRingkasanCustomer(c, tanggalHariIni());
  const info = m.terakhirOrder
    ? 'Order terakhir ' +
      formatTanggalIndonesia(m.terakhirOrder) +
      ' (' +
      teksHariLalu(m.hariSejak) +
      '), batas ' +
      m.interval +
      ' hari.'
    : 'Belum ada order yang tercatat.';
  const html =
    '<form data-form="followup" class="doc-form crm-form"><p class="doc-form-intro">' +
    'Catat hasil kontak dan jadwal berikutnya.</p>' +
    '<p class="info-baris"><strong>' +
    escapeHtml(c.nama) +
    '</strong></p>' +
    '<p class="info">' +
    escapeHtml(info) +
    '</p>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Tanggal follow up',
      '<input class="input" type="date" name="tanggal" required value="' +
        tanggalHariIni() +
        '">'
    ) +
    fieldHtml(
      'Petugas',
      '<input class="input" type="text" name="petugas" maxlength="80" value="' +
        escapeHtml(uiState.petugas) +
        '">'
    ) +
    '</div>' +
    fieldHtml(
      'Alasan',
      '<select class="input" name="alasan" required>' +
        opsiSelect(
          ALASAN_FOLLOW_UP.map(function (x) {
            return { nilai: x, label: x };
          }),
          '',
          'Pilih alasan...'
        ) +
        '</select>'
    ) +
    fieldHtml(
      'Hasil / catatan',
      '<textarea class="input" name="hasil" rows="3"></textarea>'
    ) +
    fieldHtml('Follow up berikutnya', '<input class="input" type="date" name="berikut">') +
    ('<p class="info">Customer yang melewati batas order dapat berstatus Ditunda ' +
      'jika jadwal berikutnya masih berlaku dan catatan dibuat setelah order ' +
      'terakhir.</p>') +
    kakiFormHtml('Simpan Catatan') +
    '</form>';
  bukaModal(
    'Catat Follow Up',
    html,
    { jenis: 'followup', customerId: c.id, dariDetail: !!dariDetail },
    'kecil'
  );
}

async function simpanFormFollowUp(form) {
  const f = form.elements;
  const customerId = modalState.customerId;
  const kembali = modalState.dariDetail;
  const hasil = await simpanFollowUp({
    customerId: customerId,
    tanggal: f.tanggal.value,
    petugas: f.petugas.value,
    alasan: f.alasan.value,
    hasil: f.hasil.value,
    tanggalFollowUpBerikut: f.berikut.value,
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  uiState.petugas = f.petugas.value.trim() || uiState.petugas;
  tutupModal();
  tampilkanToast('Catatan follow up tersimpan', 'ok');
  segarkanTab();
  if (kembali) bukaDetailCustomer(customerId, 'follow');
}

export { bukaFormCustomer, bukaFormFollowUp, simpanFormCustomer, simpanFormFollowUp };
