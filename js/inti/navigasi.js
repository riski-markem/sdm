import { elById } from './elemen.js';
import { ikonGaris } from './ikon-garis.js';
import { uiState } from './state.js';

function renderNavigasi() {
  const nav = elById('navigasi');
  if (!nav) return;
  const diBeranda = uiState.tab === 'dashboard';
  nav.style.display = diBeranda ? 'none' : '';
  nav.style.gridTemplateColumns = '1fr';
  nav.innerHTML = diBeranda
    ? ''
    : '<button type="button" class="nav-tombol nav-kembali" data-aksi="tab" data-tab="dashboard">' +
      ikonGaris('dashboard') +
      '<span>Kembali ke Beranda</span></button>';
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
