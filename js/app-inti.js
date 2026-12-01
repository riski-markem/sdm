const TAB_APLIKASI = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'stok', label: 'Stok' },
  { id: 'produksi', label: 'Produksi' },
  { id: 'dokumen', label: 'Dokumen' },
  { id: 'customer', label: 'Customer' }
];

const SUB_DOKUMEN = [
  { id: 'penawaran', label: 'Penawaran' },
  { id: 'surat-jalan', label: 'Surat Jalan' },
  { id: 'laporan-servis', label: 'Laporan Servis' },
  { id: 'invoice', label: 'Invoice' }
];

const KLIEN_MANUAL = '__manual';

const SATUAN_BARANG = ['Pcs', 'Unit', 'Botol', 'Cartridge', 'Set', 'Kg'];

const uiState = {
  tab: 'dashboard',
  stok: { cari: '', kategori: '', status: '', urut: 'kode' },
  invoice: { pembayaran: '', jatuhTempo: false },
  laporanServis: { follow: '' },
  customer: { cari: '', status: '', tren: '', urut: 'prioritas' },
  dokumen: { sub: '', cari: '', draft: false },
  petugas: '',
  produksiProdukId: '',
  produksiRiwayat: { cari: '', periode: '' },
  online: null,
  siap: false
};

let modalState = null;
let dialogResolver = null;
let refreshTerjadwal = false;

function elById(id) {
  return document.getElementById(id);
}

function pastikanRoot(id) {
  let root = elById(id);
  if (!root) {
    root = document.createElement('div');
    root.id = id;
    document.body.appendChild(root);
  }
  return root;
}

function isiElemen(id, html) {
  const node = elById(id);
  if (node) node.innerHTML = html;
}

function masterUrut() {
  return dataApp.masterItems.slice().sort(function (a, b) {
    return a.kode < b.kode ? -1 : 1;
  });
}

function namaLengkap(item) {
  if (!item) return '';
  return item.seri ? item.nama + ' ' + item.seri : item.nama;
}

function namaItem(id) {
  const master = cariRecord('masterItems', id);
  return master ? namaLengkap(master) : id;
}

function kodeBarangBerikutnya() {
  let maks = 0;
  dataApp.masterItems.forEach(function (item) {
    const cocok = /^ITM-(\d+)$/.exec(item.kode);
    if (cocok) maks = Math.max(maks, Number(cocok[1]));
  });
  return 'ITM-' + String(maks + 1).padStart(2, '0');
}

function profilBelumDiisi() {
  return String(PROFIL_PERUSAHAAN.nama).indexOf('ISI NAMA') >= 0;
}

function opsiSelect(daftar, terpilih, labelKosong) {
  let html = labelKosong === undefined ? '' : '<option value="">' + escapeHtml(labelKosong) + '</option>';
  daftar.forEach(function (d) {
    const dipilih = String(d.nilai) === String(terpilih) ? ' selected' : '';
    html += '<option value="' + escapeHtml(d.nilai) + '"' + dipilih + '>' + escapeHtml(d.label) + '</option>';
  });
  return html;
}

function opsiBarang(terpilih) {
  return opsiSelect(masterUrut().map(function (item) {
    return { nilai: item.id, label: item.kode + ' - ' + namaLengkap(item) + ' (' + item.satuan + ')' };
  }), terpilih, 'Pilih barang...');
}

function htmlTombol(label, aksi, data, kelas) {
  const atribut = Object.keys(data || {}).map(function (k) {
    return ' data-' + k + '="' + escapeHtml(data[k]) + '"';
  }).join('');
  return '<button type="button" class="tombol ' + (kelas || '') + '" data-aksi="' + aksi + '"' + atribut + '>' + escapeHtml(label) + '</button>';
}

function fieldHtml(label, inputHtml, kelas) {
  return '<label class="field' + (kelas ? ' ' + kelas : '') + '"><span class="field-label">' + escapeHtml(label) + '</span>' + inputHtml + '</label>';
}

function fieldPenandatangan(label, terpilih, labelKosong) {
  return fieldHtml(label, '<select class="input" name="penandatangan">' + htmlOpsiPenandatangan(terpilih, labelKosong) + '</select>');
}

function kakiFormHtml(labelSimpan) {
  return '<div class="modal-kaki">' +
    '<button type="button" class="tombol" data-aksi="tutup-modal">Batal</button>' +
    '<button type="submit" class="tombol tombol-utama">' + escapeHtml(labelSimpan) + '</button>' +
    '</div>';
}

function badgeStatus(status, kedaluwarsa) {
  const peta = {
    Draft: 'netral', Terkirim: 'info', Disetujui: 'ok', Ditolak: 'bahaya', Final: 'ok',
    'Perlu Follow Up': 'bahaya', Ditunda: 'info', 'Belum Ada Order': 'netral', Normal: 'ok', Nonaktif: 'netral'
  };
  let html = '<span class="badge badge-' + (peta[status] || 'netral') + '">' + escapeHtml(status) + '</span>';
  if (kedaluwarsa) html += ' <span class="badge badge-peringatan">Kedaluwarsa</span>';
  return html;
}

function tabelHtml(kolom, baris, pesanKosong) {
  if (!baris.length) return '<div class="kosong">' + escapeHtml(pesanKosong) + '</div>';
  const kepala = kolom.map(function (k) {
    return '<th' + (k.kelas ? ' class="' + k.kelas + '"' : '') + '>' + escapeHtml(k.label) + '</th>';
  }).join('');
  const isi = baris.map(function (sel) {
    return '<tr>' + sel.map(function (c, i) {
      return '<td' + (kolom[i].kelas ? ' class="' + kolom[i].kelas + '"' : '') + ' data-label="' + escapeHtml(kolom[i].label) + '">' + '<div class="nilai-sel">' + c + '</div></td>';
    }).join('') + '</tr>';
  }).join('');
  return '<div class="tabel-bungkus"><table class="tabel"><thead><tr>' + kepala + '</tr></thead><tbody>' + isi + '</tbody></table></div>';
}

function kartuAngka(label, nilai, nada) {
  const ikon = {'Perlu Follow Up':'customer','Customer Menurun':'trend','Menurun':'trend','Tindak Lanjut Servis':'servis','Stok Menipis':'alert','Jenis Barang':'stok','Penawaran Aktif':'dokumen','Surat Jalan Draft':'sj','Produksi Hari Ini':'produksi','Customer':'customer'};
  return '<div class="kartu kartu-angka' + (nada ? ' kartu-' + nada : '') + '">' + (nada ? '<div class="kpi-icon">' + uiIcon(ikon[label] || 'alert') + '</div>' : '') + '<div class="angka">' + escapeHtml(nilai) + '</div><div class="label">' + escapeHtml(label) + '</div></div>';
}

function tampilkanToast(pesan, tipe) {
  const root = pastikanRoot('toast-root');
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + (tipe || 'info');
  toast.textContent = pesan;
  root.appendChild(toast);
  setTimeout(function () {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 4500);
}

function tutupDialog(hasil) {
  const root = elById('dialog-root');
  if (root) root.innerHTML = '';
  const resolver = dialogResolver;
  dialogResolver = null;
  if (resolver) resolver(hasil);
}

function tampilkanDialog(judul, pesan, opsi) {
  const o = opsi || {};
  const root = pastikanRoot('dialog-root');
  if (dialogResolver) tutupDialog(false);
  return new Promise(function (resolve) {
    dialogResolver = resolve;
    root.innerHTML = '<div class="modal-lapis"><div class="modal-kotak modal-kecil" role="alertdialog" aria-modal="true">' +
      '<div class="modal-kepala"><h2>' + escapeHtml(judul) + '</h2></div>' +
      '<div class="modal-isi"><p class="teks-dialog">' + escapeHtml(pesan) + '</p></div>' +
      '<div class="modal-kaki">' +
        (o.tampilBatal ? '<button type="button" class="tombol" data-aksi="dialog-batal">Batal</button>' : '') +
        '<button type="button" class="tombol ' + (o.bahaya ? 'tombol-bahaya' : 'tombol-utama') + '" data-aksi="dialog-ok">' + escapeHtml(o.labelOk || 'OK') + '</button>' +
      '</div></div></div>';
  });
}

function konfirmasi(judul, pesan, labelOk, bahaya) {
  return tampilkanDialog(judul, pesan, { tampilBatal: true, labelOk: labelOk, bahaya: bahaya });
}

function laporkanGagal(pesan) {
  if (String(pesan).indexOf('\n') >= 0) return tampilkanDialog('Tidak dapat diproses', pesan, { labelOk: 'Tutup' });
  tampilkanToast(pesan, 'error');
  return Promise.resolve();
}

function laporkanKesalahan(err) {
  console.error(err);
  tampilkanToast('Terjadi kesalahan: ' + (err && err.message ? err.message : err), 'error');
}

function bukaModal(judul, isiHtml, state, ukuran) {
  const root = pastikanRoot('modal-root');
  modalState = state || {};
  root.innerHTML = '<div class="modal-lapis"><div class="modal-kotak' + (ukuran ? ' modal-' + ukuran : '') + '" role="dialog" aria-modal="true">' +
    '<div class="modal-kepala"><h2>' + escapeHtml(judul) + '</h2>' +
    '<button type="button" class="tombol-ikon" data-aksi="tutup-modal" aria-label="Tutup">&times;</button></div>' +
    '<div class="modal-isi">' + isiHtml + '</div></div></div>';
  document.body.classList.add('modal-terbuka');
}

function tutupModal() {
  const root = elById('modal-root');
  if (root) root.innerHTML = '';
  modalState = null;
  document.body.classList.remove('modal-terbuka');
}

function kunciTombol(form, terkunci) {
  form.querySelectorAll('button[type="submit"]').forEach(function (b) {
    b.disabled = terkunci;
  });
}

const UI_ICON = {
  dashboard: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
  stok: '<path d="M20 2H4c-1 0-2 .9-2 2v3.01c0 .72.43 1.34 1 1.69V20c0 1.1 1.1 2 2 2h14c.9 0 2-.9 2-2V8.7c.57-.35 1-.97 1-1.69V4c0-1.1-1-2-2-2zm-5 12H9v-2h6v2zm5-7H4V4h16v3z"/>',
  produksi: '<path d="M22 22H2V10l7-3v2l5-2v3h3l1-8h3v20z"/>',
  dokumen: '<path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/>',
  customer: '<path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 ' +
    '8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 ' +
    '1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>',
  servis: '<path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/>',
  sj: '<path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 ' +
    '18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9l1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 ' +
    '0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>',
  alert: '<path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>',
  trend: '<path d="M16 18l2.29-2.29-4.88-4.88-4 4L2 7.41 3.41 6l6 6 4-4 6.3 6.29L22 12v6z"/>',
  search: '<path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>',
  chevron: '<path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>',
  plus: '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>'
};
function uiIcon(name) {
  if (!name) return '';
  return '<svg class="ikon ikon-' + name + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + (UI_ICON[name] || UI_ICON.dokumen) + '</svg>';
}
function renderNavigasi() {
  const nav = elById('navigasi');
  if (!nav) return;
  nav.innerHTML = TAB_APLIKASI.map(function (t) {
    const aktif = t.id === uiState.tab;
    return '<button type="button" class="nav-tombol nav-' + t.id + (aktif ? ' aktif' : '') + '" data-aksi="tab" data-tab="'
      + t.id + '"' + (aktif ? ' aria-current="page"' : '') + ' aria-label="' + escapeHtml(t.label) + '">' + uiIcon(t.id)
      + '<span>' + escapeHtml(t.id === 'dashboard' ? 'Beranda' : t.label) + '</span></button>';
  }).join('');
}

function renderStatusKoneksi() {
  const node = elById('status-koneksi');
  if (!node) return;
  const online = uiState.online;
  node.textContent = online === null ? 'Menghubungkan...' : (online ? 'Online' : 'Offline');
  node.className = 'status-koneksi ' + (online === null ? 'status-tunggu' : (online ? 'status-online' : 'status-offline'));
}

async function aksiHapus(konfirmasiJudul, pesan, jalankan, sesudah) {
  const lanjut = await konfirmasi(konfirmasiJudul, pesan, 'Hapus', true);
  if (!lanjut) return;
  const hasil = await jalankan();
  if (!hasil.ok) {
    await laporkanGagal(hasil.pesan);
    return;
  }
  tampilkanToast(hasil.pesan, 'ok');
  segarkanTab();
  if (sesudah) sesudah();
}
