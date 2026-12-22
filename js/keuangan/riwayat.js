import { bersihkanData, refData, sinkronLokalDariPath } from '../data/penyimpanan.js';
import { NAMA_BULAN } from '../dokumen/format.js';
import { hitungLabaRugi } from './perhitungan.js';
import {
  bulanSekarang,
  bulanValid,
  bulatkanSen,
  getClosingBulan,
  isBulanTerkunci,
  jalankanDenganKunci,
  labelBulan,
} from './periode.js';

function siapkanRiwayatBulan(input) {
  const bulan = String(input.bulan || '');
  if (!bulanValid(bulan)) return { ok: false, pesan: 'Bulan tidak valid: ' + bulan };
  const medan = [
    'penjualan',
    'persediaanAwal',
    'pembelian',
    'persediaanAkhir',
    'biayaOperasional',
    'labaLain',
  ];
  for (let i = 0; i < medan.length; i++) {
    const nilai = Number(input[medan[i]]);
    if (input[medan[i]] === '' || input[medan[i]] == null || !isFinite(nilai))
      return { ok: false, pesan: labelBulan(bulan) + ': ' + medan[i] + ' tidak valid' };
    if (medan[i] !== 'labaLain' && nilai < 0)
      return {
        ok: false,
        pesan: labelBulan(bulan) + ': ' + medan[i] + ' tidak boleh negatif',
      };
  }
  const penjualan = bulatkanSen(input.penjualan);
  const persediaanAwal = bulatkanSen(input.persediaanAwal);
  const pembelian = bulatkanSen(input.pembelian);
  const persediaanAkhir = bulatkanSen(input.persediaanAkhir);
  const biayaOperasional = bulatkanSen(input.biayaOperasional);
  const labaLain = bulatkanSen(input.labaLain);
  const barangTersedia = bulatkanSen(persediaanAwal + pembelian);
  const hpp = bulatkanSen(barangTersedia - persediaanAkhir);
  const labaKotor = bulatkanSen(penjualan - hpp);
  const labaUsaha = bulatkanSen(labaKotor - biayaOperasional);
  const labaBersih = bulatkanSen(labaUsaha + labaLain);
  if (input.hpp !== undefined && Math.abs(bulatkanSen(input.hpp) - hpp) > 0.01)
    return { ok: false, pesan: labelBulan(bulan) + ': HPP acuan tidak sama dengan hitungan' };
  if (
    input.labaBersih !== undefined &&
    Math.abs(bulatkanSen(input.labaBersih) - labaBersih) > 0.01
  )
    return {
      ok: false,
      pesan: labelBulan(bulan) + ': Laba Bersih acuan tidak sama dengan hitungan',
    };
  return {
    ok: true,
    pesan: '',
    data: {
      id: bulan,
      bulan: bulan,
      status: 'Terkunci',
      sumber: 'impor',
      sumberAwal: 'impor',
      penjualan: penjualan,
      persediaanAwal: persediaanAwal,
      pembelian: pembelian,
      barangTersedia: barangTersedia,
      persediaanAkhir: persediaanAkhir,
      hpp: hpp,
      labaKotor: labaKotor,
      rincianBiaya: [],
      biayaOperasional: biayaOperasional,
      pendapatanLain: labaLain > 0 ? labaLain : 0,
      biayaLain: labaLain < 0 ? -labaLain : 0,
      labaLain: labaLain,
      labaUsaha: labaUsaha,
      labaBersih: labaBersih,
      biayaRekap: bulatkanSen(biayaOperasional - labaLain),
    },
  };
}

async function imporRiwayatBulan(daftar, pic) {
  return jalankanDenganKunci('impor-riwayat', async function () {
    if (!Array.isArray(daftar) || !daftar.length)
      return { ok: false, pesan: 'Tidak ada data riwayat untuk diimpor' };
    const sekarang = bulanSekarang();
    const tulisan = {};
    const waktu = new Date().toISOString();
    const dilihat = new Set();
    for (let i = 0; i < daftar.length; i++) {
      const siap = siapkanRiwayatBulan(daftar[i]);
      if (!siap.ok) return siap;
      const bulan = siap.data.bulan;
      if (bulan >= sekarang)
        return {
          ok: false,
          pesan: labelBulan(bulan) + ': hanya bulan yang sudah lewat yang dapat diimpor',
        };
      if (dilihat.has(bulan))
        return { ok: false, pesan: labelBulan(bulan) + ' muncul dua kali' };
      dilihat.add(bulan);
      if (getClosingBulan(bulan))
        return { ok: false, pesan: labelBulan(bulan) + ' sudah memiliki data penutupan' };
      const rec = Object.assign({}, siap.data, {
        ditutupPada: waktu,
        pic: String(pic || '')
          .trim()
          .slice(0, 60),
        riwayat: [
          {
            tipe: 'impor',
            waktu: waktu,
            pic: String(pic || '')
              .trim()
              .slice(0, 60),
          },
        ],
      });
      tulisan['monthlyClosings/' + bulan] = rec;
    }
    const data = bersihkanData(tulisan);
    await refData().update(data);
    Object.keys(data).forEach(function (path) {
      sinkronLokalDariPath(path, data[path]);
    });
    return {
      ok: true,
      pesan: dilihat.size + ' bulan riwayat diimpor dan dikunci',
      jumlah: dilihat.size,
    };
  });
}

function getRekapTahunan(tahun) {
  const baris = [];
  const jumlah = { penjualan: 0, hpp: 0, biaya: 0, labaBersih: 0, bulanTerkunci: 0 };
  for (let m = 1; m <= 12; m++) {
    const bulan = tahun + '-' + String(m).padStart(2, '0');
    const baru = {
      bulan: bulan,
      label: NAMA_BULAN[m - 1],
      status: 'Belum',
      penjualan: null,
      hpp: null,
      biaya: null,
      labaBersih: null,
      rugi: false,
    };
    if (isBulanTerkunci(bulan)) {
      const l = getClosingBulan(bulan);
      Object.assign(baru, {
        status: 'Terkunci',
        penjualan: l.penjualan,
        hpp: l.hpp,
        biaya: l.biayaRekap,
        labaBersih: l.labaBersih,
        rugi: l.labaBersih < 0,
      });
      jumlah.penjualan = bulatkanSen(jumlah.penjualan + l.penjualan);
      jumlah.hpp = bulatkanSen(jumlah.hpp + l.hpp);
      jumlah.biaya = bulatkanSen(jumlah.biaya + l.biayaRekap);
      jumlah.labaBersih = bulatkanSen(jumlah.labaBersih + l.labaBersih);
      jumlah.bulanTerkunci++;
    } else if (bulan <= bulanSekarang()) {
      const l = hitungLabaRugi(bulan);
      Object.assign(baru, {
        status: 'Berjalan',
        penjualan: l.penjualan,
        biaya: bulatkanSen(l.biayaOperasional - l.labaLain),
      });
    }
    baris.push(baru);
  }
  return { tahun: tahun, baris: baris, jumlah: jumlah };
}

export { getRekapTahunan, imporRiwayatBulan };
