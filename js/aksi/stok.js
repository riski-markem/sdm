import { cariRecord } from '../data/penyimpanan.js';
import { namaLengkap } from '../inti/elemen.js';
import { aksiHapus } from '../inti/konfirmasi.js';
import { modalState, tampilkanDialog, tutupModal } from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { formatAngka } from '../produksi/perhitungan.js';
import { isiStok } from '../stok/daftar.js';
import { bukaDetailBarang, bukaModalBarang, bukaModalBarangBaru } from '../stok/form.js';
import { getAlasanBarangTidakBisaDihapus, hapusBarang } from '../stok/operasi.js';

const AKSI_STOK = {
  'stok-status': function (el) {
    uiState.stok.status = el.dataset.status;
    const select = document.querySelector('[data-filter="stok-status"]');
    if (select) select.value = uiState.stok.status;
    isiStok();
  },
  'stok-reset': function () {
    Object.assign(uiState.stok, { cari: '', kategori: '', status: '', urut: 'kode' });
    ['cari', 'kategori', 'status', 'urut'].forEach(function (k) {
      const el = document.querySelector('[data-filter="stok-' + k + '"]');
      if (el) el.value = uiState.stok[k];
    });
    isiStok();
  },
  'detail-barang': function (el) {
    bukaDetailBarang(el.dataset.id);
  },
  'atur-barang': function (el) {
    bukaModalBarang(el.dataset.id);
  },
  'barang-baru': function () {
    bukaModalBarangBaru();
  },
  'hapus-barang': function (el) {
    const item = cariRecord('masterItems', el.dataset.id);
    if (!item) return;
    const alasan = getAlasanBarangTidakBisaDihapus(item.id);
    if (alasan) return tampilkanDialog('Barang tidak bisa dihapus', alasan + '.');
    const stok = Number(item.stok || 0);
    const pesan =
      item.kode +
      ' — ' +
      namaLengkap(item) +
      '\nSisa stok ' +
      formatAngka(stok) +
      ' ' +
      (item.satuan || '') +
      '\n\nBarang dan sisa stoknya akan dihapus permanen. Riwayat dokumen tetap tersimpan.';
    const asal = modalState;
    return aksiHapus(
      'Hapus barang dari stok?',
      pesan,
      function () {
        const kini = cariRecord('masterItems', item.id);
        if (
          !kini ||
          Number(kini.stok || 0) !== stok ||
          kini.satuan !== item.satuan ||
          namaLengkap(kini) !== namaLengkap(item)
        ) {
          return {
            ok: false,
            pesan: 'Data barang telah berubah. Periksa kembali stok sebelum menghapus.',
          };
        }
        return hapusBarang(item.id);
      },
      function () {
        if (asal && asal === modalState) tutupModal();
      }
    );
  },
};

export { AKSI_STOK };
