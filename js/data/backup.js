import { KOLEKSI_DATA, bersihkanData, refData } from './penyimpanan.js';
import { muatSemuaData } from './sinkronisasi.js';

async function eksporDataJson() {
  const snap = await refData().once('value');
  return JSON.stringify(
    {
      versi: 1,
      diekspor: new Date().toISOString(),
      data: snap.val() || {},
    },
    null,
    2
  );
}

async function unduhBackupJson() {
  const teks = await eksporDataJson();
  const blob = new Blob([teks], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = 'backup-operasional-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(tautan);
  tautan.click();
  document.body.removeChild(tautan);
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);
}

async function imporDataJson(teks) {
  let paket;
  try {
    paket = JSON.parse(teks);
  } catch (e) {
    throw new Error('File bukan JSON yang valid');
  }
  if (!paket || typeof paket.data !== 'object' || paket.data === null) {
    throw new Error('Format backup tidak dikenali');
  }
  if (!paket.data.masterItems) {
    throw new Error('Backup tidak memuat data master barang');
  }
  const data = {};
  KOLEKSI_DATA.concat(['counters']).forEach(function (kunci) {
    if (paket.data[kunci] !== undefined) data[kunci] = paket.data[kunci];
  });
  data.meta = { seeded: true };
  await refData().set(bersihkanData(data));
  await muatSemuaData();
}

export { imporDataJson, unduhBackupJson };
