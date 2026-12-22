import { dataApp } from '../data/penyimpanan.js';
import { getDaftarBiaya } from './biaya.js';
import { getDaftarPembelian } from './pembelian.js';
import {
  bulanDariTanggal,
  bulanSebelumnya,
  bulatkanSen,
  getClosingBulan,
} from './periode.js';

function hitungPenjualanBulan(bulan) {
  const daftar = dataApp.invoices.filter(function (inv) {
    return (
      inv.status === 'Final' &&
      bulanDariTanggal(inv.tanggal) === bulan &&
      (inv.skema || 'penuh') !== 'dp'
    );
  });
  return {
    total: daftar.reduce(function (n, inv) {
      return n + Number(inv.subtotal || 0);
    }, 0),
    jumlah: daftar.length,
    daftar: daftar,
  };
}

function hitungPembelianBulan(bulan) {
  const daftar = getDaftarPembelian(bulan);
  return {
    total: daftar.reduce(function (n, p) {
      return n + Number(p.total || 0);
    }, 0),
    jumlah: daftar.length,
  };
}

function hitungBiayaBulan(bulan) {
  const peta = {};
  let pendapatanLain = 0;
  let biayaLain = 0;
  getDaftarBiaya(bulan).forEach(function (e) {
    if (e.kelompok === 'lain') {
      if (e.jenis === 'pendapatan') pendapatanLain += Number(e.nominal);
      else biayaLain += Number(e.nominal);
      return;
    }
    if (!peta[e.kategoriId])
      peta[e.kategoriId] = { kategoriId: e.kategoriId, nama: e.kategoriNama, total: 0 };
    peta[e.kategoriId].total += Number(e.nominal);
  });
  const rincian = Object.keys(peta)
    .sort()
    .map(function (k) {
      return peta[k];
    });
  const operasional = rincian.reduce(function (n, r) {
    return n + r.total;
  }, 0);
  return {
    operasional: operasional,
    rincian: rincian,
    pendapatanLain: pendapatanLain,
    biayaLain: biayaLain,
  };
}

function getPersediaanAwalBulan(bulan) {
  const sebelumnya = getClosingBulan(bulanSebelumnya(bulan));
  if (sebelumnya && sebelumnya.status === 'Terkunci')
    return { nilai: sebelumnya.persediaanAkhir, sumber: 'bulan-lalu' };
  const adaSebelumnya = dataApp.monthlyClosings.some(function (c) {
    return c.status === 'Terkunci' && c.id < bulan;
  });
  return { nilai: null, sumber: adaSebelumnya ? 'celah' : 'belum-ada' };
}

function hitungLabaRugi(bulan, opsi) {
  const pilihan = opsi || {};
  const closing = getClosingBulan(bulan);
  if (closing && closing.status === 'Terkunci')
    return Object.assign({}, closing, { siap: true, terkunci: true, sementara: false });
  const awal = getPersediaanAwalBulan(bulan);
  let persediaanAwal = awal.nilai;
  if (
    persediaanAwal === null &&
    awal.sumber === 'belum-ada' &&
    pilihan.persediaanAwal !== undefined &&
    pilihan.persediaanAwal !== null &&
    pilihan.persediaanAwal !== ''
  ) {
    persediaanAwal = Number(pilihan.persediaanAwal);
  }
  const penjualan = hitungPenjualanBulan(bulan).total;
  const pembelian = hitungPembelianBulan(bulan).total;
  const biaya = hitungBiayaBulan(bulan);
  const akhirTerisi =
    pilihan.persediaanAkhir !== undefined &&
    pilihan.persediaanAkhir !== null &&
    pilihan.persediaanAkhir !== '';
  const persediaanAkhir = akhirTerisi ? Number(pilihan.persediaanAkhir) : null;
  const hasil = {
    bulan: bulan,
    siap: persediaanAwal !== null && isFinite(persediaanAwal),
    terkunci: false,
    sementara: true,
    sumberAwal: awal.sumber,
    penjualan: penjualan,
    persediaanAwal: persediaanAwal,
    pembelian: pembelian,
    persediaanAkhir: persediaanAkhir,
    rincianBiaya: biaya.rincian,
    biayaOperasional: biaya.operasional,
    pendapatanLain: biaya.pendapatanLain,
    biayaLain: biaya.biayaLain,
    labaLain: bulatkanSen(biaya.pendapatanLain - biaya.biayaLain),
    barangTersedia: null,
    hpp: null,
    labaKotor: null,
    labaUsaha: null,
    labaBersih: null,
    biayaRekap: null,
  };
  if (!hasil.siap) return hasil;
  hasil.barangTersedia = bulatkanSen(persediaanAwal + pembelian);
  if (persediaanAkhir === null || !isFinite(persediaanAkhir)) return hasil;
  hasil.hpp = bulatkanSen(hasil.barangTersedia - persediaanAkhir);
  hasil.labaKotor = bulatkanSen(penjualan - hasil.hpp);
  hasil.labaUsaha = bulatkanSen(hasil.labaKotor - biaya.operasional);
  hasil.labaBersih = bulatkanSen(hasil.labaUsaha + hasil.labaLain);
  hasil.biayaRekap = bulatkanSen(biaya.operasional - hasil.labaLain);
  hasil.sementara = false;
  return hasil;
}

export { getPersediaanAwalBulan, hitungBiayaBulan, hitungLabaRugi, hitungPembelianBulan };
