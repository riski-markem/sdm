import {
  htmlGambarTtd,
  idPenandatanganAman,
  namaPenandatangan,
} from '../config/penandatangan.js';
import { PROFIL_PERUSAHAAN } from '../config/perusahaan.js';
import { cariRecord } from '../data/penyimpanan.js';
import { cetakArea, siapkanAreaCetak } from '../dokumen/cetak.js';
import { escapeHtml, formatTanggalIndonesia } from '../dokumen/format.js';
import { formatAngka } from '../produksi/perhitungan.js';

function teksBerbaris(teks) {
  const bersih = String(teks || '').trim();
  return bersih ? escapeHtml(bersih).replace(/\n/g, '<br>') : '-';
}

function renderLembarLaporanServis(lap) {
  const p = PROFIL_PERUSAHAAN;
  const jam = lap.jamMulai
    ? lap.jamMulai + (lap.jamSelesai ? ' - ' + lap.jamSelesai : '')
    : '';

  const baris = (lap.partDipakai || [])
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

  const tabelPart = baris
    ? '<table class="tabel-cetak"><thead><tr>' +
      '<th class="kolom-no">No</th><th>Nama Barang</th><th>Qty</th><th>Satuan</th>' +
      '</tr></thead><tbody>' +
      baris +
      '</tbody></table>'
    : '<p class="keterangan">Tidak ada sparepart yang dipakai.</p>';

  const idMengetahui = idPenandatanganAman(lap.mengetahui, true);
  const kolomMengetahui = idMengetahui
    ? '<div class="ttd-kolom"><div>Mengetahui,</div><div class="ttd-ruang">' +
      htmlGambarTtd(idMengetahui) +
      '</div>' +
      '<div class="ttd-nama">' +
      escapeHtml(namaPenandatangan(idMengetahui)) +
      '</div><div>' +
      escapeHtml(p.nama) +
      '</div></div>'
    : '';

  const tindakLanjut = lap.tanggalTindakLanjut
    ? '<tr><td class="kolom-label">Jadwal tindak lanjut</td><td>' +
      formatTanggalIndonesia(lap.tanggalTindakLanjut) +
      '</td></tr>'
    : '';

  return (
    '<div class="lembar-cetak lembar-lks">' +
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
    '<h1 class="judul-dokumen">LAPORAN KUNJUNGAN SERVIS</h1>' +
    '<table class="meta-dokumen"><tbody>' +
    '<tr><td>Nomor</td><td>:</td><td>' +
    escapeHtml(lap.noLaporan || 'DRAFT') +
    '</td></tr>' +
    '<tr><td>Tanggal</td><td>:</td><td>' +
    formatTanggalIndonesia(lap.tanggal) +
    (jam ? ', pukul ' + escapeHtml(jam) : '') +
    '</td></tr>' +
    '<tr><td>Jenis kunjungan</td><td>:</td><td>' +
    escapeHtml(lap.jenisKunjungan) +
    '</td></tr>' +
    '<tr><td>Teknisi</td><td>:</td><td>' +
    escapeHtml(lap.teknisi) +
    '</td></tr>' +
    '</tbody></table>' +
    '<div class="tujuan-dokumen">' +
    '<div>Pelanggan</div>' +
    '<div class="tujuan-nama">' +
    escapeHtml(lap.klien) +
    '</div>' +
    (lap.picPelanggan ? '<div>Up. ' + escapeHtml(lap.picPelanggan) + '</div>' : '') +
    '<div>' +
    escapeHtml(lap.alamat).replace(/\n/g, '<br>') +
    '</div>' +
    (lap.lokasi ? '<div>Lokasi kerja: ' + escapeHtml(lap.lokasi) + '</div>' : '') +
    '</div>' +
    '<table class="tabel-cetak"><tbody>' +
    '<tr><td class="kolom-label">Unit / mesin</td><td>' +
    escapeHtml(lap.unitMesin || '-') +
    (lap.serialUnit ? ' (SN: ' + escapeHtml(lap.serialUnit) + ')' : '') +
    '</td></tr>' +
    '<tr><td class="kolom-label">Keluhan / permintaan</td><td>' +
    teksBerbaris(lap.keluhan) +
    '</td></tr>' +
    '<tr><td class="kolom-label">Temuan di lapangan</td><td>' +
    teksBerbaris(lap.temuan) +
    '</td></tr>' +
    '<tr><td class="kolom-label">Tindakan yang dilakukan</td><td>' +
    teksBerbaris(lap.tindakan) +
    '</td></tr>' +
    '<tr><td class="kolom-label">Status akhir unit</td><td>' +
    escapeHtml(lap.statusAkhir || '-') +
    '</td></tr>' +
    '<tr><td class="kolom-label">Rekomendasi</td><td>' +
    teksBerbaris(lap.rekomendasi) +
    '</td></tr>' +
    tindakLanjut +
    '</tbody></table>' +
    '<h3 class="keterangan">Sparepart / barang yang dipakai</h3>' +
    tabelPart +
    '<div class="blok-ttd' +
    (idMengetahui ? ' blok-ttd-tiga' : '') +
    '">' +
    '<div class="ttd-kolom"><div>Teknisi,</div><div class="ttd-ruang"></div>' +
    '<div class="ttd-nama">' +
    escapeHtml(lap.teknisi) +
    '</div><div>Teknisi</div></div>' +
    kolomMengetahui +
    '</div>' +
    '</div>'
  );
}

function cetakLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarLaporanServis(lap)));
  return { ok: true, pesan: '' };
}

export { cetakLaporanServis, renderLembarLaporanServis };
