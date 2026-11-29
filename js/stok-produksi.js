function bulatkan3(angka) {
  return Math.round(Number(angka) * 1000) / 1000;
}

function formatAngka(angka) {
  return String(bulatkan3(angka));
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
  return dataApp.bomRecipes.find(function (r) { return r.produkJadiId === produkJadiId; }) || null;
}

function getDaftarProdukRepacking() {
  return dataApp.bomRecipes
    .map(function (resep) {
      const produk = cariRecord('masterItems', resep.produkJadiId);
      return produk ? { resep: resep, produk: produk } : null;
    })
    .filter(Boolean);
}

function hitungKebutuhanProduksi(resep, qtyProduksi) {
  return {
    bulkKg: bulatkan3(resep.takaranKg * qtyProduksi),
    botol: resep.qtyBotol * qtyProduksi,
    sticker: resep.stickerId ? resep.qtySticker * qtyProduksi : 0
  };
}

function susunPerubahanStokProduksi(resep, qtyProduksi) {
  const kebutuhan = hitungKebutuhanProduksi(resep, qtyProduksi);
  const perubahan = {};
  tambahPerubahan(perubahan, resep.bulkId, -kebutuhan.bulkKg);
  tambahPerubahan(perubahan, resep.botolId, -kebutuhan.botol);
  tambahPerubahan(perubahan, resep.stickerId, -kebutuhan.sticker);
  tambahPerubahan(perubahan, resep.produkJadiId, qtyProduksi);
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
        dibutuhkan: dibutuhkan
      });
    }
  });
  return kekurangan;
}

function formatPesanKekurangan(kekurangan) {
  return kekurangan.map(function (k) {
    const satuan = k.satuan ? ' ' + k.satuan : '';
    return k.nama + ': tersedia ' + formatAngka(k.tersedia) + satuan + ', dibutuhkan ' + formatAngka(k.dibutuhkan) + satuan;
  }).join('\n');
}

function hitungMaksProduksi(produkJadiId) {
  const resep = getResepByProduk(produkJadiId);
  if (!resep) return 0;
  const bulk = cariRecord('masterItems', resep.bulkId);
  const botol = cariRecord('masterItems', resep.botolId);
  if (!bulk || !botol) return 0;
  const batas = [
    Math.floor(Number(bulk.stok || 0) / resep.takaranKg + 1e-9),
    Math.floor(Number(botol.stok || 0) / resep.qtyBotol)
  ];
  if (resep.stickerId && resep.qtySticker > 0) {
    const sticker = cariRecord('masterItems', resep.stickerId);
    batas.push(sticker ? Math.floor(Number(sticker.stok || 0) / resep.qtySticker) : 0);
  }
  return Math.max(0, Math.min.apply(null, batas));
}

function validasiProduksi(produkJadiId, qtyProduksi) {
  const resep = getResepByProduk(produkJadiId);
  if (!resep) {
    return { valid: false, pesan: 'Resep produksi untuk produk ini belum tersedia', kekurangan: [] };
  }
  const qty = Number(qtyProduksi);
  if (!Number.isInteger(qty) || qty <= 0) {
    return { valid: false, pesan: 'Jumlah produksi harus bilangan bulat lebih dari 0', kekurangan: [] };
  }
  const kekurangan = periksaKecukupanStok(susunPerubahanStokProduksi(resep, qty));
  if (kekurangan.length) {
    return {
      valid: false,
      pesan: 'Stok tidak mencukupi:\n' + formatPesanKekurangan(kekurangan),
      kekurangan: kekurangan
    };
  }
  return { valid: true, pesan: '', kekurangan: [] };
}

async function prosesProduksi(input) {
  const resep = getResepByProduk(input.produkJadiId);
  if (!resep) {
    return { ok: false, pesan: 'Resep produksi untuk produk ini belum tersedia', kekurangan: [] };
  }
  const qty = Number(input.qtyProduksi);
  if (!Number.isInteger(qty) || qty <= 0) {
    return { ok: false, pesan: 'Jumlah produksi harus bilangan bulat lebih dari 0', kekurangan: [] };
  }
  const perubahan = susunPerubahanStokProduksi(resep, qty);
  const log = {
    id: buatId('productionLogs'),
    tanggal: input.tanggal || tanggalHariIni(),
    produkJadiId: resep.produkJadiId,
    qtyProduksi: qty,
    totalKgTerpakai: hitungKebutuhanProduksi(resep, qty).bulkKg,
    pic: (input.pic || '').trim()
  };
  const tulisan = {};
  tulisan['productionLogs/' + log.id] = log;
  const hasil = await jalankanTransaksiStok(perubahan, tulisan);
  if (!hasil.ok) {
    const pesan = hasil.kekurangan.length
      ? 'Produksi dibatalkan, stok tidak mencukupi:\n' + formatPesanKekurangan(hasil.kekurangan)
      : 'Produksi gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui');
    return { ok: false, pesan: pesan, kekurangan: hasil.kekurangan };
  }
  return { ok: true, pesan: 'Produksi tersimpan', kekurangan: [], log: log };
}

async function ubahStokManual(itemId, delta) {
  const item = cariRecord('masterItems', itemId);
  if (!item) return { ok: false, pesan: 'Barang tidak ditemukan', kekurangan: [] };
  const angka = Number(delta);
  if (!isFinite(angka) || angka === 0) {
    return { ok: false, pesan: 'Jumlah perubahan stok tidak valid', kekurangan: [] };
  }
  const perubahan = {};
  perubahan[itemId] = bulatkan3(angka);
  const hasil = await jalankanTransaksiStok(perubahan, {});
  if (!hasil.ok) {
    return {
      ok: false,
      pesan: hasil.kekurangan.length
        ? 'Stok tidak boleh minus:\n' + formatPesanKekurangan(hasil.kekurangan)
        : 'Gagal mengubah stok: ' + (hasil.error || 'kesalahan tidak diketahui'),
      kekurangan: hasil.kekurangan
    };
  }
  return { ok: true, pesan: 'Stok diperbarui', kekurangan: [] };
}

async function setStokAwalItem(itemId, jumlah) {
  const item = cariRecord('masterItems', itemId);
  if (!item) return { ok: false, pesan: 'Barang tidak ditemukan', kekurangan: [] };
  const target = Number(jumlah);
  if (!isFinite(target) || target < 0) {
    return { ok: false, pesan: 'Stok tidak boleh minus', kekurangan: [] };
  }
  const selisih = bulatkan3(target - Number(item.stok || 0));
  if (selisih === 0) return { ok: true, pesan: 'Stok tidak berubah', kekurangan: [] };
  return ubahStokManual(itemId, selisih);
}

function getStokMenipis() {
  return dataApp.masterItems.filter(function (item) {
    return Number(item.minStok || 0) > 0 && Number(item.stok || 0) <= Number(item.minStok);
  });
}

function getRiwayatProduksi(batas) {
  const urut = dataApp.productionLogs.slice().sort(function (a, b) {
    if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
    return a.tanggal < b.tanggal ? 1 : -1;
  });
  return batas ? urut.slice(0, batas) : urut;
}