import { getRiwayatImporAwal } from '../data/riwayat.js';
import { escapeHtml, formatRupiah } from '../dokumen/format.js';
import { fieldHtml, kakiFormHtml } from '../inti/elemen.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  bukaModal,
  konfirmasi,
  laporkanGagal,
  modalState,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { opsiPenyetuju, stateKeuangan } from './laporan.js';
import { hitungLabaRugi } from './perhitungan.js';
import { bulanSebelumnya, labelBulan } from './periode.js';
import { imporRiwayatBulan } from './riwayat.js';
import { bukaKembaliBulan, periksaKesiapanTutup, tutupBulan } from './tutup-bulan.js';

function htmlPratinjauTutup(l) {
  if (!l.siap || l.hpp === null) return '<p>Isi Persediaan Akhir untuk melihat hasil.</p>';
  return (
    '<div class="keu-lap-baris"><span class="keu-lap-label">HPP</span>' +
    '<span class="keu-lap-nilai">' +
    formatRupiah(l.hpp) +
    '</span></div>' +
    ('<div class="keu-lap-baris"><span class="keu-lap-label">Laba Kotor</span>' +
      '<span class="keu-lap-nilai">') +
    formatRupiah(l.labaKotor) +
    '</span></div>' +
    ('<div class="keu-lap-baris keu-total"><span class="keu-lap-label">' +
      'Laba Bersih</span><span class="keu-lap-nilai') +
    (l.labaBersih < 0 ? ' keu-rugi' : '') +
    '">' +
    formatRupiah(l.labaBersih) +
    '</span></div>'
  );
}

function bukaFormTutupBulan() {
  const st = stateKeuangan();
  const kesiapan = periksaKesiapanTutup(st.bulan);
  if (kesiapan.sumberAwal === 'celah')
    return laporkanGagal(
      'Tutup bulan ' + labelBulan(bulanSebelumnya(st.bulan)) + ' terlebih dahulu'
    );
  const peringatan = kesiapan.peringatan
    .map(function (p) {
      return '<li>' + escapeHtml(p) + '</li>';
    })
    .join('');
  const awal =
    kesiapan.sumberAwal === 'belum-ada'
      ? fieldHtml(
          'Persediaan Awal (Rp) — penutupan pertama',
          '<input class="input" type="number" name="persediaanAwal" min="0" step="0.01" ' +
            'inputmode="decimal" required>'
        )
      : '<p>Persediaan Awal: <strong>' +
        formatRupiah(kesiapan.persediaanAwal) +
        '</strong> (dari Persediaan Akhir bulan lalu)</p>';
  const html =
    '<form data-form="keu-tutup">' +
    (peringatan
      ? '<div class="kartu keu-peringatan"><strong>Periksa dulu:</strong><ul>' +
        peringatan +
        '</ul></div>'
      : '') +
    awal +
    fieldHtml(
      'Persediaan Akhir (Rp) — hasil opname akhir bulan',
      '<input class="input" type="number" name="persediaanAkhir" min="0" step="0.01" ' +
        'inputmode="decimal" required>'
    ) +
    '<div data-keu-pratinjau>' +
    htmlPratinjauTutup({ siap: false }) +
    '</div>' +
    fieldHtml(
      'PIC',
      '<input class="input" name="pic" maxlength="60" value="' +
        escapeHtml(uiState.petugas || '') +
        '">'
    ) +
    kakiFormHtml('Tutup Bulan') +
    '</form>';
  bukaModal('Tutup Bulan ' + labelBulan(st.bulan), html, {
    jenis: 'keu-tutup',
    bulan: st.bulan,
  });
}

function perbaruiPratinjauTutup(form) {
  const st = modalState;
  const node = form.querySelector('[data-keu-pratinjau]');
  if (!st || !node) return;
  const awal = form.elements.persediaanAwal ? form.elements.persediaanAwal.value : undefined;
  const akhir = form.elements.persediaanAkhir.value;
  node.innerHTML = htmlPratinjauTutup(
    hitungLabaRugi(st.bulan, {
      persediaanAwal: awal,
      persediaanAkhir: akhir === '' ? null : Number(akhir),
    })
  );
}

async function simpanFormTutupBulan(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-tutup') return;
  const f = form.elements;
  const ya = await konfirmasi(
    'Tutup Bulan',
    'Setelah ditutup, pembelian dan biaya ' +
      labelBulan(st.bulan) +
      ' tidak dapat diubah. Lanjutkan?',
    'Tutup Bulan',
    false
  );
  if (!ya) return;
  const hasil = await tutupBulan(st.bulan, {
    persediaanAkhir: f.persediaanAkhir.value,
    persediaanAwal: f.persediaanAwal ? f.persediaanAwal.value : undefined,
    pic: f.pic.value,
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (f.pic.value.trim()) uiState.petugas = f.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaFormBukaBulan() {
  const st = stateKeuangan();
  const html =
    '<form data-form="keu-buka"><p>Membuka ' +
    escapeHtml(labelBulan(st.bulan)) +
    ' kembali akan membuat laporannya dihitung ulang. Riwayat pembukaan dicatat.</p>' +
    fieldHtml(
      'Alasan',
      '<textarea class="input" name="alasan" rows="3" maxlength="200" required></textarea>'
    ) +
    fieldHtml(
      'Disetujui oleh',
      '<select class="input" name="penyetuju" required>' + opsiPenyetuju('') + '</select>'
    ) +
    kakiFormHtml('Buka Kembali') +
    '</form>';
  bukaModal('Buka Kembali Bulan', html, { jenis: 'keu-buka', bulan: st.bulan });
}

async function simpanFormBukaBulan(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-buka') return;
  const hasil = await bukaKembaliBulan(
    st.bulan,
    form.elements.alasan.value,
    form.elements.penyetuju.value
  );
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

async function aksiImporRiwayat() {
  const daftar = getRiwayatImporAwal();
  const ya = await konfirmasi(
    'Muat Riwayat',
    'Muat ' +
      daftar.length +
      (' bulan riwayat dari Excel sebagai bulan terkunci? Bulan ini tidak dapat dibuka ' +
        'kembali.'),
    'Muat Riwayat',
    false
  );
  if (!ya) return;
  const hasil = await imporRiwayatBulan(daftar, uiState.petugas || '');
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  segarkanTab();
}

export {
  aksiImporRiwayat,
  bukaFormBukaBulan,
  bukaFormTutupBulan,
  perbaruiPratinjauTutup,
  simpanFormBukaBulan,
  simpanFormTutupBulan,
};
