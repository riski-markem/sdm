import { KATEGORI_BARANG } from '../data/barang.js';
import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml } from '../dokumen/format.js';
import {
  fieldHtml,
  htmlTombol,
  kakiFormHtml,
  kodeBarangBerikutnya,
  namaLengkap,
  opsiSelect,
} from '../inti/elemen.js';
import { bukaModal } from '../inti/modal.js';
import { SATUAN_BARANG } from '../inti/state.js';
import { formatAngka } from '../produksi/perhitungan.js';
import { badgeInventaris } from './daftar.js';

function bukaDetailBarang(id) {
  const item = cariRecord('masterItems', id);
  if (!item) return;
  const unit = escapeHtml(item.satuan || '');
  const html =
    '<div class="inv-detail-panel"><div class="inv-detail-heading"><div>' +
    '<span class="inv-code">' +
    escapeHtml(item.kode) +
    '</span><h3>' +
    escapeHtml(namaLengkap(item)) +
    '</h3></div>' +
    badgeInventaris(item) +
    '</div>' +
    '<div class="inv-quantities"><div><span>Stok tersedia</span><strong>' +
    formatAngka(item.stok || 0) +
    ' <small>' +
    unit +
    '</small></strong></div><div><span>Stok minimum</span><strong>' +
    formatAngka(item.minStok || 0) +
    ' <small>' +
    unit +
    '</small></strong></div></div>' +
    '<dl class="inv-detail-fields"><dt>Kategori</dt><dd>' +
    escapeHtml(item.kategori) +
    '</dd><dt>Seri</dt><dd>' +
    escapeHtml(item.seri || '–') +
    '</dd><dt>Satuan</dt><dd>' +
    unit +
    '</dd></dl>' +
    '<div class="modal-kaki">' +
    htmlTombol('Tutup', 'tutup-modal', null, '') +
    htmlTombol('Atur Barang', 'atur-barang', { id: item.id }, 'tombol-utama') +
    '</div></div>';
  bukaModal('Detail Barang', html, { jenis: 'detail-barang' }, 'kecil');
}

function bukaModalBarang(id) {
  const item = cariRecord('masterItems', id);
  if (!item) return;
  const langkah = item.satuan === 'Kg' ? '0.001' : '1';
  const html =
    '<form data-form="barang" data-id="' +
    escapeHtml(id) +
    '">' +
    '<p class="info-baris"><strong>' +
    escapeHtml(item.kode) +
    '</strong> ' +
    escapeHtml(namaLengkap(item)) +
    '</p>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Nama barang',
      '<input class="input" name="nama" required maxlength="120" value="' +
        escapeHtml(item.nama) +
        '">'
    ) +
    fieldHtml(
      'Seri',
      '<input class="input" name="seri" maxlength="60" placeholder="Opsional" value="' +
        escapeHtml(item.seri || '') +
        '">'
    ) +
    '</div>' +
    '<p>Stok saat ini: <strong>' +
    formatAngka(item.stok || 0) +
    ' ' +
    escapeHtml(item.satuan) +
    '</strong></p>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Perubahan stok',
      '<select class="input" name="mode">' +
        opsiSelect(
          [
            { nilai: 'tambah', label: 'Tambah stok (masuk)' },
            { nilai: 'kurangi', label: 'Kurangi stok (keluar)' },
            { nilai: 'set', label: 'Set jumlah stok' },
          ],
          'tambah'
        ) +
        '</select>'
    ) +
    fieldHtml(
      'Jumlah (' + item.satuan + ')',
      '<input class="input" type="number" name="jumlah" min="0" step="' +
        langkah +
        '" placeholder="Kosongkan bila tidak diubah">'
    ) +
    '</div>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Stok minimum',
      '<input class="input" type="number" name="minStok" min="0" step="' +
        langkah +
        '" value="' +
        escapeHtml(item.minStok || 0) +
        '">'
    ) +
    '</div>' +
    '<div class="baris-hapus">' +
    htmlTombol('Hapus Barang', 'hapus-barang', { id: id }, 'tombol-bahaya') +
    '</div>' +
    kakiFormHtml('Simpan') +
    '</form>';
  bukaModal('Atur Barang', html, { jenis: 'barang' }, 'kecil');
}

function bukaModalBarangBaru() {
  const html =
    '<form data-form="barang-baru">' +
    '<div class="baris-form">' +
    fieldHtml(
      'Kode',
      '<input class="input" name="kode" required maxlength="30" value="' +
        escapeHtml(kodeBarangBerikutnya()) +
        '">'
    ) +
    fieldHtml(
      'Kategori',
      '<select class="input" name="kategori">' +
        opsiSelect(
          KATEGORI_BARANG.map(function (k) {
            return { nilai: k, label: k };
          }),
          KATEGORI_BARANG[0]
        ) +
        '</select>'
    ) +
    '</div>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Nama barang',
      '<input class="input" name="nama" required maxlength="120" placeholder="Contoh: ' +
        'Tinta TIJ Cartridge">'
    ) +
    fieldHtml(
      'Seri',
      '<input class="input" name="seri" maxlength="60" placeholder="Opsional, contoh: X-02">'
    ) +
    '</div>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Satuan',
      '<select class="input" name="satuan">' +
        opsiSelect(
          SATUAN_BARANG.map(function (u) {
            return { nilai: u, label: u };
          }),
          'Pcs'
        ) +
        '</select>'
    ) +
    fieldHtml(
      'Stok awal',
      '<input class="input" type="number" name="stok" min="0" step="any" value="0">'
    ) +
    fieldHtml(
      'Stok minimum',
      '<input class="input" type="number" name="minStok" min="0" step="any" value="0">'
    ) +
    '</div>' +
    kakiFormHtml('Tambah') +
    '</form>';
  bukaModal('Tambah Barang', html, { jenis: 'barang-baru' }, 'kecil');
}

export { bukaDetailBarang, bukaModalBarang, bukaModalBarangBaru };
