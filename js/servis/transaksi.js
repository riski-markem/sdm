import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord, refData } from '../data/penyimpanan.js';
import {
  ambilNomorUrut,
  hapusRecord,
  jalankanTransaksiStok,
  simpanRecord,
} from '../data/transaksi.js';
import { parseTanggalIso } from '../dokumen/format.js';
import { formatPesanKekurangan, periksaKecukupanStok } from '../produksi/perhitungan.js';
import { cetakLaporanServis } from './cetak.js';
import {
  buatItemPartServis,
  formatNomorLks,
  susunPerubahanStokServis,
  validasiKelengkapanFinal,
  validasiLaporanServis,
} from './validasi.js';

const laporanServisSedangDiterbitkan = new Set();
async function simpanLaporanServis(data) {
  const pesan = validasiLaporanServis(data);
  if (pesan) return { ok: false, pesan: pesan };

  const lama = data.id ? cariRecord('serviceReports', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  if (lama && lama.status === 'Final') {
    return { ok: false, pesan: 'Laporan servis yang sudah diterbitkan tidak dapat diubah' };
  }

  const customer = cariRecord('customers', data.customerId);
  const alamat = String(data.alamat === undefined ? '' : data.alamat).trim();
  const mengetahui =
    data.mengetahui === undefined
      ? idPenandatanganAman(lama && lama.mengetahui, true)
      : idPenandatanganAman(data.mengetahui, true);

  const record = {
    id: lama ? lama.id : undefined,
    noLaporan: '',
    tanggal: data.tanggal,
    jamMulai: String(data.jamMulai || '').trim(),
    jamSelesai: String(data.jamSelesai || '').trim(),
    customerId: customer.id,
    klien: customer.nama,
    alamat: alamat || customer.alamat || '',
    lokasi: String(data.lokasi || '').trim(),
    picPelanggan: String(
      data.picPelanggan === undefined ? customer.pic || '' : data.picPelanggan
    ).trim(),
    teknisi: String(data.teknisi).trim(),
    jenisKunjungan: data.jenisKunjungan,
    unitMesin: String(data.unitMesin || '').trim(),
    serialUnit: String(data.serialUnit || '').trim(),
    keluhan: String(data.keluhan || '').trim(),
    temuan: String(data.temuan || '').trim(),
    tindakan: String(data.tindakan || '').trim(),
    partDipakai: (data.partDipakai || []).map(function (item) {
      return buatItemPartServis(item.itemId, item.qty);
    }),
    statusAkhir: data.statusAkhir || '',
    rekomendasi: String(data.rekomendasi || '').trim(),
    tanggalTindakLanjut: String(data.tanggalTindakLanjut || '').trim(),
    tindakLanjutSelesai: false,
    mengetahui: mengetahui,
    status: 'Draft',
  };

  try {
    const tersimpan = await simpanRecord('serviceReports', record);
    return { ok: true, pesan: 'Draft laporan servis tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan laporan servis: ' + err.message };
  }
}

async function hapusLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  if (lap.status !== 'Draft')
    return { ok: false, pesan: 'Hanya laporan servis berstatus Draft yang dapat dihapus' };
  try {
    await hapusRecord('serviceReports', id);
    return { ok: true, pesan: 'Draft laporan servis dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus laporan servis: ' + err.message };
  }
}

async function terbitkanLaporanServis(id) {
  if (laporanServisSedangDiterbitkan.has(id)) {
    return { ok: false, pesan: 'Laporan servis sedang diproses', kekurangan: [] };
  }
  laporanServisSedangDiterbitkan.add(id);
  try {
    return await prosesTerbitLaporanServis(id);
  } finally {
    laporanServisSedangDiterbitkan.delete(id);
  }
}

async function prosesTerbitLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan', kekurangan: [] };

  const statusServer = await refData('serviceReports/' + id + '/status').once('value');
  if (statusServer.val() !== 'Draft') {
    return { ok: false, pesan: 'Laporan servis ini sudah diterbitkan', kekurangan: [] };
  }

  const pesan = validasiLaporanServis(lap) || validasiKelengkapanFinal(lap);
  if (pesan) return { ok: false, pesan: pesan, kekurangan: [] };

  const perubahan = susunPerubahanStokServis(lap.partDipakai);
  const kurang = periksaKecukupanStok(perubahan);
  if (kurang.length) {
    return {
      ok: false,
      pesan:
        'Laporan servis tidak dapat diterbitkan, stok sparepart tidak mencukupi:\n' +
        formatPesanKekurangan(kurang),
      kekurangan: kurang,
    };
  }

  const tahun = parseTanggalIso(lap.tanggal).getFullYear();
  const urut = await ambilNomorUrut('lks', tahun);
  const final = Object.assign({}, lap, {
    noLaporan: formatNomorLks(urut, lap.tanggal),
    status: 'Final',
    diterbitkanPada: new Date().toISOString(),
  });

  if (Object.keys(perubahan).length) {
    const tulisan = {};
    tulisan['serviceReports/' + id] = final;
    const hasil = await jalankanTransaksiStok(perubahan, tulisan);
    if (!hasil.ok) {
      return {
        ok: false,
        pesan: hasil.kekurangan.length
          ? 'Laporan servis tidak dapat diterbitkan, stok sparepart tidak mencukupi:\n' +
            formatPesanKekurangan(hasil.kekurangan)
          : 'Laporan servis gagal diterbitkan: ' +
            (hasil.error || 'kesalahan tidak diketahui'),
        kekurangan: hasil.kekurangan,
      };
    }
  } else {
    try {
      await simpanRecord('serviceReports', final);
    } catch (err) {
      return {
        ok: false,
        pesan: 'Laporan servis gagal diterbitkan: ' + err.message,
        kekurangan: [],
      };
    }
  }

  cetakLaporanServis(id);
  return { ok: true, pesan: 'Laporan servis diterbitkan', kekurangan: [], data: final };
}

async function tandaiTindakLanjutSelesai(id, selesai) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  if (lap.status !== 'Final')
    return {
      ok: false,
      pesan: 'Hanya laporan servis yang sudah diterbitkan yang dapat ditandai',
    };
  const nilai = selesai !== false;
  try {
    await refData('serviceReports/' + id).update({ tindakLanjutSelesai: nilai });
    lap.tindakLanjutSelesai = nilai;
    return {
      ok: true,
      pesan: nilai ? 'Tindak lanjut ditandai selesai' : 'Tanda selesai dibatalkan',
    };
  } catch (err) {
    return { ok: false, pesan: 'Gagal memperbarui tindak lanjut: ' + err.message };
  }
}

export {
  hapusLaporanServis,
  simpanLaporanServis,
  tandaiTindakLanjutSelesai,
  terbitkanLaporanServis,
};
