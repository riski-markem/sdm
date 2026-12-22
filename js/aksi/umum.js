import { bukaSubDokumen } from './dokumen.js';
import { STATUS_CUSTOMER } from '../customer/riwayat.js';
import { unduhBackupJson } from '../data/backup.js';
import { elById } from '../inti/elemen.js';
import { pindahTab } from '../inti/halaman.js';
import { tutupDialog, tutupModal } from '../inti/modal.js';
import { mulaiAplikasi } from '../inti/startup.js';
import { uiState } from '../inti/state.js';

const AKSI_UMUM = {
  tab: function (el) {
    if (uiState.siap) pindahTab(el.dataset.tab);
  },
  'lihat-menipis': function () {
    uiState.stok.cari = '';
    uiState.stok.kategori = '';
    uiState.stok.status = 'minimum';
    pindahTab('stok');
  },
  'lihat-followup': function () {
    Object.assign(uiState.customer, {
      cari: '',
      status: STATUS_CUSTOMER.PERLU_FOLLOW_UP,
      tren: '',
      urut: 'prioritas',
    });
    pindahTab('customer');
  },
  'lihat-menurun': function () {
    Object.assign(uiState.customer, {
      cari: '',
      status: '',
      tren: 'turun',
      urut: 'prioritas',
    });
    pindahTab('customer');
  },
  'lihat-servis': function () {
    uiState.dokumen.cari = '';
    uiState.dokumen.draft = false;
    uiState.laporanServis.follow = 'perhatian';
    bukaSubDokumen('laporan-servis');
  },
  'muat-ulang': function () {
    mulaiAplikasi();
  },
  'tutup-modal': function () {
    tutupModal();
  },
  'dialog-ok': function () {
    tutupDialog(true);
  },
  'dialog-batal': function () {
    tutupDialog(false);
  },
  'unduh-backup': function () {
    return unduhBackupJson();
  },
  'pilih-berkas-backup': function () {
    const input = elById('berkas-backup');
    if (input) input.click();
  },
};

export { AKSI_UMUM };
