import { dataApp } from '../data/penyimpanan.js';

function getRiwayatProduksi(batas) {
  const urut = dataApp.productionLogs.slice().sort(function (a, b) {
    if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
    return a.tanggal < b.tanggal ? 1 : -1;
  });
  return batas ? urut.slice(0, batas) : urut;
}

export { getRiwayatProduksi };
