import { idPenandatanganAman, namaPenandatangan } from '../config/penandatangan.js';
import { PROFIL_PERUSAHAAN } from '../config/perusahaan.js';
import { cocokInvoiceCustomer, cocokKlien } from '../customer/riwayat.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { renderLembarPenawaran } from '../dokumen/cetak-penawaran.js';
import { renderLembarSuratJalan } from '../dokumen/cetak-surat-jalan.js';
import { renderLembarInvoice } from '../invoice/cetak.js';
import { renderLembarLaporanServis } from '../servis/cetak.js';

const UKURAN_HALAMAN = {
  a4: {
    lebarMm: 210,
    tinggiMm: 297,
    lebarPx: 794,
    tinggiPx: 1123,
    paddingPx: '57px 57px 68px',
  },
  sj: { lebarMm: 218, tinggiMm: 137, lebarPx: 824, tinggiPx: 518, paddingPx: '23px 30px' },
};
const LEBAR_HALAMAN_PX = UKURAN_HALAMAN.a4.lebarPx;
const TINGGI_HALAMAN_PX = UKURAN_HALAMAN.a4.tinggiPx;
const BATAS_TUNGGU_GAMBAR_MS = 4000;
const PANJANG_MAKS_NAMA_FILE = 120;

const JENIS_BAGIKAN = {
  sph: {
    koleksi: 'quotations',
    judul: 'Surat Penawaran Harga',
    nomor: function (d) {
      return d.noSph;
    },
    layak: function (d) {
      return !!d.noSph;
    },
    render: function (d) {
      return renderLembarPenawaran(d);
    },
  },
  sj: {
    koleksi: 'deliveryOrders',
    judul: 'Surat Jalan',
    nomor: function (d) {
      return d.noSj;
    },
    layak: function (d) {
      return d.status === 'Final' && !!d.noSj;
    },
    render: function (d) {
      return renderLembarSuratJalan(d);
    },
  },
  lks: {
    koleksi: 'serviceReports',
    judul: 'Laporan Kunjungan Servis',
    nomor: function (d) {
      return d.noLaporan;
    },
    layak: function (d) {
      return d.status === 'Final' && !!d.noLaporan;
    },
    render: function (d) {
      return renderLembarLaporanServis(d);
    },
  },
  inv: {
    koleksi: 'invoices',
    judul: 'Invoice',
    nomor: function (d) {
      return d.noInvoice;
    },
    layak: function (d) {
      return d.status === 'Final' && !!d.noInvoice;
    },
    render: function (d) {
      return renderLembarInvoice(d);
    },
  },
};

const cachePdf = { kunci: null, janji: null, file: null };

function bersihkanNamaFile(teks) {
  return String(teks || '')
    .replace(/["<>]/g, '')
    .replace(/[\\/:*?|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/-{2,}/g, '-')
    .slice(0, PANJANG_MAKS_NAMA_FILE)
    .replace(/^[\s-]+|[\s-]+$/g, '');
}

function normalisasiTelepon(teks) {
  let angka = String(teks || '').replace(/\D/g, '');
  if (!angka) return '';
  if (angka.indexOf('0') === 0) angka = '62' + angka.slice(1);
  else if (angka.indexOf('8') === 0) angka = '62' + angka;
  return angka;
}

function cariTeleponDokumen(dokumen, jenis) {
  const customers = dataApp.customers || [];
  if (jenis === 'inv') {
    const cocok = customers.filter(function (c) {
      return cocokInvoiceCustomer(c, dokumen);
    });
    return cocok.length === 1 ? normalisasiTelepon(cocok[0].telepon) : '';
  }
  const customer = customers.find(function (c) {
    return cocokKlien(c, dokumen);
  });
  return customer ? normalisasiTelepon(customer.telepon) : '';
}

function getDokumenBagikan(jenis, id, opsi) {
  const def = JENIS_BAGIKAN[jenis];
  if (!def) return { ok: false, pesan: 'Jenis dokumen tidak dikenal' };
  const record = cariRecord(def.koleksi, id);
  if (!record) return { ok: false, pesan: def.judul + ' tidak ditemukan' };
  const draf = !!(opsi && opsi.draf) && jenis === 'sj' && record.status === 'Draft';
  if (!draf && !def.layak(record))
    return { ok: false, pesan: def.judul + ' belum diterbitkan' };

  const nomor = draf ? 'DRAFT' : def.nomor(record);
  const klien = record.klien || '';
  const penanda = namaPenandatangan(
    jenis === 'inv' ? idPenandatanganAman(record.penandatangan) : record.penandatangan
  );
  const penutup = (penanda ? penanda + '\n' : '') + PROFIL_PERUSAHAAN.nama;
  const pembuka = 'Yth. ' + (klien || 'Bapak/Ibu') + ',\n\n';
  const inti =
    'Terlampir ' + def.judul + ' Nomor ' + nomor + ' dari ' + PROFIL_PERUSAHAAN.nama + '.';

  return {
    ok: true,
    pesan: '',
    data: {
      jenis: jenis,
      id: id,
      judul: def.judul,
      nomor: nomor,
      klien: klien,
      namaFile: bersihkanNamaFile(nomor + (klien ? ' - ' + klien : '')) + '.pdf',
      html: def.render(record),
      telepon: cariTeleponDokumen(record, jenis),
      subjek: def.judul + ' ' + nomor + ' - ' + PROFIL_PERUSAHAAN.nama,
      teksWa: pembuka + inti + '\n\nTerima kasih.\n' + penutup,
      teksEmail:
        pembuka +
        inti +
        '\n\nAtas perhatian dan kerja samanya kami ucapkan terima kasih.\n\nHormat kami,\n' +
        penutup,
    },
  };
}

export { BATAS_TUNGGU_GAMBAR_MS, JENIS_BAGIKAN, UKURAN_HALAMAN, cachePdf, getDokumenBagikan };
