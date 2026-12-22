import { cariRecord } from '../data/penyimpanan.js';
import { renderTab } from '../inti/halaman.js';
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
  htmlBarisPembelian,
  perbaruiTotalPembelian,
  simpanFormKoreksi,
  simpanFormPembelian,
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
