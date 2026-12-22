import { MASA_BERLAKU_HARI } from '../data/barang.js';
import { formatNomorUrut } from '../data/transaksi.js';

const STATUS_SPH = ['Draft', 'Terkirim', 'Disetujui', 'Ditolak'];
const AREA_CETAK_ID = 'area-cetak';

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_ROMAWI = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

function escapeHtml(nilai) {
  return String(nilai === null || nilai === undefined ? '' : nilai)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRupiah(angka) {
  const nilai = Math.round((Number(angka) || 0) * 100) / 100;
  return (
    'Rp ' +
    nilai.toLocaleString('id-ID', {
      minimumFractionDigits: Number.isInteger(nilai) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

function parseTanggalIso(iso) {
  const bagian = String(iso).split('-').map(Number);
  return new Date(bagian[0], bagian[1] - 1, bagian[2]);
}

function dateKeIso(tanggal) {
  const bulan = String(tanggal.getMonth() + 1).padStart(2, '0');
  const hari = String(tanggal.getDate()).padStart(2, '0');
  return tanggal.getFullYear() + '-' + bulan + '-' + hari;
}

function formatTanggalIndonesia(iso) {
  if (!iso) return '';
  const t = parseTanggalIso(iso);
  return t.getDate() + ' ' + NAMA_BULAN[t.getMonth()] + ' ' + t.getFullYear();
}

function hitungTanggalBerlaku(tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  tanggal.setDate(tanggal.getDate() + MASA_BERLAKU_HARI);
  return dateKeIso(tanggal);
}

function bulanRomawi(nomorBulan) {
  return BULAN_ROMAWI[nomorBulan - 1];
}

function formatNomorSph(urut, tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  return (
    formatNomorUrut(urut, 3) +
    '/SPH-CV/' +
    bulanRomawi(tanggal.getMonth() + 1) +
    '/' +
    tanggal.getFullYear()
  );
}

export {
  AREA_CETAK_ID,
  NAMA_BULAN,
  STATUS_SPH,
  bulanRomawi,
  dateKeIso,
  escapeHtml,
  formatNomorSph,
  formatRupiah,
  formatTanggalIndonesia,
  hitungTanggalBerlaku,
  parseTanggalIso,
};
