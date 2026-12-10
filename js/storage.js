const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDEbiyqNlZu6FDOy6N3GWK1ud80NgDcSss',
  authDomain: 'sdm-project-10acd.firebaseapp.com',
  databaseURL: 'https://sdm-project-10acd-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'sdm-project-10acd',
  appId: '1:876136646908:web:9b7b6303baff9a48476f79'
};

const ROOT_PATH = 'operasionalCv2';
const KOLEKSI_DATA = ['masterItems', 'bomRecipes', 'productionLogs', 'quotations', 'deliveryOrders', 'customers', 'serviceReports', 'followUps', 'invoices', 'expenseCategories', 'purchases', 'expenses', 'monthlyClosings'];

const dataApp = {
  masterItems: [],
  bomRecipes: [],
  productionLogs: [],
  quotations: [],
  deliveryOrders: [],
  customers: [],
  serviceReports: [],
  followUps: [],
  invoices: [],
  expenseCategories: [],
  purchases: [],
  expenses: [],
  monthlyClosings: []
};

let firebaseDb = null;
let listenerAktif = [];

function konfigurasiFirebaseTerisi() {
  return !String(FIREBASE_CONFIG.apiKey).startsWith('ISI_');
}

function initFirebase() {
  if (firebaseDb) return firebaseDb;
  if (typeof firebase === 'undefined') {
    throw new Error('Firebase SDK belum dimuat');
  }
  if (!konfigurasiFirebaseTerisi()) {
    throw new Error('Konfigurasi Firebase di js/storage.js belum diisi');
  }
  if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
  firebaseDb = firebase.database();
  return firebaseDb;
}

function refData(path) {
  const db = initFirebase();
  return path ? db.ref(ROOT_PATH + '/' + path) : db.ref(ROOT_PATH);
}

function bersihkanData(nilai) {
  return JSON.parse(JSON.stringify(nilai));
}

function objekKeArray(obj) {
  if (!obj) return [];
  return Object.keys(obj).map(function (kunci) {
    const baris = obj[kunci];
    if (baris && typeof baris === 'object' && baris.id === undefined) baris.id = kunci;
    return baris;
  });
}

function hitungStokBaru(stok, delta) {
  return Math.round((Number(stok || 0) + Number(delta)) * 1000) / 1000;
}

function cariRecord(koleksi, id) {
  return dataApp[koleksi].find(function (r) { return r.id === id; }) || null;
}

function upsertLokal(koleksi, record) {
  const daftar = dataApp[koleksi];
  const idx = daftar.findIndex(function (r) { return r.id === record.id; });
  if (idx >= 0) daftar[idx] = record;
  else daftar.push(record);
}

function sinkronLokalDariPath(path, nilai) {
  const bagian = path.split('/');
  const koleksi = bagian[0];
  if (!dataApp[koleksi] || bagian.length !== 2) return;
  if (nilai === null || nilai === undefined) {
    dataApp[koleksi] = dataApp[koleksi].filter(function (r) { return r.id !== bagian[1]; });
    return;
  }
  const record = Object.assign({}, nilai);
  if (record.id === undefined) record.id = bagian[1];
  upsertLokal(koleksi, record);
}

function buatId(koleksi) {
  return refData(koleksi).push().key;
}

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
  listenerAktif.forEach(function (l) { l.ref.off('value', l.handler); });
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
  initFirebase().ref('.info/connected').on('value', function (snap) {
    onChange(snap.val() === true);
  });
}

async function simpanRecord(koleksi, record) {
  const data = bersihkanData(record);
  if (!data.id) data.id = buatId(koleksi);
  await refData(koleksi + '/' + data.id).set(data);
  upsertLokal(koleksi, data);
  return data;
}

async function hapusRecord(koleksi, id) {
  await refData(koleksi + '/' + id).remove();
  dataApp[koleksi] = dataApp[koleksi].filter(function (r) { return r.id !== id; });
}

async function terapkanPerubahanStok(perubahan) {
  let kekurangan = [];
  const hasil = await refData('masterItems').transaction(function (current) {
    kekurangan = [];
    if (current === null) return current;
    const baru = Object.assign({}, current);
    Object.keys(perubahan).forEach(function (id) {
      const item = baru[id];
      if (!item) {
        kekurangan.push({ id: id, nama: id, tersedia: 0, dibutuhkan: Math.abs(perubahan[id]), tidakAda: true });
        return;
      }
      const stokBaru = hitungStokBaru(item.stok, perubahan[id]);
      if (stokBaru < 0) {
        kekurangan.push({
          id: id,
          nama: item.nama,
          satuan: item.satuan,
          tersedia: item.stok || 0,
          dibutuhkan: Math.abs(perubahan[id])
        });
        return;
      }
      baru[id] = Object.assign({}, item, { stok: stokBaru });
    });
    if (kekurangan.length) return undefined;
    return baru;
  });
  if (hasil.committed) {
    dataApp.masterItems = objekKeArray(hasil.snapshot.val());
    return { ok: true, kekurangan: [] };
  }
  return { ok: false, kekurangan: kekurangan };
}

async function jalankanTransaksiStok(perubahan, tulisan) {
  const hasilStok = await terapkanPerubahanStok(perubahan);
  if (!hasilStok.ok) return hasilStok;
  try {
    const data = bersihkanData(tulisan || {});
    await refData().update(data);
    Object.keys(data).forEach(function (path) {
      sinkronLokalDariPath(path, data[path]);
    });
  } catch (err) {
    const balik = {};
    Object.keys(perubahan).forEach(function (id) { balik[id] = -perubahan[id]; });
    await terapkanPerubahanStok(balik).catch(function () {});
    return { ok: false, kekurangan: [], error: err.message };
  }
  return { ok: true, kekurangan: [] };
}

async function ambilNomorUrut(jenis, tahun) {
  const hasil = await refData('counters/' + jenis + '/' + tahun).transaction(function (cur) {
    return (cur || 0) + 1;
  });
  return hasil.snapshot.val();
}

function formatNomorUrut(angka, panjang) {
  return String(angka).padStart(panjang || 3, '0');
}

async function eksporDataJson() {
  const snap = await refData().once('value');
  return JSON.stringify({
    versi: 1,
    diekspor: new Date().toISOString(),
    data: snap.val() || {}
  }, null, 2);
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
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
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

async function initStorage(onChange) {
  initFirebase();
  await muatSemuaData();
  pantauPerubahanData(onChange);
  return dataApp;
}
