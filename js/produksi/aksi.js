import { elById, isiElemen, namaItem } from '../inti/elemen.js';
import { konfirmasi, tampilkanDialog, tampilkanToast } from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { daftarBahanBatch } from './bahan.js';
import { prosesProduksiBatch, validasiProduksiBatch } from './batch.js';
import {
  ambilBarisProduksi,
  htmlBarisProduksi,
  modeProduksi,
  opsiProdukProduksi,
} from './form.js';
import { formatAngka, getResepByProduk } from './perhitungan.js';
import { isiPreviewProduksi } from './pratinjau.js';
import { prosesProduksi, validasiProduksi } from './proses.js';

function isiProduksi() {
  isiPreviewProduksi();
}

async function simpanPerakitan(b, tanggal, pic, form) {
  const resep = b ? getResepByProduk(b.produkJadiId) : null;
  if (!resep) {
    await tampilkanDialog('Produksi tidak disimpan', 'Pilih produk yang akan dirakit');
    return;
  }
  const qty = Number(b.qtyProduksi);
  const validasi = validasiProduksi(b.produkJadiId, qty);
  if (!validasi.valid) {
    await tampilkanDialog('Produksi tidak disimpan', validasi.pesan);
    return;
  }
  const lanjut = await konfirmasi(
    'Konfirmasi produksi',
    namaItem(b.produkJadiId) +
      ': ' +
      formatAngka(qty) +
      ' unit dirakit. Simpan transaksi dan perbarui stok komponen serta barang jadi?',
    'Simpan'
  );
  if (!lanjut) return;
  const hasil = await prosesProduksi({
    produkJadiId: b.produkJadiId,
    qtyUnit: qty,
    tanggal: tanggal,
    pic: pic,
  });
  if (!hasil.ok) {
    await tampilkanDialog('Produksi tidak disimpan', hasil.pesan);
    return;
  }
  b.el.querySelector('input[name="qty"]').value = '';
  tampilkanToast('Produksi tersimpan', 'ok');
  isiProduksi();
}

async function simpanCairan(baris, tanggal, pic, form) {
  const data = baris.map(function (b) {
    return { produkJadiId: b.produkJadiId, qtyProduksi: b.qtyProduksi };
  });
  const validasi = validasiProduksiBatch(data);
  if (!validasi.valid) {
    await tampilkanDialog('Produksi tidak disimpan', validasi.pesan);
    return;
  }
  const ringkas = data
    .map(function (b) {
      return namaItem(b.produkJadiId) + ' ' + formatAngka(b.qtyProduksi) + ' botol';
    })
    .join('; ');
  const kg = daftarBahanBatch(data).filter(function (b) {
    return b.label === 'Bahan baku';
  })[0];
  const lanjut = await konfirmasi(
    'Konfirmasi produksi',
    ringkas +
      '. Bahan baku terpakai ' +
      formatAngka(kg ? kg.jumlah : 0) +
      ' Kg. Simpan transaksi dan perbarui stok bahan serta barang jadi?',
    'Simpan'
  );
  if (!lanjut) return;
  const hasil = await prosesProduksiBatch({ tanggal: tanggal, pic: pic, baris: data });
  if (!hasil.ok) {
    await tampilkanDialog('Produksi tidak disimpan', hasil.pesan);
    return;
  }
  ubahModeProduksi(form, 'cairan');
  tampilkanToast('Produksi tersimpan', 'ok');
}

async function simpanFormProduksi(form) {
  const f = form.elements;
  const baris = ambilBarisProduksi(form);
  if (modeProduksi(form) === 'perakitan')
    await simpanPerakitan(baris[0], f.tanggal.value, f.pic.value, form);
  else await simpanCairan(baris, f.tanggal.value, f.pic.value, form);
}

function tanganiKlikProduksi(e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-prod]') : null;
  if (!el) return;
  const form = el.closest('form[data-form="produksi"]');
  if (!form) return;
  if (el.dataset.prod === 'tambah') tambahBarisProduksi(form);
  else if (el.dataset.prod === 'hapus') hapusBarisProduksi(form, el);
}

function tanganiUbahModeProduksi(e) {
  const t = e.target;
  if (!t || !t.dataset || t.dataset.prod !== 'mode') return;
  const form = t.closest('form[data-form="produksi"]');
  if (form) ubahModeProduksi(form, t.value === 'perakitan' ? 'perakitan' : 'cairan');
}

function perbaruiTombolHapusProduksi(form) {
  const jumlah = form.querySelectorAll('[data-prod-baris]').length;
  Array.prototype.forEach.call(
    form.querySelectorAll('[data-prod="hapus"]'),
    function (tombol) {
      tombol.style.display = jumlah > 1 ? '' : 'none';
    }
  );
}

function tambahBarisProduksi(form) {
  const dipakai = ambilBarisProduksi(form).map(function (b) {
    return b.produkJadiId;
  });
  const sisa = opsiProdukProduksi('cairan').filter(function (p) {
    return dipakai.indexOf(p.nilai) < 0;
  });
  if (!sisa.length) {
    tampilkanToast('Semua produk sudah ada di daftar hasil', 'error');
    return;
  }
  elById('prod-baris-wadah').insertAdjacentHTML(
    'beforeend',
    htmlBarisProduksi('cairan', sisa[0].nilai)
  );
  perbaruiTombolHapusProduksi(form);
  isiPreviewProduksi();
}

function hapusBarisProduksi(form, tombol) {
  const baris = tombol.closest('[data-prod-baris]');
  if (!baris || form.querySelectorAll('[data-prod-baris]').length < 2) return;
  baris.remove();
  perbaruiTombolHapusProduksi(form);
  isiPreviewProduksi();
}

function ubahModeProduksi(form, mode) {
  uiState.produksiMode = mode;
  isiElemen('prod-baris-wadah', htmlBarisProduksi(mode, ''));
  const tambah = form.querySelector('[data-prod="tambah"]');
  if (tambah) tambah.style.display = mode === 'perakitan' ? 'none' : '';
  perbaruiTombolHapusProduksi(form);
  isiPreviewProduksi();
}

export { isiProduksi, simpanFormProduksi, tanganiKlikProduksi, tanganiUbahModeProduksi };
