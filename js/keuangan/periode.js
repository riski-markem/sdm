import { cariRecord } from '../data/penyimpanan.js';
import { NAMA_BULAN, dateKeIso, parseTanggalIso } from '../dokumen/format.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

const PENYETUJU_KEUANGAN = ['yudi', 'andi'];
const MIN_ALASAN_KEUANGAN = 10;
const keuanganSedangDiproses = new Set();

function bulanDariTanggal(iso) {
  return String(iso || '').slice(0, 7);
}

function bulanValid(bulan) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(bulan || ''));
}

function bulanSekarang() {
  return tanggalHariIni().slice(0, 7);
}

function bulanSebelumnya(bulan) {
  const bagian = bulan.split('-').map(Number);
  return bagian[1] === 1
    ? bagian[0] - 1 + '-12'
    : bagian[0] + '-' + String(bagian[1] - 1).padStart(2, '0');
}

function labelBulan(bulan) {
  const bagian = bulan.split('-').map(Number);
  return NAMA_BULAN[bagian[1] - 1] + ' ' + bagian[0];
}

function tanggalKeuanganValid(iso) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && dateKeIso(parseTanggalIso(iso)) === iso
  );
}

function bulatkanSen(angka) {
  return Math.round(Number(angka) * 100) / 100;
}

function adalahPenyetuju(id) {
  return PENYETUJU_KEUANGAN.includes(String(id || ''));
}

async function jalankanDenganKunci(kunci, kerja) {
  if (keuanganSedangDiproses.has(kunci))
    return { ok: false, pesan: 'Proses sedang berjalan, tunggu sebentar' };
  keuanganSedangDiproses.add(kunci);
  try {
    return await kerja();
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan: ' + err.message };
  } finally {
    keuanganSedangDiproses.delete(kunci);
  }
}

function getClosingBulan(bulan) {
  return cariRecord('monthlyClosings', bulan);
}

function isBulanTerkunci(bulan) {
  const closing = getClosingBulan(bulan);
  return !!closing && closing.status === 'Terkunci';
}

function periksaTanggalTransaksi(tanggal, namaTanggal) {
  if (!tanggalKeuanganValid(tanggal)) return namaTanggal + ' tidak valid';
  if (tanggal > tanggalHariIni()) return namaTanggal + ' tidak boleh melewati hari ini';
  if (isBulanTerkunci(bulanDariTanggal(tanggal)))
    return 'Bulan ' + labelBulan(bulanDariTanggal(tanggal)) + ' sudah ditutup';
  return '';
}

export {
  MIN_ALASAN_KEUANGAN,
  adalahPenyetuju,
  bulanDariTanggal,
  bulanSebelumnya,
  bulanSekarang,
  bulanValid,
  bulatkanSen,
  getClosingBulan,
  isBulanTerkunci,
  jalankanDenganKunci,
  labelBulan,
  periksaTanggalTransaksi,
};
