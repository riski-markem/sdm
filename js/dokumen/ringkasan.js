import { docItemInfo } from './editor-item.js';
import {
  escapeHtml,
  formatRupiah,
  formatTanggalIndonesia,
  hitungTanggalBerlaku,
} from './format.js';
import { hitungPpnDppNilaiLain, hitungTotalPenawaran } from './pajak.js';
import { periksaStokSuratJalan } from './surat-jalan.js';
import { elById, isiElemen, namaItem } from '../inti/elemen.js';
import { modalState } from '../inti/modal.js';
import { formatAngka } from '../produksi/perhitungan.js';
import {
  periksaStokServis,
  validasiKelengkapanFinal,
  validasiLaporanServis,
} from '../servis/validasi.js';

function htmlTotalPenawaran(total, kenaPpn, tampilPpn) {
  if (kenaPpn === false) {
    return (
      '<div class="total-baris total-grand"><span>Total (tanpa PPN)</span><strong>' +
      formatRupiah(total.grandTotal) +
      '</strong></div>'
    );
  }
  const baris = function (label, nilai) {
    return (
      '<div class="total-baris"><span>' +
      label +
      '</span><strong>' +
      formatRupiah(nilai) +
      '</strong></div>'
    );
  };
  const rincian =
    tampilPpn === 'dpp'
      ? baris(
          'DPP Nilai Lain (11/12 \u00d7 Subtotal)',
          hitungPpnDppNilaiLain(total.subtotal).dpp
        ) + baris('PPN 12% \u00d7 DPP Nilai Lain', total.ppn11)
      : baris('PPN 11%', total.ppn11);
  return (
    baris('Subtotal', total.subtotal) +
    rincian +
    '<div class="total-baris total-grand"><span>Grand Total</span><strong>' +
    formatRupiah(total.grandTotal) +
    '</strong></div>'
  );
}

function htmlPeringatanStokSj(kekurangan) {
  if (!kekurangan.length) return '';
  return (
    '<div class="peringatan"><strong>Stok saat ini belum mencukupi.</strong>' +
    ' Draft tetap bisa disimpan, tetapi penerbitan akan ditolak.<ul>' +
    kekurangan
      .map(function (k) {
        return (
          '<li>' +
          escapeHtml(k.nama) +
          ': tersedia ' +
          formatAngka(k.tersedia) +
          ' ' +
          escapeHtml(k.satuan || '') +
          ', dibutuhkan ' +
          formatAngka(k.dibutuhkan) +
          '</li>'
        );
      })
      .join('') +
    '</ul></div>'
  );
}

function perbaruiRingkasanForm() {
  if (!modalState || !modalState.items) return;
  if (modalState.jenis === 'sph') {
    const baris = document.querySelectorAll('#editor-baris [data-baris]');
    const valid = [];
    modalState.items.forEach(function (item, i) {
      const jumlah = Math.round(Number(item.qty) * Number(item.harga)) || 0;
      const node = baris[i] ? baris[i].querySelector('[data-jumlah]') : null;
      if (node) node.textContent = formatRupiah(jumlah);
      if (item.itemId)
        valid.push({ qty: Number(item.qty) || 0, harga: Number(item.harga) || 0 });
    });
    const formSph = document.querySelector('form[data-form="sph"]');
    const kenaPpn = !formSph || !formSph.elements.kenaPpn || formSph.elements.kenaPpn.checked;
    const tampilPpn =
      formSph && formSph.elements.tampilPpn ? formSph.elements.tampilPpn.value : 'ringkas';
    isiElemen(
      'total-sph',
      htmlTotalPenawaran(hitungTotalPenawaran(valid, kenaPpn), kenaPpn, tampilPpn)
    );
    const form = formSph;
    const tanggal = form ? form.elements.tanggal.value : '';
    const keluaran = elById('berlaku-sph');
    if (keluaran)
      keluaran.textContent = tanggal
        ? formatTanggalIndonesia(hitungTanggalBerlaku(tanggal))
        : '-';
  } else if (modalState.jenis === 'sj') {
    const valid = modalState.items
      .filter(function (item) {
        return item.itemId && Number.isInteger(Number(item.qty)) && Number(item.qty) > 0;
      })
      .map(function (item) {
        return { itemId: item.itemId, qty: Number(item.qty) };
      });
    const kurang = periksaStokSuratJalan(valid);
    isiElemen('peringatan-stok-sj', htmlPeringatanStokSj(kurang));
    isiElemen(
      'doc-sj-summary',
      '<strong>' +
        valid.length +
        ' baris barang</strong><span>' +
        (valid.length
          ? kurang.length
            ? 'Stok belum cukup'
            : 'Stok saat ini mencukupi'
          : 'Pilih barang dan jumlah valid') +
        '</span>'
    );
  } else if (modalState.jenis === 'lks') {
    const terpakai = {};
    const valid = [];
    modalState.items.forEach(function (item) {
      if (!item.itemId) return;
      terpakai[item.itemId] = (terpakai[item.itemId] || 0) + 1;
      if (Number.isInteger(Number(item.qty)) && Number(item.qty) > 0)
        valid.push({ itemId: item.itemId, qty: Number(item.qty) });
    });
    const ganda = Object.keys(terpakai).filter(function (k) {
      return terpakai[k] > 1;
    });
    let html = '';
    if (ganda.length) {
      html +=
        '<div class="peringatan">Barang yang sama muncul lebih dari satu baris: ' +
        ganda
          .map(function (k) {
            return escapeHtml(namaItem(k));
          })
          .join(', ') +
        '. Gabungkan jumlahnya sebelum menyimpan.</div>';
    }
    const kurang = periksaStokServis(valid);
    html += htmlPeringatanStokSj(kurang);
    isiElemen('peringatan-stok-lks', html);
    const invalid = modalState.items.some(
      (i) => i.itemId && (!Number.isInteger(Number(i.qty)) || Number(i.qty) <= 0)
    );
    isiElemen(
      'lks-part-summary',
      '<strong>' +
        valid.length +
        ' baris sparepart</strong><span>' +
        (ganda.length
          ? 'Gabungkan barang ganda'
          : invalid
            ? 'Periksa jumlah'
            : kurang.length
              ? 'Stok belum cukup'
              : valid.length
                ? 'Stok saat ini mencukupi'
                : 'Tanpa sparepart') +
        '</span>'
    );
    const f = document.querySelector('form[data-form="lks"]');
    if (f) {
      const e = f.elements;
      const data = Object.fromEntries(new FormData(f));
      data.partDipakai = kumpulkanItemForm();
      const pesan =
        validasiLaporanServis(data) ||
        validasiKelengkapanFinal(data) ||
        (kurang.length ? 'Stok sparepart belum mencukupi' : '');
      isiElemen(
        'lks-readiness',
        '<div class="prod-result ' +
          (pesan ? '' : 'prod-ready') +
          '"><strong>' +
          (pesan ? 'Persiapan penerbitan' : 'Siap untuk disimpan dan diterbitkan') +
          '</strong><p>' +
          escapeHtml(pesan || 'Data saat ini lengkap. Simpan draft sebelum menerbitkan.') +
          '</p></div>'
      );
    }
  }
}

function kumpulkanItemForm() {
  return modalState.items
    .filter(function (item) {
      return item.itemId;
    })
    .map(function (item) {
      const hasil = { itemId: item.itemId, qty: Number(item.qty) };
      if (modalState.jenis === 'sph') hasil.harga = Number(item.harga) || 0;
      else if (modalState.jenis === 'sj') hasil.sn = item.sn || '';
      return hasil;
    });
}

function tanganiInputBaris(target) {
  if (!modalState || !modalState.items) return;
  const baris = target.closest('[data-baris]');
  const field = target.dataset.field;
  if (!baris || !field) return;
  const item = modalState.items[Number(baris.dataset.baris)];
  if (!item) return;
  item[field] = target.value;
  const stock = baris.querySelector('[data-doc-stock]');
  if (stock) stock.textContent = docItemInfo(item);
  perbaruiRingkasanForm();
}

export { htmlTotalPenawaran, kumpulkanItemForm, perbaruiRingkasanForm, tanganiInputBaris };
