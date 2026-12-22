import { bersihkanData, dataApp, refData, upsertLokal } from '../data/penyimpanan.js';
import { susunDraftBiayaTetap } from './biaya.js';
import { getPersediaanAwalBulan, hitungLabaRugi } from './perhitungan.js';
import {
  MIN_ALASAN_KEUANGAN,
  adalahPenyetuju,
  bulanDariTanggal,
  bulanSebelumnya,
  bulanSekarang,
  bulanValid,
  bulatkanSen,
  getClosingBulan,
  isBulanTerkunci,
  jalankanDenganKunci,
  labelBulan,
} from './periode.js';

function periksaKesiapanTutup(bulan) {
  const peringatan = [];
  const draf = susunDraftBiayaTetap(bulan);
  if (draf.length)
    peringatan.push(
      draf.length +
        ' biaya tetap belum dikonfirmasi: ' +
        draf
          .map(function (d) {
            return d.nama;
          })
          .join(', ')
    );
  const draftInvoice = dataApp.invoices.filter(function (i) {
    return i.status === 'Draft' && bulanDariTanggal(i.tanggal) === bulan;
  });
  if (draftInvoice.length)
    peringatan.push(
      draftInvoice.length + ' Invoice masih Draft pada bulan ini dan tidak masuk penjualan'
    );
  const awal = getPersediaanAwalBulan(bulan);
  return { peringatan: peringatan, sumberAwal: awal.sumber, persediaanAwal: awal.nilai };
}

function validasiNilaiPersediaan(nilai, nama) {
  const angka = Number(nilai);
  if (nilai === '' || nilai === null || nilai === undefined || !isFinite(angka) || angka < 0)
    return nama + ' harus berupa angka tidak negatif';
  if (bulatkanSen(angka) !== angka) return nama + ' maksimal dua desimal';
  if (angka > 1e13) return nama + ' di luar batas yang wajar';
  return '';
}

async function tutupBulan(bulan, opsi) {
  return jalankanDenganKunci('tutup-' + bulan, async function () {
    const pilihan = opsi || {};
    if (!bulanValid(bulan)) return { ok: false, pesan: 'Bulan tidak valid' };
    if (bulan > bulanSekarang())
      return { ok: false, pesan: 'Bulan yang belum berjalan tidak dapat ditutup' };
    if (isBulanTerkunci(bulan))
      return { ok: false, pesan: 'Bulan ' + labelBulan(bulan) + ' sudah ditutup' };
    const pesanAkhir = validasiNilaiPersediaan(pilihan.persediaanAkhir, 'Persediaan Akhir');
    if (pesanAkhir) return { ok: false, pesan: pesanAkhir };
    const awal = getPersediaanAwalBulan(bulan);
    if (awal.sumber === 'celah')
      return {
        ok: false,
        pesan: 'Tutup bulan ' + labelBulan(bulanSebelumnya(bulan)) + ' terlebih dahulu',
      };
    if (awal.sumber === 'belum-ada') {
      const pesanAwal = validasiNilaiPersediaan(pilihan.persediaanAwal, 'Persediaan Awal');
      if (pesanAwal) return { ok: false, pesan: 'Penutupan pertama: ' + pesanAwal };
    }
    const laporan = hitungLabaRugi(bulan, {
      persediaanAwal: pilihan.persediaanAwal,
      persediaanAkhir: Number(pilihan.persediaanAkhir),
    });
    if (!laporan.siap || laporan.hpp === null)
      return { ok: false, pesan: 'Laporan belum dapat dihitung' };
    const peringatan = periksaKesiapanTutup(bulan).peringatan;
    const waktu = new Date().toISOString();
    const hasil = await refData('monthlyClosings/' + bulan).transaction(function (cur) {
      if (cur && cur.status === 'Terkunci') return undefined;
      const riwayat = ((cur && cur.riwayat) || []).concat([
        {
          tipe: 'tutup',
          waktu: waktu,
          pic: String(pilihan.pic || '')
            .trim()
            .slice(0, 60),
        },
      ]);
      const rec = Object.assign({}, laporan, {
        id: bulan,
        bulan: bulan,
        status: 'Terkunci',
        sumber: 'aplikasi',
        ditutupPada: waktu,
        pic: String(pilihan.pic || '')
          .trim()
          .slice(0, 60),
        riwayat: riwayat,
      });
      delete rec.siap;
      delete rec.terkunci;
      delete rec.sementara;
      return bersihkanData(rec);
    });
    if (!hasil.committed)
      return { ok: false, pesan: 'Bulan ' + labelBulan(bulan) + ' sudah ditutup' };
    upsertLokal('monthlyClosings', Object.assign({ id: bulan }, hasil.snapshot.val()));
    return {
      ok: true,
      pesan: 'Bulan ' + labelBulan(bulan) + ' ditutup',
      data: getClosingBulan(bulan),
      peringatan: peringatan,
    };
  });
}

async function bukaKembaliBulan(bulan, alasan, penyetuju) {
  return jalankanDenganKunci('buka-' + bulan, async function () {
    const alasanBersih = String(alasan || '').trim();
    if (alasanBersih.length < MIN_ALASAN_KEUANGAN)
      return {
        ok: false,
        pesan: 'Alasan wajib diisi (minimal ' + MIN_ALASAN_KEUANGAN + ' karakter)',
      };
    if (!adalahPenyetuju(penyetuju))
      return { ok: false, pesan: 'Pembukaan bulan wajib disetujui Yudi atau Andi' };
    if (!bulanValid(bulan)) return { ok: false, pesan: 'Bulan tidak valid' };
    const closing = getClosingBulan(bulan);
    if (!closing || closing.status !== 'Terkunci')
      return { ok: false, pesan: 'Bulan ini tidak dalam keadaan terkunci' };
    if (closing.sumber === 'impor')
      return { ok: false, pesan: 'Bulan hasil impor riwayat tidak dapat dibuka kembali' };
    const berikutnya = dataApp.monthlyClosings.some(function (c) {
      return c.status === 'Terkunci' && c.id > bulan;
    });
    if (berikutnya)
      return { ok: false, pesan: 'Buka kembali bulan yang lebih baru terlebih dahulu' };
    const waktu = new Date().toISOString();
    const hasil = await refData('monthlyClosings/' + bulan).transaction(function (cur) {
      if (!cur || cur.status !== 'Terkunci') return undefined;
      return bersihkanData(
        Object.assign({}, cur, {
          status: 'Dibuka',
          riwayat: (cur.riwayat || []).concat([
            { tipe: 'buka', waktu: waktu, penyetuju: penyetuju, alasan: alasanBersih },
          ]),
        })
      );
    });
    if (!hasil.committed) return { ok: false, pesan: 'Bulan tidak dalam keadaan terkunci' };
    upsertLokal('monthlyClosings', Object.assign({ id: bulan }, hasil.snapshot.val()));
    return {
      ok: true,
      pesan: 'Bulan ' + labelBulan(bulan) + ' dibuka kembali',
      data: getClosingBulan(bulan),
    };
  });
}

export { bukaKembaliBulan, periksaKesiapanTutup, tutupBulan };
