import { cariRecord } from '../data/penyimpanan.js';
import { aksiHapus } from '../inti/konfirmasi.js';
import { laporkanGagal, modalState, tutupModal } from '../inti/modal.js';
import { cetakInvoice } from '../invoice/cetak.js';
import { bukaPilihSuratJalanInvoice } from '../invoice/daftar.js';
import {
  aksiTerbitInvoice,
  bukaDetailInvoice,
  bukaFormLunasInvoice,
} from '../invoice/detail.js';
import {
  barisInvoiceBaru,
  barisJasaInvoiceBaru,
  renderBarisInvoice,
} from '../invoice/editor.js';
import { bukaFormInvoice } from '../invoice/form.js';
import { hapusInvoice } from '../invoice/transaksi.js';

const AKSI_INVOICE = {
  'inv-baru': function (el) {
    bukaFormInvoice({ customerId: el.dataset.customer });
  },
  'inv-pilih-sj': bukaPilihSuratJalanInvoice,
  'inv-dari-sj': function (el) {
    bukaFormInvoice({ suratJalanId: el.dataset.id });
  },
  'inv-ubah': function (el) {
    bukaFormInvoice({ id: el.dataset.id });
  },
  'inv-detail': function (el) {
    bukaDetailInvoice(el.dataset.id);
  },
  'inv-terbit': function (el) {
    return aksiTerbitInvoice(el.dataset.id);
  },
  'inv-lunas': function (el) {
    bukaFormLunasInvoice(el.dataset.id);
  },
  'inv-cetak': function (el) {
    const inv = cariRecord('invoices', el.dataset.id);
    if (!inv || inv.status !== 'Final')
      return laporkanGagal('Hanya Invoice Final dapat dicetak');
    const hasil = cetakInvoice(inv.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'inv-hapus': function (el) {
    const inv = cariRecord('invoices', el.dataset.id);
    if (!inv || inv.status !== 'Draft')
      return laporkanGagal('Hanya Invoice Draft dapat dihapus');
    return aksiHapus(
      'Hapus Draft Invoice',
      'Hapus Draft Invoice untuk ' + inv.klien + '?',
      function () {
        return hapusInvoice(inv.id);
      },
      function () {
        if (modalState && modalState.id === inv.id) tutupModal();
      }
    );
  },
  'inv-tambah-baris': function () {
    if (!modalState || modalState.jenis !== 'inv' || modalState.suratJalanId) return;
    modalState.invItems.push(barisInvoiceBaru());
    renderBarisInvoice();
  },
  'inv-tambah-jasa': function () {
    if (!modalState || modalState.jenis !== 'inv') return;
    modalState.invItems.push(barisJasaInvoiceBaru());
    renderBarisInvoice();
  },
  'inv-hapus-baris': function (el) {
    if (!modalState || modalState.jenis !== 'inv') return;
    const idx = Number(el.dataset.idx);
    const baris = modalState.invItems[idx];
    if (!baris || (modalState.suratJalanId && baris.jenis !== 'jasa')) return;
    modalState.invItems.splice(idx, 1);
    if (!modalState.invItems.length) modalState.invItems.push(barisInvoiceBaru());
    renderBarisInvoice();
  },
};

export { AKSI_INVOICE };
