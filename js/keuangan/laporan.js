import { PENANDATANGAN } from '../config/penandatangan.js';
import { dataApp } from '../data/penyimpanan.js';
import { getRiwayatImporAwal } from '../data/riwayat.js';
import { escapeHtml, formatRupiah } from '../dokumen/format.js';
import { htmlTombol, kartuAngka, opsiSelect } from '../inti/elemen.js';
import { uiState } from '../inti/state.js';
import { susunDraftBiayaTetap } from './biaya.js';
import { hitungLabaRugi } from './perhitungan.js';
import {
  adalahPenyetuju,
  bulanSebelumnya,
  bulanSekarang,
  getClosingBulan,
  labelBulan,
} from './periode.js';

const SUB_KEUANGAN = [
  { id: 'laporan', label: 'Laporan' },
  { id: 'pembelian', label: 'Pembelian' },
  { id: 'biaya', label: 'Biaya' },
  { id: 'rekap', label: 'Rekap' },
];

function stateKeuangan() {
  const st = uiState.keuangan;
  if (!st.bulan) st.bulan = bulanSekarang();
  if (!st.tahun) st.tahun = Number(st.bulan.slice(0, 4));
  return st;
}

function geserBulan(bulan, selisih) {
  const bagian = bulan.split('-').map(Number);
  const indeks = bagian[0] * 12 + (bagian[1] - 1) + selisih;
  return Math.floor(indeks / 12) + '-' + String((indeks % 12) + 1).padStart(2, '0');
}

function opsiPenyetuju(terpilih) {
  return opsiSelect(
    PENANDATANGAN.filter(function (p) {
      return adalahPenyetuju(p.id);
    }).map(function (p) {
      return { nilai: p.id, label: p.nama };
    }),
    terpilih,
    'Pilih penyetuju...'
  );
}

function namaPenyetuju(id) {
  const p = PENANDATANGAN.find(function (x) {
    return x.id === id;
  });
  return p ? p.nama : id;
}

function nilaiRupiah(nilai) {
  return nilai === null || nilai === undefined ? '–' : formatRupiah(nilai);
}

function persenPenjualan(nilai, penjualan) {
  if (nilai === null || nilai === undefined || !penjualan) return '';
  return (Math.round((nilai / penjualan) * 1000) / 10).toLocaleString('id-ID') + '%';
}

function barisLaporan(label, nilai, penjualan, kelas) {
  return (
    '<div class="keu-lap-baris' +
    (kelas ? ' ' + kelas : '') +
    '"><span class="keu-lap-label">' +
    escapeHtml(label) +
    '</span><span class="keu-lap-nilai">' +
    nilaiRupiah(nilai) +
    '</span><span class="keu-lap-persen">' +
    persenPenjualan(nilai, penjualan) +
    '</span></div>'
  );
}

function htmlLaporanKeuangan(l) {
  const p = l.penjualan;
  let html = '<div class="kartu keu-laporan">';
  html += barisLaporan('Penjualan', l.penjualan, p, 'keu-tebal');
  html += barisLaporan('Persediaan Awal', l.persediaanAwal, p);
  html += barisLaporan('Pembelian', l.pembelian, p);
  html += barisLaporan('Barang Tersedia', l.barangTersedia, p);
  html += barisLaporan('Persediaan Akhir', l.persediaanAkhir, p);
  html += barisLaporan('Harga Pokok Penjualan', l.hpp, p, 'keu-tebal');
  html += barisLaporan('Laba Kotor', l.labaKotor, p, 'keu-total');
  html += barisLaporan('Biaya Operasional', l.biayaOperasional, p, 'keu-tebal');
  (l.rincianBiaya || []).forEach(function (r) {
    html += barisLaporan(r.nama, r.total, p, 'keu-rinci');
  });
  html += barisLaporan('Laba Usaha', l.labaUsaha, p, 'keu-total');
  html += barisLaporan('Pendapatan dan Biaya Lain-lain', l.labaLain, p);
  html += barisLaporan(
    'Laba Bersih',
    l.labaBersih,
    p,
    'keu-total keu-akhir' + (l.labaBersih !== null && l.labaBersih < 0 ? ' keu-rugi' : '')
  );
  return html + '</div>';
}

function shellKeuangan() {
  const st = stateKeuangan();
  const chip = SUB_KEUANGAN.map(function (s) {
    return (
      '<button type="button" class="stok-chip" data-aksi="keu-sub" data-sub="' +
      s.id +
      '" aria-pressed="' +
      (st.sub === s.id) +
      '">' +
      escapeHtml(s.label) +
      '</button>'
    );
  }).join('');
  return '<div class="stok-chip-baris">' + chip + '</div><div id="isi-keuangan"></div>';
}

function htmlPilihBulan(st) {
  const maks = bulanSekarang();
  return (
    '<div class="keu-bulan"><button type="button" class="tombol" data-aksi="keu-b' +
    'ulan" data-arah="-1" aria-label="Bulan sebelumnya">&lsaquo;</button>' +
    '<strong>' +
    escapeHtml(labelBulan(st.bulan)) +
    '</strong>' +
    ('<button type="button" class="tombol" data-aksi="keu-bulan" data-arah="1" ' +
      'aria-label="Bulan berikutnya"') +
    (st.bulan >= maks ? ' disabled' : '') +
    '>&rsaquo;</button></div>'
  );
}

function isiLaporanKeuangan(st) {
  const l = hitungLabaRugi(st.bulan);
  const closing = getClosingBulan(st.bulan);
  const terkunci = !!closing && closing.status === 'Terkunci';
  let html = htmlPilihBulan(st);
  html +=
    '<div class="keu-status">' +
    (terkunci
      ? '<span class="badge badge-ok">Terkunci</span> ' +
        (closing.sumber === 'impor'
          ? '<span class="badge badge-netral">Riwayat impor</span>'
          : '')
      : '<span class="badge badge-info">Berjalan</span>') +
    '</div>';
  if (!l.siap) {
    const pesan =
      l.sumberAwal === 'celah'
        ? 'Tutup bulan ' + labelBulan(bulanSebelumnya(st.bulan)) + ' terlebih dahulu.'
        : 'Belum ada penutupan bulan. Muat riwayat atau isi Persediaan Awal saat Tutup ' +
          'Bulan pertama.';
    html += '<div class="kartu"><p>' + escapeHtml(pesan) + '</p></div>';
  }
  html +=
    '<div class="kartu-grid keu-kartu">' +
    kartuAngka('Penjualan', formatRupiah(l.penjualan)) +
    kartuAngka('Pembelian', formatRupiah(l.pembelian)) +
    kartuAngka('Biaya Operasional', formatRupiah(l.biayaOperasional)) +
    '</div>';
  html += htmlLaporanKeuangan(l);
  let aksi = '';
  if (!terkunci && st.bulan <= bulanSekarang()) {
    if (susunDraftBiayaTetap(st.bulan).length)
      aksi += htmlTombol('Konfirmasi Biaya Tetap', 'keu-tetap', null, '');
    if (l.sumberAwal !== 'celah')
      aksi += htmlTombol('Tutup Bulan', 'keu-tutup', null, 'tombol-utama');
  }
  if (terkunci && closing.sumber !== 'impor')
    aksi += htmlTombol('Buka Kembali Bulan', 'keu-buka', null, '');
  if (!dataApp.monthlyClosings.length && typeof getRiwayatImporAwal === 'function')
    aksi += htmlTombol('Muat Riwayat Excel', 'keu-impor', null, '');
  aksi += htmlTombol('Hapus Data Sebelum Desember 2026', 'keu-reset', null, 'tombol-bahaya');
  html += '<div class="keu-aksi">' + aksi + '</div>';
  return html;
}

export {
  geserBulan,
  htmlPilihBulan,
  isiLaporanKeuangan,
  nilaiRupiah,
  opsiPenyetuju,
  shellKeuangan,
  stateKeuangan,
};