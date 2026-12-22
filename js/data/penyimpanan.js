import { FIREBASE_CONFIG, ROOT_PATH } from '../config/firebase.js';

const KOLEKSI_DATA = [
  'masterItems',
  'bomRecipes',
  'productionLogs',
  'quotations',
  'deliveryOrders',
  'customers',
  'serviceReports',
  'followUps',
  'invoices',
  'expenseCategories',
  'purchases',
  'expenses',
  'monthlyClosings',
];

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
  monthlyClosings: [],
};

let firebaseDb = null;

function konfigurasiFirebaseTerisi() {
  return !String(FIREBASE_CONFIG.apiKey).startsWith('ISI_');
}

function initFirebase() {
  if (firebaseDb) return firebaseDb;
  if (typeof firebase === 'undefined') {
    throw new Error('Firebase SDK belum dimuat');
  }
  if (!konfigurasiFirebaseTerisi()) {
    throw new Error('Konfigurasi Firebase di js/config/firebase.js belum diisi');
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
  return (
    dataApp[koleksi].find(function (r) {
      return r.id === id;
    }) || null
  );
}

function upsertLokal(koleksi, record) {
  const daftar = dataApp[koleksi];
  const idx = daftar.findIndex(function (r) {
    return r.id === record.id;
  });
  if (idx >= 0) daftar[idx] = record;
  else daftar.push(record);
}

function sinkronLokalDariPath(path, nilai) {
  const bagian = path.split('/');
  const koleksi = bagian[0];
  if (!dataApp[koleksi] || bagian.length !== 2) return;
  if (nilai === null || nilai === undefined) {
    dataApp[koleksi] = dataApp[koleksi].filter(function (r) {
      return r.id !== bagian[1];
    });
    return;
  }
  const record = Object.assign({}, nilai);
  if (record.id === undefined) record.id = bagian[1];
  upsertLokal(koleksi, record);
}

function buatId(koleksi) {
  return refData(koleksi).push().key;
}

export {
  KOLEKSI_DATA,
  bersihkanData,
  buatId,
  cariRecord,
  dataApp,
  hitungStokBaru,
  initFirebase,
  konfigurasiFirebaseTerisi,
  objekKeArray,
  refData,
  sinkronLokalDariPath,
  upsertLokal,
};
