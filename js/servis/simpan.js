import { bukaModalBagikan } from '../bagikan/dialog.js';
import { cariRecord } from '../data/penyimpanan.js';
import { kumpulkanItemForm } from '../dokumen/ringkasan.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  konfirmasi,
  laporkanGagal,
  modalState,
  tampilkanDialog,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { simpanLaporanServis, terbitkanLaporanServis } from './transaksi.js';

async function simpanFormLaporanServis(form) {
  const f = form.elements;
  const hasil = await simpanLaporanServis({
    id: modalState.id || undefined,
    customerId: f.customerId.value,
    tanggal: f.tanggal.value,
    jamMulai: f.jamMulai.value,
    jamSelesai: f.jamSelesai.value,
    alamat: f.alamat.value,
    lokasi: f.lokasi.value,
    picPelanggan: f.picPelanggan.value,
    teknisi: f.teknisi.value,
    jenisKunjungan: f.jenisKunjungan.value,
    unitMesin: f.unitMesin.value,
    serialUnit: f.serialUnit.value,
    keluhan: f.keluhan.value,
    temuan: f.temuan.value,
    tindakan: f.tindakan.value,
    partDipakai: kumpulkanItemForm(),
    statusAkhir: f.statusAkhir.value,
    rekomendasi: f.rekomendasi.value,
    tanggalTindakLanjut: f.tanggalTindakLanjut.value,
    mengetahui: f.penandatangan.value,
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  uiState.petugas = f.teknisi.value.trim() || uiState.petugas;
  tutupModal();
  tampilkanToast('Draft laporan servis tersimpan', 'ok');
  segarkanTab();
}

async function aksiTerbitLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return;
  const jumlahPart = (lap.partDipakai || []).length;
  const lanjut = await konfirmasi(
    'Terbitkan Laporan Servis',
    (jumlahPart
      ? 'Stok ' + jumlahPart + ' jenis sparepart akan dipotong permanen dan '
      : '') + 'laporan tidak dapat diubah lagi. Lanjutkan?',
    'Terbitkan & Cetak'
  );
  if (!lanjut) return;
  const hasil = await terbitkanLaporanServis(id);
  if (!hasil.ok) {
    await tampilkanDialog('Laporan servis tidak diterbitkan', hasil.pesan);
    return;
  }
  tampilkanToast('Laporan servis ' + hasil.data.noLaporan + ' diterbitkan', 'ok');
  segarkanTab();
  bukaModalBagikan('lks', id);
}

export { aksiTerbitLaporanServis, simpanFormLaporanServis };
