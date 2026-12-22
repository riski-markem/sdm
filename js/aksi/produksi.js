import { hitungMaksProduksi } from '../produksi/perhitungan.js';
import { isiPreviewProduksi } from '../produksi/pratinjau.js';
import { bukaRiwayatProduksi } from '../produksi/riwayat.js';

const AKSI_PRODUKSI = {
  'prod-riwayat': function () {
    bukaRiwayatProduksi();
  },
  'produksi-maks': function () {
    const form = document.querySelector('form[data-form="produksi"]');
    if (!form) return;
    const max = hitungMaksProduksi(form.elements.produk.value);
    if (Number.isFinite(max) && max > 0) {
      form.elements.qty.value = max;
      isiPreviewProduksi();
    }
  },
};

export { AKSI_PRODUKSI };
