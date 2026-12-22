import { cariRecord } from '../data/penyimpanan.js';
import { segarkanTab } from '../inti/halaman.js';
import { aksiHapus } from '../inti/konfirmasi.js';
import { laporkanGagal, tampilkanToast } from '../inti/modal.js';
import { cetakLaporanServis } from '../servis/cetak.js';
import { bukaDetailLks } from '../servis/detail.js';
import { bukaFormLaporanServis } from '../servis/form.js';
import { aksiTerbitLaporanServis } from '../servis/simpan.js';
import { hapusLaporanServis, tandaiTindakLanjutSelesai } from '../servis/transaksi.js';

const AKSI_SERVIS = {
  'lks-detail': function (el) {
    bukaDetailLks(el.dataset.id);
  },
  'lks-baru': function (el) {
    bukaFormLaporanServis({ customerId: el.dataset.customer });
  },
  'lks-ubah': function (el) {
    bukaFormLaporanServis({ id: el.dataset.id });
  },
  'lks-terbit': function (el) {
    return aksiTerbitLaporanServis(el.dataset.id);
  },
  'lks-cetak': function (el) {
    const hasil = cetakLaporanServis(el.dataset.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'lks-hapus': function (el) {
    const lap = cariRecord('serviceReports', el.dataset.id);
    if (!lap) return;
    return aksiHapus(
      'Hapus Draft Laporan Servis',
      'Hapus draft laporan servis untuk ' + lap.klien + '?',
      function () {
        return hapusLaporanServis(lap.id);
      }
    );
  },
  'lks-selesai': async function (el) {
    const hasil = await tandaiTindakLanjutSelesai(el.dataset.id, el.dataset.selesai === '1');
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    tampilkanToast(hasil.pesan, 'ok');
    segarkanTab();
  },
};

export { AKSI_SERVIS };
