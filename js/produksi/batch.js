import { buatId, cariRecord } from '../data/penyimpanan.js';
import { jalankanTransaksiStok } from '../data/transaksi.js';
import {
  bulatkan3,
  formatPesanKekurangan,
  getResepByProduk,
  periksaKecukupanStok,
  resepPerakitan,
  tambahPerubahan,
  tanggalHariIni,
} from './perhitungan.js';

function hitungKebutuhanBotol(resep, qtyBotol) {
  return {
    jenis: 'cairan',
    hasil: qtyBotol,
    bulkKg: bulatkan3(resep.takaranKg * qtyBotol),
    botol: resep.qtyBotol * qtyBotol,
    sticker: resep.stickerId ? resep.qtySticker * qtyBotol : 0,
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
    if (!Number.isInteger(qty) || qty <= 0)
      return awal + 'jumlah botol harus bilangan bulat lebih dari 0';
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
      perubahan: perubahan,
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
    Math.floor(Number(botol.stok || 0) / resep.qtyBotol + 1e-9),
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
      kgTerpakai: hitungKebutuhanBotol(resep, qty).bulkKg,
    };
  });
  const log = {
    id: buatId('productionLogs'),
    tanggal: input.tanggal || tanggalHariIni(),
    jenis: 'cairan',
    baris: rincian,
    qtyProduksi: rincian.reduce(function (n, r) {
      return n + r.qtyProduksi;
    }, 0),
    totalKgTerpakai: bulatkan3(
      rincian.reduce(function (n, r) {
        return n + r.kgTerpakai;
      }, 0)
    ),
    pic: (input.pic || '').trim(),
  };
  const tulisan = {};
  tulisan['productionLogs/' + log.id] = log;
  const hasil = await jalankanTransaksiStok(validasi.perubahan, tulisan);
  if (!hasil.ok) {
    const pesan = hasil.kekurangan.length
      ? 'Produksi dibatalkan, stok tidak mencukupi:\n' +
        formatPesanKekurangan(hasil.kekurangan)
      : 'Produksi gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui');
    return { ok: false, pesan: pesan, kekurangan: hasil.kekurangan };
  }
  return { ok: true, pesan: 'Produksi tersimpan', kekurangan: [], log: log };
}

export { hitungKebutuhanBotol, hitungMaksBotol, prosesProduksiBatch, validasiProduksiBatch };
