import { geserHariIso } from '../customer/riwayat.js';
import { dataApp } from '../data/penyimpanan.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';
import { BATAS_HARI_TINDAK_LANJUT } from './validasi.js';

function getDaftarLaporanServis(filter) {
  const opsi = filter || {};
  const kata = (opsi.cari || '').toLowerCase();
  return dataApp.serviceReports
    .filter(function (lap) {
      if (opsi.status && lap.status !== opsi.status) return false;
      if (opsi.jenis && lap.jenisKunjungan !== opsi.jenis) return false;
      if (opsi.customerId && lap.customerId !== opsi.customerId) return false;
      if (!kata) return true;
      return (
        (
          (lap.noLaporan || '') +
          ' ' +
          lap.klien +
          ' ' +
          (lap.teknisi || '') +
          ' ' +
          (lap.unitMesin || '') +
          ' ' +
          (lap.serialUnit || '')
        )
          .toLowerCase()
          .indexOf(kata) >= 0
      );
    })
    .sort(function (a, b) {
      if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
      return a.tanggal < b.tanggal ? 1 : -1;
    });
}

function getTindakLanjutServis(batasHari) {
  const hari = tanggalHariIni();
  const batas = geserHariIso(
    hari,
    batasHari === undefined ? BATAS_HARI_TINDAK_LANJUT : batasHari
  );
  return dataApp.serviceReports
    .filter(function (lap) {
      return (
        lap.status === 'Final' &&
        !lap.tindakLanjutSelesai &&
        lap.tanggalTindakLanjut &&
        lap.tanggalTindakLanjut <= batas
      );
    })
    .sort(function (a, b) {
      return a.tanggalTindakLanjut < b.tanggalTindakLanjut ? -1 : 1;
    });
}

export { getDaftarLaporanServis, getTindakLanjutServis };
