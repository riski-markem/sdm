import { dataApp, initFirebase } from './penyimpanan.js';
import { muatSemuaData, pantauPerubahanData } from './sinkronisasi.js';

async function initStorage(onChange) {
  initFirebase();
  await muatSemuaData();
  pantauPerubahanData(onChange);
  return dataApp;
}

export { initStorage };
