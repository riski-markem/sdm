import {
  AMBANG_TREN_TURUN,
  PERIODE_TREN_HARI,
  STATUS_CUSTOMER,
  URUTAN_STATUS_CUSTOMER,
  cocokInvoiceCustomer,
  geserHariIso,
  getRiwayatFollowUp,
  getSuratJalanFinalCustomer,
  intervalCustomer,
  parseIsoUtc,
  qtyCairanSuratJalan,
  selisihHariIso,
} from './riwayat.js';
import { dataApp } from '../data/penyimpanan.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function hitungRingkasanTagihanCustomer(customer, hariIni) {
  const hari = hariIni || tanggalHariIni();
  const hasil = {
    jumlahDraft: 0,
    jumlahFinal: 0,
    jumlahBelumLunas: 0,
    jumlahLunas: 0,
    jumlahJatuhTempo: 0,
    totalTagihan: 0,
    totalBelumLunas: 0,
    totalLunas: 0,
    totalJatuhTempo: 0,
  };
  (dataApp.invoices || []).forEach(function (inv) {
    if (!cocokInvoiceCustomer(customer, inv)) return;
    if (inv.status === 'Draft') {
      hasil.jumlahDraft += 1;
      return;
    }
    if (inv.status !== 'Final') return;
    const nilai = Number(inv.grandTotal);
    const total = Number.isSafeInteger(nilai) && nilai >= 0 ? nilai : 0;
    hasil.jumlahFinal += 1;
    hasil.totalTagihan += total;
    if (inv.statusPembayaran === 'Lunas') {
      hasil.jumlahLunas += 1;
      hasil.totalLunas += total;
      return;
    }
    hasil.jumlahBelumLunas += 1;
    hasil.totalBelumLunas += total;
    if (parseIsoUtc(inv.jatuhTempo) !== null && inv.jatuhTempo < hari) {
      hasil.jumlahJatuhTempo += 1;
      hasil.totalJatuhTempo += total;
    }
  });
  return hasil;
}

function hitungTrenCustomer(customer, hariIni) {
  const sj = getSuratJalanFinalCustomer(customer);
  let sekarang = 0;
  let sebelumnya = 0;
  sj.forEach(function (d) {
    const umur = selisihHariIso(d.tanggal, hariIni);
    if (umur === null || umur < 0) return;
    if (umur < PERIODE_TREN_HARI) sekarang += qtyCairanSuratJalan(d);
    else if (umur < PERIODE_TREN_HARI * 2) sebelumnya += qtyCairanSuratJalan(d);
  });
  const persen =
    sebelumnya > 0 ? Math.round(((sekarang - sebelumnya) / sebelumnya) * 100) : null;
  return {
    sekarang: sekarang,
    sebelumnya: sebelumnya,
    persen: persen,
    menurun: persen !== null && persen <= AMBANG_TREN_TURUN,
  };
}

function hitungRingkasanCustomer(customer, hariIni) {
  const hari = hariIni || tanggalHariIni();
  const interval = intervalCustomer(customer);
  const semua = getSuratJalanFinalCustomer(customer);
  const cairan = semua.filter(function (sj) {
    return qtyCairanSuratJalan(sj) > 0;
  });
  const basis = customer.pantau === 'semua' ? semua : cairan;
  const terakhirOrder = basis.length ? basis[0].tanggal : '';
  const hariSejak = terakhirOrder ? selisihHariIso(terakhirOrder, hari) : null;
  const followUpTerakhir = getRiwayatFollowUp(customer.id)[0] || null;

  let status;
  if (customer.aktif === false) {
    status = STATUS_CUSTOMER.NONAKTIF;
  } else if (!terakhirOrder) {
    status = STATUS_CUSTOMER.BELUM_ORDER;
  } else if (hariSejak <= interval) {
    status = STATUS_CUSTOMER.NORMAL;
  } else if (
    followUpTerakhir &&
    followUpTerakhir.tanggal >= terakhirOrder &&
    followUpTerakhir.tanggalFollowUpBerikut &&
    followUpTerakhir.tanggalFollowUpBerikut >= hari
  ) {
    status = STATUS_CUSTOMER.DITUNDA;
  } else {
    status = STATUS_CUSTOMER.PERLU_FOLLOW_UP;
  }

  return {
    status: status,
    interval: interval,
    terakhirOrder: terakhirOrder,
    hariSejak: hariSejak,
    hariTerlambat: hariSejak !== null && hariSejak > interval ? hariSejak - interval : 0,
    jadwalOrderBerikut: terakhirOrder ? geserHariIso(terakhirOrder, interval) : '',
    jumlahOrder: basis.length,
    followUpTerakhir: followUpTerakhir,
    tren: hitungTrenCustomer(customer, hari),
    tagihan: hitungRingkasanTagihanCustomer(customer, hari),
  };
}

function getDaftarCustomer(filter) {
  const f = filter || {};
  const kata = String(f.cari || '')
    .trim()
    .toLowerCase();
  const hari = tanggalHariIni();
  return dataApp.customers
    .filter(function (c) {
      if (!kata) return true;
      return (
        (c.nama + ' ' + (c.alias || '') + ' ' + (c.pic || '')).toLowerCase().indexOf(kata) >=
        0
      );
    })
    .map(function (c) {
      return { customer: c, ringkasan: hitungRingkasanCustomer(c, hari) };
    })
    .filter(function (r) {
      return !f.status || r.ringkasan.status === f.status;
    })
    .sort(function (a, b) {
      const sa = URUTAN_STATUS_CUSTOMER.indexOf(a.ringkasan.status);
      const sb = URUTAN_STATUS_CUSTOMER.indexOf(b.ringkasan.status);
      if (sa !== sb) return sa - sb;
      if (a.ringkasan.hariTerlambat !== b.ringkasan.hariTerlambat)
        return b.ringkasan.hariTerlambat - a.ringkasan.hariTerlambat;
      return a.customer.nama.toLowerCase() < b.customer.nama.toLowerCase() ? -1 : 1;
    });
}

function getCustomerPerluFollowUp() {
  return getDaftarCustomer({ status: STATUS_CUSTOMER.PERLU_FOLLOW_UP });
}

function getRingkasanMonitoring() {
  const hasil = { total: 0, menurun: 0 };
  URUTAN_STATUS_CUSTOMER.forEach(function (s) {
    hasil[s] = 0;
  });
  getDaftarCustomer().forEach(function (r) {
    hasil.total += 1;
    hasil[r.ringkasan.status] += 1;
    if (r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun)
      hasil.menurun += 1;
  });
  return hasil;
}

export { getDaftarCustomer, hitungRingkasanCustomer, hitungRingkasanTagihanCustomer };
