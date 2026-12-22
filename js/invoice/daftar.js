import { htmlAksiBagikan } from '../bagikan/dialog.js';
import { formatRupiah } from '../dokumen/format.js';
import {
  badgeStatus,
  fieldHtml,
  htmlTombol,
  kakiFormHtml,
  kartuAngka,
  opsiSelect,
} from '../inti/elemen.js';
import { bukaModal } from '../inti/modal.js';
import { getSuratJalanSiapInvoice } from './aturan.js';
import { isInvoiceJatuhTempo } from './transaksi.js';

function badgeInvoice(inv) {
  if (inv.status === 'Draft') return badgeStatus('Draft');
  if (inv.statusPembayaran === 'Lunas') return '<span class="badge badge-ok">Lunas</span>';
  if (isInvoiceJatuhTempo(inv))
    return '<span class="badge badge-bahaya">Lewat jatuh tempo</span>';
  return '<span class="badge badge-peringatan">Belum Lunas</span>';
}

function aksiInvoiceHtml(inv) {
  const id = { id: inv.id };
  const kecil = 'tombol-kecil';
  const aksi = [];
  if (inv.status !== 'Final') aksi.push(htmlTombol('Detail', 'inv-detail', id, kecil));
  if (inv.status === 'Draft') {
    aksi.push(htmlTombol('Ubah', 'inv-ubah', id, kecil));
    aksi.push(htmlTombol('Terbitkan', 'inv-terbit', id, kecil + ' tombol-utama'));
    aksi.push(htmlTombol('Hapus', 'inv-hapus', id, kecil + ' tombol-bahaya'));
  } else if (inv.status === 'Final') {
    aksi.push(htmlAksiBagikan('inv', inv.id));
    if (inv.statusPembayaran !== 'Lunas')
      aksi.push(htmlTombol('Tandai Lunas', 'inv-lunas', id, kecil + ' tombol-utama'));
  }
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function ringkasanInvoiceHtml(daftar) {
  const final = daftar.filter((i) => i.status === 'Final');
  const belum = final.filter((i) => i.statusPembayaran !== 'Lunas');
  const lunas = final.filter((i) => i.statusPembayaran === 'Lunas');
  const lewat = belum.filter((i) => isInvoiceJatuhTempo(i));
  const jumlah = (arr) =>
    formatRupiah(arr.reduce((n, i) => n + (Number(i.grandTotal) || 0), 0));
  const kartu = (label, arr, nada) =>
    kartuAngka(label + ' (' + arr.length + ')', jumlah(arr), nada);
  return (
    '<div class="grid-kartu inv-metrics">' +
    kartu('Total tagihan', final) +
    kartu('Lunas', lunas) +
    kartu('Piutang', belum, belum.length ? 'peringatan' : '') +
    kartu('Lewat jatuh tempo', lewat, lewat.length ? 'bahaya' : '') +
    '</div>'
  );
}

function bukaPilihSuratJalanInvoice() {
  const daftar = getSuratJalanSiapInvoice();
  const html = daftar.length
    ? '<form data-form="inv-pilih-sj">' +
      fieldHtml(
        'Surat Jalan Final',
        '<select class="input" name="suratJalanId" required>' +
          opsiSelect(
            daftar.map((s) => ({ nilai: s.id, label: s.noSj + ' - ' + s.klien })),
            '',
            'Pilih Surat Jalan...'
          ) +
          '</select>'
      ) +
      ('<p class="info">Barang dan jumlah mengikuti Surat Jalan. Harga dapat ' +
        'dilengkapi sebelum Invoice disimpan.</p>') +
      kakiFormHtml('Lanjut') +
      '</form>'
    : '<div class="kosong">Tidak ada Surat Jalan Final yang belum memiliki Invoice.</div>' +
      '<div class="modal-kaki">' +
      htmlTombol('Tutup', 'tutup-modal') +
      '</div>';
  bukaModal('Buat Invoice dari Surat Jalan', html, { jenis: 'inv-pilih-sj' });
}

export { aksiInvoiceHtml, badgeInvoice, bukaPilihSuratJalanInvoice, ringkasanInvoiceHtml };
