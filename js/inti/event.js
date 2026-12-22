import { pulihkanDariBerkas } from '../beranda/backup.js';
import { tarikDariPenawaran } from '../dokumen/form-surat-jalan.js';
import { filterDocPicker } from '../dokumen/pencarian.js';
import { tanganiPilihCustomer } from '../dokumen/pilih-customer.js';
import { perbaruiRingkasanForm, tanganiInputBaris } from '../dokumen/ringkasan.js';
import { segarkanTab } from './halaman.js';
import {
  dialogResolver,
  kunciTombol,
  laporkanKesalahan,
  modalState,
  tutupDialog,
  tutupModal,
} from './modal.js';
import { AKSI, FILTER, FORM } from './registrasi.js';
import { uiState } from './state.js';
import { perbaruiTotalInvoice } from '../invoice/editor.js';
import { NAMA_FIELD_SKEMA_INV, perbaruiSkemaInvoice } from '../invoice/skema.js';
import { isiPreviewProduksi } from '../produksi/pratinjau.js';
import { isiRiwayatProduksi } from '../produksi/riwayat.js';

function tanganiKlik(e) {
  const target = e.target;
  if (
    target.classList &&
    target.classList.contains('modal-lapis') &&
    target.parentNode &&
    target.parentNode.id === 'dialog-root'
  ) {
    tutupDialog(false);
    return;
  }
  const el = target.closest ? target.closest('[data-aksi]') : null;
  if (!el) return;
  const fn = AKSI[el.dataset.aksi];
  if (!fn) return;
  Promise.resolve()
    .then(function () {
      return fn(el);
    })
    .catch(laporkanKesalahan);
}

function tanganiSubmit(e) {
  const form = e.target;
  if (!form.dataset || !form.dataset.form) return;
  e.preventDefault();
  const penangan = FORM[form.dataset.form];
  if (!penangan || form.dataset.sibuk === '1') return;
  form.dataset.sibuk = '1';
  kunciTombol(form, true);
  Promise.resolve()
    .then(function () {
      return penangan(form);
    })
    .catch(laporkanKesalahan)
    .then(function () {
      form.dataset.sibuk = '0';
      kunciTombol(form, false);
    });
}

function tanganiPerubahan(e) {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.docPicker) {
    if (e.type === 'input') filterDocPicker(t);
    return;
  }
  if (t.dataset.filter && FILTER[t.dataset.filter]) {
    if (
      (t.dataset.filter === 'stok-cari' && t.value === uiState.stok.cari) ||
      (t.dataset.filter === 'dok-cari' && t.value === uiState.dokumen.cari) ||
      (t.dataset.filter === 'cust-cari' && t.value === uiState.customer.cari)
    )
      return;
    FILTER[t.dataset.filter](t);
    if (t.dataset.filter.indexOf('prod-') === 0) {
      isiRiwayatProduksi();
      return;
    }
    segarkanTab();
    return;
  }
  if (t.closest('form[data-form="inv"]')) {
    if (t.dataset.invField && modalState && modalState.jenis === 'inv') {
      const baris = t.closest('[data-inv-baris]');
      const item = baris && modalState.invItems[Number(baris.dataset.invBaris)];
      if (
        item &&
        (item.jenis === 'jasa' || !modalState.suratJalanId || t.dataset.invField === 'harga')
      )
        item[t.dataset.invField] = t.value;
      perbaruiTotalInvoice();
    } else if (t.name === 'kenaPpn' || t.name === 'tampilPpn') perbaruiTotalInvoice();
    else if (NAMA_FIELD_SKEMA_INV.includes(t.name)) {
      perbaruiSkemaInvoice();
      perbaruiTotalInvoice();
    } else if ('pilihCustomer' in t.dataset && e.type === 'change') tanganiPilihCustomer(t);
    return;
  }
  if (t.closest('[data-baris]')) {
    tanganiInputBaris(t);
    return;
  }
  if (t.closest('form[data-form="produksi"]')) {
    if (t.name === 'qty' || t.name === 'produk') isiPreviewProduksi();
    return;
  }
  if (
    t.closest('form[data-form="sph"]') &&
    (t.name === 'tanggal' || t.name === 'kenaPpn' || t.name === 'tampilPpn')
  ) {
    perbaruiRingkasanForm();
    return;
  }
  if (t.closest('form[data-form="lks"]')) {
    if ('pilihCustomer' in t.dataset && e.type === 'change') tanganiPilihCustomer(t);
    perbaruiRingkasanForm();
    return;
  }
  if ('pilihCustomer' in t.dataset && e.type === 'change') {
    tanganiPilihCustomer(t);
    return;
  }
  if ('tarikSph' in t.dataset && e.type === 'change') {
    tarikDariPenawaran(t.value);
    return;
  }
  if (t.id === 'berkas-backup' && e.type === 'change') {
    pulihkanDariBerkas(t).catch(laporkanKesalahan);
  }
}

function tanganiTombolKeyboard(e) {
  if (e.key !== 'Escape') return;
  if (dialogResolver) tutupDialog(false);
  else if (modalState) tutupModal();
}

export { tanganiKlik, tanganiPerubahan, tanganiSubmit, tanganiTombolKeyboard };
