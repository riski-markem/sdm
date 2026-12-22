import { cariRecord } from '../data/penyimpanan.js';
import { renderLembarPenawaran } from './cetak-penawaran.js';
import { AREA_CETAK_ID } from './format.js';

function siapkanAreaCetak(html) {
  let area = document.getElementById(AREA_CETAK_ID);
  if (!area) {
    area = document.createElement('div');
    area.id = AREA_CETAK_ID;
    document.body.appendChild(area);
  }
  area.innerHTML = html;
  window.addEventListener(
    'afterprint',
    function () {
      area.innerHTML = '';
    },
    { once: true }
  );
  return area;
}

function cetakArea(area) {
  const tunggu = Array.prototype.slice.call(area.querySelectorAll('img')).map(function (img) {
    if (img.complete) {
      return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    }
    return new Promise(function (selesai) {
      img.addEventListener('load', selesai, { once: true });
      img.addEventListener('error', selesai, { once: true });
    });
  });
  const batas = new Promise(function (selesai) {
    setTimeout(selesai, 4000);
  });
  return Promise.race([Promise.all(tunggu), batas]).then(function () {
    window.print();
  });
}

function cetakPenawaran(id) {
  const q = cariRecord('quotations', id);
  if (!q) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarPenawaran(q)));
  return { ok: true, pesan: '' };
}

export { cetakArea, cetakPenawaran, siapkanAreaCetak };
