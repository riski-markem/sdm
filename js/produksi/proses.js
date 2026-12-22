import { buatId } from '../data/penyimpanan.js';
import { jalankanTransaksiStok } from '../data/transaksi.js';
import {
  formatPesanKekurangan,
  getResepByProduk,
  hitungHasilPerDrigen,
  hitungKebutuhanProduksi,
  periksaKecukupanStok,
  resepPerakitan,
  susunPerubahanStokProduksi,
  tanggalHariIni,
} from './perhitungan.js';

function validasiProduksi(produkJadiId, qtyProduksi) {
  const resep = getResepByProduk(produkJadiId);
  if (!resep) {
    return {
      valid: false,
      pesan: 'Resep produksi untuk produk ini belum tersedia',
      kekurangan: [],
    };
  }
  const perakitan = resepPerakitan(resep);
  const qty = Number(qtyProduksi);
  if (!Number.isInteger(qty) || qty <= 0) {
    return {
      valid: false,
      pesan: perakitan
        ? 'Jumlah unit harus bilangan bulat lebih dari 0'
        : 'Jumlah drigen harus bilangan bulat lebih dari 0',
      kekurangan: [],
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
      kekurangan: kekurangan,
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
    pic: (input.pic || '').trim(),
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
      ? 'Produksi dibatalkan, stok tidak mencukupi:\n' +
        formatPesanKekurangan(hasil.kekurangan)
      : 'Produksi gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui');
    return { ok: false, pesan: pesan, kekurangan: hasil.kekurangan };
  }
  return { ok: true, pesan: 'Produksi tersimpan', kekurangan: [], log: log };
}

export { prosesProduksi, validasiProduksi };
