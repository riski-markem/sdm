import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { barisBaru, renderBarisEditor } from '../dokumen/editor-item.js';
import { escapeHtml } from '../dokumen/format.js';
import { docSearchBlock } from '../dokumen/pencarian.js';
import { fieldCustomerHtml } from '../dokumen/pilih-customer.js';
import { perbaruiRingkasanForm } from '../dokumen/ringkasan.js';
import {
  fieldHtml,
  fieldPenandatangan,
  htmlTombol,
  kakiFormHtml,
  opsiSelect,
} from '../inti/elemen.js';
import { bukaModal, laporkanGagal } from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { tanggalHariIni } from '../produksi/perhitungan.js';
import { JENIS_KUNJUNGAN, STATUS_AKHIR_UNIT } from './validasi.js';

function bukaFormLaporanServis(opsi) {
  const o = opsi || {};
  const lap = o.id ? cariRecord('serviceReports', o.id) : null;
  if (o.id && !lap) return laporkanGagal('Laporan servis tidak ditemukan');
  if (lap && lap.status === 'Final')
    return laporkanGagal('Laporan servis yang sudah diterbitkan tidak dapat diubah');
  if (!dataApp.customers.length) {
    bukaModal(
      'Buat Laporan Servis',
      '<div class="peringatan">Belum ada customer di master. Tambahkan customer ter' +
        'lebih dahulu.</div>' +
        '<div class="modal-kaki">' +
        htmlTombol('Batal', 'tutup-modal') +
        htmlTombol('Buka Tab Customer', 'ke-customer', null, 'tombol-utama') +
        '</div>',
      { jenis: 'info' },
      'kecil'
    );
    return;
  }
  const customer = lap
    ? cariRecord('customers', lap.customerId)
    : o.customerId
      ? cariRecord('customers', o.customerId)
      : null;
  const d = lap || {
    tanggal: tanggalHariIni(),
    jamMulai: '',
    jamSelesai: '',
    lokasi: '',
    teknisi: uiState.petugas,
    jenisKunjungan: JENIS_KUNJUNGAN[0],
    unitMesin: '',
    serialUnit: '',
    keluhan: '',
    temuan: '',
    tindakan: '',
    statusAkhir: '',
    rekomendasi: '',
    tanggalTindakLanjut: '',
    partDipakai: [],
    alamat: customer ? customer.alamat || '' : '',
    picPelanggan: customer ? customer.pic || '' : '',
  };
  const items =
    d.partDipakai && d.partDipakai.length
      ? d.partDipakai.map(function (i) {
          return { itemId: i.itemId, qty: i.qty };
        })
      : [barisBaru('lks')];
  const teks = function (nama, nilai, label, opsiAtribut) {
    return fieldHtml(
      label,
      '<input class="input" type="text" name="' +
        nama +
        '" maxlength="120" value="' +
        escapeHtml(nilai || '') +
        '"' +
        (opsiAtribut || '') +
        '>'
    );
  };
  const area = function (nama, nilai, label, baris) {
    return fieldHtml(
      label,
      '<textarea class="input" name="' +
        nama +
        '" rows="' +
        (baris || 3) +
        '">' +
        escapeHtml(nilai || '') +
        '</textarea>'
    );
  };
  const html =
    '<form data-form="lks" class="doc-form lks-form"><p class="doc-form-intro">' +
    'Isi laporan kunjungan di lokasi customer. Simpan sebagai draft, lalu terbitkan ' +
    'setelah data lengkap.</p><h3 class="doc-form-section">' +
    '1 · Informasi kunjungan</h3>' +
    docSearchBlock('Cari nama customer', 'customer') +
    fieldCustomerHtml(customer ? customer.nama : '', customer ? customer.id : '', false) +
    '<div class="baris-form">' +
    fieldHtml(
      'Tanggal kunjungan',
      '<input class="input" type="date" name="tanggal" required value="' +
        escapeHtml(d.tanggal) +
        '">'
    ) +
    fieldHtml(
      'Jam mulai',
      '<input class="input" type="time" name="jamMulai" value="' +
        escapeHtml(d.jamMulai || '') +
        '">'
    ) +
    fieldHtml(
      'Jam selesai',
      '<input class="input" type="time" name="jamSelesai" value="' +
        escapeHtml(d.jamSelesai || '') +
        '">'
    ) +
    '</div>' +
    '<div class="baris-form">' +
    teks('teknisi', d.teknisi, 'Teknisi', ' required') +
    fieldHtml(
      'Jenis kunjungan',
      '<select class="input" name="jenisKunjungan">' +
        opsiSelect(
          JENIS_KUNJUNGAN.map(function (x) {
            return { nilai: x, label: x };
          }),
          d.jenisKunjungan
        ) +
        '</select>'
    ) +
    '</div>' +
    '<div class="baris-form">' +
    teks('picPelanggan', d.picPelanggan, 'PIC pelanggan') +
    teks('lokasi', d.lokasi, 'Lokasi kerja (line / ruangan)') +
    '</div>' +
    area('alamat', d.alamat, 'Alamat', 2) +
    ('<h3 class="doc-form-section">2 · Identitas mesin & pemeriksaan</h3>' +
      '<div class="baris-form">') +
    teks('unitMesin', d.unitMesin, 'Unit / mesin') +
    teks('serialUnit', d.serialUnit, 'Serial number unit') +
    '</div>' +
    area('keluhan', d.keluhan, 'Keluhan / permintaan') +
    area('temuan', d.temuan, 'Temuan di lapangan') +
    area('tindakan', d.tindakan, 'Tindakan yang dilakukan') +
    ('<h3 class="doc-form-section">3 · Sparepart / barang yang dipakai</h3>' +
      '<p class="lks-hint">Opsional jika tidak menggunakan sparepart.</p>' +
      '<div id="editor-baris"></div>') +
    htmlTombol('+ Tambah Sparepart', 'tambah-baris', null, 'doc-add') +
    ('<div id="lks-part-summary" class="doc-sj-summary" aria-live="polite"></div>' +
      '<div id="peringatan-stok-lks"></div>') +
    ('<h3 class="doc-form-section">4 · Kondisi akhir & tindak lanjut</h3>' +
      '<div class="baris-form">') +
    fieldHtml(
      'Status akhir unit',
      '<select class="input" name="statusAkhir">' +
        opsiSelect(
          STATUS_AKHIR_UNIT.map(function (x) {
            return { nilai: x, label: x };
          }),
          d.statusAkhir,
          'Belum ditentukan'
        ) +
        '</select>'
    ) +
    fieldHtml(
      'Jadwal tindak lanjut',
      '<input class="input" type="date" name="tanggalTindakLanjut" value="' +
        escapeHtml(d.tanggalTindakLanjut || '') +
        '">'
    ) +
    '</div>' +
    area('rekomendasi', d.rekomendasi, 'Rekomendasi') +
    fieldPenandatangan(
      'Mengetahui (opsional)',
      idPenandatanganAman(d.mengetahui, true),
      'Tanpa Mengetahui'
    ) +
    '<div id="lks-readiness" aria-live="polite"></div>' +
    ('<p class="info">Stok sparepart dipotong saat laporan diterbitkan. Draft tidak ' +
      'memotong stok.</p>') +
    kakiFormHtml('Simpan Draft') +
    '</form>';
  bukaModal(
    lap ? 'Ubah Laporan Servis' : 'Buat Laporan Servis',
    html,
    { jenis: 'lks', id: lap ? lap.id : null, items: items },
    'besar'
  );
  renderBarisEditor();
  perbaruiRingkasanForm();
}

export { bukaFormLaporanServis };
