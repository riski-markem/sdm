import { escapeHtml } from '../dokumen/format.js';

const PENANDATANGAN = [
  { id: 'yudi', nama: 'Yudi', ttd: 'assets/ttd-yudi.png' },
  { id: 'andi', nama: 'Andi', ttd: 'assets/ttd-andi.png' },
];

const PENANDATANGAN_DEFAULT = 'yudi';

function cariPenandatangan(id) {
  return (
    PENANDATANGAN.find(function (p) {
      return p.id === id;
    }) || null
  );
}

function idPenandatanganAman(id, izinKosong) {
  if (cariPenandatangan(id)) return id;
  if (izinKosong && !id) return '';
  return PENANDATANGAN_DEFAULT;
}

function htmlOpsiPenandatangan(terpilih, labelKosong) {
  const awal = labelKosong
    ? '<option value=""' +
      (!terpilih ? ' selected' : '') +
      '>' +
      escapeHtml(labelKosong) +
      '</option>'
    : '';
  return (
    awal +
    PENANDATANGAN.map(function (p) {
      return (
        '<option value="' +
        p.id +
        '"' +
        (p.id === terpilih ? ' selected' : '') +
        '>' +
        escapeHtml(p.nama) +
        '</option>'
      );
    }).join('')
  );
}

function htmlGambarTtd(id) {
  const p = cariPenandatangan(id);
  if (!p) return '';
  return (
    '<img class="ttd-gambar" src="' +
    escapeHtml(p.ttd) +
    '" alt="" onerror="this.style.display=\'none\'">'
  );
}

function namaPenandatangan(id) {
  const p = cariPenandatangan(id);
  return p ? p.nama : '';
}

export {
  PENANDATANGAN,
  htmlGambarTtd,
  htmlOpsiPenandatangan,
  idPenandatanganAman,
  namaPenandatangan,
};
