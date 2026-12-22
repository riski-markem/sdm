import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { formatNomorUrut, hapusRecord, simpanRecord } from '../data/transaksi.js';
import { bulanRomawi, parseTanggalIso } from './format.js';
import {
  periksaKecukupanStok,
  tambahPerubahan,
  tanggalHariIni,
} from '../produksi/perhitungan.js';

const STATUS_SJ = ['Draft', 'Final'];

function formatNomorSj(urut, tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  return (
    formatNomorUrut(urut, 3) +
    '/SJ-CV/' +
    bulanRomawi(tanggal.getMonth() + 1) +
    '/' +
    tanggal.getFullYear()
  );
}

function buatItemSuratJalan(itemId, qty, sn) {
  const master = cariRecord('masterItems', itemId);
  if (!master) return null;
  return {
    itemId: master.id,
    kode: master.kode,
    nama: master.seri ? master.nama + ' ' + master.seri : master.nama,
    satuan: master.satuan,
    qty: Number(qty),
    sn: (sn || '').trim(),
  };
}

function susunPerubahanStokSuratJalan(items) {
  const perubahan = {};
  items.forEach(function (item) {
    tambahPerubahan(perubahan, item.itemId, -Number(item.qty));
  });
  return perubahan;
}

function periksaStokSuratJalan(items) {
  return periksaKecukupanStok(susunPerubahanStokSuratJalan(items));
}

function validasiSuratJalan(data) {
  if (!data.klien || !String(data.klien).trim()) return 'Nama penerima/klien wajib diisi';
  if (!data.tanggal) return 'Tanggal wajib diisi';
  if (!Array.isArray(data.items) || !data.items.length)
    return 'Minimal satu barang harus ditambahkan';
  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    const baris = 'Baris ' + (i + 1) + ': ';
    if (!cariRecord('masterItems', item.itemId))
      return baris + 'barang tidak ditemukan di master';
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0)
      return baris + 'jumlah harus bilangan bulat lebih dari 0';
  }
  if (data.refSph) {
    const sph = dataApp.quotations.find(function (q) {
      return q.noSph === data.refSph;
    });
    if (!sph) return 'Nomor penawaran ' + data.refSph + ' tidak ditemukan';
    if (sph.status !== 'Disetujui')
      return 'Penawaran ' + data.refSph + ' belum berstatus Disetujui';
  }
  return '';
}

function buatDraftDariPenawaran(noSph) {
  const sph = dataApp.quotations.find(function (q) {
    return q.noSph === noSph;
  });
  if (!sph) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  if (sph.status !== 'Disetujui')
    return { ok: false, pesan: 'Hanya penawaran berstatus Disetujui yang dapat ditarik' };
  return {
    ok: true,
    pesan: '',
    data: {
      tanggal: tanggalHariIni(),
      refSph: sph.noSph,
      klien: sph.klien,
      alamat: sph.alamat || '',
      kurirTeknisi: '',
      penandatangan: idPenandatanganAman(sph.penandatangan),
      items: sph.items.map(function (item) {
        return (
          buatItemSuratJalan(item.itemId, item.qty, '') || {
            itemId: item.itemId,
            kode: item.kode,
            nama: item.nama,
            satuan: item.satuan,
            qty: item.qty,
            sn: '',
          }
        );
      }),
    },
  };
}

async function simpanSuratJalan(data) {
  const pesan = validasiSuratJalan(data);
  if (pesan) return { ok: false, pesan: pesan };

  const lama = data.id ? cariRecord('deliveryOrders', data.id) : null;
  if (lama && lama.status === 'Final') {
    return { ok: false, pesan: 'Surat Jalan yang sudah diterbitkan tidak dapat diubah' };
  }

  const record = {
    id: lama ? lama.id : undefined,
    noSj: '',
    tanggal: data.tanggal,
    refSph: data.refSph || '',
    klien: String(data.klien).trim(),
    alamat: (data.alamat || '').trim(),
    kurirTeknisi: (data.kurirTeknisi || '').trim(),
    penandatangan: idPenandatanganAman(data.penandatangan || (lama && lama.penandatangan)),
    items: data.items.map(function (item) {
      return buatItemSuratJalan(item.itemId, item.qty, item.sn);
    }),
    status: 'Draft',
  };

  try {
    const tersimpan = await simpanRecord('deliveryOrders', record);
    return { ok: true, pesan: 'Draft Surat Jalan tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan Surat Jalan: ' + err.message };
  }
}

async function hapusSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return { ok: false, pesan: 'Surat Jalan tidak ditemukan' };
  if (sj.status !== 'Draft')
    return { ok: false, pesan: 'Hanya Surat Jalan berstatus Draft yang dapat dihapus' };
  try {
    await hapusRecord('deliveryOrders', id);
    return { ok: true, pesan: 'Draft Surat Jalan dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus Surat Jalan: ' + err.message };
  }
}

export {
  buatDraftDariPenawaran,
  formatNomorSj,
  hapusSuratJalan,
  periksaStokSuratJalan,
  simpanSuratJalan,
  susunPerubahanStokSuratJalan,
  validasiSuratJalan,
};
