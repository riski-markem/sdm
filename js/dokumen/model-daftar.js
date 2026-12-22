import { htmlAksiBagikan } from '../bagikan/dialog.js';
import { JENIS_BAGIKAN } from '../bagikan/dokumen.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from './format.js';
import { getDaftarPenawaran, isPenawaranKedaluwarsa } from './penawaran.js';
import { getDaftarSuratJalan } from './terbit-surat-jalan.js';
import { badgeStatus, htmlTombol } from '../inti/elemen.js';
import { uiState } from '../inti/state.js';
import {
  LABEL_SKEMA_INV,
  invoiceUntukSuratJalan,
  labelSyaratInvoice,
  skemaInvoice,
} from '../invoice/aturan.js';
import { aksiInvoiceHtml, badgeInvoice } from '../invoice/daftar.js';
import { getDaftarInvoice } from '../invoice/transaksi.js';
import { getDaftarLaporanServis } from '../servis/daftar.js';
import {
  lksActions,
  lksCondition,
  lksFollowBadge,
  lksMatchFollow,
} from '../servis/detail.js';

const JENIS_DOKUMEN = {
  penawaran: 'Penawaran',
  'surat-jalan': 'Surat Jalan',
  'laporan-servis': 'Laporan Servis',
  invoice: 'Invoice',
};

function aksiPenawaranHtml(q) {
  const kecil = 'tombol-kecil';
  const aksi = [
    JENIS_BAGIKAN.sph.layak(q)
      ? htmlAksiBagikan('sph', q.id)
      : htmlTombol('Cetak', 'sph-cetak', { id: q.id }, kecil),
  ];
  if (q.status !== 'Disetujui')
    aksi.push(htmlTombol('Ubah', 'sph-ubah', { id: q.id }, kecil));
  aksi.push(htmlTombol('Status', 'sph-status', { id: q.id }, kecil));
  if (q.status === 'Disetujui')
    aksi.push(htmlTombol('Buat SJ', 'sph-buat-sj', { id: q.id }, kecil + ' tombol-utama'));
  if (q.status === 'Draft')
    aksi.push(htmlTombol('Hapus', 'sph-hapus', { id: q.id }, kecil + ' tombol-bahaya'));
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function aksiSuratJalanHtml(sj) {
  const kecil = 'tombol-kecil';
  const aksi = [];
  if (sj.status === 'Draft') {
    aksi.push(
      htmlTombol('Terbitkan & Cetak', 'sj-terbit', { id: sj.id }, kecil + ' tombol-utama')
    );
    aksi.push(
      htmlTombol(
        'Pratinjau',
        'bagikan-langsung',
        { jenis: 'sj', id: sj.id, saluran: 'pratinjau', draf: '1' },
        kecil
      )
    );
    aksi.push(htmlTombol('Ubah', 'sj-ubah', { id: sj.id }, kecil));
    aksi.push(htmlTombol('Hapus', 'sj-hapus', { id: sj.id }, kecil + ' tombol-bahaya'));
  } else {
    aksi.push(
      JENIS_BAGIKAN.sj.layak(sj)
        ? htmlAksiBagikan('sj', sj.id)
        : htmlTombol('Cetak Ulang', 'sj-cetak', { id: sj.id }, kecil)
    );
    const inv = invoiceUntukSuratJalan(sj.id);
    aksi.push(
      inv
        ? htmlTombol('Lihat Invoice', 'inv-detail', { id: inv.id }, kecil)
        : htmlTombol('Buat Invoice', 'inv-dari-sj', { id: sj.id }, kecil + ' tombol-utama')
    );
  }
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function itemDokumenPenawaran(q) {
  return {
    jenis: 'penawaran',
    id: q.id,
    nomor: q.noSph,
    tanggal: q.tanggal,
    klien: q.klien,
    nilai: formatRupiah(q.grandTotal),
    badge: badgeStatus(q.status, isPenawaranKedaluwarsa(q)),
    rincian: [
      ['PIC', escapeHtml(q.pic || '-')],
      ['Berlaku sampai', formatTanggalIndonesia(q.berlakuSampai)],
    ],
    aksi: aksiPenawaranHtml(q),
  };
}

function itemDokumenSuratJalan(sj) {
  return {
    jenis: 'surat-jalan',
    id: sj.id,
    nomor: sj.noSj || 'DRAFT',
    tanggal: sj.tanggal,
    klien: sj.klien,
    nilai: '',
    badge: badgeStatus(sj.status),
    rincian: [
      ['Ref. Penawaran', escapeHtml(sj.refSph || '-')],
      ['Pengirim', escapeHtml(sj.kurirTeknisi || '-')],
    ],
    aksi: aksiSuratJalanHtml(sj),
  };
}

function itemDokumenServis(lap) {
  const tindakLanjut = lap.tanggalTindakLanjut
    ? formatTanggalIndonesia(lap.tanggalTindakLanjut)
    : 'Belum dijadwalkan';
  return {
    jenis: 'laporan-servis',
    id: lap.id,
    nomor: lap.noLaporan || 'DRAFT',
    tanggal: lap.tanggal,
    klien: lap.klien,
    nilai: '',
    badge: badgeStatus(lap.status) + ' ' + lksFollowBadge(lap),
    rincian: [
      [
        'Unit',
        escapeHtml(lap.unitMesin || 'Belum diisi') +
          (lap.serialUnit ? ' · SN ' + escapeHtml(lap.serialUnit) : ''),
      ],
      ['Kunjungan', escapeHtml(lap.jenisKunjungan || '-')],
      ['Teknisi', escapeHtml(lap.teknisi || '-')],
      ['Kondisi akhir', lksCondition(lap)],
      ['Tindak lanjut', tindakLanjut],
    ],
    aksi: lksActions(lap),
  };
}

function itemDokumenInvoice(inv) {
  const syarat = labelSyaratInvoice(inv);
  return {
    jenis: 'invoice',
    id: inv.id,
    nomor: inv.noInvoice || 'DRAFT',
    tanggal: inv.tanggal,
    klien: inv.klien,
    nilai: formatRupiah(inv.grandTotal),
    badge: badgeInvoice(inv),
    rincian: [
      ['Skema', escapeHtml(LABEL_SKEMA_INV[skemaInvoice(inv)])],
      [
        'Jatuh tempo',
        formatTanggalIndonesia(inv.jatuhTempo) +
          (syarat ? ' (' + escapeHtml(syarat) + ')' : ''),
      ],
      ['Ref. Surat Jalan', escapeHtml(inv.refSj || '-')],
    ],
    aksi: aksiInvoiceHtml(inv),
  };
}

function getDaftarDokumen() {
  const st = uiState.dokumen;
  const filter = { cari: st.cari };
  const tampil = function (jenis) {
    return !st.sub || st.sub === jenis;
  };
  const aktif = function (jenis) {
    return st.sub === jenis;
  };
  const lolos = function (rec) {
    return !st.draft || rec.status === 'Draft';
  };
  const hasil = [];
  if (tampil('penawaran'))
    getDaftarPenawaran(filter)
      .filter(lolos)
      .forEach(function (q) {
        hasil.push(itemDokumenPenawaran(q));
      });
  if (tampil('surat-jalan'))
    getDaftarSuratJalan(filter)
      .filter(lolos)
      .forEach(function (sj) {
        hasil.push(itemDokumenSuratJalan(sj));
      });
  if (tampil('laporan-servis')) {
    getDaftarLaporanServis(filter)
      .filter(lolos)
      .filter(function (lap) {
        return !aktif('laporan-servis') || lksMatchFollow(lap, uiState.laporanServis.follow);
      })
      .forEach(function (lap) {
        hasil.push(itemDokumenServis(lap));
      });
  }
  if (tampil('invoice')) {
    const saring = aktif('invoice')
      ? {
          cari: st.cari,
          pembayaran: uiState.invoice.pembayaran,
          jatuhTempo: uiState.invoice.jatuhTempo,
        }
      : filter;
    getDaftarInvoice(saring)
      .filter(lolos)
      .forEach(function (inv) {
        hasil.push(itemDokumenInvoice(inv));
      });
  }
  return hasil.sort(function (a, b) {
    return (
      String(b.tanggal).localeCompare(String(a.tanggal)) ||
      String(b.nomor).localeCompare(String(a.nomor))
    );
  });
}

export { JENIS_DOKUMEN, getDaftarDokumen };
