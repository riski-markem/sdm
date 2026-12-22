import { cariRecord, dataApp } from '../data/penyimpanan.js';

const INTERVAL_ORDER_DEFAULT = 30;
const PERIODE_TREN_HARI = 90;
const AMBANG_TREN_TURUN = -30;
const KATEGORI_CAIRAN = 'Barang Jadi (Cairan)';

const STATUS_CUSTOMER = {
  PERLU_FOLLOW_UP: 'Perlu Follow Up',
  DITUNDA: 'Ditunda',
  BELUM_ORDER: 'Belum Ada Order',
  NORMAL: 'Normal',
  NONAKTIF: 'Nonaktif',
};

const URUTAN_STATUS_CUSTOMER = [
  STATUS_CUSTOMER.PERLU_FOLLOW_UP,
  STATUS_CUSTOMER.DITUNDA,
  STATUS_CUSTOMER.BELUM_ORDER,
  STATUS_CUSTOMER.NORMAL,
  STATUS_CUSTOMER.NONAKTIF,
];

const OPSI_PANTAU = [
  { nilai: 'cairan', label: 'Cairan (solvent, cleaner, make up)' },
  { nilai: 'semua', label: 'Semua barang' },
];

const ALASAN_FOLLOW_UP = [
  'Stok customer masih ada',
  'Produksi customer menurun',
  'Pindah ke pemasok lain',
  'Masalah harga',
  'Keluhan kualitas atau mesin',
  'Tutup atau libur sementara',
  'Belum dihubungi',
  'Lainnya',
];

function normalisasiNama(teks) {
  return String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseIsoUtc(iso) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!cocok) return null;
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]) - 1;
  const hari = Number(cocok[3]);
  const waktu = Date.UTC(tahun, bulan, hari);
  const d = new Date(waktu);
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan || d.getUTCDate() !== hari)
    return null;
  return waktu;
}

function selisihHariIso(dari, ke) {
  const a = parseIsoUtc(dari);
  const b = parseIsoUtc(ke);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86400000);
}

function geserHariIso(iso, jumlahHari) {
  const waktu = parseIsoUtc(iso);
  if (waktu === null) return '';
  return new Date(waktu + jumlahHari * 86400000).toISOString().slice(0, 10);
}

function intervalCustomer(customer) {
  const nilai = Number(customer.intervalOrderHari);
  return Number.isInteger(nilai) && nilai > 0 ? nilai : INTERVAL_ORDER_DEFAULT;
}

function kunciNamaCustomer(customer) {
  const kunci = [normalisasiNama(customer.nama)];
  String(customer.alias || '')
    .split(/[,;\n]/)
    .forEach(function (a) {
      kunci.push(normalisasiNama(a));
    });
  return kunci.filter(Boolean);
}

function cocokKlien(customer, dokumen) {
  if (dokumen.customerId && dokumen.customerId === customer.id) return true;
  const kunci = normalisasiNama(dokumen.klien);
  return kunci !== '' && kunciNamaCustomer(customer).indexOf(kunci) >= 0;
}

function urutTanggalMenurun(a, b) {
  if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
  return a.tanggal < b.tanggal ? 1 : -1;
}

function getSuratJalanFinalCustomer(customer) {
  return dataApp.deliveryOrders
    .filter(function (sj) {
      return sj.status === 'Final' && cocokKlien(customer, sj);
    })
    .sort(urutTanggalMenurun);
}

function qtyCairanSuratJalan(sj) {
  return (sj.items || []).reduce(function (total, item) {
    const master = cariRecord('masterItems', item.itemId);
    if (master && master.kategori === KATEGORI_CAIRAN) return total + (Number(item.qty) || 0);
    return total;
  }, 0);
}

function getRiwayatFollowUp(customerId) {
  return dataApp.followUps
    .filter(function (f) {
      return f.customerId === customerId;
    })
    .sort(urutTanggalMenurun);
}

function getRiwayatOrderCustomer(customerId, batas) {
  const customer = cariRecord('customers', customerId);
  if (!customer) return [];
  const daftar = getSuratJalanFinalCustomer(customer);
  return batas ? daftar.slice(0, batas) : daftar;
}

function getRiwayatServisCustomer(customerId) {
  const customer = cariRecord('customers', customerId);
  if (!customer) return [];
  return dataApp.serviceReports
    .filter(function (r) {
      return cocokKlien(customer, r);
    })
    .sort(urutTanggalMenurun);
}

function cocokInvoiceCustomer(customer, invoice) {
  if (invoice.customerId) return invoice.customerId === customer.id;
  return cocokKlien(customer, invoice);
}

function getRiwayatInvoiceCustomer(customerId, batas) {
  const customer = cariRecord('customers', customerId);
  if (!customer) return [];
  const daftar = (dataApp.invoices || [])
    .filter(function (inv) {
      return cocokInvoiceCustomer(customer, inv);
    })
    .sort(urutTanggalMenurun);
  return batas ? daftar.slice(0, batas) : daftar;
}

export {
  ALASAN_FOLLOW_UP,
  AMBANG_TREN_TURUN,
  INTERVAL_ORDER_DEFAULT,
  OPSI_PANTAU,
  PERIODE_TREN_HARI,
  STATUS_CUSTOMER,
  URUTAN_STATUS_CUSTOMER,
  cocokInvoiceCustomer,
  cocokKlien,
  geserHariIso,
  getRiwayatFollowUp,
  getRiwayatInvoiceCustomer,
  getRiwayatOrderCustomer,
  getRiwayatServisCustomer,
  getSuratJalanFinalCustomer,
  intervalCustomer,
  normalisasiNama,
  parseIsoUtc,
  qtyCairanSuratJalan,
  selisihHariIso,
  urutTanggalMenurun,
};
