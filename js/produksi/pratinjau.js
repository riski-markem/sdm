import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml } from '../dokumen/format.js';
import { isiElemen } from '../inti/elemen.js';
import { uiState } from '../inti/state.js';
import {
  daftarBahanBatch,
  daftarBahanProduksi,
  htmlHasilBatch,
  htmlHasilProduksi,
  htmlKapasitasProduksi,
  htmlRincianBahan,
} from './bahan.js';
import { hitungMaksBotol, validasiProduksiBatch } from './batch.js';
import { ambilBarisProduksi, modeProduksi } from './form.js';
import {
  getResepByProduk,
  hitungKebutuhanProduksi,
  hitungMaksProduksi,
  resepPerakitan,
} from './perhitungan.js';
import { validasiProduksi } from './proses.js';

function isiInfoBarisProduksi(b) {
  const info = b.el.querySelector('.prod-baris-info');
  if (!info) return;
  const resep = getResepByProduk(b.produkJadiId);
  if (!resep) {
    info.textContent = '';
    return;
  }
  const kapasitas = resepPerakitan(resep)
    ? hitungMaksProduksi(b.produkJadiId)
    : hitungMaksBotol(b.produkJadiId);
  info.textContent = htmlKapasitasProduksi(resep, kapasitas);
}

function isiPreviewPerakitan(b) {
  const resep = b ? getResepByProduk(b.produkJadiId) : null;
  if (!resep) {
    isiElemen('preview-produksi', '<p class="prod-hint">Pilih produk yang akan dirakit.</p>');
    return;
  }
  const qty = Number(b.qtyProduksi);
  if (!Number.isInteger(qty) || qty <= 0) {
    isiElemen(
      'preview-produksi',
      '<p class="prod-hint">Isi jumlah unit untuk melihat kebutuhan komponen.</p>'
    );
    return;
  }
  const butuh = hitungKebutuhanProduksi(resep, qty);
  const validasi = validasiProduksi(b.produkJadiId, qty);
  isiElemen(
    'preview-produksi',
    htmlHasilProduksi(
      resep,
      cariRecord('masterItems', b.produkJadiId),
      qty,
      validasi,
      butuh
    ) + htmlRincianBahan(daftarBahanProduksi(resep, butuh), validasi)
  );
}

function isiPreviewCairan(baris) {
  const terisi = baris
    .filter(function (b) {
      return b.produkJadiId && String(b.qtyProduksi).trim() !== '';
    })
    .map(function (b) {
      return { produkJadiId: b.produkJadiId, qtyProduksi: b.qtyProduksi };
    });
  if (!terisi.length) {
    isiElemen(
      'preview-produksi',
      '<p class="prod-hint">Isi jumlah botol hasil untuk melihat kebutuhan bahan.</p>'
    );
    return;
  }
  const validasi = validasiProduksiBatch(terisi);
  if (!validasi.valid && !validasi.kekurangan.length) {
    isiElemen(
      'preview-produksi',
      '<div class="prod-result prod-blocked"><strong>Periksa isian</strong><p>' +
        escapeHtml(validasi.pesan) +
        '</p></div>'
    );
    return;
  }
  const bahan = daftarBahanBatch(terisi);
  isiElemen(
    'preview-produksi',
    htmlHasilBatch(terisi, validasi, bahan) + htmlRincianBahan(bahan, validasi)
  );
}

function isiPreviewProduksi() {
  const form = document.querySelector('form[data-form="produksi"]');
  if (!form) return;
  const baris = ambilBarisProduksi(form);
  if (baris.length) uiState.produksiProdukId = baris[0].produkJadiId;
  baris.forEach(isiInfoBarisProduksi);
  if (modeProduksi(form) === 'perakitan') isiPreviewPerakitan(baris[0]);
  else isiPreviewCairan(baris);
}

export { isiPreviewProduksi };
