import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah } from '../dokumen/format.js';
import { opsiCustomer } from '../dokumen/pilih-customer.js';
import { htmlTotalPenawaran } from '../dokumen/ringkasan.js';
import { fieldHtml, htmlTombol, isiElemen, opsiBarang, opsiSelect } from '../inti/elemen.js';
import { modalState } from '../inti/modal.js';
import { KLIEN_MANUAL } from '../inti/state.js';
import { hitungTotalInvoice } from './aturan.js';
import { htmlRingkasSkemaInvoice } from './skema.js';

function fieldCustomerInvoice(inv) {
  const customer = inv.customerId ? cariRecord('customers', inv.customerId) : null;
  const manual = !customer && !!inv.klien;
  const opsi = opsiCustomer(customer ? customer.id : '');
  opsi.push({ nilai: KLIEN_MANUAL, label: 'Tulis nama manual (di luar master)' });
  return (
    fieldHtml(
      'Customer',
      '<select class="input" name="customerId" required data-pilih-customer>' +
        opsiSelect(
          opsi,
          customer ? customer.id : manual ? KLIEN_MANUAL : '',
          'Pilih customer...'
        ) +
        '</select>'
    ) +
    '<div data-klien-manual style="' +
    (manual ? '' : 'display:none') +
    '">' +
    fieldHtml(
      'Nama klien',
      '<input class="input" name="klien" maxlength="120" value="' +
        escapeHtml(manual ? inv.klien : '') +
        '">'
    ) +
    '</div>'
  );
}

function barisInvoiceBaru() {
  return { jenis: 'barang', itemId: '', qty: 1, harga: '' };
}

function barisJasaInvoiceBaru() {
  return { jenis: 'jasa', itemId: '', nama: '', satuan: 'Paket', qty: 1, harga: '' };
}

function htmlBarisInvoice(item, idx, terkait) {
  const jasa = item.jenis === 'jasa';
  const terkaitBarang = terkait && !jasa;
  const uraian = jasa
    ? fieldHtml(
        'Uraian jasa',
        '<input class="input" type="text" data-inv-field="nama" maxlength="150" ' +
          'required placeholder="Contoh: Jasa instalasi mesin" value="' +
          escapeHtml(item.nama || '') +
          '">',
        'doc-item-wide'
      ) +
      fieldHtml(
        'Satuan',
        '<input class="input" type="text" data-inv-field="satuan" maxlength="20" ' +
          'required value="' +
          escapeHtml(item.satuan || '') +
          '">'
      )
    : fieldHtml(
        'Barang',
        terkaitBarang
          ? '<div class="output">' +
              escapeHtml(item.nama || item.itemId) +
              ' (' +
              escapeHtml(item.satuan || '-') +
              ')</div>'
          : '<select class="input" data-inv-field="itemId" required>' +
              opsiBarang(item.itemId) +
              '</select>',
        'doc-item-wide'
      );
  const hapus = terkaitBarang
    ? ''
    : htmlTombol('Hapus', 'inv-hapus-baris', { idx: idx }, 'tombol-kecil tombol-bahaya');
  return (
    '<div class="baris-item doc-item inv-item" data-inv-baris="' +
    idx +
    '"><div class="doc-item-head"><strong>' +
    (jasa ? 'Jasa ' : 'Barang ') +
    (idx + 1) +
    '</strong>' +
    hapus +
    '</div>' +
    uraian +
    fieldHtml(
      'Jumlah',
      '<input class="input" type="number" data-inv-field="qty" min="1" step="1" ' +
        'required value="' +
        escapeHtml(item.qty) +
        '"' +
        (terkaitBarang ? ' readonly' : '') +
        '>'
    ) +
    fieldHtml(
      'Harga satuan (Rp)',
      '<input class="input" type="number" data-inv-field="harga" min="0" step="1" ' +
        'required value="' +
        escapeHtml(item.harga == null ? '' : item.harga) +
        '">'
    ) +
    ('<div class="doc-item-total"><span>Total baris</span><strong data-inv-jumlah>' +
      '-</strong></div></div>')
  );
}

function renderBarisInvoice() {
  if (!modalState || modalState.jenis !== 'inv') return;
  isiElemen(
    'editor-invoice',
    modalState.invItems
      .map((i, idx) => htmlBarisInvoice(i, idx, !!modalState.suratJalanId))
      .join('')
  );
  perbaruiTotalInvoice();
}

function perbaruiTotalInvoice() {
  if (!modalState || modalState.jenis !== 'inv') return;
  const form = document.querySelector('form[data-form="inv"]');
  if (!form) return;
  let lengkap = true;
  const items = modalState.invItems.map(function (i, idx) {
    const qty = Number(i.qty),
      harga = Number(i.harga);
    const punyaIsi =
      i.jenis === 'jasa'
        ? !!String(i.nama || '').trim() && !!String(i.satuan || '').trim()
        : !!i.itemId;
    const valid =
      punyaIsi &&
      Number.isSafeInteger(qty) &&
      qty > 0 &&
      i.harga != null &&
      String(i.harga).trim() !== '' &&
      Number.isSafeInteger(harga) &&
      harga >= 0 &&
      Number.isSafeInteger(qty * harga);
    const node = form.querySelector('[data-inv-baris="' + idx + '"] [data-inv-jumlah]');
    if (node) node.textContent = valid ? formatRupiah(qty * harga) : '-';
    if (!valid) lengkap = false;
    return { qty: valid ? qty : 0, harga: valid ? harga : 0 };
  });
  const ppn = form.elements.kenaPpn.checked;
  const total = hitungTotalInvoice(items, ppn);
  isiElemen(
    'total-invoice',
    lengkap && Number.isSafeInteger(total.grandTotal)
      ? htmlTotalPenawaran(total, ppn, form.elements.tampilPpn.value) +
          htmlRingkasSkemaInvoice(form, total)
      : '<p class="info">Lengkapi barang atau jasa, jumlah dan harga yang valid untuk ' +
          'menghitung total.</p>'
  );
}

export {
  barisInvoiceBaru,
  barisJasaInvoiceBaru,
  fieldCustomerInvoice,
  perbaruiTotalInvoice,
  renderBarisInvoice,
};
