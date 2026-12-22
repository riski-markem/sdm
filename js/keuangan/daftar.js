import { escapeHtml, formatRupiah, formatTanggalIndonesia } from '../dokumen/format.js';
import { elById, htmlTombol, kartuAngka, tabelHtml } from '../inti/elemen.js';
import { getDaftarBiaya, susunDraftBiayaTetap } from './biaya.js';
import { htmlPilihBulan, isiLaporanKeuangan, nilaiRupiah, stateKeuangan } from './laporan.js';
import { getDaftarPembelian } from './pembelian.js';
import { hitungBiayaBulan, hitungPembelianBulan } from './perhitungan.js';
import { bulanSekarang, isBulanTerkunci } from './periode.js';
import { getRekapTahunan } from './riwayat.js';

function isiPembelianKeuangan(st) {
  const daftar = getDaftarPembelian(st.bulan);
  const rows = daftar
    .map(function (p) {
      const badge =
        p.jenis === 'koreksi'
          ? ' <span class="badge badge-bahaya">Koreksi</span>'
          : p.dikoreksiOleh
            ? ' <span class="badge badge-netral">Sudah dikoreksi</span>'
            : '';
      return (
        '<button type="button" class="stok-baris" data-aksi="keu-pembelian-detail" data-id="' +
        escapeHtml(p.id) +
        '"><span class="stok-info"><span class="stok-nama">' +
        escapeHtml(p.supplier) +
        badge +
        '</span><span class="stok-sub">' +
        escapeHtml(formatTanggalIndonesia(p.tanggal) + (p.noNota ? ' · ' + p.noNota : '')) +
        '</span></span><span class="stok-jumlah">' +
        formatRupiah(p.total) +
        '</span></button>'
      );
    })
    .join('');
  const total = hitungPembelianBulan(st.bulan).total;
  return (
    htmlPilihBulan(st) +
    '<div class="keu-aksi">' +
    htmlTombol('+ Pembelian', 'keu-pembelian-baru', null, 'tombol-utama') +
    '</div>' +
    '<div class="kartu-grid keu-kartu">' +
    kartuAngka('Total Pembelian', formatRupiah(total)) +
    '</div>' +
    (rows || '<div class="kosong">Belum ada pembelian bulan ini.</div>')
  );
}

function isiBiayaKeuangan(st) {
  const daftar = getDaftarBiaya(st.bulan);
  const terbuka = !isBulanTerkunci(st.bulan);
  const rows = daftar
    .map(function (e) {
      const batal = terbuka
        ? '<button type="button" class="tombol tombol-bahaya" data-aksi="keu-biaya-batal" ' +
          'data-id="' +
          escapeHtml(e.id) +
          '">Batalkan</button>'
        : '';
      return (
        '<div class="stok-baris keu-biaya-baris"><span class="stok-info">' +
        '<span class="stok-nama">' +
        escapeHtml(e.kategoriNama) +
        '</span><span class="stok-sub">' +
        escapeHtml(
          formatTanggalIndonesia(e.tanggal) + (e.keterangan ? ' · ' + e.keterangan : '')
        ) +
        '</span></span><span class="stok-jumlah">' +
        formatRupiah(e.nominal) +
        '</span>' +
        batal +
        '</div>'
      );
    })
    .join('');
  const b = hitungBiayaBulan(st.bulan);
  let aksi = htmlTombol('+ Biaya', 'keu-biaya-baru', null, 'tombol-utama');
  if (terbuka && st.bulan <= bulanSekarang() && susunDraftBiayaTetap(st.bulan).length)
    aksi += htmlTombol('Konfirmasi Biaya Tetap', 'keu-tetap', null, '');
  return (
    htmlPilihBulan(st) +
    '<div class="keu-aksi">' +
    aksi +
    '</div>' +
    '<div class="kartu-grid keu-kartu">' +
    kartuAngka('Biaya Operasional', formatRupiah(b.operasional)) +
    kartuAngka('Pendapatan Lain', formatRupiah(b.pendapatanLain)) +
    kartuAngka('Biaya Lain', formatRupiah(b.biayaLain)) +
    '</div>' +
    (rows || '<div class="kosong">Belum ada biaya bulan ini.</div>')
  );
}

function isiRekapKeuangan(st) {
  const rekap = getRekapTahunan(st.tahun);
  const baris = rekap.baris.map(function (r) {
    const kelas = r.rugi ? 'keu-rugi' : '';
    return [
      escapeHtml(r.label) +
        (r.status === 'Berjalan' ? ' <span class="badge badge-info">Berjalan</span>' : ''),
      nilaiRupiah(r.penjualan),
      nilaiRupiah(r.hpp),
      nilaiRupiah(r.biaya),
      '<span class="' + kelas + '">' + nilaiRupiah(r.labaBersih) + '</span>',
    ];
  });
  baris.push([
    '<strong>Jumlah (bulan terkunci)</strong>',
    '<strong>' + formatRupiah(rekap.jumlah.penjualan) + '</strong>',
    '<strong>' + formatRupiah(rekap.jumlah.hpp) + '</strong>',
    '<strong>' + formatRupiah(rekap.jumlah.biaya) + '</strong>',
    '<strong>' + formatRupiah(rekap.jumlah.labaBersih) + '</strong>',
  ]);
  const tabel = tabelHtml(
    [
      { label: 'Bulan' },
      { label: 'Penjualan', kelas: 'angka' },
      { label: 'HPP', kelas: 'angka' },
      { label: 'Biaya', kelas: 'angka' },
      { label: 'Laba Bersih', kelas: 'angka' },
    ],
    baris,
    'Belum ada data'
  );
  return (
    '<div class="keu-bulan"><button type="button" class="tombol" data-aksi="keu-t' +
    'ahun" data-arah="-1" aria-label="Tahun sebelumnya">&lsaquo;</button><strong>' +
    st.tahun +
    ('</strong><button type="button" class="tombol" data-aksi="keu-tahun" ' +
      'data-arah="1" aria-label="Tahun berikutnya">&rsaquo;</button></div>') +
    tabel
  );
}

function isiKeuangan() {
  const st = stateKeuangan();
  const akar = elById('isi-keuangan');
  if (!akar) return;
  const peta = {
    laporan: isiLaporanKeuangan,
    pembelian: isiPembelianKeuangan,
    biaya: isiBiayaKeuangan,
    rekap: isiRekapKeuangan,
  };
  akar.innerHTML = (peta[st.sub] || isiLaporanKeuangan)(st);
}

export { isiKeuangan };
