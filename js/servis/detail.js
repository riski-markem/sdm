import { htmlAksiBagikan } from '../bagikan/dialog.js';
import { JENIS_BAGIKAN } from '../bagikan/dokumen.js';
import { geserHariIso } from '../customer/riwayat.js';
import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatTanggalIndonesia } from '../dokumen/format.js';
import { badgeStatus, htmlTombol, namaItem } from '../inti/elemen.js';
import { bukaModal, laporkanGagal } from '../inti/modal.js';
import { formatAngka, tanggalHariIni } from '../produksi/perhitungan.js';
import { BATAS_HARI_TINDAK_LANJUT, STATUS_AKHIR_PERLU_TINDAK_LANJUT } from './validasi.js';

function lksFollowStatus(lap) {
  if (lap.status !== 'Final') return '';
  if (lap.tanggalTindakLanjut) {
    if (lap.tindakLanjutSelesai) return 'selesai';
    const hari = tanggalHariIni();
    if (lap.tanggalTindakLanjut < hari) return 'terlambat';
    if (lap.tanggalTindakLanjut <= geserHariIso(hari, BATAS_HARI_TINDAK_LANJUT))
      return 'dekat';
    return 'jadwal';
  }
  return STATUS_AKHIR_PERLU_TINDAK_LANJUT.includes(lap.statusAkhir) ? 'tanpa-jadwal' : '';
}
const LKS_FOLLOW_LABEL = {
  terlambat: 'Terlambat',
  dekat: 'Jatuh tempo ≤ 7 hari',
  jadwal: 'Terjadwal',
  selesai: 'Selesai',
  'tanpa-jadwal': 'Belum ada jadwal',
};
function lksMatchFollow(lap, filter) {
  const f = lksFollowStatus(lap);
  return (
    !filter ||
    (filter === 'perhatian'
      ? ['terlambat', 'dekat', 'tanpa-jadwal'].includes(f)
      : f === filter)
  );
}
function lksFollowBadge(lap) {
  const f = lksFollowStatus(lap);
  return f
    ? '<span class="badge badge-' +
        (f === 'selesai'
          ? 'ok'
          : f === 'terlambat'
            ? 'bahaya'
            : f === 'jadwal'
              ? 'info'
              : 'peringatan') +
        '">' +
        LKS_FOLLOW_LABEL[f] +
        '</span>'
    : '';
}
function lksCondition(lap) {
  const x = lap.statusAkhir || 'Belum ditentukan';
  return (
    '<span class="badge badge-' +
    (x === 'Berfungsi normal'
      ? 'ok'
      : x === 'Tidak berfungsi'
        ? 'bahaya'
        : x === 'Belum ditentukan'
          ? 'netral'
          : 'peringatan') +
    '">' +
    escapeHtml(x) +
    '</span>'
  );
}
function lksActions(lap) {
  const aksi = [];
  if (lap.status === 'Draft') {
    aksi.push(
      htmlTombol(
        'Terbitkan & Cetak',
        'lks-terbit',
        { id: lap.id },
        'tombol-kecil tombol-utama'
      )
    );
    aksi.push(htmlTombol('Ubah', 'lks-ubah', { id: lap.id }, 'tombol-kecil'));
    aksi.push(htmlTombol('Hapus', 'lks-hapus', { id: lap.id }, 'tombol-kecil tombol-bahaya'));
  } else {
    aksi.push(
      JENIS_BAGIKAN.lks.layak(lap)
        ? htmlAksiBagikan('lks', lap.id)
        : htmlTombol('Cetak Ulang', 'lks-cetak', { id: lap.id }, 'tombol-kecil')
    );
    if (lap.tanggalTindakLanjut) {
      aksi.push(
        lap.tindakLanjutSelesai
          ? htmlTombol(
              'Batal Selesai',
              'lks-selesai',
              { id: lap.id, selesai: '0' },
              'tombol-kecil'
            )
          : htmlTombol(
              'Tandai Selesai',
              'lks-selesai',
              { id: lap.id, selesai: '1' },
              'tombol-kecil tombol-utama'
            )
      );
    }
  }
  if (!JENIS_BAGIKAN.lks.layak(lap))
    aksi.unshift(htmlTombol('Detail', 'lks-detail', { id: lap.id }, 'tombol-kecil'));
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}
function bukaDetailLks(id) {
  const l = cariRecord('serviceReports', id);
  if (!l) return laporkanGagal('Laporan servis tidak ditemukan');
  const fields = [
    ['Tanggal', formatTanggalIndonesia(l.tanggal)],
    ['Jam', [l.jamMulai, l.jamSelesai].filter(Boolean).join(' – ')],
    ['Teknisi', l.teknisi],
    ['Jenis kunjungan', l.jenisKunjungan],
    ['PIC pelanggan', l.picPelanggan],
    ['Alamat', l.alamat],
    ['Lokasi kerja', l.lokasi],
    ['Unit / mesin', l.unitMesin],
    ['Serial number', l.serialUnit],
    ['Keluhan', l.keluhan],
    ['Temuan', l.temuan],
    ['Tindakan', l.tindakan],
    ['Kondisi akhir', l.statusAkhir],
    ['Rekomendasi', l.rekomendasi],
    [
      'Jadwal tindak lanjut',
      l.tanggalTindakLanjut ? formatTanggalIndonesia(l.tanggalTindakLanjut) : '',
    ],
  ];
  const parts = (l.partDipakai || [])
    .map(
      (x) =>
        '<div class="lks-detail-part"><span>' +
        escapeHtml(x.nama || namaItem(x.itemId)) +
        '</span><strong>' +
        formatAngka(x.qty) +
        ' ' +
        escapeHtml(x.satuan || '') +
        '</strong></div>'
    )
    .join('');
  bukaModal(
    'Detail Laporan Servis',
    '<div class="lks-detail"><div class="doc-form-intro"><strong>' +
      escapeHtml(l.klien) +
      '</strong><div>' +
      escapeHtml(l.noLaporan || 'DRAFT') +
      ' ' +
      badgeStatus(l.status) +
      ' ' +
      lksFollowBadge(l) +
      '</div></div><dl>' +
      fields
        .map(
          ([label, val]) => '<dt>' + label + '</dt><dd>' + escapeHtml(val || '-') + '</dd>'
        )
        .join('') +
      '</dl><h3>Sparepart dipakai</h3>' +
      (parts || '<p>Tidak ada sparepart.</p>') +
      '</div><div class="modal-kaki">' +
      htmlTombol('Tutup', 'tutup-modal') +
      '</div>',
    { jenis: 'info' },
    'besar'
  );
}

export { bukaDetailLks, lksActions, lksCondition, lksFollowBadge, lksMatchFollow };
