import {
  htmlGambarTtd,
  idPenandatanganAman,
  namaPenandatangan,
} from '../config/penandatangan.js';
import { PROFIL_PERUSAHAAN } from '../config/perusahaan.js';
import { MASA_BERLAKU_HARI } from '../data/barang.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from './format.js';
import { htmlBarisPpnLembar, penawaranKenaPpn } from './pajak.js';
import { formatAngka } from '../produksi/perhitungan.js';

function renderLembarPenawaran(q) {
  const p = PROFIL_PERUSAHAAN;
  const baris = q.items
    .map(function (item, idx) {
      return (
        '<tr>' +
        '<td class="kolom-no">' +
        (idx + 1) +
        '</td>' +
        '<td>' +
        escapeHtml(item.nama) +
        '</td>' +
        '<td class="kolom-angka">' +
        formatAngka(item.qty) +
        '</td>' +
        '<td>' +
        escapeHtml(item.satuan) +
        '</td>' +
        '<td class="kolom-uang">' +
        formatRupiah(item.harga) +
        '</td>' +
        '<td class="kolom-uang">' +
        formatRupiah(item.total) +
        '</td>' +
        '</tr>'
      );
    })
    .join('');

  const barisTotal = penawaranKenaPpn(q)
    ? htmlBarisPpnLembar(q, 5) +
      ('<tr class="baris-grand"><td colspan="5" class="label-total">Grand Total</td>' +
        '<td class="kolom-uang">') +
      formatRupiah(q.grandTotal) +
      '</td></tr>'
    : '<tr class="baris-grand"><td colspan="5" class="label-total">Total</td>' +
      '<td class="kolom-uang">' +
      formatRupiah(q.subtotal) +
      '</td></tr>';

  const alamatKlien = escapeHtml(q.alamat).replace(/\n/g, '<br>');
  const idPenanda = idPenandatanganAman(q.penandatangan);
  const picKlien = q.pic ? '<div>Up. ' + escapeHtml(q.pic) + '</div>' : '';

  return (
    '<div class="lembar-cetak lembar-sph">' +
    '<div class="kop-surat">' +
    '<img class="kop-logo" src="' +
    escapeHtml(p.logo) +
    '" alt="" onerror="this.style.display=\'none\'">' +
    '<div class="kop-teks">' +
    '<div>' +
    escapeHtml(p.alamat) +
    '</div>' +
    '<div>Telp. ' +
    escapeHtml(p.telepon) +
    ' | ' +
    escapeHtml(p.email) +
    '</div>' +
    '</div>' +
    '</div>' +
    '<h1 class="judul-dokumen">SURAT PENAWARAN HARGA</h1>' +
    '<table class="meta-dokumen"><tbody>' +
    '<tr><td>Nomor</td><td>:</td><td>' +
    escapeHtml(q.noSph) +
    '</td></tr>' +
    '<tr><td>Tanggal</td><td>:</td><td>' +
    formatTanggalIndonesia(q.tanggal) +
    '</td></tr>' +
    '<tr><td>Berlaku s/d</td><td>:</td><td>' +
    formatTanggalIndonesia(q.berlakuSampai) +
    '</td></tr>' +
    '</tbody></table>' +
    '<div class="tujuan-dokumen">' +
    '<div>Kepada Yth.</div>' +
    '<div class="tujuan-nama">' +
    escapeHtml(q.klien) +
    '</div>' +
    picKlien +
    '<div>' +
    alamatKlien +
    '</div>' +
    '</div>' +
    '<p>Dengan hormat, bersama ini kami sampaikan penawaran harga sebagai berikut:</p>' +
    '<table class="tabel-cetak"><thead><tr>' +
    '<th class="kolom-no">No</th><th>Deskripsi Barang</th><th>Qty</th><th>Satuan</th>' +
    '<th>Harga Satuan</th><th>Jumlah</th>' +
    '</tr></thead><tbody>' +
    baris +
    '</tbody>' +
    '<tfoot>' +
    barisTotal +
    '</tfoot></table>' +
    '<p class="keterangan">Penawaran ini berlaku ' +
    MASA_BERLAKU_HARI +
    ' hari sejak tanggal terbit, yaitu sampai dengan ' +
    formatTanggalIndonesia(q.berlakuSampai) +
    '.</p>' +
    ('<p>Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya ' +
      'kami ucapkan terima kasih.</p>') +
    '<div class="blok-ttd">' +
    '<div class="ttd-kolom"><div>Hormat kami,</div><div class="ttd-ruang">' +
    htmlGambarTtd(idPenanda) +
    '</div>' +
    '<div class="ttd-nama">' +
    escapeHtml(namaPenandatangan(idPenanda)) +
    '</div><div>' +
    escapeHtml(p.nama) +
    '</div></div>' +
    '</div>' +
    '</div>'
  );
}

export { renderLembarPenawaran };
