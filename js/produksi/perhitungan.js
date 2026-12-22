import { BERAT_DRIGEN_KG } from '../data/barang.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';

function bulatkan3(angka) {
  return Math.round(Number(angka) * 1000) / 1000;
}

function formatAngka(angka) {
  return bulatkan3(angka).toLocaleString('id-ID', { maximumFractionDigits: 3 });
}

function tanggalHariIni() {
  const sekarang = new Date();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');
  const hari = String(sekarang.getDate()).padStart(2, '0');
  return sekarang.getFullYear() + '-' + bulan + '-' + hari;
}

function tambahPerubahan(peta, id, delta) {
  if (!id || !delta) return;
  peta[id] = bulatkan3((peta[id] || 0) + delta);
}

function getResepByProduk(produkJadiId) {
  return (
    dataApp.bomRecipes.find(function (r) {
      return r.produkJadiId === produkJadiId;
    }) || null
  );
}

function resepPerakitan(resep) {
  return !!resep && resep.jenis === 'perakitan';
}

function getDaftarProdukRepacking() {
  return dataApp.bomRecipes
    .map(function (resep) {
      const produk = cariRecord('masterItems', resep.produkJadiId);
      return produk ? { resep: resep, produk: produk } : null;
    })
    .filter(Boolean);
}

function hitungHasilPerDrigen(resep) {
  if (!resep || !(resep.takaranKg > 0)) return 0;
  return Math.floor(BERAT_DRIGEN_KG / resep.takaranKg + 1e-9);
}

function hitungSisaPerDrigen(resep) {
  const hasil = hitungHasilPerDrigen(resep);
  return Math.max(0, bulatkan3(BERAT_DRIGEN_KG - hasil * resep.takaranKg));
}

function hitungKebutuhanPerakitan(resep, qtyUnit) {
  const komponen = (resep.komponen || []).map(function (k) {
    return { itemId: k.itemId, qty: bulatkan3(k.qty * qtyUnit) };
  });
  return {
    jenis: 'perakitan',
    unit: qtyUnit,
    hasil: qtyUnit,
    komponen: komponen,
  };
}

function hitungKebutuhanProduksi(resep, qtyDrigen) {
  if (resepPerakitan(resep)) return hitungKebutuhanPerakitan(resep, qtyDrigen);
  const hasilPerDrigen = hitungHasilPerDrigen(resep);
  const hasil = hasilPerDrigen * qtyDrigen;
  return {
    jenis: 'cairan',
    drigen: qtyDrigen,
    bulkKg: bulatkan3(BERAT_DRIGEN_KG * qtyDrigen),
    hasil: hasil,
    botol: resep.qtyBotol * hasil,
    sticker: resep.stickerId ? resep.qtySticker * hasil : 0,
    sisaKg: bulatkan3(hitungSisaPerDrigen(resep) * qtyDrigen),
  };
}

function susunPerubahanStokProduksi(resep, qtyDrigen) {
  const kebutuhan = hitungKebutuhanProduksi(resep, qtyDrigen);
  const perubahan = {};
  if (resepPerakitan(resep)) {
    kebutuhan.komponen.forEach(function (k) {
      tambahPerubahan(perubahan, k.itemId, -k.qty);
    });
    tambahPerubahan(perubahan, resep.produkJadiId, kebutuhan.hasil);
    return perubahan;
  }
  tambahPerubahan(perubahan, resep.bulkId, -kebutuhan.bulkKg);
  tambahPerubahan(perubahan, resep.botolId, -kebutuhan.botol);
  tambahPerubahan(perubahan, resep.stickerId, -kebutuhan.sticker);
  tambahPerubahan(perubahan, resep.produkJadiId, kebutuhan.hasil);
  return perubahan;
}

function periksaKecukupanStok(perubahan) {
  const kekurangan = [];
  Object.keys(perubahan).forEach(function (id) {
    if (perubahan[id] >= 0) return;
    const item = cariRecord('masterItems', id);
    const tersedia = item ? Number(item.stok || 0) : 0;
    const dibutuhkan = Math.abs(perubahan[id]);
    if (!item || tersedia < dibutuhkan) {
      kekurangan.push({
        id: id,
        nama: item ? item.nama : id,
        satuan: item ? item.satuan : '',
        tersedia: tersedia,
        dibutuhkan: dibutuhkan,
      });
    }
  });
  return kekurangan;
}

function formatPesanKekurangan(kekurangan) {
  return kekurangan
    .map(function (k) {
      const satuan = k.satuan ? ' ' + k.satuan : '';
      return (
        k.nama +
        ': tersedia ' +
        formatAngka(k.tersedia) +
        satuan +
        ', dibutuhkan ' +
        formatAngka(k.dibutuhkan) +
        satuan
      );
    })
    .join('\n');
}

function hitungMaksProduksi(produkJadiId) {
  const resep = getResepByProduk(produkJadiId);
  if (!resep) return 0;
  if (resepPerakitan(resep)) {
    const batasKomponen = (resep.komponen || []).map(function (k) {
      const item = cariRecord('masterItems', k.itemId);
      if (!item || !(k.qty > 0)) return 0;
      return Math.floor(Number(item.stok || 0) / k.qty + 1e-9);
    });
    return batasKomponen.length ? Math.max(0, Math.min.apply(null, batasKomponen)) : 0;
  }
  const hasilPerDrigen = hitungHasilPerDrigen(resep);
  if (hasilPerDrigen < 1) return 0;
  const bulk = cariRecord('masterItems', resep.bulkId);
  const botol = cariRecord('masterItems', resep.botolId);
  if (!bulk || !botol) return 0;
  const batas = [
    Math.floor(Number(bulk.stok || 0) / BERAT_DRIGEN_KG + 1e-9),
    Math.floor(Number(botol.stok || 0) / (hasilPerDrigen * resep.qtyBotol)),
  ];
  if (resep.stickerId && resep.qtySticker > 0) {
    const sticker = cariRecord('masterItems', resep.stickerId);
    batas.push(
      sticker
        ? Math.floor(Number(sticker.stok || 0) / (hasilPerDrigen * resep.qtySticker))
        : 0
    );
  }
  return Math.max(0, Math.min.apply(null, batas));
}

export {
  bulatkan3,
  formatAngka,
  formatPesanKekurangan,
  getDaftarProdukRepacking,
  getResepByProduk,
  hitungHasilPerDrigen,
  hitungKebutuhanProduksi,
  hitungMaksProduksi,
  periksaKecukupanStok,
  resepPerakitan,
  susunPerubahanStokProduksi,
  tambahPerubahan,
  tanggalHariIni,
};
