import { bukaSubDokumen } from '../aksi/dokumen.js';
import { idPenandatanganAman } from '../config/penandatangan.js';
import { itemDetail } from '../customer/detail.js';
import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml } from '../dokumen/format.js';
import { penawaranTampilPpn } from '../dokumen/pajak.js';
import { ambilKlienForm } from '../dokumen/pilih-customer.js';
import {
  fieldHtml,
  fieldPenandatangan,
  htmlTombol,
  kakiFormHtml,
  opsiSelect,
} from '../inti/elemen.js';
import {
  bukaModal,
  laporkanGagal,
  modalState,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { KLIEN_MANUAL } from '../inti/state.js';
import { buatDraftInvoiceDariSuratJalan } from './aturan.js';
import { barisInvoiceBaru, fieldCustomerInvoice, renderBarisInvoice } from './editor.js';
import { htmlSkemaInvoice, perbaruiSkemaInvoice } from './skema.js';
import { simpanInvoice } from './transaksi.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';

function bukaFormInvoice(opsi) {
  const o = opsi || {};
  let inv = o.id ? cariRecord('invoices', o.id) : null;
  if (o.id && (!inv || inv.status !== 'Draft'))
    return laporkanGagal('Invoice Draft tidak ditemukan');
  if (!inv && o.suratJalanId) {
    const hasil = buatDraftInvoiceDariSuratJalan(o.suratJalanId);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    inv = hasil.data;
  }
  if (!inv) {
    const c = o.customerId ? cariRecord('customers', o.customerId) : null;
    inv = {
      tanggal: tanggalHariIni(),
      jatuhTempo: '',
      skema: 'penuh',
      netHari: 30,
      kenaPpn: true,
      tampilPpn: 'ringkas',
      customerId: c ? c.id : '',
      klien: c ? c.nama : '',
      alamat: c ? c.alamat : '',
      pic: c ? c.pic : '',
      npwp: c ? c.npwp || '' : '',
      nitku: c ? c.nitku || '' : '',
      items: [barisInvoiceBaru()],
    };
  }
  const terkait = !!inv.suratJalanId;
  const input = (label, nama, tipe, atribut) =>
    fieldHtml(
      label,
      '<input class="input" type="' +
        tipe +
        '" name="' +
        nama +
        '" value="' +
        escapeHtml(inv[nama] || '') +
        '" ' +
        (atribut || '') +
        '>'
    );
  const html =
    '<form data-form="inv" class="doc-form inv-form"><p class="doc-form-intro">' +
    'Invoice tidak mengurangi stok. Nomor resmi diberikan saat diterbitkan.</p>' +
    '<h3 class="doc-form-section">1 · Informasi tagihan</h3>' +
    (terkait
      ? '<div class="detail-grid">' +
        itemDetail('Ref. Surat Jalan', escapeHtml(inv.refSj)) +
        itemDetail('Ref. Penawaran', escapeHtml(inv.refSph || '-')) +
        itemDetail('Customer', escapeHtml(inv.klien)) +
        '</div>'
      : fieldCustomerInvoice(inv)) +
    '<div class="baris-form">' +
    input('Tanggal Invoice', 'tanggal', 'date', 'required') +
    '</div>' +
    htmlSkemaInvoice(inv) +
    input('PIC klien', 'pic', 'text') +
    fieldHtml(
      'Alamat klien',
      '<textarea class="input" name="alamat" rows="2"' +
        (terkait ? ' readonly' : '') +
        '>' +
        escapeHtml(inv.alamat || '') +
        '</textarea>'
    ) +
    '<div class="baris-form">' +
    input('NPWP (16 digit)', 'npwp', 'text', 'inputmode="numeric" maxlength="24"') +
    input('NITKU (22 digit)', 'nitku', 'text', 'inputmode="numeric" maxlength="30"') +
    '</div>' +
    fieldPenandatangan('Penandatangan', idPenandatanganAman(inv.penandatangan)) +
    ('<h3 class="doc-form-section">2 · Barang, jasa, dan harga</h3>' +
      '<div id="editor-invoice"></div><div class="aksi-grup">') +
    (terkait ? '' : htmlTombol('+ Tambah Barang', 'inv-tambah-baris')) +
    htmlTombol('+ Tambah Jasa', 'inv-tambah-jasa') +
    '</div><label class="cek"><input type="checkbox" name="kenaPpn"' +
    (inv.kenaPpn !== false ? ' checked' : '') +
    '> Kenakan PPN 11%</label>' +
    fieldHtml(
      'Tampilan PPN di lembar',
      '<select class="input" name="tampilPpn">' +
        opsiSelect(
          [
            { nilai: 'ringkas', label: 'Ringkas: PPN 11%' },
            { nilai: 'dpp', label: 'Rincian: DPP Nilai Lain (11/12) dan PPN 12%' },
          ],
          penawaranTampilPpn(inv)
        ) +
        '</select>'
    ) +
    ('<div id="total-invoice" class="total-panel"></div><h3 class="doc-form-section">' +
      '3 · Informasi pembayaran</h3>') +
    input('Nama bank', 'bank', 'text') +
    input('Nomor rekening', 'nomorRekening', 'text', 'inputmode="numeric"') +
    input('Atas nama', 'atasNama', 'text') +
    fieldHtml(
      'Catatan',
      '<textarea class="input" name="catatan" rows="3">' +
        escapeHtml(inv.catatan || '') +
        '</textarea>'
    ) +
    kakiFormHtml('Simpan Draft') +
    '</form>';
  bukaModal(
    o.id ? 'Ubah Draft Invoice' : 'Buat Invoice',
    html,
    {
      jenis: 'inv',
      id: o.id || '',
      suratJalanId: inv.suratJalanId || '',
      customerId: inv.customerId || '',
      klien: inv.klien || '',
      invItems: inv.items.map((i) => Object.assign({ jenis: 'barang' }, i)),
    },
    'besar'
  );
  renderBarisInvoice();
  perbaruiSkemaInvoice();
}

async function simpanFormInvoice(form) {
  const st = modalState;
  if (!st || st.jenis !== 'inv') return;
  const f = form.elements;
  const data = {
    id: st.id,
    suratJalanId: st.suratJalanId,
    customerId: st.suratJalanId
      ? st.customerId
      : f.customerId.value === KLIEN_MANUAL
        ? ''
        : f.customerId.value,
    klien: st.suratJalanId ? st.klien : ambilKlienForm(form),
    tanggal: f.tanggal.value,
    skema: f.skema.value,
    netHari: f.netHari.value === 'manual' ? '' : f.netHari.value,
    jatuhTempo: f.jatuhTempo.value,
    dpPersen: f.dpPersen.value,
    refPo: f.refPo.value,
    refDpId: f.refDpId.value,
    diskonPersen: f.diskonAktif.checked ? f.diskonPersen.value : '',
    diskonHari: f.diskonHari.value,
    pic: f.pic.value,
    alamat: f.alamat.value,
    penandatangan: f.penandatangan.value,
    kenaPpn: f.kenaPpn.checked,
    tampilPpn: f.tampilPpn.value,
    npwp: f.npwp.value,
    nitku: f.nitku.value,
    bank: f.bank.value,
    nomorRekening: f.nomorRekening.value,
    atasNama: f.atasNama.value,
    catatan: f.catatan.value,
    items: st.invItems.map((i) => ({
      jenis: i.jenis || 'barang',
      itemId: i.itemId,
      nama: i.nama,
      satuan: i.satuan,
      qty: i.qty,
      harga: i.harga,
    })),
  };
  const hasil = await simpanInvoice(data);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (modalState === st) tutupModal();
  tampilkanToast(hasil.pesan, 'ok');
  bukaSubDokumen('invoice');
}

export { bukaFormInvoice, simpanFormInvoice };
