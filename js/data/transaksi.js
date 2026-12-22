import {
  bersihkanData,
  buatId,
  dataApp,
  hitungStokBaru,
  objekKeArray,
  refData,
  sinkronLokalDariPath,
  upsertLokal,
} from './penyimpanan.js';

async function simpanRecord(koleksi, record) {
  const data = bersihkanData(record);
  if (!data.id) data.id = buatId(koleksi);
  await refData(koleksi + '/' + data.id).set(data);
  upsertLokal(koleksi, data);
  return data;
}

async function hapusRecord(koleksi, id) {
  await refData(koleksi + '/' + id).remove();
  dataApp[koleksi] = dataApp[koleksi].filter(function (r) {
    return r.id !== id;
  });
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
        kekurangan.push({
          id: id,
          nama: id,
          tersedia: 0,
          dibutuhkan: Math.abs(perubahan[id]),
          tidakAda: true,
        });
        return;
      }
      const stokBaru = hitungStokBaru(item.stok, perubahan[id]);
      if (stokBaru < 0) {
        kekurangan.push({
          id: id,
          nama: item.nama,
          satuan: item.satuan,
          tersedia: item.stok || 0,
          dibutuhkan: Math.abs(perubahan[id]),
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
    Object.keys(perubahan).forEach(function (id) {
      balik[id] = -perubahan[id];
    });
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

export { ambilNomorUrut, formatNomorUrut, hapusRecord, jalankanTransaksiStok, simpanRecord };
