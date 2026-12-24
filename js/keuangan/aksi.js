import { unduhBackupJson } from '../data/backup.js';
import {
  bersihkanData,
  cariRecord,
  dataApp,
  refData,
  sinkronLokalDariPath,
} from '../data/penyimpanan.js';
import { renderTab, segarkanTab } from '../inti/halaman.js';
import { konfirmasi, laporkanGagal, tampilkanToast } from '../inti/modal.js';
import { isiKeuangan } from './daftar.js';
import {
  bukaFormBatalBiaya,
  bukaFormBiaya,
  bukaFormBiayaTetap,
  simpanFormBatalBiaya,
  simpanFormBiaya,
  simpanFormBiayaTetap,
} from './form-biaya.js';
import {
  bukaDetailPembelian,
  bukaFormKoreksiPembelian,
  bukaFormPembelian,
  bukaFormUbahHarga,
  htmlBarisPembelian,
  perbaruiTotalPembelian,
  prosesHapusPembelian,
  simpanFormKoreksi,
  simpanFormPembelian,
  simpanFormUbahHarga,
} from './form-pembelian.js';
import {
  aksiImporRiwayat,
  bukaFormBukaBulan,
  bukaFormTutupBulan,
  perbaruiPratinjauTutup,
  simpanFormBukaBulan,
  simpanFormTutupBulan,
} from './form-periode.js';
import { geserBulan, stateKeuangan } from './laporan.js';
import { bulanSekarang } from './periode.js';

const AWAL_PEMBUKUAN = '2026-12';

function susunHapusDataLama() {
  const tulisan = {};
  const lama = function (r) {
    return String(r.bulan || r.tanggal || r.id).slice(0, 7) < AWAL_PEMBUKUAN;
  };
  const pembelianLama = new Set(
    dataApp.purchases.filter(lama).map(function (p) {
      return p.id;
    })
  );
  dataApp.purchases.forEach(function (p) {
    if (pembelianLama.has(p.id) || pembelianLama.has(p.refId))
      tulisan['purchases/' + p.id] = null;
  });
  ['expenses', 'monthlyClosings'].forEach(function (koleksi) {
    dataApp[koleksi].filter(lama).forEach(function (r) {
      tulisan[koleksi + '/' + r.id] = null;
    });
  });
  return tulisan;
}

async function hapusDataLama() {
  const tulisan = bersihkanData(susunHapusDataLama());
  const jumlah = Object.keys(tulisan).length;
  if (!jumlah) return tampilkanToast('Tidak ada data sebelum Desember 2026', 'ok');
  const lanjut = await konfirmasi(
    'Hapus Data Sebelum Desember 2026',
    jumlah +
      ' catatan pembelian, biaya, dan tutup bulan akan dihapus permanen. ' +
      'Stok dan invoice tidak berubah. File backup diunduh lebih dulu.',
    'Backup & Hapus',
    true
  );
  if (!lanjut) return;
  try {
    await unduhBackupJson();
    await refData().update(tulisan);
  } catch (err) {
    return laporkanGagal('Gagal menghapus: ' + err.message);
  }
  Object.keys(tulisan).forEach(function (path) {
    sinkronLokalDariPath(path, null);
  });
  stateKeuangan().bulan = bulanSekarang();
  tampilkanToast(jumlah + ' catatan lama dihapus', 'ok');
  segarkanTab();
}

const AKSI_KEUANGAN = {
  'keu-sub': function (el) {
    stateKeuangan().sub = el.dataset.sub;
    renderTab();
  },
  'keu-bulan': function (el) {
    const st = stateKeuangan();
    const baru = geserBulan(st.bulan, Number(el.dataset.arah));
    if (baru > bulanSekarang()) return;
    st.bulan = baru;
    isiKeuangan();
  },
  'keu-tahun': function (el) {
    const st = stateKeuangan();
    st.tahun += Number(el.dataset.arah);
    isiKeuangan();
  },
  'keu-pembelian-baru': bukaFormPembelian,
  'keu-pembelian-detail': function (el) {
    bukaDetailPembelian(el.dataset.id);
  },
  'keu-pembelian-ubah': function (el) {
    bukaFormUbahHarga(el.dataset.id);
  },
  'keu-pembelian-hapus': function (el) {
    return prosesHapusPembelian(el.dataset.id);
  },
  'keu-reset': hapusDataLama,
  'keu-pembelian-koreksi': function (el) {
    bukaFormKoreksiPembelian(el.dataset.id);
  },
  'keu-biaya-baru': bukaFormBiaya,
  'keu-biaya-batal': function (el) {
    bukaFormBatalBiaya(el.dataset.id);
  },
  'keu-tetap': bukaFormBiayaTetap,
  'keu-tutup': bukaFormTutupBulan,
  'keu-buka': bukaFormBukaBulan,
  'keu-impor': aksiImporRiwayat,
};

const FORM_KEUANGAN = {
  'keu-pembelian': simpanFormPembelian,
  'keu-koreksi': simpanFormKoreksi,
  'keu-ubah-harga': simpanFormUbahHarga,
  'keu-biaya': simpanFormBiaya,
  'keu-batal-biaya': simpanFormBatalBiaya,
  'keu-tetap': simpanFormBiayaTetap,
  'keu-tutup': simpanFormTutupBulan,
  'keu-buka': simpanFormBukaBulan,
};

function tanganiKlikKeuangan(e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-keu]') : null;
  if (!el) return;
  const form = el.closest('form[data-form="keu-pembelian"]');
  if (!form) return;
  if (el.dataset.keu === 'tambah-baris') {
    form
      .querySelector('#keu-baris-pembelian')
      .insertAdjacentHTML('beforeend', htmlBarisPembelian());
  } else if (el.dataset.keu === 'hapus-baris') {
    const wadah = form.querySelector('#keu-baris-pembelian');
    const baris = el.closest('[data-keu-baris]');
    if (baris && wadah.children.length > 1) baris.remove();
    perbaruiTotalPembelian(form);
  }
}

function tanganiInputKeuangan(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const pembelian = t.closest('form[data-form="keu-pembelian"]');
  if (pembelian) {
    perbaruiTotalPembelian(pembelian);
    return;
  }
  const tutup = t.closest('form[data-form="keu-tutup"]');
  if (tutup) {
    perbaruiPratinjauTutup(tutup);
    return;
  }
  const biaya = t.closest('form[data-form="keu-biaya"]');
  if (biaya && t.dataset.keuKategori !== undefined) {
    const k = cariRecord('expenseCategories', t.value);
    const kotak = biaya.querySelector('[data-keu-persetujuan]');
    if (kotak) kotak.hidden = !(k && k.perluPersetujuan);
    if (
      k &&
      k.nominalTetap !== null &&
      k.nominalTetap !== undefined &&
      biaya.elements.nominal.value === ''
    )
      biaya.elements.nominal.value = k.nominalTetap;
  }
}

export { AKSI_KEUANGAN, FORM_KEUANGAN, tanganiInputKeuangan, tanganiKlikKeuangan };