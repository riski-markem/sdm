import { bukaModalBagikan } from '../bagikan/dialog.js';
import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord } from '../data/penyimpanan.js';
import { barisBaru, docCustomerSearch, renderBarisEditor } from './editor-item.js';
import { STATUS_SPH, escapeHtml } from './format.js';
import { penawaranKenaPpn, penawaranTampilPpn } from './pajak.js';
import { simpanPenawaran, ubahStatusPenawaran } from './penawaran.js';
import { ambilKlienForm } from './pilih-customer.js';
import { kumpulkanItemForm, perbaruiRingkasanForm } from './ringkasan.js';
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
  laporkanGagal,
  modalState,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function bukaFormPenawaran(id) {
  const q = id ? cariRecord('quotations', id) : null;
  if (id && !q) return laporkanGagal('Penawaran tidak ditemukan');
  if (q && q.status === 'Disetujui')
    return laporkanGagal('Penawaran yang sudah disetujui tidak dapat diubah');
  const items = q
    ? q.items.map(function (i) {
        return { itemId: i.itemId, qty: i.qty, harga: i.harga };
      })
    : [barisBaru('sph')];
  const html =
    '<form data-form="sph" class="doc-form"><p class="doc-form-intro">' +
    'Isi informasi customer, pilih barang, lalu periksa total penawaran.</p>' +
    '<h3 class="doc-form-section">1 · Informasi penawaran</h3>' +
    '<div class="baris-form">' +
    fieldHtml(
      'Tanggal terbit',
      '<input class="input" type="date" name="tanggal" required value="' +
        escapeHtml(q ? q.tanggal : tanggalHariIni()) +
        '">'
    ) +
    fieldHtml('Berlaku sampai', '<output class="output" id="berlaku-sph">-</output>') +
    '</div>' +
    docCustomerSearch(q ? q.klien : '') +
    fieldHtml(
      'PIC klien',
      '<input class="input" type="text" name="pic" value="' +
        escapeHtml(q ? q.pic : '') +
        '">'
    ) +
    fieldHtml(
      'Alamat klien',
      '<textarea class="input" name="alamat" rows="2">' +
        escapeHtml(q ? q.alamat : '') +
        '</textarea>'
    ) +
    fieldPenandatangan('Penandatangan', idPenandatanganAman(q ? q.penandatangan : '')) +
    '<label class="cek"><input type="checkbox" name="kenaPpn"' +
    (penawaranKenaPpn(q) ? ' checked' : '') +
    '> Kenakan PPN 11%</label>' +
    fieldHtml(
      'Tampilan PPN di lembar',
      '<select class="input" name="tampilPpn">' +
        opsiSelect(
          [
            { nilai: 'ringkas', label: 'Ringkas: PPN 11%' },
            { nilai: 'dpp', label: 'Rincian: DPP Nilai Lain (11/12) dan PPN 12%' },
          ],
          penawaranTampilPpn(q)
        ) +
        '</select>'
    ) +
    '<h3 class="doc-form-section">2 · Daftar barang</h3><div id="editor-baris"></div>' +
    htmlTombol('+ Tambah Barang', 'tambah-baris', null, 'doc-add') +
    '<div class="total-panel" id="total-sph"></div>' +
    kakiFormHtml('Simpan Penawaran') +
    '</form>';
  bukaModal(
    q ? 'Ubah Penawaran ' + q.noSph : 'Buat Penawaran',
    html,
    { jenis: 'sph', id: q ? q.id : null, items: items },
    'besar'
  );
  renderBarisEditor();
  perbaruiRingkasanForm();
}

async function simpanFormPenawaran(form) {
  const f = form.elements;
  const klien = ambilKlienForm(form);
  if (!klien) return laporkanGagal('Pilih customer atau isi nama klien');
  const hasil = await simpanPenawaran({
    id: modalState.id || undefined,
    tanggal: f.tanggal.value,
    klien: klien,
    pic: f.pic.value,
    alamat: f.alamat.value,
    penandatangan: f.penandatangan.value,
    kenaPpn: f.kenaPpn.checked,
    tampilPpn: f.tampilPpn.value,
    items: kumpulkanItemForm(),
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Penawaran ' + hasil.data.noSph + ' tersimpan', 'ok');
  segarkanTab();
  bukaModalBagikan('sph', hasil.data.id);
}

function bukaModalStatusPenawaran(id) {
  const q = cariRecord('quotations', id);
  if (!q) return;
  const html =
    '<form data-form="sph-status" data-id="' +
    escapeHtml(id) +
    '">' +
    '<p class="info-baris"><strong>' +
    escapeHtml(q.noSph) +
    '</strong> ' +
    escapeHtml(q.klien) +
    '</p>' +
    fieldHtml(
      'Status penawaran',
      '<select class="input" name="status">' +
        opsiSelect(
          STATUS_SPH.map(function (s) {
            return { nilai: s, label: s };
          }),
          q.status
        ) +
        '</select>'
    ) +
    kakiFormHtml('Simpan') +
    '</form>';
  bukaModal('Ubah Status Penawaran', html, { jenis: 'status' }, 'kecil');
}

async function simpanFormStatusPenawaran(form) {
  const hasil = await ubahStatusPenawaran(form.dataset.id, form.elements.status.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Status diperbarui', 'ok');
  segarkanTab();
}

export {
  bukaFormPenawaran,
  bukaModalStatusPenawaran,
  simpanFormPenawaran,
  simpanFormStatusPenawaran,
};
