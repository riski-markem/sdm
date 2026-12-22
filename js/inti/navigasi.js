import { escapeHtml } from '../dokumen/format.js';
import { elById } from './elemen.js';
import { ikonGaris } from './ikon-garis.js';
import { TAB_APLIKASI, uiState } from './state.js';

function renderNavigasi() {
  const nav = elById('navigasi');
  if (!nav) return;
  nav.innerHTML = TAB_APLIKASI.map(function (t) {
    const aktif = t.id === uiState.tab;
    return (
      '<button type="button" class="nav-tombol nav-' +
      t.id +
      (aktif ? ' aktif' : '') +
      '" data-aksi="tab" data-tab="' +
      t.id +
      '"' +
      (aktif ? ' aria-current="page"' : '') +
      ' aria-label="' +
      escapeHtml(t.label) +
      '">' +
      ikonGaris(t.id) +
      '<span>' +
      escapeHtml(t.id === 'dashboard' ? 'Beranda' : t.label) +
      '</span></button>'
    );
  }).join('');
}

function renderStatusKoneksi() {
  const node = elById('status-koneksi');
  if (!node) return;
  const online = uiState.online;
  node.textContent = online === null ? 'Menghubungkan...' : online ? 'Online' : 'Offline';
  node.className =
    'status-koneksi ' +
    (online === null ? 'status-tunggu' : online ? 'status-online' : 'status-offline');
}

export { renderNavigasi, renderStatusKoneksi };
