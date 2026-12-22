import { buatId, cariRecord, dataApp, refData } from '../data/penyimpanan.js';
import { jalankanTransaksiStok } from '../data/transaksi.js';
import {
  MIN_ALASAN_KEUANGAN,
  bulanDariTanggal,
  jalankanDenganKunci,
  periksaTanggalTransaksi,
} from './periode.js';
import { bulatkan3, formatPesanKekurangan, tanggalHariIni } from '../produksi/perhitungan.js';

function validasiPembelian(input) {
  const pesanTanggal = periksaTanggalTransaksi(input.tanggal, 'Tanggal pembelian');
  if (pesanTanggal) return { ok: false, pesan: pesanTanggal };
  const supplier = String(input.supplier || '').trim();
  if (!supplier || supplier.length > 100)
    return { ok: false, pesan: 'Nama supplier wajib diisi (maksimal 100 karakter)' };
  const noNota = String(input.noNota || '').trim();
  if (noNota.length > 50) return { ok: false, pesan: 'Nomor nota maksimal 50 karakter' };
  if (!Array.isArray(input.baris) || !input.baris.length)
    return { ok: false, pesan: 'Minimal satu barang wajib diisi' };
  const dipakai = new Set();
  const baris = [];
  for (let i = 0; i < input.baris.length; i++) {
    const b = input.baris[i];
    const awalan = 'Baris ' + (i + 1) + ': ';
    const item = cariRecord('masterItems', b.itemId);
    if (!item) return { ok: false, pesan: awalan + 'barang tidak ditemukan' };
    if (dipakai.has(item.id))
      return { ok: false, pesan: awalan + 'barang sudah ada di baris lain' };
    dipakai.add(item.id);
    const qty = Number(b.qty);
    const desimal = String(item.satuan || '').toLowerCase() === 'kg';
    if (!isFinite(qty) || qty <= 0)
      return { ok: false, pesan: awalan + 'jumlah harus lebih dari 0' };
    if (desimal ? bulatkan3(qty) !== qty : !Number.isInteger(qty))
      return {
        ok: false,
        pesan:
          awalan + (desimal ? 'jumlah maksimal tiga desimal' : 'jumlah harus bilangan bulat'),
      };
    const harga = Number(b.harga);
    if (b.harga === '' || b.harga == null || !Number.isSafeInteger(harga) || harga <= 0)
      return { ok: false, pesan: awalan + 'harga beli harus bilangan bulat lebih dari 0' };
    const total = Math.round(qty * harga);
    if (!Number.isSafeInteger(total))
      return { ok: false, pesan: awalan + 'total di luar batas rupiah' };
    baris.push({
      itemId: item.id,
      kode: item.kode || item.id,
      nama: item.seri ? item.nama + ' ' + item.seri : item.nama,
      satuan: item.satuan || '',
      qty: qty,
      harga: harga,
      total: total,
    });
  }
  const total = baris.reduce(function (n, r) {
    return n + r.total;
  }, 0);
  if (!Number.isSafeInteger(total) || total <= 0)
    return { ok: false, pesan: 'Total pembelian tidak valid' };
  return {
    ok: true,
    pesan: '',
    data: {
      tanggal: input.tanggal,
      supplier: supplier,
      supplierId: String(input.supplierId || ''),
      noNota: noNota,
      baris: baris,
      total: total,
      pic: String(input.pic || '')
        .trim()
        .slice(0, 60),
    },
  };
}

async function simpanPembelian(input) {
  return jalankanDenganKunci('pembelian-baru', async function () {
    const valid = validasiPembelian(input || {});
    if (!valid.ok) return valid;
    const rec = Object.assign(
      {
        id: buatId('purchases'),
        jenis: 'pembelian',
        bulan: bulanDariTanggal(valid.data.tanggal),
        status: 'Aktif',
        dikoreksiOleh: '',
        dibuatPada: new Date().toISOString(),
      },
      valid.data
    );
    const perubahan = {};
    rec.baris.forEach(function (b) {
      perubahan[b.itemId] = b.qty;
    });
    const tulisan = {};
    tulisan['purchases/' + rec.id] = rec;
    const hasil = await jalankanTransaksiStok(perubahan, tulisan);
    if (!hasil.ok)
      return {
        ok: false,
        pesan: 'Pembelian gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui'),
      };
    return { ok: true, pesan: 'Pembelian tersimpan dan stok bertambah', data: rec };
  });
}

async function koreksiPembelian(id, alasan, pic) {
  return jalankanDenganKunci('koreksi-' + id, async function () {
    const alasanBersih = String(alasan || '').trim();
    if (alasanBersih.length < MIN_ALASAN_KEUANGAN)
      return {
        ok: false,
        pesan: 'Alasan koreksi wajib diisi (minimal ' + MIN_ALASAN_KEUANGAN + ' karakter)',
      };
    const snap = await refData('purchases/' + id).once('value');
    const asli = snap.val();
    if (!asli || asli.jenis !== 'pembelian')
      return { ok: false, pesan: 'Pembelian tidak ditemukan' };
    if (asli.dikoreksiOleh) return { ok: false, pesan: 'Pembelian ini sudah dikoreksi' };
    const tanggal = tanggalHariIni();
    const pesanTanggal = periksaTanggalTransaksi(tanggal, 'Tanggal koreksi');
    if (pesanTanggal) return { ok: false, pesan: pesanTanggal };
    const korId = buatId('purchases');
    const klaim = await refData('purchases/' + id + '/dikoreksiOleh').transaction(
      function (cur) {
        return cur ? undefined : korId;
      }
    );
    if (!klaim.committed) return { ok: false, pesan: 'Pembelian ini sudah dikoreksi' };
    const baris = (asli.baris || []).map(function (b) {
      return Object.assign({}, b, { qty: -b.qty, total: -b.total });
    });
    const kor = {
      id: korId,
      jenis: 'koreksi',
      refId: id,
      refNota: asli.noNota || '',
      tanggal: tanggal,
      bulan: bulanDariTanggal(tanggal),
      supplier: asli.supplier,
      supplierId: asli.supplierId || '',
      noNota: '',
      baris: baris,
      total: -asli.total,
      alasan: alasanBersih,
      pic: String(pic || '')
        .trim()
        .slice(0, 60),
      status: 'Aktif',
      dikoreksiOleh: '',
      dibuatPada: new Date().toISOString(),
    };
    const perubahan = {};
    baris.forEach(function (b) {
      perubahan[b.itemId] = b.qty;
    });
    const tulisan = {};
    tulisan['purchases/' + korId] = kor;
    tulisan['purchases/' + id] = Object.assign({}, asli, { id: id, dikoreksiOleh: korId });
    const hasil = await jalankanTransaksiStok(perubahan, tulisan);
    if (!hasil.ok) {
      await refData('purchases/' + id + '/dikoreksiOleh')
        .remove()
        .catch(function () {});
      const pesan = hasil.kekurangan.length
        ? 'Koreksi dibatalkan, barang sudah terpakai dan stok tidak mencukupi:\n' +
          formatPesanKekurangan(hasil.kekurangan)
        : 'Koreksi gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui');
      return { ok: false, pesan: pesan };
    }
    return { ok: true, pesan: 'Koreksi pembelian tersimpan dan stok dikurangi', data: kor };
  });
}

function getDaftarPembelian(bulan) {
  return dataApp.purchases
    .filter(function (p) {
      return p.status === 'Aktif' && (!bulan || p.bulan === bulan);
    })
    .sort(function (a, b) {
      return (
        String(b.tanggal).localeCompare(String(a.tanggal)) ||
        String(b.dibuatPada || '').localeCompare(String(a.dibuatPada || ''))
      );
    });
}

export { getDaftarPembelian, koreksiPembelian, simpanPembelian };
