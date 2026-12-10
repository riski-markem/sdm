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
  return dataApp.bomRecipes.find(function (r) { return r.produkJadiId === produkJadiId; }) || null;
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
    komponen: komponen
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
    sisaKg: bulatkan3(hitungSisaPerDrigen(resep) * qtyDrigen)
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
    Math.floor(Number(botol.stok || 0) / (hasilPerDrigen * resep.qtyBotol))
  ];
  if (resep.stickerId && resep.qtySticker > 0) {
    const sticker = cariRecord('masterItems', resep.stickerId);
    batas.push(sticker ? Math.floor(Number(sticker.stok || 0) / (hasilPerDrigen * resep.qtySticker)) : 0);
  }
  return Math.max(0, Math.min.apply(null, batas));
}

function validasiProduksi(produkJadiId, qtyProduksi) {
  const resep = getResepByProduk(produkJadiId);
  if (!resep) {
    return { valid: false, pesan: 'Resep produksi untuk produk ini belum tersedia', kekurangan: [] };
  }
  const perakitan = resepPerakitan(resep);
  const qty = Number(qtyProduksi);
  if (!Number.isInteger(qty) || qty <= 0) {
    return {
      valid: false,
      pesan: perakitan ? 'Jumlah unit harus bilangan bulat lebih dari 0' : 'Jumlah drigen harus bilangan bulat lebih dari 0',
      kekurangan: []
    };
  }
  if (perakitan && !(resep.komponen && resep.komponen.length)) {
    return { valid: false, pesan: 'Resep perakitan belum memiliki komponen', kekurangan: [] };
  }
  if (!perakitan && hitungHasilPerDrigen(resep) < 1) {
    return { valid: false, pesan: 'Takaran resep melebihi isi satu drigen', kekurangan: [] };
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

function ambilQtyInputProduksi(resep, input) {
  if (resepPerakitan(resep)) {
    return input.qtyUnit !== undefined ? input.qtyUnit : input.qty;
  }
  return input.qtyDrigen !== undefined ? input.qtyDrigen : input.qty;
}

async function prosesProduksi(input) {
  const resep = getResepByProduk(input.produkJadiId);
  const qtyInput = resep ? ambilQtyInputProduksi(resep, input) : 0;
  const validasi = validasiProduksi(input.produkJadiId, qtyInput);
  if (!validasi.valid) {
    return { ok: false, pesan: validasi.pesan, kekurangan: validasi.kekurangan };
  }
  const qty = Number(qtyInput);
  const kebutuhan = hitungKebutuhanProduksi(resep, qty);
  const perubahan = susunPerubahanStokProduksi(resep, qty);
  const log = {
    id: buatId('productionLogs'),
    tanggal: input.tanggal || tanggalHariIni(),
    produkJadiId: resep.produkJadiId,
    jenis: kebutuhan.jenis,
    qtyProduksi: kebutuhan.hasil,
    pic: (input.pic || '').trim()
  };
  if (kebutuhan.jenis === 'cairan') {
    log.qtyDrigen = qty;
    log.totalKgTerpakai = kebutuhan.bulkKg;
    log.sisaKg = kebutuhan.sisaKg;
  } else {
    log.qtyUnit = qty;
  }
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

function hitungKebutuhanBotol(resep, qtyBotol) {
  return {
    jenis: 'cairan',
    hasil: qtyBotol,
    bulkKg: bulatkan3(resep.takaranKg * qtyBotol),
    botol: resep.qtyBotol * qtyBotol,
    sticker: resep.stickerId ? resep.qtySticker * qtyBotol : 0
  };
}

function susunPerubahanStokBatch(baris) {
  const perubahan = {};
  baris.forEach(function (b) {
    const resep = getResepByProduk(b.produkJadiId);
    const kebutuhan = hitungKebutuhanBotol(resep, Number(b.qtyProduksi));
    tambahPerubahan(perubahan, resep.bulkId, -kebutuhan.bulkKg);
    tambahPerubahan(perubahan, resep.botolId, -kebutuhan.botol);
    tambahPerubahan(perubahan, resep.stickerId, -kebutuhan.sticker);
    tambahPerubahan(perubahan, resep.produkJadiId, kebutuhan.hasil);
  });
  return perubahan;
}

function periksaBarisBatch(baris) {
  if (!Array.isArray(baris) || !baris.length) return 'Isi minimal satu baris hasil produksi';
  const terpakai = {};
  for (let i = 0; i < baris.length; i++) {
    const b = baris[i] || {};
    const awal = 'Baris ' + (i + 1) + ': ';
    const resep = getResepByProduk(b.produkJadiId);
    if (!resep) return awal + 'produk belum dipilih atau resep belum tersedia';
    if (resepPerakitan(resep)) return awal + 'produk perakitan diproses lewat form perakitan';
    if (!(resep.takaranKg > 0)) return awal + 'takaran resep tidak valid';
    if (terpakai[b.produkJadiId]) return awal + 'produk sudah ada di baris lain';
    terpakai[b.produkJadiId] = true;
    const qty = Number(b.qtyProduksi);
    if (!Number.isInteger(qty) || qty <= 0) return awal + 'jumlah botol harus bilangan bulat lebih dari 0';
  }
  return '';
}

function validasiProduksiBatch(baris) {
  const pesanBaris = periksaBarisBatch(baris);
  if (pesanBaris) return { valid: false, pesan: pesanBaris, kekurangan: [], perubahan: {} };
  const perubahan = susunPerubahanStokBatch(baris);
  const kekurangan = periksaKecukupanStok(perubahan);
  if (kekurangan.length) {
    return {
      valid: false,
      pesan: 'Stok tidak mencukupi:\n' + formatPesanKekurangan(kekurangan),
      kekurangan: kekurangan,
      perubahan: perubahan
    };
  }
  return { valid: true, pesan: '', kekurangan: [], perubahan: perubahan };
}

function hitungMaksBotol(produkJadiId) {
  const resep = getResepByProduk(produkJadiId);
  if (!resep || resepPerakitan(resep) || !(resep.takaranKg > 0)) return 0;
  const bulk = cariRecord('masterItems', resep.bulkId);
  const botol = cariRecord('masterItems', resep.botolId);
  if (!bulk || !botol) return 0;
  const batas = [
    Math.floor(Number(bulk.stok || 0) / resep.takaranKg + 1e-9),
    Math.floor(Number(botol.stok || 0) / resep.qtyBotol + 1e-9)
  ];
  if (resep.stickerId && resep.qtySticker > 0) {
    const sticker = cariRecord('masterItems', resep.stickerId);
    batas.push(sticker ? Math.floor(Number(sticker.stok || 0) / resep.qtySticker + 1e-9) : 0);
  }
  return Math.max(0, Math.min.apply(null, batas));
}

async function prosesProduksiBatch(input) {
  const baris = (input && input.baris) || [];
  const validasi = validasiProduksiBatch(baris);
  if (!validasi.valid) {
    return { ok: false, pesan: validasi.pesan, kekurangan: validasi.kekurangan };
  }
  const rincian = baris.map(function (b) {
    const resep = getResepByProduk(b.produkJadiId);
    const qty = Number(b.qtyProduksi);
    return {
      produkJadiId: b.produkJadiId,
      qtyProduksi: qty,
      kgTerpakai: hitungKebutuhanBotol(resep, qty).bulkKg
    };
  });
  const log = {
    id: buatId('productionLogs'),
    tanggal: input.tanggal || tanggalHariIni(),
    jenis: 'cairan',
    baris: rincian,
    qtyProduksi: rincian.reduce(function (n, r) { return n + r.qtyProduksi; }, 0),
    totalKgTerpakai: bulatkan3(rincian.reduce(function (n, r) { return n + r.kgTerpakai; }, 0)),
    pic: (input.pic || '').trim()
  };
  const tulisan = {};
  tulisan['productionLogs/' + log.id] = log;
  const hasil = await jalankanTransaksiStok(validasi.perubahan, tulisan);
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

function getAlasanBarangTidakBisaDihapus(itemId) {
  const dalamResep = dataApp.bomRecipes.some(function (r) {
    if (r.produkJadiId === itemId || r.bulkId === itemId || r.botolId === itemId || r.stickerId === itemId) return true;
    return (r.komponen || []).some(function (k) { return k.itemId === itemId; });
  });
  if (dalamResep) return 'Barang dipakai di resep produksi';
  const adaItem = function (daftar) {
    return (daftar || []).some(function (i) { return i.itemId === itemId; });
  };
  if (dataApp.deliveryOrders.some(function (sj) { return sj.status === 'Draft' && adaItem(sj.items); })) {
    return 'Barang dipakai di Surat Jalan berstatus Draft';
  }
  if (dataApp.quotations.some(function (q) {
    return (q.status === 'Draft' || q.status === 'Terkirim') && adaItem(q.items);
  })) {
    return 'Barang dipakai di Penawaran berstatus Draft atau Terkirim';
  }
  if (dataApp.serviceReports.some(function (lap) { return lap.status === 'Draft' && adaItem(lap.partDipakai); })) {
    return 'Barang dipakai di Laporan Servis berstatus Draft';
  }
  if ((dataApp.invoices || []).some(function (inv) { return inv.status === 'Draft' && adaItem(inv.items); })) {
    return 'Barang dipakai di Invoice berstatus Draft';
  }
  return '';
}

async function hapusBarang(itemId) {
  const item = cariRecord('masterItems', itemId);
  if (!item) return { ok: false, pesan: 'Barang tidak ditemukan' };
  const alasan = getAlasanBarangTidakBisaDihapus(itemId);
  if (alasan) return { ok: false, pesan: alasan };
  try {
    await hapusRecord('masterItems', itemId);
    return { ok: true, pesan: 'Barang dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus barang: ' + err.message };
  }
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
