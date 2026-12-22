import { imporDataJson } from '../data/backup.js';
import { segarkanTab } from '../inti/halaman.js';
import { konfirmasi, tampilkanDialog, tampilkanToast } from '../inti/modal.js';

async function pulihkanDariBerkas(input) {
  const berkas = input.files && input.files[0];
  if (!berkas) return;
  const teks = await berkas.text();
  input.value = '';
  const lanjut = await konfirmasi(
    'Pulihkan dari backup',
    'Seluruh data saat ini akan DIGANTI dengan isi file ' + berkas.name + '. Lanjutkan?',
    'Ganti Data',
    true
  );
  if (!lanjut) return;
  try {
    await imporDataJson(teks);
    tampilkanToast('Data berhasil dipulihkan', 'ok');
    segarkanTab();
  } catch (err) {
    await tampilkanDialog('Pemulihan gagal', err.message);
  }
}

export { pulihkanDariBerkas };
