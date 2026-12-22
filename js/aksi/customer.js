import { bukaDetailCustomer } from '../customer/detail.js';
import { bukaFormCustomer, bukaFormFollowUp } from '../customer/form.js';
import {
  hapusCustomer,
  hapusFollowUp,
  ubahStatusAktifCustomer,
} from '../customer/operasi.js';
import { cariRecord } from '../data/penyimpanan.js';
import { pindahTab, segarkanTab } from '../inti/halaman.js';
import { aksiHapus } from '../inti/konfirmasi.js';
import { laporkanGagal, tampilkanToast, tutupModal } from '../inti/modal.js';
import { uiState } from '../inti/state.js';

const AKSI_CUSTOMER = {
  'crm-metric': function (el) {
    Object.assign(uiState.customer, { status: el.dataset.status, tren: el.dataset.tren });
    ['status', 'tren'].forEach(function (k) {
      const kontrol = document.querySelector('[data-filter="cust-' + k + '"]');
      if (kontrol) kontrol.value = uiState.customer[k];
    });
    segarkanTab();
  },
  'cust-tab': function (el) {
    const akar = el.closest('.crm-detail');
    if (!akar) return;
    akar.querySelectorAll('[data-cust-tab]').forEach(function (tombol) {
      tombol.setAttribute('aria-pressed', String(tombol === el));
    });
    akar.querySelectorAll('[data-cust-panel]').forEach(function (panel) {
      panel.hidden = panel.dataset.custPanel !== el.dataset.custTab;
    });
  },
  'crm-reset': function () {
    Object.assign(uiState.customer, { cari: '', status: '', tren: '', urut: 'prioritas' });
    ['cari', 'status', 'tren', 'urut'].forEach(function (k) {
      const kontrol = document.querySelector('[data-filter="cust-' + k + '"]');
      if (kontrol) kontrol.value = uiState.customer[k];
    });
    segarkanTab();
  },
  'ke-customer': function () {
    tutupModal();
    pindahTab('customer');
  },
  'customer-baru': function () {
    bukaFormCustomer(null, false);
  },
  'customer-ubah': function (el) {
    bukaFormCustomer(el.dataset.id, el.dataset.detail === '1');
  },
  'customer-detail': function (el) {
    bukaDetailCustomer(el.dataset.id);
  },
  'customer-aktif': async function (el) {
    const hasil = await ubahStatusAktifCustomer(el.dataset.id, el.dataset.aktif === '1');
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    tampilkanToast(hasil.pesan, 'ok');
    segarkanTab();
    bukaDetailCustomer(el.dataset.id);
  },
  'customer-hapus': function (el) {
    const c = cariRecord('customers', el.dataset.id);
    if (!c) return;
    return aksiHapus(
      'Hapus Customer',
      'Hapus customer ' + c.nama + ' beserta catatan follow up-nya?',
      function () {
        return hapusCustomer(c.id);
      },
      tutupModal
    );
  },
  'followup-baru': function (el) {
    bukaFormFollowUp(el.dataset.id, el.dataset.detail === '1');
  },
  'followup-hapus': function (el) {
    const customerId = el.dataset.customer;
    return aksiHapus(
      'Hapus Catatan Follow Up',
      'Hapus catatan follow up ini?',
      function () {
        return hapusFollowUp(el.dataset.id);
      },
      function () {
        bukaDetailCustomer(customerId);
      }
    );
  },
};

export { AKSI_CUSTOMER };
