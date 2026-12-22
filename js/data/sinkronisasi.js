import { getMasterItemsAwal } from './barang.js';
import { getKategoriBiayaAwal } from './kategori-biaya.js';
import {
  KOLEKSI_DATA,
  bersihkanData,
  dataApp,
  initFirebase,
  objekKeArray,
  refData,
} from './penyimpanan.js';
import { getBomRecipesAwal } from './resep.js';

let listenerAktif = [];
async function pastikanDataAwal() {
  const snap = await refData('meta/seeded').once('value');
  if (snap.val()) return false;
  const pembaruan = {};
  getMasterItemsAwal().forEach(function (item) {
    pembaruan['masterItems/' + item.id] = item;
  });
  getBomRecipesAwal().forEach(function (resep) {
    pembaruan['bomRecipes/' + resep.id] = resep;
  });
  pembaruan['meta/seeded'] = true;
  await refData().update(bersihkanData(pembaruan));
  return true;
}

async function pastikanKategoriBiaya() {
  const bendera = await refData('meta/seededKeuangan').once('value');
  if (bendera.val()) return false;
  const snap = await refData('expenseCategories').once('value');
  const pembaruan = {};
  if (!snap.exists()) {
    getKategoriBiayaAwal().forEach(function (kategori) {
      pembaruan['expenseCategories/' + kategori.id] = kategori;
    });
  }
  pembaruan['meta/seededKeuangan'] = true;
  await refData().update(bersihkanData(pembaruan));
  return true;
}

async function muatSemuaData() {
  await pastikanDataAwal();
  await pastikanKategoriBiaya();
  const snap = await refData().once('value');
  const root = snap.val() || {};
  KOLEKSI_DATA.forEach(function (nama) {
    dataApp[nama] = objekKeArray(root[nama]);
  });
  return dataApp;
}

function hentikanPemantauan() {
  listenerAktif.forEach(function (l) {
    l.ref.off('value', l.handler);
  });
  listenerAktif = [];
}

function pantauPerubahanData(onChange) {
  hentikanPemantauan();
  KOLEKSI_DATA.forEach(function (nama) {
    const ref = refData(nama);
    const handler = ref.on('value', function (snap) {
      dataApp[nama] = objekKeArray(snap.val());
      if (typeof onChange === 'function') onChange(nama);
    });
    listenerAktif.push({ ref: ref, handler: handler });
  });
}

function pantauKoneksi(onChange) {
  initFirebase()
    .ref('.info/connected')
    .on('value', function (snap) {
      onChange(snap.val() === true);
    });
}

export { muatSemuaData, pantauKoneksi, pantauPerubahanData };
