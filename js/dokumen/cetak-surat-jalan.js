import {
  htmlGambarTtd,
  idPenandatanganAman,
  namaPenandatangan,
} from '../config/penandatangan.js';
import { PROFIL_PERUSAHAAN } from '../config/perusahaan.js';
import { cariRecord } from '../data/penyimpanan.js';
import { cetakArea, siapkanAreaCetak } from './cetak.js';
import { escapeHtml, formatTanggalIndonesia } from './format.js';
import { formatAngka } from '../produksi/perhitungan.js';

function renderLembarSuratJalan(sj) {
  const p = PROFIL_PERUSAHAAN;
  const idPenanda = idPenandatanganAman(sj.penandatangan);
  const baris = sj.items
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
        '</tr>'
      );
    })
    .join('');

  const refSph = sj.refSph
    ? '<tr><td>Ref. Penawaran</td><td>:</td><td>' + escapeHtml(sj.refSph) + '</td></tr>'
    : '';
  const kurir = sj.kurirTeknisi
    ? '<tr><td>Pengirim</td><td>:</td><td>' + escapeHtml(sj.kurirTeknisi) + '</td></tr>'
    : '';

  return (
    '<div class="lembar-cetak lembar-sj">' +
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
    '<h1 class="judul-dokumen">SURAT JALAN</h1>' +
    '<table class="meta-dokumen"><tbody>' +
    '<tr><td>Nomor</td><td>:</td><td>' +
    escapeHtml(sj.noSj || 'DRAFT') +
    '</td></tr>' +
    '<tr><td>Tanggal</td><td>:</td><td>' +
    formatTanggalIndonesia(sj.tanggal) +
    '</td></tr>' +
    refSph +
    kurir +
    '</tbody></table>' +
    '<div class="tujuan-dokumen">' +
    '<div>Kepada Yth.</div>' +
    '<div class="tujuan-nama">' +
    escapeHtml(sj.klien) +
    '</div>' +
    '<div>' +
    escapeHtml(sj.alamat).replace(/\n/g, '<br>') +
    '</div>' +
    '</div>' +
    '<p>Mohon diterima barang-barang berikut dalam keadaan baik dan cukup:</p>' +
    '<table class="tabel-cetak"><thead><tr>' +
    '<th class="kolom-no">No</th><th>Nama Barang</th><th>Qty</th><th>Satuan</th>' +
    '</tr></thead><tbody>' +
    baris +
    '</tbody></table>' +
    '<div class="blok-ttd blok-ttd-tiga">' +
    '<div class="ttd-kolom"><div>Dibuat oleh,</div><div class="ttd-ruang">' +
    htmlGambarTtd(idPenanda) +
    '</div>' +
    '<div class="ttd-nama">' +
    escapeHtml(namaPenandatangan(idPenanda)) +
    '</div></div>' +
    '<div class="ttd-kolom"><div>Pengirim,</div><div class="ttd-ruang"></div>' +
    '<div class="ttd-nama">(.....................)</div></div>' +
    '<div class="ttd-kolom"><div>Penerima,</div><div class="ttd-ruang"></div>' +
    '<div class="ttd-nama">(.....................)</div></div>' +
    '</div>' +
    '</div>'
  );
}

function cetakSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return { ok: false, pesan: 'Surat Jalan tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarSuratJalan(sj)));
  return { ok: true, pesan: '' };
}

export { cetakSuratJalan, renderLembarSuratJalan };
