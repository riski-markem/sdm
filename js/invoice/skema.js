import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from '../dokumen/format.js';
import { penawaranTampilPpn } from '../dokumen/pajak.js';
import { htmlTotalPenawaran } from '../dokumen/ringkasan.js';
import { fieldHtml, opsiSelect } from '../inti/elemen.js';
import {
  LABEL_SKEMA_INV,
  NET_PILIHAN_INV,
  SKEMA_INV,
  getDpTersediaInvoice,
  skemaInvoice,
  tambahHariIso,
  tanggalInvoiceValid,
} from './aturan.js';
import { formatAngka } from '../produksi/perhitungan.js';

const NAMA_FIELD_SKEMA_INV = [
  'skema',
  'netHari',
  'tanggal',
  'dpPersen',
  'refDpId',
  'diskonAktif',
  'diskonPersen',
  'diskonHari',
];

function labelSkemaSub(inv) {
  const skema = skemaInvoice(inv);
  return skema === 'penuh'
    ? ''
    : '<div class="sub">' + escapeHtml(LABEL_SKEMA_INV[skema]) + '</div>';
}

function htmlSkemaInvoice(inv) {
  const net = inv.netHari === undefined ? 30 : inv.netHari;
  const opsiNet = NET_PILIHAN_INV.map(function (n) {
    return {
      nilai: String(n),
      label:
        n === 0 ? 'Tunai (jatuh tempo sama dengan tanggal Invoice)' : 'NET ' + n + ' hari',
    };
  }).concat([{ nilai: 'manual', label: 'Pilih tanggal sendiri' }]);
  const opsiDp = getDpTersediaInvoice(inv.id).map(function (r) {
    return {
      nilai: r.id,
      label: r.noInvoice + ' - ' + r.klien + ' - ' + formatRupiah(r.grandTotal),
    };
  });
  const opsiSkema = SKEMA_INV.map(function (k) {
    return { nilai: k, label: LABEL_SKEMA_INV[k] };
  });
  const diskonAktif = Number(inv.diskonPersen) > 0;
  return (
    fieldHtml(
      'Skema tagihan',
      '<select class="input" name="skema">' +
        opsiSelect(opsiSkema, skemaInvoice(inv)) +
        '</select>'
    ) +
    '<div data-skema="dp" hidden><div class="baris-form">' +
    fieldHtml(
      'Persen DP (%)',
      '<input class="input" type="number" name="dpPersen" min="1" max="99" step="1" ' +
        'inputmode="numeric" value="' +
        escapeHtml(inv.dpPersen || 30) +
        '">'
    ) +
    fieldHtml(
      'No. PO customer (opsional)',
      '<input class="input" type="text" name="refPo" value="' +
        escapeHtml(inv.refPo || '') +
        '">'
    ) +
    ('</div><p class="info">DP dihitung dari total pesanan, termasuk PPN bila PPN ' +
      'dikenakan.</p></div>') +
    '<div data-skema="pelunasan" hidden>' +
    fieldHtml(
      'Invoice DP yang dikurangkan',
      '<select class="input" name="refDpId">' +
        opsiSelect(opsiDp, inv.refDpId || '', 'Pilih Invoice DP...') +
        '</select>'
    ) +
    '</div>' +
    fieldHtml(
      'Termin pembayaran',
      '<select class="input" name="netHari">' +
        opsiSelect(opsiNet, net === null ? 'manual' : String(net)) +
        '</select>'
    ) +
    '<div data-termin-manual hidden>' +
    fieldHtml(
      'Jatuh tempo',
      '<input class="input" type="date" name="jatuhTempo" value="' +
        escapeHtml(inv.jatuhTempo || '') +
        '">'
    ) +
    '</div>' +
    ('<p class="info" data-termin-net hidden>Jatuh tempo: <strong data-jt-otomatis>' +
      '</strong></p>') +
    '<div data-diskon hidden><label class="cek"><input type="checkbox" name="diskonAktif"' +
    (diskonAktif ? ' checked' : '') +
    '> Beri diskon bila dibayar lebih cepat</label>' +
    '<div data-diskon-isi class="baris-form" hidden>' +
    fieldHtml(
      'Diskon (%)',
      '<input class="input" type="number" name="diskonPersen" min="0.01" max="50" ' +
        'step="0.01" inputmode="decimal" value="' +
        escapeHtml(inv.diskonPersen || 2) +
        '">'
    ) +
    fieldHtml(
      'Jika dibayar dalam (hari)',
      '<input class="input" type="number" name="diskonHari" min="1" step="1" ' +
        'inputmode="numeric" value="' +
        escapeHtml(inv.diskonHari || 10) +
        '">'
    ) +
    '</div></div>'
  );
}

function perbaruiSkemaInvoice() {
  const form = document.querySelector('form[data-form="inv"]');
  if (!form) return;
  const f = form.elements;
  const atur = function (el, tampil) {
    el.hidden = !tampil;
    el.querySelectorAll('input, select').forEach(function (kontrol) {
      kontrol.disabled = !tampil;
    });
  };
  const manual = f.netHari.value === 'manual';
  const net = Number(f.netHari.value);
  form.querySelectorAll('[data-skema]').forEach(function (el) {
    atur(el, el.dataset.skema === f.skema.value);
  });
  atur(form.querySelector('[data-termin-manual]'), manual);
  f.jatuhTempo.required = manual;
  const tampilNet = form.querySelector('[data-termin-net]');
  tampilNet.hidden = manual;
  if (!manual) {
    tampilNet.querySelector('[data-jt-otomatis]').textContent = tanggalInvoiceValid(
      f.tanggal.value
    )
      ? formatTanggalIndonesia(tambahHariIso(f.tanggal.value, net))
      : '-';
  }
  const bolehDiskon = !manual && net > 1;
  if (!bolehDiskon) f.diskonAktif.checked = false;
  atur(form.querySelector('[data-diskon]'), bolehDiskon);
  atur(form.querySelector('[data-diskon-isi]'), bolehDiskon && f.diskonAktif.checked);
}

function htmlRingkasSkemaInvoice(form, total) {
  const f = form.elements;
  const baris = function (label, nilai, kelas) {
    return (
      '<div class="total-baris' +
      (kelas ? ' ' + kelas : '') +
      '"><span>' +
      escapeHtml(label) +
      '</span><strong>' +
      nilai +
      '</strong></div>'
    );
  };
  if (f.skema.value === 'dp') {
    const persen = Number(f.dpPersen.value);
    if (!Number.isInteger(persen) || persen < 1 || persen > 99)
      return '<p class="info">Isi persen DP antara 1 dan 99.</p>';
    return baris(
      'Tagihan DP ' + persen + '%',
      formatRupiah(Math.round((total.grandTotal * persen) / 100)),
      'total-grand'
    );
  }
  if (f.skema.value === 'pelunasan') {
    const dp = cariRecord('invoices', f.refDpId.value);
    if (!dp) return '<p class="info">Pilih Invoice DP yang akan dikurangkan.</p>';
    return (
      baris('Dikurangi DP (' + dp.noInvoice + ')', '-' + formatRupiah(dp.grandTotal)) +
      baris('Sisa Tagihan', formatRupiah(total.grandTotal - dp.grandTotal), 'total-grand')
    );
  }
  return '';
}

function htmlTotalInvoiceDetail(inv) {
  const skema = skemaInvoice(inv);
  const baris = function (label, nilai, kelas) {
    return (
      '<div class="total-baris' +
      (kelas ? ' ' + kelas : '') +
      '"><span>' +
      escapeHtml(label) +
      '</span><strong>' +
      nilai +
      '</strong></div>'
    );
  };
  const penuh = {
    subtotal: inv.subtotal,
    ppn11: inv.ppn11,
    grandTotal: inv.totalPenuh || inv.grandTotal,
  };
  const tampil = penawaranTampilPpn(inv);
  if (skema === 'dp')
    return (
      htmlTotalPenawaran(penuh, inv.kenaPpn !== false, tampil) +
      baris('Tagihan DP ' + inv.dpPersen + '%', formatRupiah(inv.grandTotal), 'total-grand')
    );
  if (skema === 'pelunasan') {
    return (
      htmlTotalPenawaran(penuh, inv.kenaPpn !== false, tampil) +
      baris('Dikurangi DP (' + inv.refDpNo + ')', '-' + formatRupiah(inv.potongan)) +
      baris('Sisa Tagihan', formatRupiah(inv.grandTotal), 'total-grand')
    );
  }
  return htmlTotalPenawaran(inv, inv.kenaPpn !== false, tampil);
}

function infoDiskonInvoice(inv) {
  if (!(Number(inv.diskonPersen) > 0)) return '';
  const batas = formatTanggalIndonesia(tambahHariIso(inv.tanggal, inv.diskonHari));
  const nominal = formatRupiah(
    Math.round((Number(inv.grandTotal) * Number(inv.diskonPersen)) / 100)
  );
  return (
    '<p class="info">Diskon bayar cepat ' +
    formatAngka(inv.diskonPersen) +
    '% (' +
    nominal +
    ') berlaku bila dibayar sampai ' +
    batas +
    '. Diterapkan otomatis menurut tanggal pembayaran.</p>'
  );
}

export {
  NAMA_FIELD_SKEMA_INV,
  htmlRingkasSkemaInvoice,
  htmlSkemaInvoice,
  htmlTotalInvoiceDetail,
  infoDiskonInvoice,
  perbaruiSkemaInvoice,
};
