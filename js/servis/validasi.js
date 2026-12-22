import { parseIsoUtc } from '../customer/riwayat.js';
import { cariRecord } from '../data/penyimpanan.js';
import { formatNomorUrut } from '../data/transaksi.js';
import { bulanRomawi, parseTanggalIso } from '../dokumen/format.js';
import { periksaKecukupanStok, tambahPerubahan } from '../produksi/perhitungan.js';

const STATUS_LKS = ['Draft', 'Final'];
const JENIS_KUNJUNGAN = ['Perawatan', 'Perbaikan', 'Inspeksi', 'Penanganan Keluhan'];
const STATUS_AKHIR_UNIT = [
  'Berfungsi normal',
  'Berfungsi dengan catatan',
  'Perlu tindak lanjut',
  'Tidak berfungsi',
];
const STATUS_AKHIR_PERLU_TINDAK_LANJUT = ['Perlu tindak lanjut', 'Tidak berfungsi'];
const BATAS_HARI_TINDAK_LANJUT = 7;
const POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

function formatNomorLks(urut, tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  return (
    formatNomorUrut(urut, 3) +
    '/LKS-CV/' +
    bulanRomawi(tanggal.getMonth() + 1) +
    '/' +
    tanggal.getFullYear()
  );
}

function buatItemPartServis(itemId, qty) {
  const master = cariRecord('masterItems', itemId);
  if (!master) return null;
  return {
    itemId: master.id,
    kode: master.kode,
    nama: master.seri ? master.nama + ' ' + master.seri : master.nama,
    satuan: master.satuan,
    qty: Number(qty),
  };
}

function susunPerubahanStokServis(parts) {
  const perubahan = {};
  (parts || []).forEach(function (item) {
    tambahPerubahan(perubahan, item.itemId, -Number(item.qty));
  });
  return perubahan;
}

function periksaStokServis(parts) {
  return periksaKecukupanStok(susunPerubahanStokServis(parts));
}

function validasiLaporanServis(data) {
  if (!data.customerId || !cariRecord('customers', data.customerId))
    return 'Customer wajib dipilih';
  if (!data.tanggal || parseIsoUtc(data.tanggal) === null)
    return 'Tanggal kunjungan tidak valid';
  if (!data.teknisi || !String(data.teknisi).trim()) return 'Nama teknisi wajib diisi';
  if (JENIS_KUNJUNGAN.indexOf(data.jenisKunjungan) < 0)
    return 'Jenis kunjungan wajib dipilih';
  if (data.statusAkhir && STATUS_AKHIR_UNIT.indexOf(data.statusAkhir) < 0)
    return 'Status akhir unit tidak valid';

  const mulai = String(data.jamMulai || '').trim();
  const selesai = String(data.jamSelesai || '').trim();
  if (mulai && !POLA_JAM.test(mulai)) return 'Jam mulai tidak valid';
  if (selesai && !POLA_JAM.test(selesai)) return 'Jam selesai tidak valid';
  if (mulai && selesai && selesai < mulai) return 'Jam selesai tidak boleh sebelum jam mulai';

  const lanjut = String(data.tanggalTindakLanjut || '').trim();
  if (lanjut) {
    if (parseIsoUtc(lanjut) === null) return 'Tanggal tindak lanjut tidak valid';
    if (lanjut < data.tanggal)
      return 'Tanggal tindak lanjut tidak boleh sebelum tanggal kunjungan';
  }

  const parts = data.partDipakai || [];
  if (!Array.isArray(parts)) return 'Daftar sparepart tidak valid';
  const dipakai = {};
  for (let i = 0; i < parts.length; i++) {
    const item = parts[i];
    const baris = 'Sparepart baris ' + (i + 1) + ': ';
    if (!cariRecord('masterItems', item.itemId))
      return baris + 'barang tidak ditemukan di master';
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0)
      return baris + 'jumlah harus bilangan bulat lebih dari 0';
    if (dipakai[item.itemId])
      return baris + 'barang yang sama sudah ada di baris lain, gabungkan jumlahnya';
    dipakai[item.itemId] = true;
  }
  return '';
}

function validasiKelengkapanFinal(lap) {
  if (!String(lap.tindakan || '').trim())
    return 'Tindakan yang dilakukan wajib diisi sebelum diterbitkan';
  if (!lap.statusAkhir) return 'Status akhir unit wajib dipilih sebelum diterbitkan';
  if (
    STATUS_AKHIR_PERLU_TINDAK_LANJUT.indexOf(lap.statusAkhir) >= 0 &&
    !lap.tanggalTindakLanjut &&
    !String(lap.rekomendasi || '').trim()
  ) {
    return 'Isi rekomendasi atau tanggal tindak lanjut karena unit belum normal';
  }
  return '';
}

export {
  BATAS_HARI_TINDAK_LANJUT,
  JENIS_KUNJUNGAN,
  STATUS_AKHIR_PERLU_TINDAK_LANJUT,
  STATUS_AKHIR_UNIT,
  buatItemPartServis,
  formatNomorLks,
  periksaStokServis,
  susunPerubahanStokServis,
  validasiKelengkapanFinal,
  validasiLaporanServis,
};
