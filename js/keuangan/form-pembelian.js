import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { escapeHtml, formatRupiah, formatTanggalIndonesia } from '../dokumen/format.js';
import {
  fieldHtml,
  htmlTombol,
  kakiFormHtml,
  opsiBarang,
  tabelHtml,
} from '../inti/elemen.js';
import { segarkanTab } from '../inti/halaman.js';
import {
  bukaModal,
  laporkanGagal,
  modalState,
  tampilkanToast,
  tutupModal,
} from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { aksiHapus } from '../inti/konfirmasi.js';
import {
  hapusPembelian,
  koreksiPembelian,
  simpanPembelian,
  ubahHargaPembelian,
} from './pembelian.js';
import { formatAngka, tanggalHariIni } from '../produksi/perhitungan.js';

function htmlBarisPembelian() {
  return (
    '<div class="baris-item keu-baris-form" data-keu-baris>' +
    '<select class="input" name="itemId" aria-label="Barang">' +
    opsiBarang('') +
    '</select>' +
    ('<input class="input" name="qty" type="number" min="0" step="any" ' +
      'inputmode="decimal" placeholder="Jumlah" aria-label="Jumlah">') +
    ('<input class="input" name="harga" type="number" min="0" step="1" ' +
      'inputmode="numeric" placeholder="Harga beli / satuan" aria-label="Harga beli ' +
      'per satuan">') +
    ('<button type="button" class="tombol tombol-bahaya" data-keu="hapus-baris" ' +
      'aria-label="Hapus baris">&times;</button></div>')
  );
}

function bukaFormPembelian() {
  const pemasok = {};
  dataApp.customers.forEach(function (c) {
    pemasok[c.nama] = true;
  });
  dataApp.purchases.forEach(function (p) {
    if (p.supplier) pemasok[p.supplier] = true;
  });
  const daftar =
    '<datalist id="daftar-supplier">' +
    Object.keys(pemasok)
      .sort()
      .map(function (n) {
        return '<option value="' + escapeHtml(n) + '"></option>';
      })
      .join('') +
    '</datalist>';
  const html =
    '<form data-form="keu-pembelian">' +
    fieldHtml(
      'Tanggal',
      '<input class="input" type="date" name="tanggal" value="' +
        tanggalHariIni() +
        '" max="' +
        tanggalHariIni() +
        '" required>'
    ) +
    fieldHtml(
      'Supplier',
      '<input class="input" name="supplier" list="daftar-supplier" maxlength="100" ' +
        'autocomplete="off" required>' +
        daftar
    ) +
    fieldHtml(
      'Nomor Nota Supplier (opsional)',
      '<input class="input" name="noNota" maxlength="50">'
    ) +
    '<div id="keu-baris-pembelian">' +
    htmlBarisPembelian() +
    '</div>' +
    '<button type="button" class="tombol" data-keu="tambah-baris">+ Tambah barang</button>' +
    '<p class="keu-total-form">Total: <strong data-keu-total>Rp 0</strong></p>' +
    fieldHtml(
      'PIC',
      '<input class="input" name="pic" maxlength="60" value="' +
        escapeHtml(uiState.petugas || '') +
        '">'
    ) +
    kakiFormHtml('Simpan Pembelian') +
    '</form>';
  bukaModal('Pembelian Barang', html, { jenis: 'keu-pembelian' });
}

function ambilBarisPembelian(form) {
  const hasil = [];
  form.querySelectorAll('[data-keu-baris]').forEach(function (baris) {
    const itemId = baris.querySelector('[name="itemId"]').value;
    const qty = baris.querySelector('[name="qty"]').value;
    const harga = baris.querySelector('[name="harga"]').value;
    if (!itemId && qty === '' && harga === '') return;
    hasil.push({ itemId: itemId, qty: qty, harga: harga });
  });
  return hasil;
}

function perbaruiTotalPembelian(form) {
  let total = 0;
  ambilBarisPembelian(form).forEach(function (b) {
    const n = Math.round(Number(b.qty) * Number(b.harga));
    if (isFinite(n)) total += n;
  });
  const node = form.querySelector('[data-keu-total]');
  if (node) node.textContent = formatRupiah(total);
}

async function simpanFormPembelian(form) {
  const f = form.elements;
  const nama = f.supplier.value.trim();
  const cocok = dataApp.customers.find(function (c) {
    return c.nama === nama;
  });
  const hasil = await simpanPembelian({
    tanggal: f.tanggal.value,
    supplier: nama,
    supplierId: cocok ? cocok.id : '',
    noNota: f.noNota.value,
    baris: ambilBarisPembelian(form).map(function (b) {
      return { itemId: b.itemId, qty: b.qty === '' ? NaN : Number(b.qty), harga: b.harga };
    }),
    pic: f.pic.value,
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (f.pic.value.trim()) uiState.petugas = f.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaDetailPembelian(id) {
  const p = cariRecord('purchases', id);
  if (!p) return;
  const baris = p.baris.map(function (b) {
    return [
      escapeHtml(b.nama),
      escapeHtml(formatAngka(b.qty) + ' ' + b.satuan),
      formatRupiah(b.harga),
      formatRupiah(b.total),
    ];
  });
  const tabel = tabelHtml(
    [
      { label: 'Barang' },
      { label: 'Jumlah', kelas: 'angka' },
      { label: 'Harga', kelas: 'angka' },
      { label: 'Total', kelas: 'angka' },
    ],
    baris,
    'Tidak ada barang'
  );
  let html =
    '<p><strong>' +
    escapeHtml(p.supplier) +
    '</strong><br>' +
    escapeHtml(formatTanggalIndonesia(p.tanggal) + (p.noNota ? ' · Nota ' + p.noNota : '')) +
    '</p>' +
    tabel +
    '<p class="keu-total-form">Total: <strong>' +
    formatRupiah(p.total) +
    '</strong></p>';
  if (p.jenis === 'koreksi')
    html += '<p>Koreksi atas pembelian lain. Alasan: ' + escapeHtml(p.alasan || '-') + '</p>';
  if (p.pic) html += '<p>PIC: ' + escapeHtml(p.pic) + '</p>';
  const bisaKoreksi = p.jenis === 'pembelian' && !p.dikoreksiOleh;
  html +=
    '<div class="modal-kaki"><button type="button" class="tombol" data-aksi="tutu' +
    'p-modal">Tutup</button>' +
    (bisaKoreksi
      ? htmlTombol('Ubah Harga', 'keu-pembelian-ubah', { id: p.id }, 'tombol-utama') +
        htmlTombol(
          'Koreksi Pembelian',
          'keu-pembelian-koreksi',
          { id: p.id },
          'tombol-bahaya'
        )
      : '') +
    (p.jenis === 'pembelian'
      ? htmlTombol('Hapus', 'keu-pembelian-hapus', { id: p.id }, 'tombol-bahaya')
      : '') +
    '</div>';
  bukaModal('Detail Pembelian', html, { jenis: 'keu-detail-pembelian', id: id });
}

function bukaFormUbahHarga(id) {
  const p = cariRecord('purchases', id);
  if (!p || p.jenis !== 'pembelian' || p.dikoreksiOleh)
    return laporkanGagal('Harga pembelian ini tidak dapat diubah');
  const isian = p.baris
    .map(function (b) {
      return fieldHtml(
        b.nama + ' (' + formatAngka(b.qty) + ' ' + b.satuan + ')',
        '<input class="input" name="harga" type="number" min="1" step="1" ' +
          'inputmode="numeric" value="' +
          escapeHtml(b.harga) +
          '" required>'
      );
    })
    .join('');
  const html =
    '<form data-form="keu-ubah-harga">' + isian + kakiFormHtml('Simpan Harga') + '</form>';
  bukaModal('Ubah Harga Beli', html, { jenis: 'keu-ubah-harga', id: id });
}

async function simpanFormUbahHarga(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-ubah-harga') return;
  const daftarHarga = Array.from(form.querySelectorAll('[name="harga"]'), function (el) {
    return el.value;
  });
  const hasil = await ubahHargaPembelian(st.id, daftarHarga);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function prosesHapusPembelian(id) {
  const p = cariRecord('purchases', id);
  if (!p) return;
  return aksiHapus(
    'Hapus Pembelian',
    'Pembelian ' + p.supplier + ' senilai ' + formatRupiah(p.total) + ' akan dihapus permanen.',
    function () {
      return hapusPembelian(id);
    },
    tutupModal
  );
}

function bukaFormKoreksiPembelian(id) {
  const p = cariRecord('purchases', id);
  if (!p || p.jenis !== 'pembelian' || p.dikoreksiOleh)
    return laporkanGagal('Pembelian ini tidak dapat dikoreksi');
  const html =
    '<form data-form="keu-koreksi"><p>Koreksi membatalkan seluruh pembelian <strong>' +
    escapeHtml(p.supplier) +
    '</strong> (' +
    formatRupiah(p.total) +
    ('). Stok barang akan dikurangi dan koreksi dicatat pada tanggal hari ini. Untuk ' +
      'memperbaiki isi, buat pembelian baru setelahnya.</p>') +
    fieldHtml(
      'Alasan koreksi',
      '<textarea class="input" name="alasan" rows="3" maxlength="200" required></textarea>'
    ) +
    fieldHtml(
      'PIC',
      '<input class="input" name="pic" maxlength="60" value="' +
        escapeHtml(uiState.petugas || '') +
        '">'
    ) +
    kakiFormHtml('Koreksi Pembelian') +
    '</form>';
  bukaModal('Koreksi Pembelian', html, { jenis: 'keu-koreksi', id: id });
}

async function simpanFormKoreksi(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-koreksi') return;
  const hasil = await koreksiPembelian(
    st.id,
    form.elements.alasan.value,
    form.elements.pic.value
  );
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

export {
  bukaDetailPembelian,
  bukaFormKoreksiPembelian,
  bukaFormPembelian,
  bukaFormUbahHarga,
  htmlBarisPembelian,
  perbaruiTotalPembelian,
  prosesHapusPembelian,
  simpanFormKoreksi,
  simpanFormPembelian,
  simpanFormUbahHarga,
};