import {
  bersihkanData,
  buatId,
  cariRecord,
  dataApp,
  refData,
  sinkronLokalDariPath,
} from '../data/penyimpanan.js';
import { simpanRecord } from '../data/transaksi.js';
import {
  MIN_ALASAN_KEUANGAN,
  adalahPenyetuju,
  bulanDariTanggal,
  bulanSekarang,
  bulanValid,
  isBulanTerkunci,
  jalankanDenganKunci,
  labelBulan,
  periksaTanggalTransaksi,
} from './periode.js';

function getDaftarKategoriBiaya(semua) {
  return dataApp.expenseCategories
    .filter(function (k) {
      return semua || k.aktif !== false;
    })
    .sort(function (a, b) {
      return String(a.id).localeCompare(String(b.id));
    });
}

function validasiBiaya(input) {
  const pesanTanggal = periksaTanggalTransaksi(input.tanggal, 'Tanggal biaya');
  if (pesanTanggal) return { ok: false, pesan: pesanTanggal };
  const kategori = cariRecord('expenseCategories', input.kategoriId);
  if (!kategori || kategori.aktif === false)
    return { ok: false, pesan: 'Kategori tidak ditemukan atau tidak aktif' };
  const nominal = Number(input.nominal);
  if (
    input.nominal === '' ||
    input.nominal == null ||
    !Number.isSafeInteger(nominal) ||
    nominal === 0
  )
    return { ok: false, pesan: 'Nominal harus bilangan bulat dan tidak boleh 0' };
  const bolehNegatif =
    kategori.jenis === 'biaya' &&
    kategori.nominalTetap !== null &&
    kategori.nominalTetap !== undefined &&
    Number(kategori.nominalTetap) < 0;
  if (nominal < 0 && !bolehNegatif) return { ok: false, pesan: 'Nominal harus lebih dari 0' };
  const keterangan = String(input.keterangan || '').trim();
  if (keterangan.length > 200)
    return { ok: false, pesan: 'Keterangan maksimal 200 karakter' };
  if (kategori.sifat !== 'tetap' && !keterangan)
    return { ok: false, pesan: 'Keterangan wajib diisi' };
  let persetujuan = '';
  if (kategori.perluPersetujuan) {
    persetujuan = String(input.persetujuan || '');
    if (!adalahPenyetuju(persetujuan))
      return { ok: false, pesan: 'Kategori ini wajib mendapat persetujuan Yudi atau Andi' };
  }
  return {
    ok: true,
    pesan: '',
    data: {
      tanggal: input.tanggal,
      bulan: bulanDariTanggal(input.tanggal),
      kategoriId: kategori.id,
      kategoriNama: kategori.nama,
      jenis: kategori.jenis,
      kelompok: kategori.kelompok,
      nominal: nominal,
      keterangan: keterangan,
      persetujuan: persetujuan,
      pic: String(input.pic || '')
        .trim()
        .slice(0, 60),
    },
  };
}

async function simpanBiaya(input) {
  return jalankanDenganKunci('biaya-baru', async function () {
    const valid = validasiBiaya(input || {});
    if (!valid.ok) return valid;
    const rec = Object.assign(
      {
        id: buatId('expenses'),
        status: 'Aktif',
        sumber: 'manual',
        dibuatPada: new Date().toISOString(),
      },
      valid.data
    );
    await simpanRecord('expenses', rec);
    return { ok: true, pesan: 'Biaya tersimpan', data: rec };
  });
}

async function batalkanBiaya(id, alasan) {
  return jalankanDenganKunci('batal-biaya-' + id, async function () {
    const alasanBersih = String(alasan || '').trim();
    if (alasanBersih.length < MIN_ALASAN_KEUANGAN)
      return {
        ok: false,
        pesan: 'Alasan pembatalan wajib diisi (minimal ' + MIN_ALASAN_KEUANGAN + ' karakter)',
      };
    const snap = await refData('expenses/' + id).once('value');
    const biaya = snap.val();
    if (!biaya || biaya.status !== 'Aktif')
      return { ok: false, pesan: 'Biaya aktif tidak ditemukan' };
    if (isBulanTerkunci(biaya.bulan))
      return { ok: false, pesan: 'Bulan ' + labelBulan(biaya.bulan) + ' sudah ditutup' };
    const baru = Object.assign({}, biaya, {
      id: id,
      status: 'Dibatalkan',
      alasanBatal: alasanBersih,
      dibatalkanPada: new Date().toISOString(),
    });
    await simpanRecord('expenses', baru);
    return { ok: true, pesan: 'Biaya dibatalkan', data: baru };
  });
}

function getDaftarBiaya(bulan) {
  return dataApp.expenses
    .filter(function (e) {
      return e.status === 'Aktif' && (!bulan || e.bulan === bulan);
    })
    .sort(function (a, b) {
      return (
        String(b.tanggal).localeCompare(String(a.tanggal)) ||
        String(b.dibuatPada || '').localeCompare(String(a.dibuatPada || ''))
      );
    });
}

function susunDraftBiayaTetap(bulan) {
  if (!bulanValid(bulan)) return [];
  const sudah = new Set(
    getDaftarBiaya(bulan).map(function (e) {
      return e.kategoriId;
    })
  );
  return getDaftarKategoriBiaya()
    .filter(function (k) {
      return (
        k.jenis === 'biaya' &&
        k.sifat === 'tetap' &&
        k.nominalTetap !== null &&
        k.nominalTetap !== undefined &&
        !sudah.has(k.id)
      );
    })
    .map(function (k) {
      return {
        kategoriId: k.id,
        nama: k.nama,
        nominal: Number(k.nominalTetap),
        tanggal: bulan + '-01',
      };
    });
}

async function konfirmasiBiayaTetap(bulan, daftar, pic) {
  return jalankanDenganKunci('biaya-tetap-' + bulan, async function () {
    if (!bulanValid(bulan) || bulan > bulanSekarang())
      return { ok: false, pesan: 'Bulan tidak valid' };
    if (!Array.isArray(daftar) || !daftar.length)
      return { ok: false, pesan: 'Tidak ada biaya tetap untuk dikonfirmasi' };
    const sudah = new Set(
      getDaftarBiaya(bulan).map(function (e) {
        return e.kategoriId;
      })
    );
    const tulisan = {};
    const hasil = [];
    for (let i = 0; i < daftar.length; i++) {
      const d = daftar[i];
      if (sudah.has(d.kategoriId))
        return {
          ok: false,
          pesan: 'Biaya tetap ' + (d.nama || d.kategoriId) + ' sudah tercatat bulan ini',
        };
      sudah.add(d.kategoriId);
      const valid = validasiBiaya({
        tanggal: d.tanggal || bulan + '-01',
        kategoriId: d.kategoriId,
        nominal: d.nominal,
        keterangan: 'Biaya tetap ' + labelBulan(bulan),
        pic: pic,
      });
      if (!valid.ok)
        return { ok: false, pesan: (d.nama || d.kategoriId) + ': ' + valid.pesan };
      if (valid.data.bulan !== bulan)
        return {
          ok: false,
          pesan: (d.nama || d.kategoriId) + ': tanggal harus berada di ' + labelBulan(bulan),
        };
      const rec = Object.assign(
        {
          id: buatId('expenses'),
          status: 'Aktif',
          sumber: 'biaya-tetap',
          dibuatPada: new Date().toISOString(),
        },
        valid.data
      );
      tulisan['expenses/' + rec.id] = rec;
      hasil.push(rec);
    }
    const data = bersihkanData(tulisan);
    await refData().update(data);
    Object.keys(data).forEach(function (path) {
      sinkronLokalDariPath(path, data[path]);
    });
    return { ok: true, pesan: hasil.length + ' biaya tetap dikonfirmasi', data: hasil };
  });
}

export {
  batalkanBiaya,
  getDaftarBiaya,
  getDaftarKategoriBiaya,
  konfirmasiBiayaTetap,
  simpanBiaya,
  susunDraftBiayaTetap,
};
