import { initStorage } from '../data/inisialisasi.js';
import { konfigurasiFirebaseTerisi } from '../data/penyimpanan.js';
import { pantauKoneksi } from '../data/sinkronisasi.js';
import { escapeHtml } from '../dokumen/format.js';
import { elById, htmlTombol } from './elemen.js';
import { jadwalkanRefresh, renderTab } from './halaman.js';
import { renderNavigasi, renderStatusKoneksi } from './navigasi.js';
import { uiState } from './state.js';

function layarKesalahan(judul, pesan, bisaCobaLagi) {
  return (
    '<div class="kartu layar-pesan"><h2>' +
    escapeHtml(judul) +
    '</h2><p>' +
    escapeHtml(pesan) +
    '</p>' +
    (bisaCobaLagi ? htmlTombol('Coba Lagi', 'muat-ulang', null, 'tombol-utama') : '') +
    '</div>'
  );
}

async function mulaiAplikasi() {
  renderNavigasi();
  renderStatusKoneksi();
  const konten = elById('konten');
  if (!konten) return;
  if (!konfigurasiFirebaseTerisi()) {
    konten.innerHTML = layarKesalahan(
      'Konfigurasi Firebase belum diisi',
      'Isi FIREBASE_CONFIG di bagian atas js/config/firebase.js lalu muat ulang halaman.',
      false
    );
    return;
  }
  konten.innerHTML = '<div class="memuat">Memuat data...</div>';
  try {
    await initStorage(jadwalkanRefresh);
    pantauKoneksi(function (online) {
      uiState.online = online;
      renderStatusKoneksi();
    });
    uiState.siap = true;
    renderTab();
  } catch (err) {
    console.error(err);
    konten.innerHTML = layarKesalahan('Gagal memuat data', err.message, true);
  }
}

export { mulaiAplikasi };
