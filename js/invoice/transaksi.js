import { cariRecord, dataApp, objekKeArray, refData } from '../data/penyimpanan.js';
import { ambilNomorUrut } from '../data/transaksi.js';
import { parseTanggalIso } from '../dokumen/format.js';
import {
  daftarInvoiceLokal,
  formatNomorInvoice,
  hitungDiskonCepat,
  tanggalInvoiceValid,
} from './aturan.js';
import { siapkanRecordInvoice } from './validasi.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

const invoiceSedangDiterbitkan = new Set();
async function transaksiInvoice(ubah) {
  const ref = refData('invoices');
  let pesan = '';
  let record = null;
  await ref.once('value');
  const hasil = await ref.transaction(
    function (current) {
      const daftar = Object.assign({}, current || {});
      const perubahan = ubah(daftar);
      pesan = perubahan.pesan;
      record = perubahan.data || null;
      if (!perubahan.ok) return undefined;
      return daftar;
    },
    undefined,
    false
  );
  if (!hasil.committed) return { ok: false, pesan: pesan || 'Perubahan Invoice gagal' };
  dataApp.invoices = objekKeArray(hasil.snapshot.val());
  return { ok: true, pesan: pesan, data: record };
}

async function simpanInvoice(data) {
  const lama = data.id ? cariRecord('invoices', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Invoice tidak ditemukan' };
  if (lama && lama.status !== 'Draft')
    return { ok: false, pesan: 'Invoice Final tidak dapat diubah' };
  const siap = siapkanRecordInvoice(data, lama);
  if (!siap.ok) return siap;
  const inv = siap.data;
  try {
    return await transaksiInvoice(function (daftar) {
      if (lama && (!daftar[inv.id] || daftar[inv.id].status !== 'Draft'))
        return { ok: false, pesan: 'Invoice bukan Draft lagi' };
      if (
        inv.suratJalanId &&
        Object.values(daftar).some(function (r) {
          return r.id !== inv.id && r.suratJalanId === inv.suratJalanId;
        })
      )
        return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
      if (
        inv.refDpId &&
        Object.values(daftar).some(function (r) {
          return r.id !== inv.id && r.refDpId === inv.refDpId;
        })
      )
        return {
          ok: false,
          pesan: 'Invoice DP ini sudah dipakai pada Invoice pelunasan lain',
        };
      daftar[inv.id] = inv;
      return { ok: true, pesan: 'Draft Invoice tersimpan', data: inv };
    });
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan Invoice: ' + err.message };
  }
}

async function hapusInvoice(id) {
  try {
    return await transaksiInvoice(function (daftar) {
      if (!daftar[id] || daftar[id].status !== 'Draft')
        return { ok: false, pesan: 'Hanya Invoice Draft yang dapat dihapus' };
      delete daftar[id];
      return { ok: true, pesan: 'Draft Invoice dihapus' };
    });
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus Invoice: ' + err.message };
  }
}

function sidikInvoice(nilai) {
  if (Array.isArray(nilai)) return '[' + nilai.map(sidikInvoice).join(',') + ']';
  if (nilai && typeof nilai === 'object')
    return (
      '{' +
      Object.keys(nilai)
        .sort()
        .map(function (kunci) {
          return JSON.stringify(kunci) + ':' + sidikInvoice(nilai[kunci]);
        })
        .join(',') +
      '}'
    );
  return JSON.stringify(nilai);
}

async function terbitkanInvoice(id) {
  if (invoiceSedangDiterbitkan.has(id))
    return { ok: false, pesan: 'Invoice sedang diproses' };
  invoiceSedangDiterbitkan.add(id);
  try {
    const snap = await refData('invoices/' + id).once('value');
    const inv = snap.val();
    if (!inv || inv.status !== 'Draft')
      return { ok: false, pesan: 'Hanya Invoice Draft yang dapat diterbitkan' };
    const siap = siapkanRecordInvoice(inv, inv);
    if (!siap.ok) return siap;
    const tahun = parseTanggalIso(inv.tanggal).getFullYear();
    const urut = await ambilNomorUrut('inv', tahun);
    const final = Object.assign({}, inv, {
      noInvoice: formatNomorInvoice(urut, inv.tanggal),
      status: 'Final',
      diterbitkanPada: new Date().toISOString(),
    });
    return await transaksiInvoice(function (daftar) {
      if (!daftar[id] || daftar[id].status !== 'Draft')
        return { ok: false, pesan: 'Invoice sudah diterbitkan atau dihapus' };
      if (sidikInvoice(daftar[id]) !== sidikInvoice(inv))
        return { ok: false, pesan: 'Draft berubah. Muat ulang sebelum menerbitkan' };
      if (
        final.suratJalanId &&
        Object.values(daftar).some(function (r) {
          return r.id !== id && r.suratJalanId === final.suratJalanId;
        })
      )
        return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
      if (
        final.refDpId &&
        Object.values(daftar).some(function (r) {
          return r.id !== id && r.refDpId === final.refDpId;
        })
      )
        return {
          ok: false,
          pesan: 'Invoice DP ini sudah dipakai pada Invoice pelunasan lain',
        };
      daftar[id] = final;
      return { ok: true, pesan: 'Invoice diterbitkan', data: final };
    });
  } catch (err) {
    return { ok: false, pesan: 'Gagal menerbitkan Invoice: ' + err.message };
  } finally {
    invoiceSedangDiterbitkan.delete(id);
  }
}

async function tandaiInvoiceLunas(id, tanggalBayar) {
  const tanggal = tanggalBayar || tanggalHariIni();
  if (!tanggalInvoiceValid(tanggal) || tanggal > tanggalHariIni())
    return { ok: false, pesan: 'Tanggal pembayaran tidak valid' };
  try {
    return await transaksiInvoice(function (daftar) {
      const inv = daftar[id];
      if (!inv || inv.status !== 'Final')
        return { ok: false, pesan: 'Invoice Final tidak ditemukan' };
      if (inv.statusPembayaran === 'Lunas')
        return { ok: false, pesan: 'Invoice sudah lunas' };
      if (tanggal < inv.tanggal)
        return { ok: false, pesan: 'Tanggal pembayaran tidak boleh sebelum tanggal Invoice' };
      daftar[id] = Object.assign({}, inv, {
        statusPembayaran: 'Lunas',
        tanggalBayar: tanggal,
        diskonDiberikan: hitungDiskonCepat(inv, tanggal),
      });
      return { ok: true, pesan: 'Invoice ditandai lunas', data: daftar[id] };
    });
  } catch (err) {
    return { ok: false, pesan: 'Gagal memperbarui pembayaran: ' + err.message };
  }
}

function isInvoiceJatuhTempo(inv, hariIni) {
  return (
    inv.status === 'Final' &&
    inv.statusPembayaran !== 'Lunas' &&
    !!inv.jatuhTempo &&
    inv.jatuhTempo < (hariIni || tanggalHariIni())
  );
}

function getDaftarInvoice(filter) {
  const f = filter || {};
  const kata = String(f.cari || '').toLowerCase();
  return daftarInvoiceLokal()
    .filter(function (inv) {
      if (f.status && inv.status !== f.status) return false;
      if (f.pembayaran && (inv.status !== 'Final' || inv.statusPembayaran !== f.pembayaran))
        return false;
      if (f.jatuhTempo && !isInvoiceJatuhTempo(inv)) return false;
      return [inv.noInvoice, inv.klien, inv.refSj, inv.refSph]
        .join(' ')
        .toLowerCase()
        .includes(kata);
    })
    .sort(function (a, b) {
      return b.tanggal.localeCompare(a.tanggal) || b.id.localeCompare(a.id);
    });
}

export {
  getDaftarInvoice,
  hapusInvoice,
  isInvoiceJatuhTempo,
  simpanInvoice,
  tandaiInvoiceLunas,
  terbitkanInvoice,
};
