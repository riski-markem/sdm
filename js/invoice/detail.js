import { bukaModalBagikan } from '../bagikan/dialog.js';
import { namaPenandatangan } from '../config/penandatangan.js';
import { itemDetail } from '../customer/detail.js';
import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from '../dokumen/format.js';
import { fieldHtml, kakiFormHtml, tabelHtml } from '../inti/elemen.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  bukaModal,
  konfirmasi,
  laporkanGagal,
  modalState,
  tampilkanToast,
} from '../inti/modal.js';
import { LABEL_SKEMA_INV, labelSyaratInvoice, skemaInvoice } from './aturan.js';
import { aksiInvoiceHtml, badgeInvoice } from './daftar.js';
import { htmlTotalInvoiceDetail, infoDiskonInvoice } from './skema.js';
import { tandaiInvoiceLunas, terbitkanInvoice } from './transaksi.js';
import { formatAngka, tanggalHariIni } from '../produksi/perhitungan.js';

function bukaDetailInvoice(id) {
  const inv = cariRecord('invoices', id);
  if (!inv) return laporkanGagal('Invoice tidak ditemukan');
  const nilai = (label, v) => itemDetail(label, escapeHtml(v || '-'));
  const grid =
    '<div class="detail-grid">' +
    nilai('Nomor', inv.noInvoice || 'DRAFT') +
    itemDetail('Status', badgeInvoice(inv)) +
    nilai('Customer', inv.klien) +
    nilai('Tanggal', formatTanggalIndonesia(inv.tanggal)) +
    nilai('Skema', LABEL_SKEMA_INV[skemaInvoice(inv)]) +
    nilai('Jatuh tempo', formatTanggalIndonesia(inv.jatuhTempo)) +
    nilai('Syarat pembayaran', labelSyaratInvoice(inv)) +
    nilai(
      'Tanggal bayar',
      inv.tanggalBayar ? formatTanggalIndonesia(inv.tanggalBayar) : '-'
    ) +
    (inv.statusPembayaran === 'Lunas'
      ? nilai(
          'Dibayar',
          formatRupiah(Number(inv.grandTotal) - Number(inv.diskonDiberikan || 0)) +
            (inv.diskonDiberikan ? ' (diskon ' + formatRupiah(inv.diskonDiberikan) + ')' : '')
        )
      : '') +
    nilai('Ref. Surat Jalan', inv.refSj) +
    nilai('Ref. Penawaran', inv.refSph) +
    nilai('Alamat', inv.alamat) +
    nilai('NPWP', inv.npwp) +
    nilai('NITKU', inv.nitku) +
    nilai('PIC', inv.pic) +
    nilai('Bank', inv.bank) +
    nilai('Rekening', inv.nomorRekening) +
    nilai('Atas nama', inv.atasNama) +
    nilai('Penandatangan', namaPenandatangan(inv.penandatangan)) +
    nilai('Catatan', inv.catatan) +
    '</div>';
  const tabel = tabelHtml(
    [
      { label: 'Barang' },
      { label: 'Jumlah' },
      { label: 'Harga', kelas: 'angka' },
      { label: 'Total', kelas: 'angka' },
    ],
    (inv.items || []).map((i) => [
      escapeHtml(i.nama),
      escapeHtml(formatAngka(i.qty) + ' ' + i.satuan),
      formatRupiah(i.harga),
      formatRupiah(i.total),
    ]),
    'Tidak ada barang'
  );
  bukaModal(
    'Detail Invoice',
    grid + tabel + htmlTotalInvoiceDetail(inv) + aksiInvoiceHtml(inv),
    { jenis: 'inv-detail', id: id },
    'besar'
  );
}

async function aksiTerbitInvoice(id) {
  const inv = cariRecord('invoices', id);
  if (!inv || inv.status !== 'Draft') return laporkanGagal('Invoice Draft tidak ditemukan');
  if (
    !(await konfirmasi(
      'Terbitkan Invoice',
      'Invoice untuk ' +
        inv.klien +
        ' sebesar ' +
        formatRupiah(inv.grandTotal) +
        ' akan menjadi Final dan tidak dapat diubah. Stok tidak berubah.',
      'Terbitkan'
    ))
  )
    return;
  const hasil = await terbitkanInvoice(id);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  segarkanTab();
  await bukaModalBagikan('inv', id);
}

function bukaFormLunasInvoice(id) {
  const inv = cariRecord('invoices', id);
  if (!inv || inv.status !== 'Final' || inv.statusPembayaran === 'Lunas')
    return laporkanGagal('Invoice belum lunas tidak ditemukan');
  const html =
    '<form data-form="inv-lunas"><p>' +
    escapeHtml(inv.noInvoice + ' - ' + inv.klien) +
    '</p><p>Total tagihan: <strong>' +
    formatRupiah(inv.grandTotal) +
    '</strong></p>' +
    infoDiskonInvoice(inv) +
    fieldHtml(
      'Tanggal pembayaran',
      '<input class="input" type="date" name="tanggalBayar" required min="' +
        escapeHtml(inv.tanggal) +
        '" max="' +
        escapeHtml(tanggalHariIni()) +
        '" value="' +
        escapeHtml(tanggalHariIni()) +
        '">'
    ) +
    ('<p class="info">Pastikan seluruh pembayaran sudah diterima. Status lunas belum ' +
      'dapat dibatalkan.</p>') +
    kakiFormHtml('Tandai Lunas') +
    '</form>';
  bukaModal('Konfirmasi Pembayaran', html, { jenis: 'inv-lunas', id: id });
}

async function simpanFormLunasInvoice(form) {
  const st = modalState;
  if (!st || st.jenis !== 'inv-lunas') return;
  const hasil = await tandaiInvoiceLunas(st.id, form.elements.tanggalBayar.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  segarkanTab();
  if (modalState === st) bukaDetailInvoice(st.id);
}

export { aksiTerbitInvoice, bukaDetailInvoice, bukaFormLunasInvoice, simpanFormLunasInvoice };
