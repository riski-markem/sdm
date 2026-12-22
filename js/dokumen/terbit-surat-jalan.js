import { cariRecord, dataApp, refData } from '../data/penyimpanan.js';
import { ambilNomorUrut, jalankanTransaksiStok } from '../data/transaksi.js';
import { cetakSuratJalan } from './cetak-surat-jalan.js';
import { parseTanggalIso } from './format.js';
import {
  formatNomorSj,
  susunPerubahanStokSuratJalan,
  validasiSuratJalan,
} from './surat-jalan.js';
import { formatPesanKekurangan, periksaKecukupanStok } from '../produksi/perhitungan.js';

const suratJalanSedangDiterbitkan = new Set();
async function terbitkanSuratJalan(id) {
  if (suratJalanSedangDiterbitkan.has(id)) {
    return { ok: false, pesan: 'Surat Jalan sedang diproses', kekurangan: [] };
  }
  suratJalanSedangDiterbitkan.add(id);
  try {
    return await prosesTerbitSuratJalan(id);
  } finally {
    suratJalanSedangDiterbitkan.delete(id);
  }
}

async function prosesTerbitSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return { ok: false, pesan: 'Surat Jalan tidak ditemukan', kekurangan: [] };

  const statusServer = await refData('deliveryOrders/' + id + '/status').once('value');
  if (statusServer.val() !== 'Draft') {
    return { ok: false, pesan: 'Surat Jalan ini sudah diterbitkan', kekurangan: [] };
  }

  const pesan = validasiSuratJalan(sj);
  if (pesan) return { ok: false, pesan: pesan, kekurangan: [] };

  const perubahan = susunPerubahanStokSuratJalan(sj.items);
  const kurang = periksaKecukupanStok(perubahan);
  if (kurang.length) {
    return {
      ok: false,
      pesan:
        'Surat Jalan tidak dapat diterbitkan, stok tidak mencukupi:\n' +
        formatPesanKekurangan(kurang),
      kekurangan: kurang,
    };
  }

  const tahun = parseTanggalIso(sj.tanggal).getFullYear();
  const urut = await ambilNomorUrut('sj', tahun);
  const final = Object.assign({}, sj, {
    noSj: formatNomorSj(urut, sj.tanggal),
    status: 'Final',
    diterbitkanPada: new Date().toISOString(),
  });

  const tulisan = {};
  tulisan['deliveryOrders/' + id] = final;
  const hasil = await jalankanTransaksiStok(perubahan, tulisan);
  if (!hasil.ok) {
    return {
      ok: false,
      pesan: hasil.kekurangan.length
        ? 'Surat Jalan tidak dapat diterbitkan, stok tidak mencukupi:\n' +
          formatPesanKekurangan(hasil.kekurangan)
        : 'Surat Jalan gagal diterbitkan: ' + (hasil.error || 'kesalahan tidak diketahui'),
      kekurangan: hasil.kekurangan,
    };
  }

  cetakSuratJalan(id);
  return { ok: true, pesan: 'Surat Jalan diterbitkan', kekurangan: [], data: final };
}

function getDaftarSuratJalan(filter) {
  const opsi = filter || {};
  const kata = (opsi.cari || '').toLowerCase();
  return dataApp.deliveryOrders
    .filter(function (sj) {
      if (opsi.status && sj.status !== opsi.status) return false;
      if (!kata) return true;
      return (
        (
          (sj.noSj || '') +
          ' ' +
          sj.klien +
          ' ' +
          (sj.refSph || '') +
          ' ' +
          (sj.kurirTeknisi || '')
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

export { getDaftarSuratJalan, terbitkanSuratJalan };
