import { segarkanTab } from './halaman.js';
import { konfirmasi, laporkanGagal, tampilkanToast } from './modal.js';

async function aksiHapus(konfirmasiJudul, pesan, jalankan, sesudah) {
  const lanjut = await konfirmasi(konfirmasiJudul, pesan, 'Hapus', true);
  if (!lanjut) return;
  const hasil = await jalankan();
  if (!hasil.ok) {
    await laporkanGagal(hasil.pesan);
    return;
  }
  tampilkanToast(hasil.pesan, 'ok');
  segarkanTab();
  if (sesudah) sesudah();
}

export { aksiHapus };
