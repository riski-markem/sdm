import { PPN_RATE } from '../data/barang.js';
import { formatRupiah } from './format.js';

const TAMPIL_PPN = ['ringkas', 'dpp'];
const FAKTOR_DPP_NILAI_LAIN = 11 / 12;
const TARIF_PPN_FAKTUR = 0.12;

function penawaranKenaPpn(q) {
  return !q || q.kenaPpn !== false;
}

function penawaranTampilPpn(q) {
  return q && q.tampilPpn === 'dpp' ? 'dpp' : 'ringkas';
}

function hitungPpnDppNilaiLain(subtotal) {
  const dpp = Math.round(Number(subtotal) * FAKTOR_DPP_NILAI_LAIN);
  return { dpp: dpp, ppn: Math.round(dpp * TARIF_PPN_FAKTUR) };
}

function htmlBarisPpnLembar(dok, kolomLabel) {
  if (dok.kenaPpn === false) return '';
  const baris = function (label, nilai) {
    return (
      '<tr><td colspan="' +
      kolomLabel +
      '" class="label-total">' +
      label +
      '</td><td class="kolom-uang">' +
      formatRupiah(nilai) +
      '</td></tr>'
    );
  };
  if (penawaranTampilPpn(dok) === 'dpp') {
    return (
      baris('Subtotal', dok.subtotal) +
      baris(
        'DPP Nilai Lain (11/12 \u00d7 Subtotal)',
        hitungPpnDppNilaiLain(dok.subtotal).dpp
      ) +
      baris('PPN 12% \u00d7 DPP Nilai Lain', dok.ppn11)
    );
  }
  return (
    baris('Subtotal', dok.subtotal) +
    baris('PPN ' + Math.round(PPN_RATE * 100) + '%', dok.ppn11)
  );
}

function hitungTotalPenawaran(items, kenaPpn) {
  const subtotal = items.reduce(function (total, item) {
    return total + Math.round(Number(item.qty) * Number(item.harga));
  }, 0);
  const ppn11 = kenaPpn === false ? 0 : hitungPpnDppNilaiLain(subtotal).ppn;
  return { subtotal: subtotal, ppn11: ppn11, grandTotal: subtotal + ppn11 };
}

export {
  TAMPIL_PPN,
  hitungPpnDppNilaiLain,
  hitungTotalPenawaran,
  htmlBarisPpnLembar,
  penawaranKenaPpn,
  penawaranTampilPpn,
};
