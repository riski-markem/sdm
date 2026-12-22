import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah } from './format.js';
import { docSearchBlock } from './pencarian.js';
import { fieldCustomerHtml } from './pilih-customer.js';
import { fieldHtml, htmlTombol, isiElemen, opsiBarang } from '../inti/elemen.js';
import { modalState } from '../inti/modal.js';
import { formatAngka } from '../produksi/perhitungan.js';

function barisBaru(jenis) {
  if (jenis === 'sph') return { itemId: '', qty: 1, harga: '' };
  if (jenis === 'lks') return { itemId: '', qty: 1 };
  return { itemId: '', qty: 1, sn: '' };
}

function docItemInfo(item) {
  const m = cariRecord('masterItems', item.itemId);
  return m
    ? 'Stok saat ini: ' + formatAngka(m.stok) + ' ' + (m.satuan || '')
    : 'Pilih barang untuk melihat stok.';
}
function htmlDocItem(jenis, item, idx) {
  const sph = jenis === 'sph';
  return (
    '<div class="baris-item doc-item" data-baris="' +
    idx +
    '"><div class="doc-item-head"><strong>Barang ' +
    (idx + 1) +
    '</strong>' +
    htmlTombol('Hapus', 'hapus-baris', { idx: idx }, 'tombol-kecil tombol-bahaya') +
    '</div>' +
    docSearchBlock('Cari kode atau nama barang', 'barang') +
    fieldHtml(
      'Barang',
      '<select class="input" data-field="itemId">' + opsiBarang(item.itemId) + '</select>',
      'doc-item-wide'
    ) +
    '<small class="doc-item-stock" data-doc-stock>' +
    escapeHtml(docItemInfo(item)) +
    '</small>' +
    fieldHtml(
      'Jumlah',
      '<input class="input" type="number" min="1" step="1" data-field="qty" value="' +
        escapeHtml(item.qty) +
        '">'
    ) +
    (sph
      ? fieldHtml(
          'Harga satuan (Rp)',
          '<input class="input" type="number" min="0" step="1" data-field="harga" value="' +
            escapeHtml(item.harga) +
            '">'
        ) +
        '<div class="doc-item-total"><span>Total baris</span><strong data-jumlah>' +
        formatRupiah(Number(item.qty) * Number(item.harga)) +
        '</strong></div>'
      : fieldHtml(
          'Serial number / catatan',
          '<textarea class="input" rows="2" data-field="sn">' +
            escapeHtml(item.sn) +
            '</textarea>',
          'doc-item-wide'
        )) +
    '</div>'
  );
}
function docCustomerSearch(klien) {
  return (
    docSearchBlock('Cari nama customer', 'customer') + fieldCustomerHtml(klien, '', true)
  );
}

function htmlBarisItem(jenis, item, idx) {
  if (jenis === 'sph' || jenis === 'sj') return htmlDocItem(jenis, item, idx);
  if (jenis === 'lks')
    return (
      '<div class="baris-item doc-item lks-item" data-baris="' +
      idx +
      '"><div class="doc-item-head"><strong>Sparepart ' +
      (idx + 1) +
      '</strong>' +
      htmlTombol('Hapus', 'hapus-baris', { idx: idx }, 'tombol-kecil tombol-bahaya') +
      '</div>' +
      docSearchBlock('Cari kode atau nama sparepart', 'barang') +
      fieldHtml(
        'Barang',
        '<select class="input" data-field="itemId">' + opsiBarang(item.itemId) + '</select>',
        'doc-item-wide'
      ) +
      '<small class="doc-item-stock" data-doc-stock>' +
      escapeHtml(docItemInfo(item)) +
      '</small>' +
      fieldHtml(
        'Jumlah',
        '<input class="input" type="number" min="1" step="1" data-field="qty" value="' +
          escapeHtml(item.qty) +
          '">',
        'doc-item-wide'
      ) +
      '</div>'
    );
  let html =
    '<div class="baris-item' +
    (jenis === 'lks' ? ' baris-item-ringkas' : '') +
    '" data-baris="' +
    idx +
    '">' +
    '<select class="input" data-field="itemId" aria-label="Barang">' +
    opsiBarang(item.itemId) +
    '</select>' +
    ('<input class="input" type="number" min="1" step="1" data-field="qty" ' +
      'aria-label="Jumlah" placeholder="Qty" value="') +
    escapeHtml(item.qty) +
    '">';
  if (jenis === 'sph') {
    html +=
      '<input class="input" type="number" min="0" step="1" data-field="harga" ' +
      'aria-label="Harga satuan" placeholder="Harga satuan" value="' +
      escapeHtml(item.harga) +
      '">' +
      '<span class="jumlah-baris" data-jumlah>' +
      formatRupiah(Math.round(Number(item.qty) * Number(item.harga)) || 0) +
      '</span>';
  } else if (jenis === 'sj') {
    html +=
      '<textarea class="input" rows="1" data-field="sn" aria-label="Serial number / ' +
      'catatan" placeholder="Serial number / catatan">' +
      escapeHtml(item.sn) +
      '</textarea>';
  }
  html +=
    '<button type="button" class="tombol tombol-kecil tombol-bahaya" ' +
    'data-aksi="hapus-baris" data-idx="' +
    idx +
    '">Hapus</button></div>';
  return html;
}

function renderBarisEditor() {
  if (!modalState || !modalState.items) return;
  isiElemen(
    'editor-baris',
    modalState.items
      .map(function (item, idx) {
        return htmlBarisItem(modalState.jenis, item, idx);
      })
      .join('')
  );
}

export { barisBaru, docCustomerSearch, docItemInfo, renderBarisEditor };
