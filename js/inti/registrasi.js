import { AKSI_CUSTOMER } from '../aksi/customer.js';
import { AKSI_DOKUMEN } from '../aksi/dokumen.js';
import { AKSI_INVOICE } from '../aksi/invoice.js';
import { AKSI_PRODUKSI } from '../aksi/produksi.js';
import { AKSI_SERVIS } from '../aksi/servis.js';
import { AKSI_STOK } from '../aksi/stok.js';
import { AKSI_UMUM } from '../aksi/umum.js';
import { simpanFormCustomer, simpanFormFollowUp } from '../customer/form.js';
import { simpanFormPenawaran, simpanFormStatusPenawaran } from '../dokumen/form-penawaran.js';
import { simpanFormSuratJalan } from '../dokumen/form-surat-jalan.js';
import { uiState } from './state.js';
import { simpanFormLunasInvoice } from '../invoice/detail.js';
import { bukaFormInvoice, simpanFormInvoice } from '../invoice/form.js';
import { AKSI_KEUANGAN, FORM_KEUANGAN } from '../keuangan/aksi.js';
import { simpanFormProduksi } from '../produksi/aksi.js';
import { simpanFormLaporanServis } from '../servis/simpan.js';
import { simpanFormBarang, simpanFormBarangBaru } from '../stok/simpan.js';

const AKSI = {
  ...AKSI_INVOICE,
  ...AKSI_PRODUKSI,
  ...AKSI_UMUM,
  ...AKSI_CUSTOMER,
  ...AKSI_DOKUMEN,
  ...AKSI_STOK,
  ...AKSI_SERVIS,
  ...AKSI_KEUANGAN,
};
const FORM = {
  ...FORM_KEUANGAN,
  inv: simpanFormInvoice,
  'inv-pilih-sj': function (form) {
    bukaFormInvoice({ suratJalanId: form.elements.suratJalanId.value });
  },
  'inv-lunas': simpanFormLunasInvoice,
  barang: simpanFormBarang,
  'barang-baru': simpanFormBarangBaru,
  produksi: simpanFormProduksi,
  sph: simpanFormPenawaran,
  'sph-status': simpanFormStatusPenawaran,
  sj: simpanFormSuratJalan,
  lks: simpanFormLaporanServis,
  customer: simpanFormCustomer,
  followup: simpanFormFollowUp,
};
const FILTER = {
  'dok-cari': function (el) {
    uiState.dokumen.cari = el.value;
  },
  'prod-cari': function (el) {
    uiState.produksiRiwayat.cari = el.value;
  },
  'prod-periode': function (el) {
    uiState.produksiRiwayat.periode = el.value;
  },
  'stok-cari': function (el) {
    uiState.stok.cari = el.value;
  },
  'stok-kategori': function (el) {
    uiState.stok.kategori = el.value;
  },
  'stok-status': function (el) {
    uiState.stok.status = el.value;
  },
  'stok-urut': function (el) {
    uiState.stok.urut = el.value;
  },
  'cust-cari': function (el) {
    uiState.customer.cari = el.value;
  },
  'cust-status': function (el) {
    uiState.customer.status = el.value;
  },
  'cust-tren': function (el) {
    uiState.customer.tren = el.value;
  },
  'cust-urut': function (el) {
    uiState.customer.urut = el.value;
  },
};

export { AKSI, FILTER, FORM };
