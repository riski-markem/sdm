import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { ambilNomorUrut, hapusRecord, simpanRecord } from '../data/transaksi.js';
import {
  STATUS_SPH,
  formatNomorSph,
  hitungTanggalBerlaku,
  parseTanggalIso,
} from './format.js';
import {
  TAMPIL_PPN,
  hitungTotalPenawaran,
  penawaranKenaPpn,
  penawaranTampilPpn,
} from './pajak.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function buatItemPenawaran(itemId, qty, harga) {
  const master = cariRecord('masterItems', itemId);
  if (!master) return null;
  const hargaSatuan =
    harga === undefined || harga === null || harga === '' ? master.hargaDefault : harga;
  const jumlah = Number(qty);
  const satuan = Number(hargaSatuan);
  return {
    itemId: master.id,
    kode: master.kode,
    nama: master.seri ? master.nama + ' ' + master.seri : master.nama,
    satuan: master.satuan,
    qty: jumlah,
    harga: satuan,
    total: Math.round(jumlah * satuan),
  };
}

function validasiPenawaran(data) {
  if (!data.klien || !String(data.klien).trim()) return 'Nama klien wajib diisi';
  if (!data.tanggal) return 'Tanggal terbit wajib diisi';
  if (!Array.isArray(data.items) || !data.items.length)
    return 'Minimal satu barang harus ditambahkan';
  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    const baris = 'Baris ' + (i + 1) + ': ';
    if (!cariRecord('masterItems', item.itemId))
      return baris + 'barang tidak ditemukan di master';
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0)
      return baris + 'jumlah harus bilangan bulat lebih dari 0';
    if (!isFinite(Number(item.harga)) || Number(item.harga) < 0)
      return baris + 'harga satuan tidak valid';
  }
  return '';
}

function isPenawaranKedaluwarsa(q) {
  if (q.status !== 'Draft' && q.status !== 'Terkirim') return false;
  return q.berlakuSampai < tanggalHariIni();
}

function getSuratJalanTerkait(noSph) {
  return dataApp.deliveryOrders.filter(function (sj) {
    return sj.refSph === noSph;
  });
}

async function simpanPenawaran(data) {
  const pesan = validasiPenawaran(data);
  if (pesan) return { ok: false, pesan: pesan };

  const lama = data.id ? cariRecord('quotations', data.id) : null;
  if (lama && lama.status === 'Disetujui') {
    return { ok: false, pesan: 'Penawaran yang sudah disetujui tidak dapat diubah' };
  }

  const items = data.items.map(function (item) {
    return buatItemPenawaran(item.itemId, item.qty, item.harga);
  });
  const kenaPpn =
    data.kenaPpn === undefined || data.kenaPpn === null
      ? penawaranKenaPpn(lama)
      : data.kenaPpn !== false;
  const tampilPpn = TAMPIL_PPN.includes(data.tampilPpn)
    ? data.tampilPpn
    : penawaranTampilPpn(lama);
  const total = hitungTotalPenawaran(items, kenaPpn);
  const penandatangan = idPenandatanganAman(
    data.penandatangan || (lama && lama.penandatangan)
  );

  let noSph = lama ? lama.noSph : null;
  if (!noSph) {
    const tahun = parseTanggalIso(data.tanggal).getFullYear();
    const urut = await ambilNomorUrut('sph', tahun);
    noSph = formatNomorSph(urut, data.tanggal);
  }

  const record = {
    id: lama ? lama.id : undefined,
    noSph: noSph,
    tanggal: data.tanggal,
    berlakuSampai: hitungTanggalBerlaku(data.tanggal),
    klien: String(data.klien).trim(),
    pic: (data.pic || '').trim(),
    alamat: (data.alamat || '').trim(),
    items: items,
    kenaPpn: kenaPpn,
    tampilPpn: tampilPpn,
    penandatangan: penandatangan,
    subtotal: total.subtotal,
    ppn11: total.ppn11,
    grandTotal: total.grandTotal,
    status: lama ? lama.status : 'Draft',
  };

  try {
    const tersimpan = await simpanRecord('quotations', record);
    return { ok: true, pesan: 'Penawaran tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan penawaran: ' + err.message };
  }
}

async function ubahStatusPenawaran(id, statusBaru) {
  const q = cariRecord('quotations', id);
  if (!q) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  if (STATUS_SPH.indexOf(statusBaru) < 0) return { ok: false, pesan: 'Status tidak valid' };
  if (
    q.status === 'Disetujui' &&
    statusBaru !== 'Disetujui' &&
    getSuratJalanTerkait(q.noSph).length
  ) {
    return {
      ok: false,
      pesan: 'Penawaran sudah dipakai di Surat Jalan, status tidak dapat diubah',
    };
  }
  try {
    await simpanRecord('quotations', Object.assign({}, q, { status: statusBaru }));
    return { ok: true, pesan: 'Status diperbarui' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal memperbarui status: ' + err.message };
  }
}

async function hapusPenawaran(id) {
  const q = cariRecord('quotations', id);
  if (!q) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  if (q.status !== 'Draft')
    return { ok: false, pesan: 'Hanya penawaran berstatus Draft yang dapat dihapus' };
  if (getSuratJalanTerkait(q.noSph).length) {
    return { ok: false, pesan: 'Penawaran sudah dipakai di Surat Jalan' };
  }
  try {
    await hapusRecord('quotations', id);
    return { ok: true, pesan: 'Penawaran dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus penawaran: ' + err.message };
  }
}

function getDaftarPenawaran(filter) {
  const opsi = filter || {};
  const kata = (opsi.cari || '').toLowerCase();
  return dataApp.quotations
    .filter(function (q) {
      if (opsi.status && q.status !== opsi.status) return false;
      if (!kata) return true;
      return (q.noSph + ' ' + q.klien + ' ' + (q.pic || '')).toLowerCase().indexOf(kata) >= 0;
    })
    .sort(function (a, b) {
      if (a.tanggal === b.tanggal) return a.noSph < b.noSph ? 1 : -1;
      return a.tanggal < b.tanggal ? 1 : -1;
    });
}

function getPenawaranDisetujui() {
  return getDaftarPenawaran({ status: 'Disetujui' });
}

export {
  getDaftarPenawaran,
  getPenawaranDisetujui,
  hapusPenawaran,
  isPenawaranKedaluwarsa,
  simpanPenawaran,
  ubahStatusPenawaran,
};
