import { bukaModalBagikan } from '../bagikan/dialog.js';
import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord } from '../data/penyimpanan.js';
import { barisBaru, docCustomerSearch, renderBarisEditor } from './editor-item.js';
import { escapeHtml } from './format.js';
import { getPenawaranDisetujui } from './penawaran.js';
import { docSearchBlock } from './pencarian.js';
import { ambilKlienForm, aturCustomerForm } from './pilih-customer.js';
import { kumpulkanItemForm, perbaruiRingkasanForm } from './ringkasan.js';
import { buatDraftDariPenawaran, simpanSuratJalan } from './surat-jalan.js';
import { terbitkanSuratJalan } from './terbit-surat-jalan.js';
import {
  fieldHtml,
  fieldPenandatangan,
  htmlTombol,
  kakiFormHtml,
  opsiSelect,
} from '../inti/elemen.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  bukaModal,
  konfirmasi,
  laporkanGagal,
  modalState,
  tampilkanDialog,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function bukaFormSuratJalan(opsi) {
  const o = opsi || {};
  let data = {
    tanggal: tanggalHariIni(),
    refSph: '',
    klien: '',
    alamat: '',
    kurirTeknisi: '',
    items: [],
  };
  let id = null;
  if (o.id) {
    const sj = cariRecord('deliveryOrders', o.id);
    if (!sj) return laporkanGagal('Surat Jalan tidak ditemukan');
    if (sj.status === 'Final')
      return laporkanGagal('Surat Jalan yang sudah diterbitkan tidak dapat diubah');
    data = sj;
    id = sj.id;
  } else if (o.noSph) {
    const hasil = buatDraftDariPenawaran(o.noSph);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    data = hasil.data;
  }
  const items = data.items.length
    ? data.items.map(function (i) {
        return { itemId: i.itemId, qty: i.qty, sn: i.sn || '' };
      })
    : [barisBaru('sj')];
  const penawaran = getPenawaranDisetujui().map(function (q) {
    return { nilai: q.noSph, label: q.noSph + ' - ' + q.klien };
  });
  const html =
    '<form data-form="sj" class="doc-form"><p class="doc-form-intro">' +
    'Draft tidak memotong stok. Stok dipotong saat Surat Jalan diterbitkan.</p>' +
    '<h3 class="doc-form-section">1 · Referensi dan penerima</h3>' +
    docSearchBlock('Cari nomor penawaran atau customer', 'sph') +
    fieldHtml(
      'Tarik dari penawaran (opsional)',
      '<select class="input" data-tarik-sph>' +
        opsiSelect(penawaran, data.refSph, 'Tanpa penawaran') +
        '</select>'
    ) +
    '<input type="hidden" name="refSph" value="' +
    escapeHtml(data.refSph || '') +
    '">' +
    '<div class="baris-form">' +
    fieldHtml(
      'Tanggal',
      '<input class="input" type="date" name="tanggal" required value="' +
        escapeHtml(data.tanggal) +
        '">'
    ) +
    fieldHtml(
      'Pengirim (teknisi / kurir)',
      '<input class="input" type="text" name="kurirTeknisi" value="' +
        escapeHtml(data.kurirTeknisi || '') +
        '">'
    ) +
    '</div>' +
    docCustomerSearch(data.klien || '') +
    fieldHtml(
      'Alamat pengiriman',
      '<textarea class="input" name="alamat" rows="2">' +
        escapeHtml(data.alamat || '') +
        '</textarea>'
    ) +
    fieldPenandatangan(
      'Dibuat oleh (penandatangan)',
      idPenandatanganAman(data.penandatangan)
    ) +
    '<h3 class="doc-form-section">2 · Daftar barang</h3><div id="editor-baris"></div>' +
    htmlTombol('+ Tambah Barang', 'tambah-baris', null, 'doc-add') +
    ('<div id="doc-sj-summary" class="doc-sj-summary"></div>' +
      '<div id="peringatan-stok-sj"></div>') +
    kakiFormHtml('Simpan Draft') +
    '</form>';
  bukaModal(
    id ? 'Ubah Surat Jalan' : 'Buat Surat Jalan',
    html,
    { jenis: 'sj', id: id, items: items },
    'besar'
  );
  renderBarisEditor();
  perbaruiRingkasanForm();
}

function tarikDariPenawaran(noSph) {
  const form = document.querySelector('form[data-form="sj"]');
  if (!form || !modalState) return;
  if (!noSph) {
    form.elements.refSph.value = '';
    return;
  }
  const hasil = buatDraftDariPenawaran(noSph);
  if (!hasil.ok) {
    laporkanGagal(hasil.pesan);
    return;
  }
  const d = hasil.data;
  form.elements.refSph.value = d.refSph;
  aturCustomerForm(form, d.klien);
  form.elements.alamat.value = d.alamat;
  form.elements.penandatangan.value = idPenandatanganAman(d.penandatangan);
  modalState.items = d.items.map(function (i) {
    return { itemId: i.itemId, qty: i.qty, sn: '' };
  });
  renderBarisEditor();
  perbaruiRingkasanForm();
}

async function simpanFormSuratJalan(form) {
  const f = form.elements;
  const klien = ambilKlienForm(form);
  if (!klien) return laporkanGagal('Pilih customer atau isi nama penerima');
  const hasil = await simpanSuratJalan({
    id: modalState.id || undefined,
    tanggal: f.tanggal.value,
    refSph: f.refSph.value,
    klien: klien,
    alamat: f.alamat.value,
    kurirTeknisi: f.kurirTeknisi.value,
    penandatangan: f.penandatangan.value,
    items: kumpulkanItemForm(),
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Draft Surat Jalan tersimpan', 'ok');
  segarkanTab();
}

async function aksiTerbitSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return;
  const lanjut = await konfirmasi(
    'Terbitkan Surat Jalan',
    'Stok ' +
      sj.items.length +
      ' jenis barang akan dipotong permanen dan dokumen tidak dapat diubah lagi. Lanjutkan?',
    'Terbitkan & Cetak'
  );
  if (!lanjut) return;
  const hasil = await terbitkanSuratJalan(id);
  if (!hasil.ok) {
    await tampilkanDialog('Surat Jalan tidak diterbitkan', hasil.pesan);
    return;
  }
  tampilkanToast('Surat Jalan ' + hasil.data.noSj + ' diterbitkan', 'ok');
  segarkanTab();
  bukaModalBagikan('sj', id);
}

export { aksiTerbitSuratJalan, bukaFormSuratJalan, simpanFormSuratJalan, tarikDariPenawaran };
