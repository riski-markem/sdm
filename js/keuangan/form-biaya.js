import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah } from '../dokumen/format.js';
import { fieldHtml, kakiFormHtml } from '../inti/elemen.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  bukaModal,
  laporkanGagal,
  modalState,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import {
  batalkanBiaya,
  getDaftarKategoriBiaya,
  konfirmasiBiayaTetap,
  simpanBiaya,
  susunDraftBiayaTetap,
} from './biaya.js';
import { opsiPenyetuju, stateKeuangan } from './laporan.js';
import { labelBulan } from './periode.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function htmlOpsiKategoriBiaya(terpilih) {
  const grup = [
    ['Biaya Operasional', 'operasional'],
    ['Pendapatan dan Biaya Lain-lain', 'lain'],
  ];
  return (
    '<option value="">Pilih kategori...</option>' +
    grup
      .map(function (g) {
        const isi = getDaftarKategoriBiaya()
          .filter(function (k) {
            return k.kelompok === g[1];
          })
          .map(function (k) {
            return (
              '<option value="' +
              escapeHtml(k.id) +
              '"' +
              (k.id === terpilih ? ' selected' : '') +
              '>' +
              escapeHtml(k.nama) +
              '</option>'
            );
          })
          .join('');
        return '<optgroup label="' + g[0] + '">' + isi + '</optgroup>';
      })
      .join('')
  );
}

function bukaFormBiaya() {
  const html =
    '<form data-form="keu-biaya">' +
    fieldHtml(
      'Tanggal',
      '<input class="input" type="date" name="tanggal" value="' +
        tanggalHariIni() +
        '" max="' +
        tanggalHariIni() +
        '" required>'
    ) +
    fieldHtml(
      'Kategori',
      '<select class="input" name="kategoriId" data-keu-kategori required>' +
        htmlOpsiKategoriBiaya('') +
        '</select>'
    ) +
    fieldHtml(
      'Nominal (Rp)',
      '<input class="input" type="number" name="nominal" step="1" inputmode="numeric" ' +
        'required>'
    ) +
    fieldHtml('Keterangan', '<input class="input" name="keterangan" maxlength="200">') +
    '<div data-keu-persetujuan hidden>' +
    fieldHtml(
      'Disetujui oleh',
      '<select class="input" name="persetujuan">' + opsiPenyetuju('') + '</select>'
    ) +
    '</div>' +
    fieldHtml(
      'PIC',
      '<input class="input" name="pic" maxlength="60" value="' +
        escapeHtml(uiState.petugas || '') +
        '">'
    ) +
    kakiFormHtml('Simpan Biaya') +
    '</form>';
  bukaModal('Catat Biaya', html, { jenis: 'keu-biaya' });
}

async function simpanFormBiaya(form) {
  const f = form.elements;
  const hasil = await simpanBiaya({
    tanggal: f.tanggal.value,
    kategoriId: f.kategoriId.value,
    nominal: f.nominal.value,
    keterangan: f.keterangan.value,
    persetujuan: f.persetujuan.value,
    pic: f.pic.value,
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (f.pic.value.trim()) uiState.petugas = f.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaFormBatalBiaya(id) {
  const e = cariRecord('expenses', id);
  if (!e || e.status !== 'Aktif') return laporkanGagal('Biaya tidak ditemukan');
  const html =
    '<form data-form="keu-batal-biaya"><p>Batalkan biaya <strong>' +
    escapeHtml(e.kategoriNama) +
    '</strong> sebesar ' +
    formatRupiah(e.nominal) +
    '?</p>' +
    fieldHtml(
      'Alasan pembatalan',
      '<textarea class="input" name="alasan" rows="3" maxlength="200" required></textarea>'
    ) +
    kakiFormHtml('Batalkan Biaya') +
    '</form>';
  bukaModal('Batalkan Biaya', html, { jenis: 'keu-batal-biaya', id: id });
}

async function simpanFormBatalBiaya(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-batal-biaya') return;
  const hasil = await batalkanBiaya(st.id, form.elements.alasan.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaFormBiayaTetap() {
  const st = stateKeuangan();
  const draf = susunDraftBiayaTetap(st.bulan);
  if (!draf.length) return tampilkanToast('Semua biaya tetap bulan ini sudah tercatat', 'ok');
  const baris = draf
    .map(function (d, i) {
      return (
        '<div class="baris-item keu-baris-form" data-keu-tetap data-kategori="' +
        escapeHtml(d.kategoriId) +
        '" data-nama="' +
        escapeHtml(d.nama) +
        '" data-tanggal="' +
        escapeHtml(d.tanggal) +
        '">' +
        '<label class="keu-centang"><input type="checkbox" name="pilih" checked> <span>' +
        escapeHtml(d.nama) +
        '</span></label>' +
        ('<input class="input" type="number" name="nominal" step="1" inputmode="numeric" ' +
          'value="') +
        d.nominal +
        '" aria-label="Nominal ' +
        escapeHtml(d.nama) +
        '"></div>'
      );
    })
    .join('');
  const html =
    '<form data-form="keu-tetap"><p>Biaya tetap ' +
    escapeHtml(labelBulan(st.bulan)) +
    '. Ubah nominal bila bulan ini berbeda, hilangkan centang bila tidak ada.</p>' +
    baris +
    fieldHtml(
      'PIC',
      '<input class="input" name="pic" maxlength="60" value="' +
        escapeHtml(uiState.petugas || '') +
        '">'
    ) +
    kakiFormHtml('Konfirmasi') +
    '</form>';
  bukaModal('Konfirmasi Biaya Tetap', html, { jenis: 'keu-tetap', bulan: st.bulan });
}

async function simpanFormBiayaTetap(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-tetap') return;
  const daftar = [];
  form.querySelectorAll('[data-keu-tetap]').forEach(function (baris) {
    if (!baris.querySelector('[name="pilih"]').checked) return;
    daftar.push({
      kategoriId: baris.dataset.kategori,
      nama: baris.dataset.nama,
      tanggal: baris.dataset.tanggal,
      nominal: baris.querySelector('[name="nominal"]').value,
    });
  });
  if (!daftar.length) return laporkanGagal('Pilih minimal satu biaya tetap');
  const hasil = await konfirmasiBiayaTetap(st.bulan, daftar, form.elements.pic.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (form.elements.pic.value.trim()) uiState.petugas = form.elements.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

export {
  bukaFormBatalBiaya,
  bukaFormBiaya,
  bukaFormBiayaTetap,
  simpanFormBatalBiaya,
  simpanFormBiaya,
  simpanFormBiayaTetap,
};
