import {
  htmlGambarTtd,
  idPenandatanganAman,
  namaPenandatangan,
} from '../config/penandatangan.js';
import { PROFIL_PERUSAHAAN } from '../config/perusahaan.js';
import { cariRecord } from '../data/penyimpanan.js';
import { cetakArea, siapkanAreaCetak } from '../dokumen/cetak.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from '../dokumen/format.js';
import { htmlBarisPpnLembar } from '../dokumen/pajak.js';
import { labelSyaratInvoice, skemaInvoice, tambahHariIso } from './aturan.js';
import { formatAngka } from '../produksi/perhitungan.js';

function susunTabelInvoice(inv, barisBarang, rincianPpn) {
  const skema = skemaInvoice(inv);
  const baris = function (label, nilai, kelas) {
    return (
      '<tr' +
      (kelas ? ' class="' + kelas + '"' : '') +
      '><td colspan="5" class="label-total">' +
      escapeHtml(label) +
      '</td><td class="kolom-uang">' +
      nilai +
      '</td></tr>'
    );
  };
  if (skema === 'dp') {
    const rujukan = inv.refPo
      ? 'Purchase Order (PO) No. ' + inv.refPo
      : inv.refSph
        ? 'Penawaran No. ' + inv.refSph
        : 'pesanan ' + inv.klien;
    const uraian =
      'Pembayaran DP ' +
      inv.dpPersen +
      '% untuk ' +
      escapeHtml(rujukan) +
      '<br>Dari total pesanan ' +
      formatRupiah(inv.totalPenuh);
    return {
      baris:
        '<tr><td class="kolom-no">1</td><td>' +
        uraian +
        '</td><td class="kolom-angka">1</td><td></td><td class="kolom-uang">' +
        formatRupiah(inv.grandTotal) +
        '</td><td class="kolom-uang">' +
        formatRupiah(inv.grandTotal) +
        '</td></tr>',
      footer: baris('Total Tagihan', formatRupiah(inv.grandTotal), 'baris-grand'),
    };
  }
  if (skema === 'pelunasan') {
    return {
      baris: barisBarang,
      footer:
        rincianPpn +
        baris(inv.kenaPpn !== false ? 'Grand Total' : 'Total', formatRupiah(inv.totalPenuh)) +
        baris(
          'Dikurangi DP (Invoice No. ' + inv.refDpNo + ')',
          '-' + formatRupiah(inv.potongan)
        ) +
        baris('Sisa Tagihan', formatRupiah(inv.grandTotal), 'baris-grand'),
    };
  }
  return {
    baris: barisBarang,
    footer: rincianPpn + baris('Total Tagihan', formatRupiah(inv.grandTotal), 'baris-grand'),
  };
}

function catatanDiskonInvoice(inv) {
  if (!(Number(inv.diskonPersen) > 0)) return '';
  const batas = formatTanggalIndonesia(tambahHariIso(inv.tanggal, inv.diskonHari));
  const nominal = formatRupiah(
    Math.round((Number(inv.grandTotal) * Number(inv.diskonPersen)) / 100)
  );
  return (
    '<p class="keterangan">Syarat pembayaran ' +
    escapeHtml(labelSyaratInvoice(inv)) +
    ': potongan ' +
    formatAngka(inv.diskonPersen) +
    '% (' +
    nominal +
    ') apabila dilunasi paling lambat ' +
    batas +
    '. Setelah tanggal tersebut, pembayaran penuh paling lambat ' +
    formatTanggalIndonesia(inv.jatuhTempo) +
    '.</p>'
  );
}

function renderLembarInvoice(inv) {
  const p = PROFIL_PERUSAHAAN;
  const penanda = idPenandatanganAman(inv.penandatangan);
  const barang = inv.items.filter(function (item) {
    return item.jenis !== 'jasa';
  });
  const jasa = inv.items.filter(function (item) {
    return item.jenis === 'jasa';
  });
  let nomor = 0;
  const barisItem = function (item) {
    nomor += 1;
    return (
      '<tr><td class="kolom-no">' +
      nomor +
      '</td><td>' +
      escapeHtml(item.nama) +
      '</td><td class="kolom-angka">' +
      formatAngka(item.qty) +
      '</td><td>' +
      escapeHtml(item.satuan) +
      '</td><td class="kolom-uang">' +
      formatRupiah(item.harga) +
      '</td><td class="kolom-uang">' +
      formatRupiah(item.total) +
      '</td></tr>'
    );
  };
  const kelompok = function (judul) {
    return '<tr><td colspan="6"><strong>' + judul + '</strong></td></tr>';
  };
  const baris = jasa.length
    ? (barang.length ? kelompok('Barang') + barang.map(barisItem).join('') : '') +
      kelompok('Jasa') +
      jasa.map(barisItem).join('')
    : barang.map(barisItem).join('');
  const jumlahKelompok = function (daftar) {
    return daftar.reduce(function (n, item) {
      return n + Number(item.total);
    }, 0);
  };
  const barisSubtotal = function (label, nilai) {
    return (
      '<tr><td colspan="5" class="label-total">' +
      label +
      '</td><td class="kolom-uang">' +
      formatRupiah(nilai) +
      '</td></tr>'
    );
  };
  const meta = function (label, nilai) {
    return (
      '<tr><td>' +
      escapeHtml(label) +
      '</td><td>:</td><td>' +
      escapeHtml(nilai) +
      '</td></tr>'
    );
  };
  const total =
    (jasa.length && barang.length
      ? barisSubtotal('Subtotal Barang', jumlahKelompok(barang)) +
        barisSubtotal('Subtotal Jasa', jumlahKelompok(jasa))
      : '') + htmlBarisPpnLembar(inv, 5);
  const rekening =
    inv.bank && inv.nomorRekening && inv.atasNama
      ? '<div class="keterangan"><strong>Informasi pembayaran</strong><div>Bank: ' +
        escapeHtml(inv.bank) +
        '</div><div>No. rekening: ' +
        escapeHtml(inv.nomorRekening) +
        '</div><div>Atas nama: ' +
        escapeHtml(inv.atasNama) +
        '</div></div>'
      : '';
  const bagianTabel = susunTabelInvoice(inv, baris, total);
  return (
    '<div class="lembar-cetak lembar-inv lembar-sph"><div class="kop-surat">' +
    '<img class="kop-logo" src="' +
    escapeHtml(p.logo) +
    '" alt=""><div class="kop-teks"><div>' +
    escapeHtml(p.alamat) +
    '</div><div>Telp. ' +
    escapeHtml(p.telepon) +
    ' | ' +
    escapeHtml(p.email) +
    '</div></div></div>' +
    '<h1 class="judul-dokumen">INVOICE</h1><table class="meta-dokumen"><tbody>' +
    meta('Nomor', inv.noInvoice || 'DRAFT') +
    meta('Tanggal', formatTanggalIndonesia(inv.tanggal)) +
    meta('Jatuh tempo', formatTanggalIndonesia(inv.jatuhTempo)) +
    (labelSyaratInvoice(inv) ? meta('Syarat pembayaran', labelSyaratInvoice(inv)) : '') +
    (inv.refSj ? meta('Ref. Surat Jalan', inv.refSj) : '') +
    (inv.refSph ? meta('Ref. Penawaran', inv.refSph) : '') +
    '</tbody></table>' +
    '<div class="tujuan-dokumen"><div>Ditagihkan kepada</div><div class="tujuan-nama">' +
    escapeHtml(inv.klien) +
    '</div>' +
    (inv.pic ? '<div>Up. ' + escapeHtml(inv.pic) + '</div>' : '') +
    '<div>' +
    escapeHtml(inv.alamat).replace(/\n/g, '<br>') +
    '</div>' +
    (inv.npwp ? '<div>NPWP: ' + escapeHtml(inv.npwp) + '</div>' : '') +
    (inv.nitku ? '<div>NITKU: ' + escapeHtml(inv.nitku) + '</div>' : '') +
    '</div>' +
    '<table class="tabel-cetak"><thead><tr><th class="kolom-no">No</th><th>' +
    (jasa.length ? 'Deskripsi Barang / Jasa' : 'Deskripsi Barang') +
    ('</th><th>Qty</th><th>Satuan</th><th>Harga Satuan</th><th>Jumlah</th></tr>' +
      '</thead><tbody>') +
    bagianTabel.baris +
    '</tbody><tfoot>' +
    bagianTabel.footer +
    '</tfoot></table>' +
    catatanDiskonInvoice(inv) +
    rekening +
    (inv.catatan
      ? '<p class="keterangan">' + escapeHtml(inv.catatan).replace(/\n/g, '<br>') + '</p>'
      : '') +
    ('<div class="blok-ttd"><div class="ttd-kolom"><div>Hormat kami,</div>' +
      '<div class="ttd-ruang">') +
    htmlGambarTtd(penanda) +
    '</div><div class="ttd-nama">' +
    escapeHtml(namaPenandatangan(penanda)) +
    '</div><div>' +
    escapeHtml(p.nama) +
    '</div></div></div></div>'
  );
}

function cetakInvoice(id) {
  const inv = cariRecord('invoices', id);
  if (!inv) return { ok: false, pesan: 'Invoice tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarInvoice(inv)));
  return { ok: true, pesan: '' };
}

export { cetakInvoice, renderLembarInvoice };
