import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { hapusRecord, jalankanTransaksiStok } from '../data/transaksi.js';
import { bulatkan3, formatPesanKekurangan } from '../produksi/perhitungan.js';

async function ubahStokManual(itemId, delta) {
  const item = cariRecord('masterItems', itemId);
  if (!item) return { ok: false, pesan: 'Barang tidak ditemukan', kekurangan: [] };
  const angka = Number(delta);
  if (!isFinite(angka) || angka === 0) {
    return { ok: false, pesan: 'Jumlah perubahan stok tidak valid', kekurangan: [] };
  }
  const perubahan = {};
  perubahan[itemId] = bulatkan3(angka);
  const hasil = await jalankanTransaksiStok(perubahan, {});
  if (!hasil.ok) {
    return {
      ok: false,
      pesan: hasil.kekurangan.length
        ? 'Stok tidak boleh minus:\n' + formatPesanKekurangan(hasil.kekurangan)
        : 'Gagal mengubah stok: ' + (hasil.error || 'kesalahan tidak diketahui'),
      kekurangan: hasil.kekurangan,
    };
  }
  return { ok: true, pesan: 'Stok diperbarui', kekurangan: [] };
}

async function setStokAwalItem(itemId, jumlah) {
  const item = cariRecord('masterItems', itemId);
  if (!item) return { ok: false, pesan: 'Barang tidak ditemukan', kekurangan: [] };
  const target = Number(jumlah);
  if (!isFinite(target) || target < 0) {
    return { ok: false, pesan: 'Stok tidak boleh minus', kekurangan: [] };
  }
  const selisih = bulatkan3(target - Number(item.stok || 0));
  if (selisih === 0) return { ok: true, pesan: 'Stok tidak berubah', kekurangan: [] };
  return ubahStokManual(itemId, selisih);
}

function getAlasanBarangTidakBisaDihapus(itemId) {
  const dalamResep = dataApp.bomRecipes.some(function (r) {
    if (
      r.produkJadiId === itemId ||
      r.bulkId === itemId ||
      r.botolId === itemId ||
      r.stickerId === itemId
    )
      return true;
    return (r.komponen || []).some(function (k) {
      return k.itemId === itemId;
    });
  });
  if (dalamResep) return 'Barang dipakai di resep produksi';
  const adaItem = function (daftar) {
    return (daftar || []).some(function (i) {
      return i.itemId === itemId;
    });
  };
  if (
    dataApp.deliveryOrders.some(function (sj) {
      return sj.status === 'Draft' && adaItem(sj.items);
    })
  ) {
    return 'Barang dipakai di Surat Jalan berstatus Draft';
  }
  if (
    dataApp.quotations.some(function (q) {
      return (q.status === 'Draft' || q.status === 'Terkirim') && adaItem(q.items);
    })
  ) {
    return 'Barang dipakai di Penawaran berstatus Draft atau Terkirim';
  }
  if (
    dataApp.serviceReports.some(function (lap) {
      return lap.status === 'Draft' && adaItem(lap.partDipakai);
    })
  ) {
    return 'Barang dipakai di Laporan Servis berstatus Draft';
  }
  if (
    (dataApp.invoices || []).some(function (inv) {
      return inv.status === 'Draft' && adaItem(inv.items);
    })
  ) {
    return 'Barang dipakai di Invoice berstatus Draft';
  }
  return '';
}

async function hapusBarang(itemId) {
  const item = cariRecord('masterItems', itemId);
  if (!item) return { ok: false, pesan: 'Barang tidak ditemukan' };
  const alasan = getAlasanBarangTidakBisaDihapus(itemId);
  if (alasan) return { ok: false, pesan: alasan };
  try {
    await hapusRecord('masterItems', itemId);
    return { ok: true, pesan: 'Barang dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus barang: ' + err.message };
  }
}

function getStokMenipis() {
  return dataApp.masterItems.filter(function (item) {
    return Number(item.minStok || 0) > 0 && Number(item.stok || 0) <= Number(item.minStok);
  });
}

export {
  getAlasanBarangTidakBisaDihapus,
  getStokMenipis,
  hapusBarang,
  setStokAwalItem,
  ubahStokManual,
};
