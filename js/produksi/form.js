import { fieldHtml, namaLengkap, opsiSelect } from '../inti/elemen.js';
import { uiState } from '../inti/state.js';
import { getDaftarProdukRepacking, resepPerakitan, tanggalHariIni } from './perhitungan.js';

function opsiProdukProduksi(mode) {
  return getDaftarProdukRepacking()
    .filter(function (p) {
      return resepPerakitan(p.resep) === (mode === 'perakitan');
    })
    .map(function (p) {
      return { nilai: p.produk.id, label: namaLengkap(p.produk) };
    });
}

function htmlBarisProduksi(mode, terpilih) {
  const daftar = opsiProdukProduksi(mode);
  const pilih = daftar.some(function (p) {
    return p.nilai === terpilih;
  })
    ? terpilih
    : daftar.length
      ? daftar[0].nilai
      : '';
  const labelQty = mode === 'perakitan' ? 'Jumlah unit dirakit' : 'Jumlah botol hasil';
  return (
    '<div class="prod-baris" data-prod-baris>' +
    fieldHtml(
      'Produk jadi',
      '<select class="input" name="produk" required>' +
        opsiSelect(daftar, pilih, 'Pilih produk...') +
        '</select>'
    ) +
    '<div class="prod-qty-row">' +
    fieldHtml(
      labelQty,
      '<input class="input" type="number" name="qty" min="1" step="1" placeholder="0" ' +
        'required inputmode="numeric">'
    ) +
    ('<button type="button" class="tombol prod-max" data-prod="hapus" ' +
      'style="display:none">Hapus</button></div>') +
    '<p class="prod-capacity prod-baris-info" aria-live="polite"></p></div>'
  );
}

function shellProduksi() {
  const mode = uiState.produksiMode === 'perakitan' ? 'perakitan' : 'cairan';
  const jenis = [
    { nilai: 'cairan', label: 'Cairan (isi ulang botol)' },
    { nilai: 'perakitan', label: 'Perakitan cartridge' },
  ];
  return (
    '<form data-form="produksi" class="prod-form"><section class="kartu panel prod-plan">' +
    fieldHtml(
      'Jenis produksi',
      '<select class="input" name="mode" data-prod="mode">' +
        opsiSelect(jenis, mode) +
        '</select>'
    ) +
    '<div id="prod-baris-wadah">' +
    htmlBarisProduksi(mode, uiState.produksiProdukId) +
    '</div>' +
    '<button type="button" class="tombol" data-prod="tambah"' +
    (mode === 'perakitan' ? ' style="display:none"' : '') +
    '>+ Tambah hasil</button>' +
    fieldHtml(
      'PIC / operator',
      '<input class="input" type="text" name="pic" placeholder="Nama operator">'
    ) +
    '<details class="prod-opsi"><summary>Ubah tanggal produksi</summary>' +
    fieldHtml(
      'Tanggal',
      '<input class="input" type="date" name="tanggal" value="' + tanggalHariIni() + '">'
    ) +
    '</details>' +
    '<div id="preview-produksi" class="prod-preview" aria-live="polite"></div>' +
    ('<button type="submit" class="tombol tombol-utama prod-simpan">' +
      'Simpan Produksi</button></section></form>') +
    ('<button type="button" class="tombol prod-riwayat-tautan" ' +
      'data-aksi="prod-riwayat">Lihat riwayat produksi</button>')
  );
}

function modeProduksi(form) {
  return form.elements.mode.value === 'perakitan' ? 'perakitan' : 'cairan';
}

function ambilBarisProduksi(form) {
  return Array.prototype.map.call(form.querySelectorAll('[data-prod-baris]'), function (el) {
    return {
      el: el,
      produkJadiId: el.querySelector('select[name="produk"]').value,
      qtyProduksi: el.querySelector('input[name="qty"]').value,
    };
  });
}

export {
  ambilBarisProduksi,
  htmlBarisProduksi,
  modeProduksi,
  opsiProdukProduksi,
  shellProduksi,
};
