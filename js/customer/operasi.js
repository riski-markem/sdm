import {
  INTERVAL_ORDER_DEFAULT,
  OPSI_PANTAU,
  cocokInvoiceCustomer,
  cocokKlien,
  getRiwayatFollowUp,
  normalisasiNama,
  parseIsoUtc,
} from './riwayat.js';
import {
  buatId,
  cariRecord,
  dataApp,
  refData,
  sinkronLokalDariPath,
} from '../data/penyimpanan.js';
import { hapusRecord, simpanRecord } from '../data/transaksi.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function customerPunyaRiwayat(customer) {
  return (
    dataApp.deliveryOrders.some(function (d) {
      return cocokKlien(customer, d);
    }) ||
    dataApp.quotations.some(function (q) {
      return cocokKlien(customer, q);
    }) ||
    dataApp.serviceReports.some(function (r) {
      return cocokKlien(customer, r);
    }) ||
    (dataApp.invoices || []).some(function (inv) {
      return cocokInvoiceCustomer(customer, inv);
    })
  );
}

function bersihkanDigitPajak(nilai) {
  return String(nilai === undefined || nilai === null ? '' : nilai).replace(/[\s.\-]/g, '');
}

function validasiIdentitasPajak(npwp, nitku) {
  if (npwp && !/^\d{16}$/.test(npwp)) return 'NPWP harus 16 digit angka';
  if (nitku && !/^\d{22}$/.test(nitku))
    return 'NITKU harus 22 digit angka (NPWP 16 digit ditambah 6 digit)';
  if (nitku && !npwp) return 'Isi NPWP 16 digit sebelum mengisi NITKU';
  if (nitku && nitku.slice(0, 16) !== npwp)
    return '16 digit pertama NITKU harus sama dengan NPWP';
  return '';
}

async function simpanCustomer(data) {
  const nama = String(data.nama || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!nama) return { ok: false, pesan: 'Nama customer wajib diisi' };

  const mentah =
    data.intervalOrderHari === undefined || data.intervalOrderHari === ''
      ? INTERVAL_ORDER_DEFAULT
      : data.intervalOrderHari;
  const interval = Number(mentah);
  if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
    return {
      ok: false,
      pesan: 'Batas hari tanpa order harus bilangan bulat antara 1 dan 365',
    };
  }

  const pantau = data.pantau || 'cairan';
  if (
    !OPSI_PANTAU.some(function (o) {
      return o.nilai === pantau;
    })
  ) {
    return { ok: false, pesan: 'Jenis pantauan tidak valid' };
  }

  const lama = data.id ? cariRecord('customers', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Customer tidak ditemukan' };

  const npwp = bersihkanDigitPajak(
    data.npwp === undefined ? (lama ? lama.npwp : '') : data.npwp
  );
  const nitku = bersihkanDigitPajak(
    data.nitku === undefined ? (lama ? lama.nitku : '') : data.nitku
  );
  const pesanPajak = validasiIdentitasPajak(npwp, nitku);
  if (pesanPajak) return { ok: false, pesan: pesanPajak };

  const kunci = normalisasiNama(nama);
  const kembar = dataApp.customers.some(function (c) {
    return (!lama || c.id !== lama.id) && normalisasiNama(c.nama) === kunci;
  });
  if (kembar) return { ok: false, pesan: 'Customer dengan nama tersebut sudah ada' };

  let alias = String(data.alias === undefined ? (lama ? lama.alias : '') : data.alias).trim();
  if (lama && lama.nama !== nama) {
    const daftarAlias = alias
      ? alias.split(/[,;\n]/).map(function (a) {
          return a.trim();
        })
      : [];
    if (daftarAlias.indexOf(lama.nama) < 0) daftarAlias.push(lama.nama);
    alias = daftarAlias.filter(Boolean).join(', ');
  }

  const record = Object.assign({}, lama || {}, {
    id: lama ? lama.id : buatId('customers'),
    nama: nama,
    alias: alias,
    alamat: String(
      data.alamat === undefined ? (lama ? lama.alamat : '') : data.alamat
    ).trim(),
    pic: String(data.pic === undefined ? (lama ? lama.pic : '') : data.pic).trim(),
    telepon: String(
      data.telepon === undefined ? (lama ? lama.telepon : '') : data.telepon
    ).trim(),
    npwp: npwp,
    nitku: nitku,
    catatan: String(
      data.catatan === undefined ? (lama ? lama.catatan : '') : data.catatan
    ).trim(),
    intervalOrderHari: interval,
    pantau: pantau,
    aktif:
      data.aktif === undefined ? (lama ? lama.aktif !== false : true) : data.aktif !== false,
    dibuatPada: lama && lama.dibuatPada ? lama.dibuatPada : tanggalHariIni(),
  });

  try {
    const tersimpan = await simpanRecord('customers', record);
    return { ok: true, pesan: 'Customer tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan customer: ' + err.message };
  }
}

async function ubahStatusAktifCustomer(id, aktif) {
  const customer = cariRecord('customers', id);
  if (!customer) return { ok: false, pesan: 'Customer tidak ditemukan' };
  try {
    const tersimpan = await simpanRecord(
      'customers',
      Object.assign({}, customer, { aktif: aktif !== false })
    );
    return {
      ok: true,
      pesan: aktif !== false ? 'Customer diaktifkan' : 'Customer dinonaktifkan',
      data: tersimpan,
    };
  } catch (err) {
    return { ok: false, pesan: 'Gagal mengubah status customer: ' + err.message };
  }
}

async function hapusCustomer(id) {
  const customer = cariRecord('customers', id);
  if (!customer) return { ok: false, pesan: 'Customer tidak ditemukan' };
  if (customerPunyaRiwayat(customer)) {
    return {
      ok: false,
      pesan:
        'Customer sudah punya riwayat dokumen. Nonaktifkan saja agar riwayat tetap tersimpan.',
    };
  }
  const tulisan = {};
  tulisan['customers/' + id] = null;
  getRiwayatFollowUp(id).forEach(function (f) {
    tulisan['followUps/' + f.id] = null;
  });
  try {
    await refData().update(tulisan);
    Object.keys(tulisan).forEach(function (path) {
      sinkronLokalDariPath(path, null);
    });
    return { ok: true, pesan: 'Customer dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus customer: ' + err.message };
  }
}

async function simpanFollowUp(data) {
  const customer = cariRecord('customers', data.customerId);
  if (!customer) return { ok: false, pesan: 'Customer tidak ditemukan' };

  const tanggal = data.tanggal || tanggalHariIni();
  if (parseIsoUtc(tanggal) === null)
    return { ok: false, pesan: 'Tanggal follow up tidak valid' };

  const alasan = String(data.alasan || '').trim();
  if (!alasan) return { ok: false, pesan: 'Alasan wajib dipilih' };

  const berikut = String(data.tanggalFollowUpBerikut || '').trim();
  if (berikut) {
    if (parseIsoUtc(berikut) === null)
      return { ok: false, pesan: 'Tanggal follow up berikutnya tidak valid' };
    if (berikut < tanggal)
      return {
        ok: false,
        pesan: 'Tanggal follow up berikutnya tidak boleh sebelum tanggal follow up',
      };
  }

  const lama = data.id ? cariRecord('followUps', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Catatan follow up tidak ditemukan' };

  const record = {
    id: lama ? lama.id : buatId('followUps'),
    customerId: customer.id,
    tanggal: tanggal,
    petugas: String(data.petugas || '').trim(),
    alasan: alasan,
    hasil: String(data.hasil || '').trim(),
    tanggalFollowUpBerikut: berikut,
  };

  try {
    const tersimpan = await simpanRecord('followUps', record);
    return { ok: true, pesan: 'Catatan follow up tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan follow up: ' + err.message };
  }
}

async function hapusFollowUp(id) {
  const follow = cariRecord('followUps', id);
  if (!follow) return { ok: false, pesan: 'Catatan follow up tidak ditemukan' };
  try {
    await hapusRecord('followUps', id);
    return { ok: true, pesan: 'Catatan follow up dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus follow up: ' + err.message };
  }
}

export {
  bersihkanDigitPajak,
  hapusCustomer,
  hapusFollowUp,
  simpanCustomer,
  simpanFollowUp,
  ubahStatusAktifCustomer,
  validasiIdentitasPajak,
};
