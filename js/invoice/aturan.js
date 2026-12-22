import { idPenandatanganAman } from '../config/penandatangan.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { formatNomorUrut } from '../data/transaksi.js';
import { bulanRomawi, dateKeIso, parseTanggalIso } from '../dokumen/format.js';
import {
  hitungTotalPenawaran,
  penawaranKenaPpn,
  penawaranTampilPpn,
} from '../dokumen/pajak.js';
import { formatAngka, tanggalHariIni } from '../produksi/perhitungan.js';

const STATUS_INV = ['Draft', 'Final'];
const STATUS_PEMBAYARAN_INV = ['Belum Lunas', 'Lunas'];

const SKEMA_INV = ['penuh', 'dp', 'pelunasan'];
const LABEL_SKEMA_INV = {
  penuh: 'Tagihan penuh',
  dp: 'Uang muka (DP)',
  pelunasan: 'Pelunasan',
};
const NET_PILIHAN_INV = [0, 7, 14, 30, 45, 60];

function formatNomorInvoice(urut, tanggalIso) {
  const t = parseTanggalIso(tanggalIso);
  return (
    formatNomorUrut(urut, 3) +
    '/INV-CV/' +
    bulanRomawi(t.getMonth() + 1) +
    '/' +
    t.getFullYear()
  );
}

function tanggalInvoiceValid(iso) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && dateKeIso(parseTanggalIso(iso)) === iso
  );
}

function tambahHariIso(iso, hari) {
  const t = parseTanggalIso(iso);
  t.setDate(t.getDate() + Number(hari));
  return dateKeIso(t);
}

function skemaInvoice(inv) {
  return inv && SKEMA_INV.includes(inv.skema) ? inv.skema : 'penuh';
}

function labelSyaratInvoice(inv) {
  const net = inv.netHari;
  if (net === null || net === undefined || net === '') return '';
  if (Number(inv.diskonPersen) > 0)
    return formatAngka(inv.diskonPersen) + '/' + inv.diskonHari + ', Net ' + net;
  return Number(net) === 0 ? 'Tunai' : 'NET ' + net;
}

function hitungDiskonCepat(inv, tanggalBayar) {
  const persen = Number(inv.diskonPersen);
  if (!(persen > 0)) return 0;
  if (tanggalBayar > tambahHariIso(inv.tanggal, inv.diskonHari)) return 0;
  return Math.round((Number(inv.grandTotal) * persen) / 100);
}

function invoiceKlienSama(inv, klien, customerId) {
  if (inv.customerId && customerId) return inv.customerId === customerId;
  return (
    String(inv.klien || '')
      .trim()
      .toLowerCase() ===
    String(klien || '')
      .trim()
      .toLowerCase()
  );
}

function getDpTersediaInvoice(kecualiId) {
  const dipakai = new Set(
    daftarInvoiceLokal()
      .filter(function (r) {
        return r.refDpId && r.id !== kecualiId;
      })
      .map(function (r) {
        return r.refDpId;
      })
  );
  return daftarInvoiceLokal()
    .filter(function (r) {
      return r.status === 'Final' && skemaInvoice(r) === 'dp' && !dipakai.has(r.id);
    })
    .sort(function (a, b) {
      return b.tanggal.localeCompare(a.tanggal);
    });
}

function daftarInvoiceLokal() {
  return dataApp.invoices || [];
}

function invoiceUntukSuratJalan(id, kecualiId) {
  return (
    daftarInvoiceLokal().find(function (inv) {
      return inv.suratJalanId === id && inv.id !== kecualiId;
    }) || null
  );
}

function getSuratJalanSiapInvoice() {
  return dataApp.deliveryOrders.filter(function (sj) {
    return sj.status === 'Final' && sj.noSj && !invoiceUntukSuratJalan(sj.id);
  });
}

function buatDraftInvoiceDariSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj || sj.status !== 'Final' || !sj.noSj)
    return { ok: false, pesan: 'Surat Jalan Final tidak ditemukan' };
  if (invoiceUntukSuratJalan(id))
    return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
  const q = sj.refSph
    ? dataApp.quotations.find(function (r) {
        return r.noSph === sj.refSph && r.status === 'Disetujui';
      })
    : null;
  const items = (sj.items || []).map(function (item) {
    const harga = q
      ? (q.items || []).filter(function (r) {
          return r.itemId === item.itemId;
        })
      : [];
    const cocok =
      harga.length &&
      harga.every(function (r) {
        return (
          r.harga !== '' &&
          r.harga != null &&
          Number.isSafeInteger(Number(r.harga)) &&
          Number(r.harga) >= 0 &&
          Number(r.harga) === Number(harga[0].harga)
        );
      });
    return {
      jenis: 'barang',
      itemId: item.itemId,
      kode: item.kode || '',
      nama: item.nama,
      satuan: item.satuan || '',
      qty: Number(item.qty),
      harga: cocok ? Number(harga[0].harga) : '',
    };
  });
  const customer = cariRecord('customers', sj.customerId || (q && q.customerId) || '');
  return {
    ok: true,
    pesan: '',
    data: {
      suratJalanId: sj.id,
      refSj: sj.noSj,
      refSph: sj.refSph || '',
      customerId: sj.customerId || (q && q.customerId) || '',
      klien: sj.klien,
      alamat: sj.alamat || '',
      pic: (q && q.pic) || '',
      tanggal: tanggalHariIni(),
      jatuhTempo: '',
      skema: 'penuh',
      netHari: 30,
      kenaPpn: q ? penawaranKenaPpn(q) : true,
      tampilPpn: q ? penawaranTampilPpn(q) : 'ringkas',
      npwp: customer ? customer.npwp || '' : '',
      nitku: customer ? customer.nitku || '' : '',
      penandatangan: idPenandatanganAman(sj.penandatangan),
      items: items,
      bank: '',
      nomorRekening: '',
      atasNama: '',
      catatan: '',
    },
  };
}

function hitungTotalInvoice(items, kenaPpn) {
  return hitungTotalPenawaran(items, kenaPpn);
}

export {
  LABEL_SKEMA_INV,
  NET_PILIHAN_INV,
  SKEMA_INV,
  buatDraftInvoiceDariSuratJalan,
  daftarInvoiceLokal,
  formatNomorInvoice,
  getDpTersediaInvoice,
  getSuratJalanSiapInvoice,
  hitungDiskonCepat,
  hitungTotalInvoice,
  invoiceKlienSama,
  invoiceUntukSuratJalan,
  labelSyaratInvoice,
  skemaInvoice,
  tambahHariIso,
  tanggalInvoiceValid,
};
