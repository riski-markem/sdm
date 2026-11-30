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
  penawaran: { cari: '', status: '' },
  suratJalan: { cari: '', status: '' },
  invoice: { cari: '', status: '', pembayaran: '', jatuhTempo: false },
  laporanServis: { cari: '', status: '', jenis: '', follow: '' },
  customer: { cari: '', status: '', tren: '', urut: 'prioritas' },
  dokumen: { sub: 'penawaran' },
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

function kartuPanel(judul, isi, tombolHtml) {
  return '<section class="kartu panel"><div class="panel-kepala"><h2>' + escapeHtml(judul) + '</h2>' + (tombolHtml || '') + '</div>' + isi + '</section>';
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

function shellDashboard() {
  return '<section class="quick-actions"><div class="section-heading"><h2>Akses cepat</h2></div><div class="quick-grid">' +
    [['Barang','barang-baru','stok'],['Penawaran','sph-baru','dokumen'],['Surat Jalan','sj-baru','sj'],['Laporan Servis','lks-baru','servis']].map(function (a) {
      return '<button type="button" class="quick-button" data-aksi="' + a[1] + '"><span class="quick-icon quick-' + a[2] + '">' + uiIcon(a[2]) + '</span><span>' + a[0] + '</span><span class="quick-add" aria-hidden="true">+</span></button>';
    }).join('') + '</div></section><div id="isi-dashboard"></div>';
}

function isiDashboard() {
  const menipis = getStokMenipis().sort(function (a, b) { return a.stok - b.stok; });
  const sphAktif = getDaftarPenawaran().filter(function (q) { return q.status === 'Draft' || q.status === 'Terkirim'; });
  const sjDraft = getDaftarSuratJalan({ status: 'Draft' });
  const hariIni = tanggalHariIni();
  const produksiHariIni = dataApp.productionLogs.filter(function (l) { return l.tanggal === hariIni; }).length;
  const semuaCustomer = getDaftarCustomer();
  const perluFollowUp = semuaCustomer.filter(function (r) { return r.ringkasan.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP; });
  const menurun = semuaCustomer.filter(function (r) {
    return r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun;
  });
  const tindakLanjut = getTindakLanjutServis();

  let html = '';
  if (profilBelumDiisi()) {
    html += '<div class="peringatan">Profil perusahaan belum diisi. Ubah PROFIL_PERUSAHAAN di js/penawaran.js agar kop surat tampil benar.</div>';
  }
  html += '<div class="section-heading"><h2>Perlu perhatian</h2><span>Prioritas operasional</span></div><div class="grid-kartu">' +
    '<button type="button" class="crm-dashboard-link" data-aksi="lihat-followup">'+kartuAngka('Perlu Follow Up', perluFollowUp.length, perluFollowUp.length ? 'bahaya' : '')+'</button>' +
    '<button type="button" class="crm-dashboard-link" data-aksi="lihat-menurun">'+kartuAngka('Customer Menurun', menurun.length, menurun.length ? 'peringatan' : '')+'</button>' +
    kartuAngka('Tindak Lanjut Servis', tindakLanjut.length, tindakLanjut.length ? 'peringatan' : '') +
    '<button type="button" class="crm-dashboard-link" data-aksi="lihat-menipis">'+kartuAngka('Stok Menipis', menipis.length, menipis.length ? 'bahaya' : '')+'</button>' +
    '</div><div class="section-heading"><h2>Ringkasan operasional</h2></div><div class="grid-kartu">' +
    kartuAngka('Jenis Barang', dataApp.masterItems.length) +
    kartuAngka('Penawaran Aktif', sphAktif.length) +
    kartuAngka('Surat Jalan Draft', sjDraft.length) +
    kartuAngka('Produksi Hari Ini', produksiHariIni) +
    '</div>';

  const tabelFollowUp = tabelHtml(
    [{ label: 'Customer' }, { label: 'Order Terakhir' }, { label: 'Terlambat', kelas: 'angka' }, { label: 'Aksi', kelas: 'aksi' }],
    perluFollowUp.slice(0, 6).map(function (r) {
      return [
        escapeHtml(r.customer.nama),
        formatTanggalIndonesia(r.ringkasan.terakhirOrder),
        r.ringkasan.hariTerlambat + ' hari',
        '<div class="aksi-grup">' +
          htmlTombol('Follow Up', 'followup-baru', { id: r.customer.id, detail: '0' }, 'tombol-kecil tombol-utama') +
          htmlTombol('Detail', 'customer-detail', { id: r.customer.id }, 'tombol-kecil') +
        '</div>'
      ];
    }),
    'Tidak ada customer yang perlu di-follow up'
  );
  const tabelMenurun = tabelHtml(
    [{ label: 'Customer' }, { label: '90 Hari Ini', kelas: 'angka' }, { label: '90 Hari Lalu', kelas: 'angka' }, { label: 'Perubahan', kelas: 'angka' }, { label: 'Aksi', kelas: 'aksi' }],
    menurun.slice(0, 6).map(function (r) {
      return [
        escapeHtml(r.customer.nama),
        formatAngka(r.ringkasan.tren.sekarang),
        formatAngka(r.ringkasan.tren.sebelumnya),
        '<span class="teks-bahaya">' + r.ringkasan.tren.persen + '%</span>',
        htmlTombol('Detail', 'customer-detail', { id: r.customer.id }, 'tombol-kecil')
      ];
    }),
    'Tidak ada customer dengan penurunan order'
  );
  const tabelTindakLanjut = tabelHtml(
    [{ label: 'Jadwal' }, { label: 'Customer' }, { label: 'Unit / Mesin' }, { label: 'Aksi', kelas: 'aksi' }],
    tindakLanjut.slice(0, 6).map(function (lap) {
      let penanda = '';
      if (lap.tanggalTindakLanjut < hariIni) penanda = ' <span class="badge badge-bahaya">Terlambat</span>';
      else if (lap.tanggalTindakLanjut === hariIni) penanda = ' <span class="badge badge-peringatan">Hari ini</span>';
      return [
        formatTanggalIndonesia(lap.tanggalTindakLanjut) + penanda,
        escapeHtml(lap.klien),
        escapeHtml(lap.unitMesin || '-'),
        '<div class="aksi-grup">' +
          htmlTombol('Selesai', 'lks-selesai', { id: lap.id, selesai: '1' }, 'tombol-kecil tombol-utama') +
          htmlTombol('Cetak', 'lks-cetak', { id: lap.id }, 'tombol-kecil') +
        '</div>'
      ];
    }),
    'Tidak ada tindak lanjut servis dalam ' + BATAS_HARI_TINDAK_LANJUT + ' hari ke depan'
  );
  const tabelMenipis = tabelHtml(
    [{ label: 'Barang' }, { label: 'Stok', kelas: 'angka' }, { label: 'Minimum', kelas: 'angka' }],
    menipis.slice(0, 8).map(function (i) {
      return [escapeHtml(namaLengkap(i)), formatAngka(i.stok) + ' ' + escapeHtml(i.satuan), formatAngka(i.minStok)];
    }),
    'Tidak ada barang di bawah stok minimum'
  );
  const tabelProduksi = tabelHtml(
    [{ label: 'Tanggal' }, { label: 'Produk' }, { label: 'Jumlah', kelas: 'angka' }, { label: 'PIC' }],
    getRiwayatProduksi(5).map(function (l) {
      return [formatTanggalIndonesia(l.tanggal), escapeHtml(namaItem(l.produkJadiId)), escapeHtml(l.qtyProduksi), escapeHtml(l.pic || '-')];
    }),
    'Belum ada produksi'
  );
  const tabelSph = tabelHtml(
    [{ label: 'Nomor' }, { label: 'Klien' }, { label: 'Total', kelas: 'angka' }, { label: 'Status' }],
    sphAktif.slice(0, 5).map(function (q) {
      return [escapeHtml(q.noSph), escapeHtml(q.klien), formatRupiah(q.grandTotal), badgeStatus(q.status, isPenawaranKedaluwarsa(q))];
    }),
    'Tidak ada penawaran aktif'
  );
  const tabelSj = tabelHtml(
    [{ label: 'Tanggal' }, { label: 'Penerima' }, { label: 'Ref. Penawaran' }],
    sjDraft.slice(0, 5).map(function (s) {
      return [formatTanggalIndonesia(s.tanggal), escapeHtml(s.klien), escapeHtml(s.refSph || '-')];
    }),
    'Tidak ada Surat Jalan draft'
  );

  html += '<div class="grid-panel">' +
    kartuPanel('Customer Perlu Follow Up', tabelFollowUp, htmlTombol('Lihat semua', 'lihat-followup', null, 'tombol-kecil')) +
    kartuPanel('Customer Menurun', tabelMenurun, htmlTombol('Lihat semua','lihat-menurun',null,'tombol-kecil')) +
    kartuPanel('Tindak Lanjut Servis', tabelTindakLanjut, htmlTombol('Laporan servis', 'lihat-servis', null, 'tombol-kecil')) +
    kartuPanel('Stok Menipis', tabelMenipis, menipis.length > 8 ? htmlTombol('Lihat semua', 'lihat-menipis', null, 'tombol-kecil') : '') +
    kartuPanel('Produksi Terbaru', tabelProduksi) +
    kartuPanel('Penawaran Aktif', tabelSph) +
    kartuPanel('Surat Jalan Draft', tabelSj) +
    kartuPanel('Backup Data', panelBackup()) +
    '</div>';
  isiElemen('isi-dashboard', html);
}

function statusInventaris(item) {
  const stok = Number(item.stok || 0);
  const min = Number(item.minStok || 0);
  if (stok <= 0) return 'habis';
  if (min > 0 && stok <= min) return 'menipis';
  return 'aman';
}

function labelStatusInventaris(status) {
  return { aman: 'Aman', menipis: 'Menipis', habis: 'Habis' }[status];
}

function badgeInventaris(item) {
  const status = statusInventaris(item);
  return '<span class="inv-badge inv-' + status + '"><span aria-hidden="true"></span>' + labelStatusInventaris(status) + '</span>';
}

function shellStok() {
  const st = uiState.stok;
  const kategori = opsiSelect(KATEGORI_BARANG.map(function (k) { return { nilai: k, label: k }; }), st.kategori, 'Semua kategori');
  const status = opsiSelect([{nilai:'aman',label:'Aman'},{nilai:'menipis',label:'Menipis'},{nilai:'habis',label:'Habis'},{nilai:'minimum',label:'Di batas minimum (dashboard)'}], st.status, 'Semua status');
  const urut = opsiSelect([{nilai:'kode',label:'Kode barang'},{nilai:'nama',label:'Nama A–Z'},{nilai:'prioritas',label:'Prioritas stok'}], st.urut);
  return '<section class="inv-summary" aria-label="Ringkasan seluruh inventaris">' +
    [['','Jenis barang',''],['aman','Aman',''],['menipis','Menipis','alert'],['habis','Habis','alert']].map(function (r) {
      return '<button type="button" class="inv-metric inv-metric-' + (r[0] || 'semua') + '" data-aksi="stok-status" data-status="'
        + r[0] + '" aria-pressed="false"><span class="inv-metric-top">' + uiIcon(r[2]) + '<span>' + r[1] + '</span></span><strong data-inv-count="'
        + (r[0] || 'semua') + '">0</strong><span class="inv-metric-unit">jenis barang</span></button>';
    }).join('') + '</section>' +
    '<section class="inv-controls" aria-label="Pencarian dan filter inventaris">' +
    '<div class="inv-controls-top"><div class="inv-search">' + uiIcon('search') + '<input type="search" class="input" aria-label="Cari kode, nama atau seri barang" placeholder="Cari kode, nama atau seri…" data-filter="stok-cari" value="' + escapeHtml(st.cari) + '"></div>' +
    '<button type="button" class="tombol tombol-utama inv-add" data-aksi="barang-baru">' + uiIcon('plus') + 'Tambah Barang</button></div>' +
    '<div class="inv-filters"><label class="inv-filter"><span>Kategori</span><select class="input" data-filter="stok-kategori">' + kategori + '</select></label>' +
    '<label class="inv-filter"><span>Status stok</span><select class="input" data-filter="stok-status">' + status + '</select></label>' +
    '<label class="inv-filter"><span>Urutkan</span><select class="input" data-filter="stok-urut">' + urut + '</select></label>' +
    '<button type="button" class="tombol inv-reset" data-aksi="stok-reset">Reset filter</button></div></section>' +
    '<div id="isi-stok"></div>';
}

function kartuInventaris(item) {
  const status = statusInventaris(item);
  const unit = escapeHtml(item.satuan || '');
  return '<article class="inv-card inv-card-' + status + '"><div class="inv-card-top"><div class="inv-identity"><span class="inv-code">' + escapeHtml(item.kode)
    + '</span><h3>' + escapeHtml(namaLengkap(item)) + '</h3><p>' + escapeHtml(item.kategori) + '</p></div>'
    + badgeInventaris(item) + '</div>' +
    '<div class="inv-quantities"><div><span>Stok tersedia</span><strong class="inv-stock-' + status + '">'
      + formatAngka(item.stok || 0) + ' <small>' + unit + '</small></strong></div><div><span>Stok minimum</span><strong>'
      + formatAngka(item.minStok || 0) + ' <small>' + unit + '</small></strong></div></div>' +
    '<div class="inv-card-actions">' + htmlTombol('Detail', 'detail-barang', {id:item.id}, 'inv-detail') + htmlTombol('Atur Barang', 'atur-barang', {id:item.id}, 'inv-manage') + '</div></article>';
}

function isiStok() {
  const st = uiState.stok;
  const kata = st.cari.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const semua = masterUrut();
  const jumlah = {semua: semua.length, aman:0, menipis:0, habis:0};
  semua.forEach(function(item) { jumlah[statusInventaris(item)]++; });
  document.querySelectorAll('[data-inv-count]').forEach(function(el) { el.textContent = jumlah[el.dataset.invCount]; });
  document.querySelectorAll('[data-aksi="stok-status"]').forEach(function(el) { el.setAttribute('aria-pressed', String(el.dataset.status === st.status)); });
  const daftar = semua.filter(function (item) {
    if (st.kategori && item.kategori !== st.kategori) return false;
    if (st.status === 'minimum') {
      if (!(Number(item.minStok || 0) > 0 && Number(item.stok || 0) <= Number(item.minStok))) return false;
    } else if (st.status && statusInventaris(item) !== st.status) return false;
    const teks = [item.kode,item.nama,item.seri,item.kategori].join(' ').toLowerCase();
    return kata.every(function(k) { return teks.includes(k); });
  });
  if (st.urut === 'nama') daftar.sort(function(a,b) {return namaLengkap(a).localeCompare(namaLengkap(b),'id');});
  if (st.urut === 'prioritas') {
    const rank = {habis:0,menipis:1,aman:2};
    daftar.sort(function(a,b) {return rank[statusInventaris(a)] - rank[statusInventaris(b)] || a.kode.localeCompare(b.kode);});
  }
  const kolom = [{label:'Barang'},{label:'Kategori'},{label:'Status'},{label:'Stok',kelas:'angka'},{label:'Minimum',kelas:'angka'},{label:'Aksi',kelas:'aksi'}];
  const baris = daftar.map(function(item) {
    return ['<strong>' + escapeHtml(namaLengkap(item)) + '</strong><div class="sub">' + escapeHtml(item.kode)
        + '</div>',escapeHtml(item.kategori),badgeInventaris(item),'<strong class="inv-stock-' + statusInventaris(item)
        + '">' + formatAngka(item.stok || 0) + ' ' + escapeHtml(item.satuan) + '</strong>',formatAngka(item.minStok
          || 0) + ' ' + escapeHtml(item.satuan),'<div class="aksi-grup">' + htmlTombol('Detail','detail-barang',
          {id:item.id},'tombol-kecil') + htmlTombol('Atur','atur-barang',{id:item.id},'tombol-kecil tombol-utama')
        + '</div>'];
  });
  const header = '<div class="inv-list-heading"><h2>Daftar barang</h2><span role="status">' + daftar.length + ' dari ' + semua.length + ' barang</span></div>';
  const kosong = '<div class="inv-empty">' + uiIcon('search') + '<h3>' + (semua.length ? 'Barang tidak ditemukan' : 'Belum ada barang')
    + '</h3><p>' + (semua.length ? 'Coba kata kunci atau filter yang berbeda.' : 'Tambahkan barang pertama ke inventaris.')
    + '</p>' + (semua.length ? htmlTombol('Reset filter','stok-reset',null,'') : htmlTombol('Tambah Barang',
        'barang-baru',null,'tombol-utama')) + '</div>';
  isiElemen('isi-stok', header + (daftar.length ? '<div class="inv-mobile-list">' + daftar.map(kartuInventaris).join('') + '</div><div class="inv-desktop-list">' + tabelHtml(kolom,baris,'') + '</div>' : kosong));
}

function bukaDetailBarang(id) {
  const item = cariRecord('masterItems',id);
  if (!item) return;
  const unit = escapeHtml(item.satuan || '');
  const html = '<div class="inv-detail-panel"><div class="inv-detail-heading"><div><span class="inv-code">' + escapeHtml(item.kode) + '</span><h3>' + escapeHtml(namaLengkap(item)) + '</h3></div>' + badgeInventaris(item) + '</div>' +
    '<div class="inv-quantities"><div><span>Stok tersedia</span><strong>' + formatAngka(item.stok || 0) + ' <small>' + unit + '</small></strong></div><div><span>Stok minimum</span><strong>' + formatAngka(item.minStok || 0) + ' <small>' + unit + '</small></strong></div></div>' +
    '<dl class="inv-detail-fields"><dt>Kategori</dt><dd>' + escapeHtml(item.kategori) + '</dd><dt>Seri</dt><dd>' + escapeHtml(item.seri || '–') + '</dd><dt>Satuan</dt><dd>' + unit + '</dd></dl>' +
    '<div class="modal-kaki">' + htmlTombol('Tutup','tutup-modal',null,'') + htmlTombol('Atur Barang','atur-barang',{id:item.id},'tombol-utama') + '</div></div>';
  bukaModal('Detail Barang',html,{jenis:'detail-barang'},'kecil');
}

function bukaModalBarang(id) {
  const item = cariRecord('masterItems', id);
  if (!item) return;
  const langkah = item.satuan === 'Kg' ? '0.001' : '1';
  const html = '<form data-form="barang" data-id="' + escapeHtml(id) + '">' +
    '<p class="info-baris"><strong>' + escapeHtml(item.kode) + '</strong> ' + escapeHtml(namaLengkap(item)) + '</p>' +
    '<div class="baris-form">' +
      fieldHtml('Nama barang', '<input class="input" name="nama" required maxlength="120" value="' + escapeHtml(item.nama) + '">') +
      fieldHtml('Seri', '<input class="input" name="seri" maxlength="60" placeholder="Opsional" value="' + escapeHtml(item.seri || '') + '">') +
    '</div>' +
    '<p>Stok saat ini: <strong>' + formatAngka(item.stok || 0) + ' ' + escapeHtml(item.satuan) + '</strong></p>' +
    '<div class="baris-form">' +
      fieldHtml('Perubahan stok', '<select class="input" name="mode">' +
        opsiSelect([{ nilai: 'tambah', label: 'Tambah stok (masuk)' }, { nilai: 'kurangi', label: 'Kurangi stok (keluar)' }, { nilai: 'set', label: 'Set jumlah stok' }], 'tambah') +
        '</select>') +
      fieldHtml('Jumlah (' + item.satuan + ')', '<input class="input" type="number" name="jumlah" min="0" step="' + langkah + '" placeholder="Kosongkan bila tidak diubah">') +
    '</div>' +
    '<div class="baris-form">' +
      fieldHtml('Stok minimum', '<input class="input" type="number" name="minStok" min="0" step="' + langkah + '" value="' + escapeHtml(item.minStok || 0) + '">') +
    '</div>' +
    '<div class="baris-hapus">' + htmlTombol('Hapus Barang', 'hapus-barang', { id: id }, 'tombol-bahaya') + '</div>' +
    kakiFormHtml('Simpan') +
    '</form>';
  bukaModal('Atur Barang', html, { jenis: 'barang' }, 'kecil');
}

function bukaModalBarangBaru() {
  const html = '<form data-form="barang-baru">' +
    '<div class="baris-form">' +
      fieldHtml('Kode', '<input class="input" name="kode" required maxlength="30" value="' + escapeHtml(kodeBarangBerikutnya()) + '">') +
      fieldHtml('Kategori', '<select class="input" name="kategori">' + opsiSelect(KATEGORI_BARANG.map(function (k) { return { nilai: k, label: k }; }), KATEGORI_BARANG[0]) + '</select>') +
    '</div>' +
    '<div class="baris-form">' +
      fieldHtml('Nama barang', '<input class="input" name="nama" required maxlength="120" placeholder="Contoh: Tinta TIJ Cartridge">') +
      fieldHtml('Seri', '<input class="input" name="seri" maxlength="60" placeholder="Opsional, contoh: X-02">') +
    '</div>' +
    '<div class="baris-form">' +
      fieldHtml('Satuan', '<select class="input" name="satuan">' + opsiSelect(SATUAN_BARANG.map(function (u) { return { nilai: u, label: u }; }), 'Pcs') + '</select>') +
      fieldHtml('Stok awal', '<input class="input" type="number" name="stok" min="0" step="any" value="0">') +
      fieldHtml('Stok minimum', '<input class="input" type="number" name="minStok" min="0" step="any" value="0">') +
    '</div>' +
    kakiFormHtml('Tambah') +
    '</form>';
  bukaModal('Tambah Barang', html, { jenis: 'barang-baru' }, 'kecil');
}

async function simpanFormBarangBaru(form) {
  const f = form.elements;
  const kode = f.kode.value.trim().toUpperCase();
  const nama = f.nama.value.trim();
  const seri = f.seri.value.trim();
  const satuan = f.satuan.value;
  const stok = Number(f.stok.value || 0);
  const minStok = Number(f.minStok.value || 0);
  if (!kode || !nama) return laporkanGagal('Kode dan nama barang wajib diisi');
  if (/[\s.$#\[\]\/]/.test(kode)) return laporkanGagal('Kode tidak boleh mengandung spasi atau karakter . $ # [ ] /');
  if (cariRecord('masterItems', kode)) return laporkanGagal('Kode ' + kode + ' sudah dipakai barang lain');
  if (!isFinite(stok) || stok < 0) return laporkanGagal('Stok awal tidak valid');
  if (!isFinite(minStok) || minStok < 0) return laporkanGagal('Stok minimum tidak valid');
  if (satuan !== 'Kg' && (!Number.isInteger(stok) || !Number.isInteger(minStok))) {
    return laporkanGagal('Stok untuk satuan ' + satuan + ' harus bilangan bulat');
  }
  await simpanRecord('masterItems', {
    id: kode,
    kode: kode,
    nama: nama,
    seri: seri,
    kategori: f.kategori.value,
    satuan: satuan,
    stok: bulatkan3(stok),
    minStok: bulatkan3(minStok)
  });
  tutupModal();
  tampilkanToast('Barang ' + kode + ' ditambahkan', 'ok');
  segarkanTab();
}

async function simpanFormBarang(form) {
  const id = form.dataset.id;
  const item = cariRecord('masterItems', id);
  if (!item) return;
  const f = form.elements;
  const jumlahTeks = f.jumlah.value.trim();

  if (jumlahTeks !== '') {
    const jumlah = Number(jumlahTeks);
    if (!isFinite(jumlah) || jumlah < 0) return laporkanGagal('Jumlah tidak valid');
    if (item.satuan !== 'Kg' && !Number.isInteger(jumlah)) return laporkanGagal('Jumlah untuk satuan ' + item.satuan + ' harus bilangan bulat');
    if (f.mode.value !== 'set' && jumlah === 0) return laporkanGagal('Jumlah harus lebih dari 0');
    let hasil;
    if (f.mode.value === 'set') hasil = await setStokAwalItem(id, jumlah);
    else hasil = await ubahStokManual(id, f.mode.value === 'tambah' ? jumlah : -jumlah);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
  }

  const minStok = Number(f.minStok.value || 0);
  const nama = f.nama.value.trim();
  const seri = f.seri.value.trim();
  if (!nama) return laporkanGagal('Nama barang wajib diisi');
  if (!isFinite(minStok) || minStok < 0) return laporkanGagal('Stok minimum tidak valid');

  await refData('masterItems/' + id).update({ nama: nama, seri: seri, minStok: minStok });
  const terbaru = cariRecord('masterItems', id);
  if (terbaru) {
    terbaru.nama = nama;
    terbaru.seri = seri;
    terbaru.minStok = minStok;
  }
  tutupModal();
  tampilkanToast('Data barang diperbarui', 'ok');
  segarkanTab();
}

function shellProduksi() {
  const produk = getDaftarProdukRepacking().map(function (p) {
    return { nilai: p.produk.id, label: namaLengkap(p.produk) };
  });
  const terpilih = produk.some(p => p.nilai === uiState.produksiProdukId) ? uiState.produksiProdukId : (produk.length ? produk[0].nilai : '');
  const riwayat = uiState.produksiRiwayat;
  return '<div id="prod-summary" class="prod-summary"></div>' +
    '<form data-form="produksi" class="prod-form">' +
    '<section class="kartu panel prod-plan"><div class="prod-section-head"><span class="prod-step">01</span><div><h2>Rencana repacking</h2><p>Pilih produk lalu isi jumlah drigen (cairan) atau jumlah unit (perakitan).</p></div></div>' +
    fieldHtml('Produk jadi', '<select class="input" name="produk" required>' + opsiSelect(produk, terpilih, 'Pilih produk...') + '</select>') +
    '<div class="prod-capacity" id="prod-capacity" aria-live="polite"></div>' +
    '<div class="prod-qty-row"><label class="field"><span class="field-label" id="prod-qty-label">Jumlah drigen</span>' +
    '<input class="input" type="number" name="qty" min="1" step="1" placeholder="0" required inputmode="numeric"></label>' +
    '<button type="button" class="tombol prod-max" data-aksi="produksi-maks">Gunakan maks.</button></div>' +
    '<div class="prod-fields">' + fieldHtml('Tanggal', '<input class="input" type="date" name="tanggal" value="' + tanggalHariIni() + '">') +
    fieldHtml('PIC / operator', '<input class="input" type="text" name="pic" placeholder="Nama operator">') + '</div></section>' +
    '<section class="kartu panel prod-bom"><div class="prod-section-head"><span class="prod-step">02</span><div><h2>Kebutuhan bahan (BOM)</h2><p>Periksa ketersediaan sebelum menyimpan.</p></div></div><div id="preview-produksi" aria-live="polite"></div></section>' +
    '<div class="prod-submit"><div><strong>Konfirmasi produksi</strong><small>Stok bahan berkurang dan stok barang jadi bertambah saat disimpan.</small></div><button type="submit" class="tombol tombol-utama">Simpan Produksi</button></div></form>' +
    '<section class="kartu panel prod-history"><div class="prod-section-head"><span class="prod-step">03</span><div><h2>Riwayat produksi</h2><p>Telusuri transaksi produksi yang sudah tersimpan.</p></div></div>' +
    '<div class="prod-history-controls"><label class="field"><span class="field-label">Cari riwayat</span><input type="search" class="input" data-filter="prod-cari" placeholder="Produk, PIC, tanggal…" value="' + escapeHtml(riwayat.cari) + '"></label>' +
    fieldHtml('Periode', '<select class="input" data-filter="prod-periode">' + opsiSelect([{nilai:'hari',label:'Hari ini'},{nilai:'bulan',label:'Bulan ini'}],riwayat.periode,'Semua tanggal') + '</select>') + '</div><div id="isi-riwayat-produksi"></div></section>';
}

function isiRingkasanProduksi() {
  const hari = dataApp.productionLogs.filter(l => l.tanggal === tanggalHariIni());
  const resep = getDaftarProdukRepacking();
  const metrics = [ ['Transaksi hari ini', hari.length, 'Transaksi'], ['Output hari ini', hari.reduce((n,l)=>n+Number(l.qtyProduksi||0),0), 'Unit produk'], ['Produk siap produksi', resep.filter(p=>hitungMaksProduksi(p.produk.id)>0).length, 'Dari '+resep.length+' resep'] ];
  isiElemen('prod-summary', metrics.map(m=>'<div class="prod-metric"><span>'+escapeHtml(m[0])+'</span><strong>'+formatAngka(m[1])+'</strong><small>'+escapeHtml(m[2])+'</small></div>').join(''));
}

function daftarBahanProduksi(resep, butuh) {
  if (resepPerakitan(resep)) {
    return butuh.komponen.map(function (k, i) {
      const per = resep.komponen[i] ? resep.komponen[i].qty : 0;
      return { id: k.itemId, jumlah: k.qty, per: per, label: 'Komponen', pembagi: 'unit' };
    });
  }
  const bahan = [
    { id: resep.bulkId, jumlah: butuh.bulkKg, per: BERAT_DRIGEN_KG, label: 'Bahan baku', pembagi: 'drigen' },
    { id: resep.botolId, jumlah: butuh.botol, per: resep.qtyBotol, label: 'Kemasan', pembagi: 'botol hasil' }
  ];
  if (resep.stickerId) {
    bahan.push({ id: resep.stickerId, jumlah: butuh.sticker, per: resep.qtySticker, label: 'Label / sticker', pembagi: 'botol hasil' });
  }
  return bahan;
}

function htmlKapasitasProduksi(resep, kapasitas) {
  const angka = Number.isFinite(kapasitas) ? formatAngka(kapasitas) : '-';
  if (resepPerakitan(resep)) {
    return '<div><span>Kapasitas dari stok saat ini</span><strong>' + angka + ' <small>unit</small></strong></div>';
  }
  return '<div><span>Kapasitas dari stok saat ini</span><strong>' + angka + ' <small>drigen</small></strong></div>' +
    '<div><span>Hasil per drigen ' + BERAT_DRIGEN_KG + ' Kg</span><strong>' + hitungHasilPerDrigen(resep) + ' <small>botol</small></strong></div>' +
    '<div><span>Sisa terbuang per drigen</span><strong>' + formatAngka(hitungSisaPerDrigen(resep)) + ' <small>Kg</small></strong></div>';
}

function htmlBahanProduksi(b, validasi) {
  const master = cariRecord('masterItems', b.id);
  const tersedia = master ? Number(master.stok || 0) : 0;
  const kurangGabungan = !!validasi && validasi.kekurangan.some(function (k) { return k.id === b.id; });
  const cukup = !!master && tersedia >= b.jumlah && !kurangGabungan;
  const satuan = master ? ' ' + escapeHtml(master.satuan) : '';
  const persen = b.jumlah > 0 ? Math.max(0, Math.min(100, tersedia / b.jumlah * 100)) : 100;
  return '<div class="prod-material"><div class="prod-material-top"><div><span>' + escapeHtml(b.label) + '</span><strong>' +
    escapeHtml(master ? namaLengkap(master) : b.id || 'Bahan tidak tersedia') + '</strong><small>' + formatAngka(b.per) +
    satuan + ' / ' + escapeHtml(b.pembagi) + '</small></div><span class="inv-badge ' + (cukup ? 'inv-aman' : 'inv-habis') +
    '"><span></span>' + (cukup ? 'Cukup' : 'Kurang') + '</span></div><div class="prod-material-numbers"><div><span>Dibutuhkan</span><strong>' +
    formatAngka(b.jumlah) + satuan + '</strong></div><div><span>Tersedia</span><strong>' + formatAngka(tersedia) +
    satuan + '</strong></div></div><div class="prod-progress" role="progressbar" aria-label="Kecukupan bahan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    Math.round(persen) + '"><span class="' + (cukup ? '' : 'prod-short') + '" style="width:' + persen + '%"></span></div></div>';
}

function htmlHasilProduksi(resep, produk, qty, validasi, butuh) {
  if (!validasi.valid) {
    return '<div class="prod-result prod-blocked"><strong>Bahan belum mencukupi</strong><p>' + escapeHtml(validasi.pesan) + '</p></div>';
  }
  const stokSesudah = formatAngka(Number(produk ? produk.stok || 0 : 0) + butuh.hasil);
  const rincian = resepPerakitan(resep)
    ? 'Hasil perakitan ' + formatAngka(butuh.hasil) + ' unit.'
    : 'Hasil ' + formatAngka(butuh.hasil) + ' botol, sisa ' + formatAngka(butuh.sisaKg) + ' Kg dianggap terbuang.';
  return '<div class="prod-result prod-ready"><strong>Bahan mencukupi</strong><p>' + rincian +
    ' Estimasi stok barang jadi: ' + stokSesudah + ' unit setelah produksi.</p></div>';
}

function isiPreviewProduksi() {
  const form = document.querySelector('form[data-form="produksi"]');
  if (!form) return;
  const produkId = form.elements.produk.value;
  uiState.produksiProdukId = produkId;
  const resep = getResepByProduk(produkId);
  const maxButton = form.querySelector('.prod-max');
  if (!resep) {
    maxButton.disabled = true;
    isiElemen('prod-qty-label', 'Jumlah drigen');
    isiElemen('prod-capacity', '<p>Belum ada produk / resep yang dipilih.</p>');
    isiElemen('preview-produksi', '<div class="kosong">Pilih produk yang akan diproduksi.</div>');
    return;
  }
  const perakitan = resepPerakitan(resep);
  const satuanQty = perakitan ? 'unit' : 'drigen';
  isiElemen('prod-qty-label', perakitan ? 'Jumlah unit dirakit' : 'Jumlah drigen');
  const kapasitas = hitungMaksProduksi(produkId);
  maxButton.disabled = !Number.isFinite(kapasitas) || kapasitas < 1;
  isiElemen('prod-capacity', htmlKapasitasProduksi(resep, kapasitas));
  const qty = Number(form.elements.qty.value);
  const qtyValid = Number.isInteger(qty) && qty > 0;
  const butuh = hitungKebutuhanProduksi(resep, qtyValid ? qty : 1);
  const validasi = qtyValid ? validasiProduksi(produkId, qty) : null;
  let html = '<div class="prod-bom-label"><strong>' +
    (qtyValid ? 'Kebutuhan untuk ' + formatAngka(qty) + ' ' + satuanQty : 'Komposisi per 1 ' + satuanQty) +
    '</strong><span>' + escapeHtml(resep.id || 'BOM') + '</span></div>';
  html += daftarBahanProduksi(resep, butuh).map(function (b) { return htmlBahanProduksi(b, validasi); }).join('');
  if (qtyValid) {
    html += htmlHasilProduksi(resep, cariRecord('masterItems', produkId), qty, validasi, butuh);
  } else {
    html += '<div class="prod-result"><p>Masukkan ' + (perakitan ? 'jumlah unit' : 'jumlah drigen') + ' bulat positif untuk melihat kebutuhan total.</p></div>';
  }
  isiElemen('preview-produksi', html);
}

function ringkasLogProduksi(log) {
  const drigen = Number(log.qtyDrigen || 0);
  const unit = Number(log.qtyUnit || 0);
  let masukan = '-';
  if (drigen > 0) masukan = formatAngka(drigen) + ' drigen';
  else if (unit > 0) masukan = formatAngka(unit) + ' unit';
  const sisa = drigen > 0 ? formatAngka(log.sisaKg || 0) + ' Kg' : '-';
  return { masukan: masukan, hasil: formatAngka(log.qtyProduksi || 0), sisa: sisa };
}

function isiRiwayatProduksi() {
  const filter = uiState.produksiRiwayat;
  const hari = tanggalHariIni();
  const query = filter.cari.trim().toLowerCase();
  const semua = getRiwayatProduksi().filter(function (l) {
    const t = String(l.tanggal || '');
    if (filter.periode === 'hari' && t !== hari) return false;
    if (filter.periode === 'bulan' && t.slice(0, 7) !== hari.slice(0, 7)) return false;
    return !query || [namaItem(l.produkJadiId), l.produkJadiId, l.pic, t, formatTanggalIndonesia(t)].join(' ').toLowerCase().includes(query);
  });
  const logs = semua.slice(0, 50);
  const rows = logs.map(function (l) {
    const r = ringkasLogProduksi(l);
    return [formatTanggalIndonesia(l.tanggal), escapeHtml(namaItem(l.produkJadiId)), escapeHtml(r.masukan), escapeHtml(r.hasil), escapeHtml(r.sisa), escapeHtml(l.pic || '-')];
  });
  const cards = logs.map(function (l) {
    const r = ringkasLogProduksi(l);
    return '<article class="prod-log"><div><span>' + formatTanggalIndonesia(l.tanggal) + '</span><strong>' +
      escapeHtml(namaItem(l.produkJadiId)) + '</strong><small>PIC: ' + escapeHtml(l.pic || '-') + '</small></div><div><strong>' +
      escapeHtml(r.hasil) + ' unit</strong><small>' + escapeHtml(r.masukan) + (r.sisa !== '-' ? ', sisa ' + escapeHtml(r.sisa) : '') + '</small></div></article>';
  }).join('');
  const tabel = logs.length
    ? '<div class="prod-history-desktop">' + tabelHtml([
      { label: 'Tanggal' },
      { label: 'Produk' },
      { label: 'Masukan', kelas: 'angka' },
      { label: 'Hasil', kelas: 'angka' },
      { label: 'Sisa terbuang', kelas: 'angka' },
      { label: 'PIC' }
    ], rows, '') + '</div><div class="prod-history-mobile">' + cards + '</div>'
    : '<div class="kosong">Tidak ada transaksi sesuai filter.</div>';
  isiElemen('isi-riwayat-produksi', '<p class="prod-count">Menampilkan ' + logs.length + ' dari ' + semua.length +
    ' transaksi (maks. 50 terbaru)</p>' + tabel);
}

function isiProduksi() {
  isiRingkasanProduksi();
  isiPreviewProduksi();
  isiRiwayatProduksi();
}

async function simpanFormProduksi(form) {
  const f = form.elements;
  const produkId = f.produk.value;
  const resep = getResepByProduk(produkId);
  if (!resep) { await tampilkanDialog('Produksi tidak disimpan', 'Pilih produk yang akan diproduksi'); return; }
  const perakitan = resepPerakitan(resep);
  const qty = Number(f.qty.value);
  const input = { produkJadiId: produkId, tanggal: f.tanggal.value, pic: f.pic.value };
  if (perakitan) input.qtyUnit = qty;
  else input.qtyDrigen = qty;
  const validasi = validasiProduksi(produkId, qty);
  if (!validasi.valid) { await tampilkanDialog('Produksi tidak disimpan', validasi.pesan); return; }
  const butuh = hitungKebutuhanProduksi(resep, qty);
  const ringkas = perakitan
    ? formatAngka(qty) + ' unit dirakit'
    : formatAngka(qty) + ' drigen menjadi ' + formatAngka(butuh.hasil) + ' botol (sisa ' + formatAngka(butuh.sisaKg) + ' Kg terbuang)';
  const lanjut = await konfirmasi('Konfirmasi produksi', namaItem(produkId) + ': ' + ringkas + '. Simpan transaksi dan perbarui stok bahan serta barang jadi?', 'Simpan');
  if (!lanjut) return;
  const hasil = await prosesProduksi(input);
  if (!hasil.ok) { await tampilkanDialog('Produksi tidak disimpan', hasil.pesan); return; }
  f.qty.value = '';
  tampilkanToast('Produksi tersimpan', 'ok');
  isiProduksi();
}

function docSummary(jenis, records, state) {
  const statuses = jenis === 'sph' ? STATUS_SPH : STATUS_SJ;
  return '<div class="doc-metrics" aria-label="Filter status dokumen">' + [['', 'Semua'], ...statuses.map(x=>[x,x])].map(function(pair) {
    const count = pair[0] ? records.filter(x=>x.status===pair[0]).length : records.length;
    return '<button type="button" class="doc-metric'+(state.status===pair[0]?' selected':'')+'" aria-pressed="'+(state.status===pair[0])+'" data-aksi="doc-status" data-jenis="'+jenis+'" data-status="'+escapeHtml(pair[0])+'"><span>'+escapeHtml(pair[1])+'</span><strong>'+count+'</strong></button>';
  }).join('')+'</div>';
}
function docCard(jenis, row) {
  const sph = jenis === 'sph';
  return '<article class="doc-card"><div class="doc-card-head"><div class="doc-card-id">'
    +'<span>'+row[0]+'</span></div><div class="doc-status">'+row[5]+'</div></div><div class="doc-client">'
    +row[2]+'</div><div class="doc-card-meta"><div><small>Tanggal</small><strong>'+row[1]+'</strong></div><div><small>'
    +(sph?'Berlaku sampai':'Pengirim')+'</small><strong>'+row[4]+'</strong></div></div><div class="doc-card-value"><small>'
    +(sph?'Grand total':'Referensi penawaran')+'</small><strong>'+row[3]+'</strong></div>'+row[6]+'</article>';
}
function docList(jenis, kolom, baris, all, state) {
  return '<p class="doc-count" aria-live="polite">Menampilkan '+baris.length+' dari '+all.length+' dokumen</p>'
    + (baris.length ? '<div class="doc-desktop">'+tabelHtml(kolom,baris,'')+'</div><div class="doc-mobile">'
      +baris.map(row=>docCard(jenis,row)).join('')+'</div>' : '<div class="kosong doc-empty">'+(all.length
        ?'Tidak ada dokumen sesuai pencarian atau filter.':'Belum ada dokumen. Gunakan tombol buat untuk memulai.')
      +'</div>');
}

function badgeInvoice(inv) {
  if (inv.status === 'Draft') return badgeStatus('Draft');
  if (inv.statusPembayaran === 'Lunas') return '<span class="badge badge-ok">Lunas</span>';
  if (isInvoiceJatuhTempo(inv)) return '<span class="badge badge-bahaya">Lewat jatuh tempo</span>';
  return '<span class="badge badge-peringatan">Belum Lunas</span>';
}

function aksiInvoiceHtml(inv) {
  const id = { id: inv.id };
  const kecil = 'tombol-kecil';
  const aksi = [htmlTombol('Detail', 'inv-detail', id, kecil)];
  if (inv.status === 'Draft') {
    aksi.push(htmlTombol('Ubah', 'inv-ubah', id, kecil));
    aksi.push(htmlTombol('Terbitkan', 'inv-terbit', id, kecil + ' tombol-utama'));
    aksi.push(htmlTombol('Hapus', 'inv-hapus', id, kecil + ' tombol-bahaya'));
  } else if (inv.status === 'Final') {
    aksi.push(htmlTombol('Cetak', 'inv-cetak', id, kecil));
    aksi.push(htmlTombol('Bagikan', 'bagikan', { jenis: 'inv', id: inv.id }, kecil));
    if (inv.statusPembayaran !== 'Lunas') aksi.push(htmlTombol('Tandai Lunas', 'inv-lunas', id, kecil + ' tombol-utama'));
  }
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function ringkasanInvoiceHtml(daftar) {
  const final = daftar.filter(i => i.status === 'Final');
  const belum = final.filter(i => i.statusPembayaran !== 'Lunas');
  const lunas = final.filter(i => i.statusPembayaran === 'Lunas');
  const lewat = belum.filter(i => isInvoiceJatuhTempo(i));
  const jumlah = arr => formatRupiah(arr.reduce((n, i) => n + (Number(i.grandTotal) || 0), 0));
  const kartu = (label, arr, nada) => kartuAngka(label + ' (' + arr.length + ')', jumlah(arr), nada);
  return '<div class="grid-kartu inv-metrics">' + kartu('Total tagihan', final) + kartu('Lunas', lunas) +
    kartu('Piutang', belum, belum.length ? 'peringatan' : '') + kartu('Lewat jatuh tempo', lewat, lewat.length ? 'bahaya' : '') + '</div>';
}

function shellInvoice() {
  const st = uiState.invoice;
  return '<div id="inv-ringkasan"></div><div class="toolbar doc-toolbar inv-toolbar">' +
    '<input type="search" class="input" aria-label="Cari Invoice" placeholder="Cari nomor, customer, atau referensi" data-filter="inv-cari" value="' + escapeHtml(st.cari) + '">' +
    '<select class="input" aria-label="Status Invoice" data-filter="inv-status">' + opsiSelect(STATUS_INV.map(s => ({ nilai:s, label:s })), st.status, 'Semua status') + '</select>' +
    '<select class="input" aria-label="Status pembayaran" data-filter="inv-pembayaran">' + opsiSelect(STATUS_PEMBAYARAN_INV.map(s => ({ nilai:s, label:s })), st.pembayaran, 'Semua pembayaran') + '</select>' +
    '<label class="cek"><input type="checkbox" data-filter="inv-jatuh-tempo"' + (st.jatuhTempo ? ' checked' : '') + '> Lewat jatuh tempo</label>' +
    htmlTombol('+ Buat Invoice', 'inv-baru', null, 'tombol-utama') + htmlTombol('Dari Surat Jalan', 'inv-pilih-sj') + htmlTombol('Reset', 'inv-reset') + '</div><div id="isi-invoice"></div>';
}

function isiInvoice() {
  const semua = getDaftarInvoice();
  const daftar = getDaftarInvoice(uiState.invoice);
  isiElemen('inv-ringkasan', ringkasanInvoiceHtml(semua));
  const kolom = [{label:'Nomor'}, {label:'Tanggal'}, {label:'Customer'}, {label:'Jatuh tempo'}, {label:'Total',kelas:'angka'}, {label:'Status'}, {label:'Aksi',kelas:'aksi'}];
  const baris = daftar.map(i => [escapeHtml(i.noInvoice || 'DRAFT'), formatTanggalIndonesia(i.tanggal), escapeHtml(i.klien), formatTanggalIndonesia(i.jatuhTempo), formatRupiah(i.grandTotal), badgeInvoice(i), aksiInvoiceHtml(i)]);
  const kartu = daftar.map(i => '<article class="doc-card inv-card"><div class="doc-card-head"><div class="doc-card-id">' + escapeHtml(i.noInvoice || 'DRAFT') + '</div>' + badgeInvoice(i) + '</div><div class="doc-client">' + escapeHtml(i.klien) + '</div><div class="doc-card-meta"><div><small>Tanggal</small><strong>' + formatTanggalIndonesia(i.tanggal) + '</strong></div><div><small>Jatuh tempo</small><strong>' + formatTanggalIndonesia(i.jatuhTempo) + '</strong></div></div><div class="doc-card-value"><small>Total tagihan</small><strong>' + formatRupiah(i.grandTotal) + '</strong></div>' + aksiInvoiceHtml(i) + '</article>').join('');
  isiElemen('isi-invoice', '<p class="doc-count" aria-live="polite">Menampilkan ' + daftar.length + ' dari ' + semua.length + ' Invoice</p>' + (daftar.length ? '<div class="doc-desktop">' + tabelHtml(kolom,baris,'') + '</div><div class="doc-mobile">' + kartu + '</div>' : '<div class="kosong">' + (semua.length ? 'Tidak ada Invoice sesuai filter.' : 'Belum ada Invoice.') + '</div>'));
}

function bukaPilihSuratJalanInvoice() {
  const daftar = getSuratJalanSiapInvoice();
  const html = daftar.length ? '<form data-form="inv-pilih-sj">' + fieldHtml('Surat Jalan Final', '<select class="input" name="suratJalanId" required>' + opsiSelect(daftar.map(s => ({nilai:s.id,label:s.noSj + ' - ' + s.klien})), '', 'Pilih Surat Jalan...') + '</select>') + '<p class="info">Barang dan jumlah mengikuti Surat Jalan. Harga dapat dilengkapi sebelum Invoice disimpan.</p>' + kakiFormHtml('Lanjut') + '</form>' : '<div class="kosong">Tidak ada Surat Jalan Final yang belum memiliki Invoice.</div>' + '<div class="modal-kaki">' + htmlTombol('Tutup','tutup-modal') + '</div>';
  bukaModal('Buat Invoice dari Surat Jalan', html, {jenis:'inv-pilih-sj'});
}

function fieldCustomerInvoice(inv) {
  const customer = inv.customerId ? cariRecord('customers', inv.customerId) : null;
  const manual = !customer && !!inv.klien;
  const opsi = opsiCustomer(customer ? customer.id : '');
  opsi.push({nilai:KLIEN_MANUAL,label:'Tulis nama manual (di luar master)'});
  return fieldHtml('Customer', '<select class="input" name="customerId" required data-pilih-customer>' + opsiSelect(opsi, customer ? customer.id : manual ? KLIEN_MANUAL : '', 'Pilih customer...') + '</select>') + '<div data-klien-manual style="' + (manual ? '' : 'display:none') + '">' + fieldHtml('Nama klien', '<input class="input" name="klien" maxlength="120" value="' + escapeHtml(manual ? inv.klien : '') + '">') + '</div>';
}

function barisInvoiceBaru() { return {itemId:'',qty:1,harga:''}; }

function htmlBarisInvoice(item, idx, terkait) {
  const barang = terkait ? '<div class="output">' + escapeHtml(item.nama || item.itemId) + ' (' + escapeHtml(item.satuan || '-') + ')</div>' : '<select class="input" data-inv-field="itemId" required>' + opsiBarang(item.itemId) + '</select>';
  return '<div class="baris-item doc-item inv-item" data-inv-baris="' + idx + '"><div class="doc-item-head"><strong>Barang ' + (idx + 1) + '</strong>' + (terkait ? '' : htmlTombol('Hapus','inv-hapus-baris',{idx:idx},'tombol-kecil tombol-bahaya')) + '</div>' + fieldHtml('Barang', barang, 'doc-item-wide') + fieldHtml('Jumlah', '<input class="input" type="number" data-inv-field="qty" min="1" step="1" required value="' + escapeHtml(item.qty) + '"' + (terkait ? ' readonly' : '') + '>') + fieldHtml('Harga satuan (Rp)', '<input class="input" type="number" data-inv-field="harga" min="0" step="1" required value="' + escapeHtml(item.harga == null ? '' : item.harga) + '">') + '<div class="doc-item-total"><span>Total baris</span><strong data-inv-jumlah>-</strong></div></div>';
}

function renderBarisInvoice() {
  if (!modalState || modalState.jenis !== 'inv') return;
  isiElemen('editor-invoice', modalState.invItems.map((i, idx) => htmlBarisInvoice(i, idx, !!modalState.suratJalanId)).join(''));
  perbaruiTotalInvoice();
}

function perbaruiTotalInvoice() {
  if (!modalState || modalState.jenis !== 'inv') return;
  const form = document.querySelector('form[data-form="inv"]');
  if (!form) return;
  let lengkap = true;
  const items = modalState.invItems.map(function(i, idx) {
    const qty = Number(i.qty), harga = Number(i.harga);
    const valid = !!i.itemId && Number.isSafeInteger(qty) && qty > 0 && i.harga != null && String(i.harga).trim() !== '' && Number.isSafeInteger(harga) && harga >= 0 && Number.isSafeInteger(qty * harga);
    const node = form.querySelector('[data-inv-baris="' + idx + '"] [data-inv-jumlah]');
    if (node) node.textContent = valid ? formatRupiah(qty * harga) : '-';
    if (!valid) lengkap = false;
    return {qty:valid ? qty : 0, harga:valid ? harga : 0};
  });
  const ppn = form.elements.kenaPpn.checked;
  const total = hitungTotalInvoice(items, ppn);
  isiElemen('total-invoice', lengkap && Number.isSafeInteger(total.grandTotal) ? htmlTotalPenawaran(total, ppn) : '<p class="info">Lengkapi barang, jumlah dan harga yang valid untuk menghitung total.</p>');
}

function bukaFormInvoice(opsi) {
  const o = opsi || {};
  let inv = o.id ? cariRecord('invoices', o.id) : null;
  if (o.id && (!inv || inv.status !== 'Draft')) return laporkanGagal('Invoice Draft tidak ditemukan');
  if (!inv && o.suratJalanId) {
    const hasil = buatDraftInvoiceDariSuratJalan(o.suratJalanId);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    inv = hasil.data;
  }
  if (!inv) {
    const c = o.customerId ? cariRecord('customers',o.customerId) : null;
    inv = {tanggal:tanggalHariIni(),jatuhTempo:'',kenaPpn:true,customerId:c ? c.id : '',klien:c ? c.nama : '',alamat:c ? c.alamat : '',pic:c ? c.pic : '',items:[barisInvoiceBaru()]};
  }
  const terkait = !!inv.suratJalanId;
  const input = (label,nama,tipe,atribut) => fieldHtml(label, '<input class="input" type="' + tipe + '" name="' + nama + '" value="' + escapeHtml(inv[nama] || '') + '" ' + (atribut || '') + '>');
  const html = '<form data-form="inv" class="doc-form inv-form"><p class="doc-form-intro">Invoice tidak mengurangi stok. Nomor resmi diberikan saat diterbitkan.</p><h3 class="doc-form-section">1 · Informasi tagihan</h3>' + (terkait ? '<div class="detail-grid">' + itemDetail('Ref. Surat Jalan',escapeHtml(inv.refSj)) + itemDetail('Ref. Penawaran',escapeHtml(inv.refSph || '-')) + itemDetail('Customer',escapeHtml(inv.klien)) + '</div>' : fieldCustomerInvoice(inv)) + '<div class="baris-form">' + input('Tanggal Invoice','tanggal','date','required') + input('Jatuh tempo','jatuhTempo','date','required') + '</div>' + input('PIC klien','pic','text') + fieldHtml('Alamat klien','<textarea class="input" name="alamat" rows="2"' + (terkait ? ' readonly' : '') + '>' + escapeHtml(inv.alamat || '') + '</textarea>') + fieldPenandatangan('Penandatangan',idPenandatanganAman(inv.penandatangan)) + '<h3 class="doc-form-section">2 · Barang dan harga</h3><div id="editor-invoice"></div>' + (terkait ? '' : htmlTombol('+ Tambah Barang','inv-tambah-baris')) + '<label class="cek"><input type="checkbox" name="kenaPpn"' + (inv.kenaPpn !== false ? ' checked' : '') + '> Kenakan PPN 11%</label><div id="total-invoice" class="total-panel"></div><h3 class="doc-form-section">3 · Informasi pembayaran</h3>' + input('Nama bank','bank','text') + input('Nomor rekening','nomorRekening','text','inputmode="numeric"') + input('Atas nama','atasNama','text') + fieldHtml('Catatan','<textarea class="input" name="catatan" rows="3">' + escapeHtml(inv.catatan || '') + '</textarea>') + kakiFormHtml('Simpan Draft') + '</form>';
  bukaModal(o.id ? 'Ubah Draft Invoice' : 'Buat Invoice', html, {jenis:'inv',id:o.id || '',suratJalanId:inv.suratJalanId || '',customerId:inv.customerId || '',klien:inv.klien || '',invItems:inv.items.map(i => Object.assign({},i))}, 'besar');
  renderBarisInvoice();
}

async function simpanFormInvoice(form) {
  const st = modalState;
  if (!st || st.jenis !== 'inv') return;
  const f = form.elements;
  const data = {id:st.id,suratJalanId:st.suratJalanId,customerId:st.suratJalanId ? st.customerId : f.customerId.value === KLIEN_MANUAL ? '' : f.customerId.value,klien:st.suratJalanId ? st.klien : ambilKlienForm(form),tanggal:f.tanggal.value,jatuhTempo:f.jatuhTempo.value,pic:f.pic.value,alamat:f.alamat.value,penandatangan:f.penandatangan.value,kenaPpn:f.kenaPpn.checked,bank:f.bank.value,nomorRekening:f.nomorRekening.value,atasNama:f.atasNama.value,catatan:f.catatan.value,items:st.invItems.map(i => ({itemId:i.itemId,qty:i.qty,harga:i.harga}))};
  const hasil = await simpanInvoice(data);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (modalState === st) tutupModal();
  tampilkanToast(hasil.pesan,'ok');
  bukaSubDokumen('invoice');
}

function bukaDetailInvoice(id) {
  const inv = cariRecord('invoices',id);
  if (!inv) return laporkanGagal('Invoice tidak ditemukan');
  const nilai = (label,v) => itemDetail(label,escapeHtml(v || '-'));
  const grid = '<div class="detail-grid">' + nilai('Nomor',inv.noInvoice || 'DRAFT') + itemDetail('Status',badgeInvoice(inv)) + nilai('Customer',inv.klien) + nilai('Tanggal',formatTanggalIndonesia(inv.tanggal)) + nilai('Jatuh tempo',formatTanggalIndonesia(inv.jatuhTempo)) + nilai('Tanggal bayar',inv.tanggalBayar ? formatTanggalIndonesia(inv.tanggalBayar) : '-') + nilai('Ref. Surat Jalan',inv.refSj) + nilai('Ref. Penawaran',inv.refSph) + nilai('Alamat',inv.alamat) + nilai('PIC',inv.pic) + nilai('Bank',inv.bank) + nilai('Rekening',inv.nomorRekening) + nilai('Atas nama',inv.atasNama) + nilai('Penandatangan',namaPenandatangan(inv.penandatangan)) + nilai('Catatan',inv.catatan) + '</div>';
  const tabel = tabelHtml([{label:'Barang'},{label:'Jumlah'},{label:'Harga',kelas:'angka'},{label:'Total',kelas:'angka'}],(inv.items || []).map(i => [escapeHtml(i.nama),escapeHtml(i.qty + ' ' + i.satuan),formatRupiah(i.harga),formatRupiah(i.total)]),'Tidak ada barang');
  bukaModal('Detail Invoice',grid + tabel + htmlTotalPenawaran(inv,inv.kenaPpn !== false) + aksiInvoiceHtml(inv),{jenis:'inv-detail',id:id},'besar');
}

async function aksiTerbitInvoice(id) {
  const inv = cariRecord('invoices',id);
  if (!inv || inv.status !== 'Draft') return laporkanGagal('Invoice Draft tidak ditemukan');
  if (!await konfirmasi('Terbitkan Invoice','Invoice untuk ' + inv.klien + ' sebesar ' + formatRupiah(inv.grandTotal) + ' akan menjadi Final dan tidak dapat diubah. Stok tidak berubah.','Terbitkan')) return;
  const hasil = await terbitkanInvoice(id);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan,'ok');
  segarkanTab();
  await bukaModalBagikan('inv',id);
}

function bukaFormLunasInvoice(id) {
  const inv = cariRecord('invoices',id);
  if (!inv || inv.status !== 'Final' || inv.statusPembayaran === 'Lunas') return laporkanGagal('Invoice belum lunas tidak ditemukan');
  const html = '<form data-form="inv-lunas"><p>' + escapeHtml(inv.noInvoice + ' - ' + inv.klien) + '</p><p>Total tagihan: <strong>' + formatRupiah(inv.grandTotal) + '</strong></p>' + fieldHtml('Tanggal pembayaran','<input class="input" type="date" name="tanggalBayar" required min="' + escapeHtml(inv.tanggal) + '" max="' + escapeHtml(tanggalHariIni()) + '" value="' + escapeHtml(tanggalHariIni()) + '">') + '<p class="info">Pastikan seluruh pembayaran sudah diterima. Status lunas belum dapat dibatalkan.</p>' + kakiFormHtml('Tandai Lunas') + '</form>';
  bukaModal('Konfirmasi Pembayaran',html,{jenis:'inv-lunas',id:id});
}

async function simpanFormLunasInvoice(form) {
  const st = modalState;
  if (!st || st.jenis !== 'inv-lunas') return;
  const hasil = await tandaiInvoiceLunas(st.id,form.elements.tanggalBayar.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan,'ok');
  segarkanTab();
  if (modalState === st) bukaDetailInvoice(st.id);
}

function shellPenawaran() {
  return '<div id="doc-summary-sph"></div><div class="toolbar doc-toolbar">' +
    '<input type="search" class="input" aria-label="Cari penawaran" placeholder="Cari nomor, klien, atau PIC" data-filter="sph-cari" value="' + escapeHtml(uiState.penawaran.cari) + '">' +
    '<select class="input" data-filter="sph-status">' +
      opsiSelect(STATUS_SPH.map(function (s) { return { nilai: s, label: s }; }), uiState.penawaran.status, 'Semua status') +
    '</select>' +
    htmlTombol('+ Buat Penawaran', 'sph-baru', null, 'tombol-utama') + htmlTombol('Reset', 'doc-reset', {jenis:'sph'}) +
    '</div><div id="isi-penawaran"></div>';
}

function isiPenawaran() {
  const kolom = [
    { label: 'Nomor' }, { label: 'Tanggal' }, { label: 'Klien' },
    { label: 'Grand Total', kelas: 'angka' }, { label: 'Berlaku s/d' },
    { label: 'Status' }, { label: 'Aksi', kelas: 'aksi' }
  ];
  const baris = getDaftarPenawaran(uiState.penawaran).map(function (q) {
    const aksi = [htmlTombol('Cetak', 'sph-cetak', { id: q.id }, 'tombol-kecil'), htmlTombol('Bagikan', 'bagikan', { jenis: 'sph', id: q.id }, 'tombol-kecil')];
    if (q.status !== 'Disetujui') aksi.push(htmlTombol('Ubah', 'sph-ubah', { id: q.id }, 'tombol-kecil'));
    aksi.push(htmlTombol('Status', 'sph-status', { id: q.id }, 'tombol-kecil'));
    if (q.status === 'Disetujui') aksi.push(htmlTombol('Buat SJ', 'sph-buat-sj', { id: q.id }, 'tombol-kecil tombol-utama'));
    if (q.status === 'Draft') aksi.push(htmlTombol('Hapus', 'sph-hapus', { id: q.id }, 'tombol-kecil tombol-bahaya'));
    return [
      escapeHtml(q.noSph),
      formatTanggalIndonesia(q.tanggal),
      escapeHtml(q.klien) + (q.pic ? '<div class="sub">' + escapeHtml(q.pic) + '</div>' : ''),
      formatRupiah(q.grandTotal),
      formatTanggalIndonesia(q.berlakuSampai),
      badgeStatus(q.status, isPenawaranKedaluwarsa(q)),
      '<div class="aksi-grup">' + aksi.join('') + '</div>'
    ];
  });
  isiElemen('doc-summary-sph',docSummary('sph',dataApp.quotations,uiState.penawaran));
  isiElemen('isi-penawaran',docList('sph',kolom,baris,dataApp.quotations,uiState.penawaran));
}

function shellSuratJalan() {
  return '<div id="doc-summary-sj"></div><div class="toolbar doc-toolbar">' +
    '<input type="search" class="input" aria-label="Cari surat jalan" placeholder="Cari nomor, penerima, atau pengirim" data-filter="sj-cari" value="' + escapeHtml(uiState.suratJalan.cari) + '">' +
    '<select class="input" data-filter="sj-status">' +
      opsiSelect(STATUS_SJ.map(function (s) { return { nilai: s, label: s }; }), uiState.suratJalan.status, 'Semua status') +
    '</select>' +
    htmlTombol('+ Buat Surat Jalan', 'sj-baru', null, 'tombol-utama') + htmlTombol('Reset', 'doc-reset', {jenis:'sj'}) +
    '</div><div id="isi-surat-jalan"></div>';
}

function isiSuratJalan() {
  const kolom = [
    { label: 'Nomor' }, { label: 'Tanggal' }, { label: 'Penerima' },
    { label: 'Ref. Penawaran' }, { label: 'Pengirim' }, { label: 'Status' }, { label: 'Aksi', kelas: 'aksi' }
  ];
  const baris = getDaftarSuratJalan(uiState.suratJalan).map(function (sj) {
    const aksi = [];
    if (sj.status === 'Draft') {
      aksi.push(htmlTombol('Terbitkan & Cetak', 'sj-terbit', { id: sj.id }, 'tombol-kecil tombol-utama'));
      aksi.push(htmlTombol('Ubah', 'sj-ubah', { id: sj.id }, 'tombol-kecil'));
      aksi.push(htmlTombol('Hapus', 'sj-hapus', { id: sj.id }, 'tombol-kecil tombol-bahaya'));
    } else {
      aksi.push(htmlTombol('Cetak Ulang', 'sj-cetak', { id: sj.id }, 'tombol-kecil'));
      aksi.push(htmlTombol('Bagikan', 'bagikan', { jenis: 'sj', id: sj.id }, 'tombol-kecil'));
      const inv = invoiceUntukSuratJalan(sj.id);
      aksi.push(inv ? htmlTombol('Lihat Invoice','inv-detail',{id:inv.id},'tombol-kecil') : htmlTombol('Buat Invoice','inv-dari-sj',{id:sj.id},'tombol-kecil tombol-utama'));
    }
    return [
      escapeHtml(sj.noSj || 'DRAFT'),
      formatTanggalIndonesia(sj.tanggal),
      escapeHtml(sj.klien),
      escapeHtml(sj.refSph || '-'),
      escapeHtml(sj.kurirTeknisi || '-'),
      badgeStatus(sj.status),
      '<div class="aksi-grup">' + aksi.join('') + '</div>'
    ];
  });
  isiElemen('doc-summary-sj',docSummary('sj',dataApp.deliveryOrders,uiState.suratJalan));
  isiElemen('isi-surat-jalan',docList('sj',kolom,baris,dataApp.deliveryOrders,uiState.suratJalan));
}

function lksFollowStatus(lap) {
  if (lap.status !== 'Final') return '';
  if (lap.tanggalTindakLanjut) {
    if (lap.tindakLanjutSelesai) return 'selesai';
    const hari = tanggalHariIni();
    if (lap.tanggalTindakLanjut < hari) return 'terlambat';
    if (lap.tanggalTindakLanjut <= geserHariIso(hari,BATAS_HARI_TINDAK_LANJUT)) return 'dekat';
    return 'jadwal';
  }
  return STATUS_AKHIR_PERLU_TINDAK_LANJUT.includes(lap.statusAkhir) ? 'tanpa-jadwal' : '';
}
const LKS_FOLLOW_LABEL = {'terlambat':'Terlambat','dekat':'Jatuh tempo ≤ 7 hari','jadwal':'Terjadwal','selesai':'Selesai','tanpa-jadwal':'Belum ada jadwal'};
function lksMatchFollow(lap,filter) {
  const f=lksFollowStatus(lap);
  return !filter || (filter==='perhatian' ? ['terlambat','dekat','tanpa-jadwal'].includes(f) : f===filter);
}
function lksFollowBadge(lap) {
  const f=lksFollowStatus(lap);
  return f?'<span class="badge badge-'+(f==='selesai'?'ok':f==='terlambat'?'bahaya':f==='jadwal'?'info':'peringatan')+'">'+LKS_FOLLOW_LABEL[f]+'</span>':'';
}
function lksCondition(lap) {
  const x=lap.statusAkhir||'Belum ditentukan';
  return '<span class="badge badge-'+(x==='Berfungsi normal'?'ok':x==='Tidak berfungsi'?'bahaya':x==='Belum ditentukan'?'netral':'peringatan')+'">'+escapeHtml(x)+'</span>';
}
function shellLaporanServis() {
  const s=uiState.laporanServis;
  return '<div id="lks-summary"></div><div class="toolbar lks-toolbar">'+
    '<input type="search" class="input" aria-label="Cari laporan servis" placeholder="Cari customer / teknisi / SN" data-filter="lks-cari" value="'+escapeHtml(s.cari)+'">'+
    '<select class="input" aria-label="Status laporan" data-filter="lks-status">'+opsiSelect(STATUS_LKS.map(x=>({nilai:x,label:x})),s.status,'Semua status')+'</select>'+
    '<select class="input" aria-label="Jenis kunjungan" data-filter="lks-jenis">'+opsiSelect(JENIS_KUNJUNGAN.map(x=>({nilai:x,label:x})),s.jenis,'Semua jenis')+'</select>'+
    '<select class="input" aria-label="Tindak lanjut" data-filter="lks-follow">'+opsiSelect([{nilai:'perhatian',label:'Perlu perhatian'},...Object.entries(LKS_FOLLOW_LABEL).map(([nilai,label])=>({nilai,label}))],s.follow,'Semua jadwal')+'</select>'+
    htmlTombol('+ Buat Laporan Servis','lks-baru',null,'tombol-utama')+htmlTombol('Reset','lks-reset')+'</div><div id="isi-laporan-servis"></div>';
}
function lksActions(lap) {
    const aksi = [];
    if (lap.status === 'Draft') {
      aksi.push(htmlTombol('Terbitkan & Cetak', 'lks-terbit', { id: lap.id }, 'tombol-kecil tombol-utama'));
      aksi.push(htmlTombol('Ubah', 'lks-ubah', { id: lap.id }, 'tombol-kecil'));
      aksi.push(htmlTombol('Hapus', 'lks-hapus', { id: lap.id }, 'tombol-kecil tombol-bahaya'));
    } else {
      aksi.push(htmlTombol('Cetak Ulang', 'lks-cetak', { id: lap.id }, 'tombol-kecil'));
      aksi.push(htmlTombol('Bagikan', 'bagikan', { jenis: 'lks', id: lap.id }, 'tombol-kecil'));
      if (lap.tanggalTindakLanjut) {
        aksi.push(lap.tindakLanjutSelesai
          ? htmlTombol('Batal Selesai', 'lks-selesai', { id: lap.id, selesai: '0' }, 'tombol-kecil')
          : htmlTombol('Tandai Selesai', 'lks-selesai', { id: lap.id, selesai: '1' }, 'tombol-kecil tombol-utama'));
      }
    }
    aksi.unshift(htmlTombol('Detail','lks-detail',{id:lap.id},'tombol-kecil'));
    return '<div class="aksi-grup">'+aksi.join('')+'</div>';
}
function isiLaporanServis() {
  const s=uiState.laporanServis, all=dataApp.serviceReports;
  const metrics=[['Semua','','',all.length],['Draft','Draft','',all.filter(x=>x.status==='Draft').length],['Final','Final','',all.filter(x=>x.status==='Final').length],['Perlu perhatian','','perhatian',all.filter(x=>lksMatchFollow(x,'perhatian')).length]];
  isiElemen('lks-summary','<div class="doc-metrics lks-metrics">'+metrics.map(([label,status,follow,n])=>'<button type="button" class="doc-metric'
        +(s.status===status&&s.follow===follow?' selected':'')+'" aria-pressed="'+(s.status===status&&s.follow===follow)
        +'" data-aksi="lks-metric" data-status="'+status+'" data-follow="'+follow+'"><span>'+label+'</span><strong>'
        +n+'</strong></button>').join('')+'</div><p class="lks-hint">Perlu perhatian: Jadwal terlewat, jatuh tempo ≤ 7 hari, atau unit perlu tindak lanjut / tidak berfungsi tanpa jadwal.</p>');
  const list=getDaftarLaporanServis(s).filter(lap=>lksMatchFollow(lap,s.follow));
  const rows=list.map(lap=>[escapeHtml(lap.noLaporan||'DRAFT'),formatTanggalIndonesia(lap.tanggal),escapeHtml(lap.klien)
        +(lap.unitMesin?'<div class="sub">'+escapeHtml(lap.unitMesin)+'</div>':''),escapeHtml(lap.jenisKunjungan),
        escapeHtml(lap.teknisi||'-'),lksCondition(lap),badgeStatus(lap.status)+' '+lksFollowBadge(lap)+(lap.tanggalTindakLanjut
        ?'<div class="sub">'+formatTanggalIndonesia(lap.tanggalTindakLanjut)+'</div>':''),lksActions(lap)]);
  const cards=list.map(lap=>'<article class="doc-card lks-card"><div class="doc-card-head"><div class="doc-card-id">'
      +'<span>'+escapeHtml(lap.noLaporan||'DRAFT')+'</span></div>'+badgeStatus(lap.status)
      +'</div><div class="doc-client">'+escapeHtml(lap.klien)+'</div><div class="lks-unit">'+escapeHtml(lap.unitMesin
        ||'Unit belum diisi')+(lap.serialUnit?' · SN '+escapeHtml(lap.serialUnit):'')+'</div><div class="doc-card-meta"><div><small>Tanggal / kunjungan</small><strong>'
      +formatTanggalIndonesia(lap.tanggal)+' · '+escapeHtml(lap.jenisKunjungan)+'</strong></div><div><small>Teknisi</small><strong>'
      +escapeHtml(lap.teknisi||'-')+'</strong></div></div><div class="lks-condition"><small>Kondisi akhir</small>'
      +lksCondition(lap)+'</div>'+(lksFollowStatus(lap)?'<div class="lks-follow"><div><small>Tindak lanjut</small><strong>'
        +(lap.tanggalTindakLanjut?formatTanggalIndonesia(lap.tanggalTindakLanjut):'Belum dijadwalkan')+'</strong></div>'
        +lksFollowBadge(lap)+'</div>':'')+lksActions(lap)+'</article>').join('');
  isiElemen('isi-laporan-servis','<p class="doc-count" aria-live="polite">Menampilkan '+list.length+' dari '
      +all.length+' laporan</p>'+(list.length?'<div class="doc-desktop">'+tabelHtml([{label:'Nomor'},{label:'Tanggal'},
        {label:'Customer / unit'},{label:'Jenis'},{label:'Teknisi'},{label:'Kondisi akhir'},{label:'Status / tindak lanjut'},
        {label:'Aksi',kelas:'aksi'}],rows,'')+'</div><div class="doc-mobile">'+cards+'</div>':'<div class="kosong">'
        +(all.length?'Tidak ada laporan sesuai filter.':'Belum ada laporan servis. Buat laporan untuk memulai.')
        +'</div>'));
}
function bukaDetailLks(id) {
  const l=cariRecord('serviceReports',id);if(!l)return laporkanGagal('Laporan servis tidak ditemukan');
  const fields=[['Tanggal',formatTanggalIndonesia(l.tanggal)],['Jam', [l.jamMulai,l.jamSelesai].filter(Boolean).join(' – ')],
      ['Teknisi',l.teknisi],['Jenis kunjungan',l.jenisKunjungan],['PIC pelanggan',l.picPelanggan],['Alamat',
        l.alamat],['Lokasi kerja',l.lokasi],['Unit / mesin',l.unitMesin],['Serial number',l.serialUnit],['Keluhan',
        l.keluhan],['Temuan',l.temuan],['Tindakan',l.tindakan],['Kondisi akhir',l.statusAkhir],['Rekomendasi',
        l.rekomendasi],['Jadwal tindak lanjut',l.tanggalTindakLanjut?formatTanggalIndonesia(l.tanggalTindakLanjut):'']];
  const parts=(l.partDipakai||[]).map(x=>'<div class="lks-detail-part"><span>'+escapeHtml(x.nama||namaItem(x.itemId))+'</span><strong>'+escapeHtml(x.qty)+' '+escapeHtml(x.satuan||'')+'</strong></div>').join('');
  bukaModal('Detail Laporan Servis','<div class="lks-detail"><div class="doc-form-intro"><strong>'+escapeHtml(l.klien)
      +'</strong><div>'+escapeHtml(l.noLaporan||'DRAFT')+' '+badgeStatus(l.status)+' '+lksFollowBadge(l)+'</div></div><dl>'
      +fields.map(([label,val])=>'<dt>'+label+'</dt><dd>'+escapeHtml(val||'-')+'</dd>').join('')+'</dl><h3>Sparepart dipakai</h3>'
      +(parts||'<p>Tidak ada sparepart.</p>')+'</div><div class="modal-kaki">'+htmlTombol('Tutup','tutup-modal')
      +'</div>',{jenis:'info'},'besar');
}

function bukaFormLaporanServis(opsi) {
  const o = opsi || {};
  const lap = o.id ? cariRecord('serviceReports', o.id) : null;
  if (o.id && !lap) return laporkanGagal('Laporan servis tidak ditemukan');
  if (lap && lap.status === 'Final') return laporkanGagal('Laporan servis yang sudah diterbitkan tidak dapat diubah');
  if (!dataApp.customers.length) {
    bukaModal('Buat Laporan Servis',
      '<div class="peringatan">Belum ada customer di master. Tambahkan customer terlebih dahulu.</div>' +
      '<div class="modal-kaki">' +
        htmlTombol('Batal', 'tutup-modal') +
        htmlTombol('Buka Tab Customer', 'ke-customer', null, 'tombol-utama') +
      '</div>', { jenis: 'info' }, 'kecil');
    return;
  }
  const customer = lap ? cariRecord('customers', lap.customerId) : (o.customerId ? cariRecord('customers', o.customerId) : null);
  const d = lap || {
    tanggal: tanggalHariIni(), jamMulai: '', jamSelesai: '', lokasi: '', teknisi: uiState.petugas,
    jenisKunjungan: JENIS_KUNJUNGAN[0], unitMesin: '', serialUnit: '', keluhan: '', temuan: '', tindakan: '',
    statusAkhir: '', rekomendasi: '', tanggalTindakLanjut: '', partDipakai: [],
    alamat: customer ? customer.alamat || '' : '', picPelanggan: customer ? customer.pic || '' : ''
  };
  const items = d.partDipakai && d.partDipakai.length
    ? d.partDipakai.map(function (i) { return { itemId: i.itemId, qty: i.qty }; })
    : [barisBaru('lks')];
  const teks = function (nama, nilai, label, opsiAtribut) {
    return fieldHtml(label, '<input class="input" type="text" name="' + nama + '" maxlength="120" value="' + escapeHtml(nilai || '') + '"' + (opsiAtribut || '') + '>');
  };
  const area = function (nama, nilai, label, baris) {
    return fieldHtml(label, '<textarea class="input" name="' + nama + '" rows="' + (baris || 3) + '">' + escapeHtml(nilai || '') + '</textarea>');
  };
  const html = '<form data-form="lks" class="doc-form lks-form"><p class="doc-form-intro">Isi laporan kunjungan di lokasi customer. Simpan sebagai draft, lalu terbitkan setelah data lengkap.</p><h3 class="doc-form-section">1 · Informasi kunjungan</h3>' +
    docSearchBlock('Cari nama customer','customer') + fieldCustomerHtml(customer ? customer.nama : '', customer ? customer.id : '', false) +
    '<div class="baris-form">' +
      fieldHtml('Tanggal kunjungan', '<input class="input" type="date" name="tanggal" required value="' + escapeHtml(d.tanggal) + '">') +
      fieldHtml('Jam mulai', '<input class="input" type="time" name="jamMulai" value="' + escapeHtml(d.jamMulai || '') + '">') +
      fieldHtml('Jam selesai', '<input class="input" type="time" name="jamSelesai" value="' + escapeHtml(d.jamSelesai || '') + '">') +
    '</div>' +
    '<div class="baris-form">' +
      teks('teknisi', d.teknisi, 'Teknisi', ' required') +
      fieldHtml('Jenis kunjungan', '<select class="input" name="jenisKunjungan">' +
        opsiSelect(JENIS_KUNJUNGAN.map(function (x) { return { nilai: x, label: x }; }), d.jenisKunjungan) + '</select>') +
    '</div>' +
    '<div class="baris-form">' +
      teks('picPelanggan', d.picPelanggan, 'PIC pelanggan') +
      teks('lokasi', d.lokasi, 'Lokasi kerja (line / ruangan)') +
    '</div>' +
    area('alamat', d.alamat, 'Alamat', 2) +
    '<h3 class="doc-form-section">2 · Identitas mesin & pemeriksaan</h3><div class="baris-form">' +
      teks('unitMesin', d.unitMesin, 'Unit / mesin') +
      teks('serialUnit', d.serialUnit, 'Serial number unit') +
    '</div>' +
    area('keluhan', d.keluhan, 'Keluhan / permintaan') +
    area('temuan', d.temuan, 'Temuan di lapangan') +
    area('tindakan', d.tindakan, 'Tindakan yang dilakukan') +
    '<h3 class="doc-form-section">3 · Sparepart / barang yang dipakai</h3><p class="lks-hint">Opsional jika tidak menggunakan sparepart.</p><div id="editor-baris"></div>' +
    htmlTombol('+ Tambah Sparepart', 'tambah-baris', null, 'doc-add') +
    '<div id="lks-part-summary" class="doc-sj-summary" aria-live="polite"></div><div id="peringatan-stok-lks"></div>' +
    '<h3 class="doc-form-section">4 · Kondisi akhir & tindak lanjut</h3><div class="baris-form">' +
      fieldHtml('Status akhir unit', '<select class="input" name="statusAkhir">' +
        opsiSelect(STATUS_AKHIR_UNIT.map(function (x) { return { nilai: x, label: x }; }), d.statusAkhir, 'Belum ditentukan') + '</select>') +
      fieldHtml('Jadwal tindak lanjut', '<input class="input" type="date" name="tanggalTindakLanjut" value="' + escapeHtml(d.tanggalTindakLanjut || '') + '">') +
    '</div>' +
    area('rekomendasi', d.rekomendasi, 'Rekomendasi') +
    fieldPenandatangan('Mengetahui (opsional)', idPenandatanganAman(d.mengetahui, true), 'Tanpa Mengetahui') +
    '<div id="lks-readiness" aria-live="polite"></div>' +
    '<p class="info">Stok sparepart dipotong saat laporan diterbitkan. Draft tidak memotong stok.</p>' +
    kakiFormHtml('Simpan Draft') +
    '</form>';
  bukaModal(lap ? 'Ubah Laporan Servis' : 'Buat Laporan Servis', html, { jenis: 'lks', id: lap ? lap.id : null, items: items }, 'besar');
  renderBarisEditor();
  perbaruiRingkasanForm();
}

async function simpanFormLaporanServis(form) {
  const f = form.elements;
  const hasil = await simpanLaporanServis({
    id: modalState.id || undefined,
    customerId: f.customerId.value,
    tanggal: f.tanggal.value,
    jamMulai: f.jamMulai.value,
    jamSelesai: f.jamSelesai.value,
    alamat: f.alamat.value,
    lokasi: f.lokasi.value,
    picPelanggan: f.picPelanggan.value,
    teknisi: f.teknisi.value,
    jenisKunjungan: f.jenisKunjungan.value,
    unitMesin: f.unitMesin.value,
    serialUnit: f.serialUnit.value,
    keluhan: f.keluhan.value,
    temuan: f.temuan.value,
    tindakan: f.tindakan.value,
    partDipakai: kumpulkanItemForm(),
    statusAkhir: f.statusAkhir.value,
    rekomendasi: f.rekomendasi.value,
    tanggalTindakLanjut: f.tanggalTindakLanjut.value,
    mengetahui: f.penandatangan.value
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  uiState.petugas = f.teknisi.value.trim() || uiState.petugas;
  tutupModal();
  tampilkanToast('Draft laporan servis tersimpan', 'ok');
  segarkanTab();
}

async function aksiTerbitLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return;
  const jumlahPart = (lap.partDipakai || []).length;
  const lanjut = await konfirmasi(
    'Terbitkan Laporan Servis',
    (jumlahPart ? 'Stok ' + jumlahPart + ' jenis sparepart akan dipotong permanen dan ' : '') + 'laporan tidak dapat diubah lagi. Lanjutkan?',
    'Terbitkan & Cetak'
  );
  if (!lanjut) return;
  const hasil = await terbitkanLaporanServis(id);
  if (!hasil.ok) {
    await tampilkanDialog('Laporan servis tidak diterbitkan', hasil.pesan);
    return;
  }
  tampilkanToast('Laporan servis ' + hasil.data.noLaporan + ' diterbitkan', 'ok');
  segarkanTab();
  bukaModalBagikan('lks', id);
}

function labelPantau(pantau) {
  return pantau === 'semua' ? 'Semua barang' : 'Cairan';
}

function teksHariLalu(hari) {
  if (hari === null || hari === undefined) return '';
  if (hari === 0) return 'hari ini';
  return hari + ' hari lalu';
}

function htmlTren(tren) {
  if (tren.persen === null) return '-';
  const tanda = tren.persen > 0 ? '+' : '';
  return '<span class="' + (tren.menurun ? 'teks-bahaya' : '') + '">' + tanda + tren.persen + '%</span>' +
    '<div class="sub">' + formatAngka(tren.sekarang) + ' vs ' + formatAngka(tren.sebelumnya) + '</div>';
}

function crmMetrics(all) {
  const st=uiState.customer;
  const metrics=[['','', 'Semua customer',all.length], ...URUTAN_STATUS_CUSTOMER.map(x=>[x,'',x,all.filter(r=>r.ringkasan.status===x).length]),['','turun','Pembelian menurun',all.filter(r=>r.ringkasan.status!==STATUS_CUSTOMER.NONAKTIF&&r.ringkasan.tren.menurun).length]];
  return '<div class="doc-metrics crm-metrics">'+metrics.map(([status,tren,label,n])=>'<button type="button" class="doc-metric'
      +(st.status===status&&st.tren===tren?' selected':'')+'" aria-pressed="'+(st.status===status&&st.tren===tren)
      +'" data-aksi="crm-metric" data-status="'+escapeHtml(status)+'" data-tren="'+tren+'"><span>'+escapeHtml(label)
      +'</span><strong>'+n+'</strong></button>').join('')+'</div><p class="crm-hint">Tren: jumlah unit cairan pada 90 hari terakhir dibanding 90 hari sebelumnya. Menurun jika perubahan ≤ −30%; bukan omzet.</p>';
}
function shellCustomer() {
  const c=uiState.customer;
  return '<div id="crm-summary"></div><div class="toolbar crm-toolbar">'+
    '<input type="search" class="input" aria-label="Cari customer" placeholder="Cari nama, alias, PIC, telepon…" data-filter="cust-cari" value="'+escapeHtml(c.cari)+'">'+
    '<select class="input" aria-label="Status customer" data-filter="cust-status">'+opsiSelect(URUTAN_STATUS_CUSTOMER.map(x=>({nilai:x,label:x})),c.status,'Semua status')+'</select>'+
    '<select class="input" aria-label="Tren pembelian" data-filter="cust-tren">'+opsiSelect([{nilai:'turun',
          label:'Menurun (aktif)'},{nilai:'ringan',label:'Turun ringan (−1 s.d. −29%)'},{nilai:'naik',label:'Meningkat'},
          {nilai:'tetap',label:'Tetap'},{nilai:'belum',label:'Tanpa pembanding'}],c.tren,'Semua tren')+'</select>'
      +
    '<select class="input" aria-label="Urutkan customer" data-filter="cust-urut">'+opsiSelect([{nilai:'prioritas',label:'Prioritas follow up'},{nilai:'nama',label:'Nama A–Z'},{nilai:'turun',label:'Penurunan terbesar'}],c.urut)+'</select>'+
    htmlTombol('+ Tambah Customer','customer-baru',null,'tombol-utama')+htmlTombol('Reset','crm-reset')+'</div><div id="isi-customer"></div>';
}
function crmDate(date) { return date?formatTanggalIndonesia(date):'Belum ada'; }
function crmTrend(tren) {
  const max=Math.max(tren.sekarang,tren.sebelumnya,1);
  const bar=(label,n)=>'<div class="crm-bar-row"><span>'+label+'</span><div class="crm-bar-track"><i style="width:'+Math.max(0,Math.min(100,n/max*100))+'%"></i></div><strong>'+formatAngka(n)+'</strong></div>';
  return '<div class="crm-trend"><div class="crm-trend-title"><span>Tren volume cairan</span><strong class="'
    +(tren.menurun?'teks-bahaya':'')+'">'+(tren.persen===null?'Tanpa pembanding':(tren.persen>0?'+':'')+tren.persen
      +'%')+'</strong></div>'+bar('90 hari ini',tren.sekarang)+bar('90 hari lalu',tren.sebelumnya)+'</div>';
}
function crmActions(c,m) {return '<div class="aksi-grup">'+htmlTombol('Detail','customer-detail',{id:c.id},
      'tombol-kecil')+htmlTombol('Follow Up','followup-baru',{id:c.id,detail:'0'},'tombol-kecil'+(m.status===STATUS_CUSTOMER.PERLU_FOLLOW_UP
      ?' tombol-utama':''))+htmlTombol('Ubah','customer-ubah',{id:c.id,detail:'0'},'tombol-kecil')+'</div>';}
function crmCard(r) {
 const c=r.customer,m=r.ringkasan,f=m.followUpTerakhir;
 return '<article class="doc-card crm-card"><div class="doc-card-head"><div class="doc-card-id">'
   +'<span>'+escapeHtml(c.pic||'Customer')+'</span></div>'+badgeStatus(m.status)+'</div><div class="doc-client">'
   +escapeHtml(c.nama)+'</div><div class="doc-card-meta"><div><small>Order terakhir</small><strong>'+crmDate(m.terakhirOrder)
   +'</strong><small>'+escapeHtml(teksHariLalu(m.hariSejak)||'')+'</small></div><div><small>Batas tanpa order</small><strong>'
   +m.interval+' hari</strong><small>'+escapeHtml(labelPantau(c.pantau))+'</small></div></div>'+ (m.status===STATUS_CUSTOMER.PERLU_FOLLOW_UP
     ?'<div class="crm-alert">Terlambat '+m.hariTerlambat+' hari dari batas order</div>':'')+(m.status===STATUS_CUSTOMER.DITUNDA
     &&f?'<div class="crm-next">Follow up berikut: <strong>'+crmDate(f.tanggalFollowUpBerikut)+'</strong></div>':'')
   +crmTrend(m.tren)+crmActions(c,m)+'</article>';
}
function isiCustomer() {
 const all=getDaftarCustomer(),st=uiState.customer,k=st.cari.trim().toLowerCase();
 isiElemen('crm-summary',crmMetrics(all));
 const list=all.filter(({customer:c,ringkasan:m})=>[c.nama,c.alias,c.pic,c.telepon,c.alamat].join(' ').toLowerCase().includes(k)
     &&(!st.status||m.status===st.status)&&(!st.tren||(st.tren==='turun'?m.status!==STATUS_CUSTOMER.NONAKTIF
       &&m.tren.menurun:st.tren==='ringan'?m.tren.persen<0&&m.tren.persen>AMBANG_TREN_TURUN:st.tren==='naik'
       ?m.tren.persen>0:st.tren==='tetap'?m.tren.persen===0:m.tren.persen===null)));
 if(st.urut==='nama')list.sort((a,b)=>a.customer.nama.localeCompare(b.customer.nama,'id'));
 if(st.urut==='turun')list.sort((a,b)=>(a.ringkasan.tren.persen??Infinity)-(b.ringkasan.tren.persen??Infinity));
 const rows=list.map(({customer:c,ringkasan:m})=>[escapeHtml(c.nama)+'<div class="sub">'+escapeHtml(c.pic
       ||'-')+'</div>',crmDate(m.terakhirOrder),m.interval+' hari<div class="sub">'+escapeHtml(labelPantau(c.pantau))
       +'</div>',htmlTren(m.tren),badgeStatus(m.status)+(m.status===STATUS_CUSTOMER.PERLU_FOLLOW_UP?'<div class="sub">Terlambat '
       +m.hariTerlambat+' hari</div>':''),crmActions(c,m)]);
 isiElemen('isi-customer','<p class="doc-count" aria-live="polite">Menampilkan '+list.length+' dari '
     +all.length+' customer</p>'+(list.length?'<div class="doc-desktop">'+tabelHtml([{label:'Customer'},{label:'Order terakhir'},
       {label:'Batas tanpa order'},{label:'Tren 90 hari'},{label:'Status'},{label:'Aksi',kelas:'aksi'}],rows,
       '')+'</div><div class="doc-mobile">'+list.map(crmCard).join('')+'</div>':'<div class="kosong">'+(all.length
       ?'Tidak ada customer sesuai filter.':'Belum ada customer. Tambahkan customer untuk memulai.')+'</div>'));
}

function itemDetail(label, nilaiHtml) {
  return '<div class="detail-item"><div class="detail-label">' + escapeHtml(label) + '</div><div>' + nilaiHtml + '</div></div>';
}

function bukaDetailCustomer(id) {
  const c = cariRecord('customers', id);
  if (!c) return laporkanGagal('Customer tidak ditemukan');
  const m = hitungRingkasanCustomer(c, tanggalHariIni());
  const aktif = c.aktif !== false;

  const grid = '<div class="detail-grid">' +
    itemDetail('Status', badgeStatus(m.status)) +
    itemDetail('Order terakhir', m.terakhirOrder ? formatTanggalIndonesia(m.terakhirOrder) + ' (' + escapeHtml(teksHariLalu(m.hariSejak)) + ')' : '-') +
    itemDetail('Jadwal order berikut', m.jadwalOrderBerikut ? formatTanggalIndonesia(m.jadwalOrderBerikut) : '-') +
    itemDetail('Batas tanpa order', m.interval + ' hari') +
    itemDetail('Pantau', escapeHtml(labelPantau(c.pantau))) +
    itemDetail('Jumlah order', escapeHtml(m.jumlahOrder)) +
    itemDetail('Tren 90 hari', htmlTren(m.tren)) +
    itemDetail('PIC', escapeHtml(c.pic || '-')) +
    itemDetail('Telepon', escapeHtml(c.telepon || '-')) +
    itemDetail('Alamat', escapeHtml(c.alamat || '-')) +
    itemDetail('Alias', escapeHtml(c.alias || '-')) +
    '</div>' +
    (c.catatan ? '<p class="info">' + escapeHtml(c.catatan) + '</p>' : '');

  const aksi = '<div class="aksi-grup">' +
    htmlTombol('Catat Follow Up', 'followup-baru', { id: c.id, detail: '1' }, 'tombol-utama') +
    htmlTombol('Buat Laporan Servis', 'lks-baru', { customer: c.id }) +
    htmlTombol('Buat Invoice', 'inv-baru', { customer: c.id }) +
    htmlTombol('Ubah', 'customer-ubah', { id: c.id, detail: '1' }) +
    htmlTombol(aktif ? 'Nonaktifkan' : 'Aktifkan', 'customer-aktif', { id: c.id, aktif: aktif ? '0' : '1' }) +
    htmlTombol('Hapus', 'customer-hapus', { id: c.id }, 'tombol-bahaya') +
    '</div>';

  const quotes=dataApp.quotations.filter(q=>cocokKlien(c,q)).sort(urutTanggalMenurun);
  const orders=getRiwayatOrderCustomer(c.id);
  const services=getRiwayatServisCustomer(c.id);
  const follow=getRiwayatFollowUp(c.id);
  const invoices=getRiwayatInvoiceCustomer(c.id);
  const tagihan=hitungRingkasanTagihanCustomer(c);
  const list=(rows,empty)=>rows.length?'<div class="crm-history">'+rows.join('')+'</div>':'<div class="kosong">'+empty+'</div>';
  const entry=(title,sub,body,action='')=>'<article class="crm-entry"><div><strong>'+title+'</strong><div class="sub">'+sub+'</div></div><div class="crm-entry-body">'+body+'</div>'+action+'</article>';
  const section=(id,label,count,body)=>'<section id="crm-'+id+'" class="crm-section"><h3>'+label+' <span class="crm-count">'+count+'</span></h3>'+body+'</section>';
  const quoteList=list(quotes.slice(0,10).map(q=>entry(escapeHtml(q.noSph||'Draft'),crmDate(q.tanggal),badgeStatus(q.status,isPenawaranKedaluwarsa(q))+' <strong>'+formatRupiah(q.grandTotal)+'</strong>',htmlTombol('Cetak','sph-cetak',{id:q.id},'tombol-kecil'))),'Belum ada penawaran');
  const orderList=list(orders.slice(0,10).map(o=>entry(escapeHtml(o.noSj||'-'),crmDate(o.tanggal),escapeHtml((o.items||[]).map(i=>i.nama+' × '+i.qty).join(', ')),htmlTombol('Cetak ulang','sj-cetak',{id:o.id},'tombol-kecil'))),'Belum ada Surat Jalan final');
  const serviceList=list(services.slice(0,10).map(l=>entry(escapeHtml(l.noLaporan||'DRAFT'),crmDate(l.tanggal)
        +' · '+escapeHtml(l.jenisKunjungan||'-'),escapeHtml(l.unitMesin||'-')+' '+badgeStatus(l.status)+' '+lksCondition(l)
        +' '+lksFollowBadge(l),htmlTombol('Detail','lks-detail',{id:l.id},'tombol-kecil'))),'Belum ada laporan servis');
  const invoiceList=list(invoices.slice(0,10).map(i=>entry(escapeHtml(i.noInvoice || 'DRAFT'),crmDate(i.tanggal) + ' · Jatuh tempo: ' + crmDate(i.jatuhTempo),badgeInvoice(i) + ' <strong>' + formatRupiah(i.grandTotal) + '</strong>',htmlTombol('Detail','inv-detail',{id:i.id},'tombol-kecil'))),'Belum ada Invoice');
  const tagihanHtml='<div class="detail-grid">'+itemDetail('Total tagihan',formatRupiah(tagihan.totalTagihan))+itemDetail('Lunas',formatRupiah(tagihan.totalLunas))+itemDetail('Piutang',formatRupiah(tagihan.totalBelumLunas))+itemDetail('Lewat jatuh tempo',formatRupiah(tagihan.totalJatuhTempo))+'</div>';
  const followList=list(follow.map(f=>entry(escapeHtml(f.alasan),crmDate(f.tanggal)+' · '+escapeHtml(f.petugas
        ||'-'),escapeHtml(f.hasil||'-')+(f.tanggalFollowUpBerikut?'<div class="sub">Jadwal berikut: '+crmDate(f.tanggalFollowUpBerikut)
        +'</div>':''),htmlTombol('Hapus','followup-hapus',{id:f.id,customer:c.id},'tombol-kecil tombol-bahaya'))),
      'Belum ada catatan follow up');
  const html='<div class="crm-profile"><div class="crm-profile-head">'+'<div><strong>'
    +escapeHtml(c.nama)+'</strong><div class="sub">'+escapeHtml(c.pic||'PIC belum diisi')+'</div></div>'
    +badgeStatus(m.status)+'</div>'+crmTrend(m.tren)+'</div>'+aksi+grid+'<p class="crm-hint">Menampilkan hingga 10 dokumen terbaru per jenis; seluruh catatan follow up ditampilkan. Order berasal dari Surat Jalan final, bukan pembayaran.</p>'
    +section('follow','Riwayat follow up',follow.length,followList)+section('quotes','Penawaran',quotes.length,
      quoteList)+section('orders','Pengiriman final',orders.length,orderList)+section('service','Riwayat servis',
      services.length,serviceList)+section('invoice','Riwayat Invoice',invoices.length,tagihanHtml+invoiceList);
  bukaModal(c.nama, html, { jenis: 'customer-detail', id: c.id }, 'besar');
}

function bukaFormCustomer(id, dariDetail) {
  const c = id ? cariRecord('customers', id) : null;
  if (id && !c) return laporkanGagal('Customer tidak ditemukan');
  const d = c || { nama: '', alias: '', alamat: '', pic: '', telepon: '', catatan: '', intervalOrderHari: INTERVAL_ORDER_DEFAULT, pantau: 'cairan', aktif: true };
  const html = '<form data-form="customer" class="doc-form crm-form"><p class="doc-form-intro">Lengkapi identitas customer dan aturan pemantauan order.</p><h3 class="doc-form-section">1 · Identitas & kontak</h3>' +
    fieldHtml('Nama customer', '<input class="input" type="text" name="nama" required maxlength="120" value="' + escapeHtml(d.nama) + '">') +
    fieldHtml('Alias (nama lain di dokumen)', '<input class="input" type="text" name="alias" maxlength="300" placeholder="Pisahkan dengan koma, contoh: Pabrik A, PT Pabrik A" value="' + escapeHtml(d.alias || '') + '">') +
    fieldHtml('Alamat', '<textarea class="input" name="alamat" rows="2">' + escapeHtml(d.alamat || '') + '</textarea>') +
    '<div class="baris-form">' +
      fieldHtml('PIC', '<input class="input" type="text" name="pic" maxlength="120" value="' + escapeHtml(d.pic || '') + '">') +
      fieldHtml('Telepon', '<input class="input" type="tel" name="telepon" maxlength="40" value="' + escapeHtml(d.telepon || '') + '">') +
    '</div>' +
    '<h3 class="doc-form-section">2 · Aturan monitoring</h3><div class="baris-form">' +
      fieldHtml('Batas hari tanpa order', '<input class="input" type="number" name="interval" min="1" max="365" step="1" required value="' + escapeHtml(d.intervalOrderHari || INTERVAL_ORDER_DEFAULT) + '">') +
      fieldHtml('Barang yang dipantau', '<select class="input" name="pantau">' + opsiSelect(OPSI_PANTAU, d.pantau || 'cairan') + '</select>') +
    '</div>' +
    fieldHtml('Catatan', '<textarea class="input" name="catatan" rows="2">' + escapeHtml(d.catatan || '') + '</textarea>') +
    '<label class="cek"><input type="checkbox" name="aktif"' + (d.aktif !== false ? ' checked' : '') + '> Customer aktif</label>' +
    (c ? '<p class="info">Bila nama diubah, nama lama otomatis masuk ke alias agar dokumen lama tetap terhubung.</p>' : '') +
    kakiFormHtml('Simpan') +
    '</form>';
  bukaModal(c ? 'Ubah Customer' : 'Tambah Customer', html, { jenis: 'customer', id: c ? c.id : null, dariDetail: !!dariDetail }, 'kecil');
}

async function simpanFormCustomer(form) {
  const f = form.elements;
  const id = modalState.id;
  const kembali = modalState.dariDetail;
  const hasil = await simpanCustomer({
    id: id || undefined,
    nama: f.nama.value,
    alias: f.alias.value,
    alamat: f.alamat.value,
    pic: f.pic.value,
    telepon: f.telepon.value,
    catatan: f.catatan.value,
    intervalOrderHari: f.interval.value,
    pantau: f.pantau.value,
    aktif: f.aktif.checked
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Customer ' + hasil.data.nama + ' tersimpan', 'ok');
  segarkanTab();
  if (kembali) bukaDetailCustomer(hasil.data.id);
}

function bukaFormFollowUp(customerId, dariDetail) {
  const c = cariRecord('customers', customerId);
  if (!c) return laporkanGagal('Customer tidak ditemukan');
  const m = hitungRingkasanCustomer(c, tanggalHariIni());
  const info = m.terakhirOrder
    ? 'Order terakhir ' + formatTanggalIndonesia(m.terakhirOrder) + ' (' + teksHariLalu(m.hariSejak) + '), batas ' + m.interval + ' hari.'
    : 'Belum ada order yang tercatat.';
  const html = '<form data-form="followup" class="doc-form crm-form"><p class="doc-form-intro">Catat hasil kontak dan jadwal berikutnya.</p>' +
    '<p class="info-baris"><strong>' + escapeHtml(c.nama) + '</strong></p>' +
    '<p class="info">' + escapeHtml(info) + '</p>' +
    '<div class="baris-form">' +
      fieldHtml('Tanggal follow up', '<input class="input" type="date" name="tanggal" required value="' + tanggalHariIni() + '">') +
      fieldHtml('Petugas', '<input class="input" type="text" name="petugas" maxlength="80" value="' + escapeHtml(uiState.petugas) + '">') +
    '</div>' +
    fieldHtml('Alasan', '<select class="input" name="alasan" required>' +
      opsiSelect(ALASAN_FOLLOW_UP.map(function (x) { return { nilai: x, label: x }; }), '', 'Pilih alasan...') + '</select>') +
    fieldHtml('Hasil / catatan', '<textarea class="input" name="hasil" rows="3"></textarea>') +
    fieldHtml('Follow up berikutnya', '<input class="input" type="date" name="berikut">') +
    '<p class="info">Customer yang melewati batas order dapat berstatus Ditunda jika jadwal berikutnya masih berlaku dan catatan dibuat setelah order terakhir.</p>' +
    kakiFormHtml('Simpan Catatan') +
    '</form>';
  bukaModal('Catat Follow Up', html, { jenis: 'followup', customerId: c.id, dariDetail: !!dariDetail }, 'kecil');
}

async function simpanFormFollowUp(form) {
  const f = form.elements;
  const customerId = modalState.customerId;
  const kembali = modalState.dariDetail;
  const hasil = await simpanFollowUp({
    customerId: customerId,
    tanggal: f.tanggal.value,
    petugas: f.petugas.value,
    alasan: f.alasan.value,
    hasil: f.hasil.value,
    tanggalFollowUpBerikut: f.berikut.value
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  uiState.petugas = f.petugas.value.trim() || uiState.petugas;
  tutupModal();
  tampilkanToast('Catatan follow up tersimpan', 'ok');
  segarkanTab();
  if (kembali) bukaDetailCustomer(customerId);
}

const SUB_VIEW = {
  penawaran: { shell: shellPenawaran, isi: isiPenawaran },
  'surat-jalan': { shell: shellSuratJalan, isi: isiSuratJalan },
  'laporan-servis': { shell: shellLaporanServis, isi: isiLaporanServis },
  invoice: { shell: shellInvoice, isi: isiInvoice }
};

function shellDokumen() {
  const nav = '<div class="subnav">' + SUB_DOKUMEN.map(function (t) {
    return '<button type="button" class="subnav-tombol' + (t.id === uiState.dokumen.sub ? ' aktif' : '') + '" data-aksi="sub-dokumen" data-sub="' + t.id + '">' + escapeHtml(t.label) + '</button>';
  }).join('') + '</div>';
  return nav + '<div id="sub-dokumen">' + SUB_VIEW[uiState.dokumen.sub].shell() + '</div>';
}

function isiDokumen() {
  SUB_VIEW[uiState.dokumen.sub].isi();
}

function bukaSubDokumen(sub) {
  if (!SUB_VIEW[sub]) return;
  uiState.dokumen.sub = sub;
  pindahTab('dokumen');
}

function panelBackup() {
  return '<p>Unduh seluruh data (master, produksi, penawaran, Surat Jalan, customer, laporan servis, follow up) sebagai file JSON, atau pulihkan dari file backup.</p>' +
    '<div class="aksi-grup">' +
      htmlTombol('Unduh Backup JSON', 'unduh-backup', null, 'tombol-utama') +
      htmlTombol('Pulihkan dari Backup', 'pilih-berkas-backup', null, 'tombol-bahaya') +
    '</div>' +
    '<input type="file" id="berkas-backup" accept=".json,application/json" hidden>';
}

async function pulihkanDariBerkas(input) {
  const berkas = input.files && input.files[0];
  if (!berkas) return;
  const teks = await berkas.text();
  input.value = '';
  const lanjut = await konfirmasi('Pulihkan dari backup', 'Seluruh data saat ini akan DIGANTI dengan isi file ' + berkas.name + '. Lanjutkan?', 'Ganti Data', true);
  if (!lanjut) return;
  try {
    await imporDataJson(teks);
    tampilkanToast('Data berhasil dipulihkan', 'ok');
    segarkanTab();
  } catch (err) {
    await tampilkanDialog('Pemulihan gagal', err.message);
  }
}

function cocokkanCustomer(klien) {
  if (!klien) return null;
  return dataApp.customers.find(function (c) { return cocokKlien(c, { klien: klien }); }) || null;
}

function opsiCustomer(terpilihId) {
  return dataApp.customers.filter(function (c) {
    return c.aktif !== false || c.id === terpilihId;
  }).sort(function (a, b) {
    return a.nama.toLowerCase() < b.nama.toLowerCase() ? -1 : 1;
  }).map(function (c) { return { nilai: c.id, label: c.nama + (c.aktif === false ? ' (nonaktif)' : '') }; });
}

function fieldCustomerHtml(klien, customerId, izinManual) {
  const cocok = customerId ? cariRecord('customers', customerId) : cocokkanCustomer(klien);
  const manual = !cocok && !!klien && izinManual;
  const daftar = opsiCustomer(cocok ? cocok.id : '');
  if (izinManual) daftar.push({ nilai: KLIEN_MANUAL, label: 'Tulis nama manual (di luar master)' });
  let html = fieldHtml('Customer',
    '<select class="input" name="customerId" required data-pilih-customer>' +
    opsiSelect(daftar, manual ? KLIEN_MANUAL : (cocok ? cocok.id : ''), 'Pilih customer...') +
    '</select>');
  if (izinManual) {
    html += '<div data-klien-manual style="' + (manual ? '' : 'display:none') + '">' +
      fieldHtml('Nama klien', '<input class="input" type="text" name="klien" maxlength="120" value="' + escapeHtml(manual ? klien : '') + '">') +
      '</div>';
  }
  return html;
}

function ambilKlienForm(form) {
  const f = form.elements;
  const pilih = f.customerId.value;
  if (pilih === KLIEN_MANUAL) return f.klien ? f.klien.value.trim() : '';
  const customer = cariRecord('customers', pilih);
  return customer ? customer.nama : '';
}

function tampilkanKlienManual(form) {
  const blok = form.querySelector('[data-klien-manual]');
  if (blok) blok.style.display = form.elements.customerId.value === KLIEN_MANUAL ? '' : 'none';
}

function aturCustomerForm(form, klien) {
  const select = form.elements.customerId;
  if (!select) return;
  if (select.docOptions) { select.replaceChildren(...select.docOptions.map(o=>new Option(o.label,o.value))); const search=form.querySelector('[data-doc-picker=customer]'); if(search){search.value='';filterDocPicker(search);} }
  const cocok = cocokkanCustomer(klien);
  let target = cocok ? cocok.id : KLIEN_MANUAL;
  const ada = Array.prototype.some.call(select.options, function (o) { return o.value === target; });
  if (!ada) target = KLIEN_MANUAL;
  select.value = target;
  if (target === KLIEN_MANUAL && form.elements.klien) form.elements.klien.value = klien;
  tampilkanKlienManual(form);
}

function tanganiPilihCustomer(select) {
  const form = select.form;
  if (!form) return;
  tampilkanKlienManual(form);
  const customer = cariRecord('customers', select.value);
  if (!customer) return;
  const f = form.elements;
  if (f.alamat) f.alamat.value = customer.alamat || '';
  if (f.pic) f.pic.value = customer.pic || '';
  if (f.picPelanggan) f.picPelanggan.value = customer.pic || '';
}

function barisBaru(jenis) {
  if (jenis === 'sph') return { itemId: '', qty: 1, harga: '' };
  if (jenis === 'lks') return { itemId: '', qty: 1 };
  return { itemId: '', qty: 1, sn: '' };
}

function docPickerSearch(label, type) {
  return '<input type="search" class="input doc-picker-search" aria-label="'+escapeHtml(label)+'" placeholder="'+escapeHtml(label)+'" data-doc-picker="'+type+'">';
}
function filterDocPicker(input) {
  const form = input.form;
  let select;
  if (input.dataset.docPicker==='barang') select=input.closest('[data-baris]').querySelector('[data-field="itemId"]');
  else if (input.dataset.docPicker==='customer') select=form.elements.customerId;
  else select=form.querySelector('[data-tarik-sph]');
  if (!select) return;
  if (!select.docOptions) select.docOptions=Array.from(select.options).map(o=>({value:o.value,label:o.textContent}));
  const current=select.value, q=input.value.trim().toLowerCase();
  select.replaceChildren(...select.docOptions.filter(o=>!o.value||o.value===KLIEN_MANUAL||o.value===current||o.label.toLowerCase().includes(q)).map(o=>new Option(o.label,o.value,false,o.value===current)));
  select.value=current;
  const n=select.docOptions.filter(o=>o.value&&o.value!==KLIEN_MANUAL&&o.label.toLowerCase().includes(q)).length;
  input.nextElementSibling.textContent=n+' pilihan sesuai pencarian';
}
function docSearchBlock(label,type) {
  return '<div class="doc-search-block">'+docPickerSearch(label,type)+'<small class="doc-picker-count" aria-live="polite">Ketik untuk menyaring pilihan di bawah.</small></div>';
}
function docItemInfo(item) {
  const m=cariRecord('masterItems',item.itemId);
  return m?'Stok saat ini: '+formatAngka(m.stok)+' '+(m.satuan||''):'Pilih barang untuk melihat stok.';
}
function htmlDocItem(jenis,item,idx) {
  const sph=jenis==='sph';
  return '<div class="baris-item doc-item" data-baris="'+idx+'"><div class="doc-item-head"><strong>Barang '
    +(idx+1)+'</strong>'+htmlTombol('Hapus','hapus-baris',{idx:idx},'tombol-kecil tombol-bahaya')+'</div>'
    +docSearchBlock('Cari kode atau nama barang','barang')+fieldHtml('Barang','<select class="input" data-field="itemId">'
      +opsiBarang(item.itemId)+'</select>','doc-item-wide')+'<small class="doc-item-stock" data-doc-stock>'
    +escapeHtml(docItemInfo(item))+'</small>'+fieldHtml('Jumlah','<input class="input" type="number" min="1" step="1" data-field="qty" value="'
      +escapeHtml(item.qty)+'">')+(sph?fieldHtml('Harga satuan (Rp)','<input class="input" type="number" min="0" step="1" data-field="harga" value="'
        +escapeHtml(item.harga)+'">')+'<div class="doc-item-total"><span>Total baris</span><strong data-jumlah>'
      +formatRupiah(Number(item.qty)*Number(item.harga))+'</strong></div>':fieldHtml('Serial number / catatan',
        '<textarea class="input" rows="2" data-field="sn">'+escapeHtml(item.sn)+'</textarea>','doc-item-wide'))
    +'</div>';
}
function docCustomerSearch(klien) {
  return docSearchBlock('Cari nama customer','customer')+fieldCustomerHtml(klien,'',true);
}

function htmlBarisItem(jenis, item, idx) {
  if (jenis==='sph'||jenis==='sj') return htmlDocItem(jenis,item,idx);
  if(jenis==='lks') return '<div class="baris-item doc-item lks-item" data-baris="'+idx+'"><div class="doc-item-head"><strong>Sparepart '
    +(idx+1)+'</strong>'+htmlTombol('Hapus','hapus-baris',{idx:idx},'tombol-kecil tombol-bahaya')+'</div>'
    +docSearchBlock('Cari kode atau nama sparepart','barang')+fieldHtml('Barang','<select class="input" data-field="itemId">'
      +opsiBarang(item.itemId)+'</select>','doc-item-wide')+'<small class="doc-item-stock" data-doc-stock>'
    +escapeHtml(docItemInfo(item))+'</small>'+fieldHtml('Jumlah','<input class="input" type="number" min="1" step="1" data-field="qty" value="'
      +escapeHtml(item.qty)+'">','doc-item-wide')+'</div>';
  let html = '<div class="baris-item' + (jenis === 'lks' ? ' baris-item-ringkas' : '') + '" data-baris="' + idx + '">' +
    '<select class="input" data-field="itemId" aria-label="Barang">' + opsiBarang(item.itemId) + '</select>' +
    '<input class="input" type="number" min="1" step="1" data-field="qty" aria-label="Jumlah" placeholder="Qty" value="' + escapeHtml(item.qty) + '">';
  if (jenis === 'sph') {
    html += '<input class="input" type="number" min="0" step="1" data-field="harga" aria-label="Harga satuan" placeholder="Harga satuan" value="' + escapeHtml(item.harga) + '">' +
      '<span class="jumlah-baris" data-jumlah>' + formatRupiah(Math.round(Number(item.qty) * Number(item.harga)) || 0) + '</span>';
  } else if (jenis === 'sj') {
    html += '<textarea class="input" rows="1" data-field="sn" aria-label="Serial number / catatan" placeholder="Serial number / catatan">' + escapeHtml(item.sn) + '</textarea>';
  }
  html += '<button type="button" class="tombol tombol-kecil tombol-bahaya" data-aksi="hapus-baris" data-idx="' + idx + '">Hapus</button></div>';
  return html;
}

function renderBarisEditor() {
  if (!modalState || !modalState.items) return;
  isiElemen('editor-baris', modalState.items.map(function (item, idx) {
    return htmlBarisItem(modalState.jenis, item, idx);
  }).join(''));
}

function htmlTotalPenawaran(total, kenaPpn) {
  if (kenaPpn === false) {
    return '<div class="total-baris total-grand"><span>Total (tanpa PPN)</span><strong>' + formatRupiah(total.grandTotal) + '</strong></div>';
  }
  return '<div class="total-baris"><span>Subtotal</span><strong>' + formatRupiah(total.subtotal) + '</strong></div>' +
    '<div class="total-baris"><span>PPN 11%</span><strong>' + formatRupiah(total.ppn11) + '</strong></div>' +
    '<div class="total-baris total-grand"><span>Grand Total</span><strong>' + formatRupiah(total.grandTotal) + '</strong></div>';
}

function htmlPeringatanStokSj(kekurangan) {
  if (!kekurangan.length) return '';
  return '<div class="peringatan"><strong>Stok saat ini belum mencukupi.</strong> Draft tetap bisa disimpan, tetapi penerbitan akan ditolak.<ul>' +
    kekurangan.map(function (k) {
      return '<li>' + escapeHtml(k.nama) + ': tersedia ' + formatAngka(k.tersedia) + ' ' + escapeHtml(k.satuan || '') + ', dibutuhkan ' + formatAngka(k.dibutuhkan) + '</li>';
    }).join('') + '</ul></div>';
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
      if (item.itemId) valid.push({ qty: Number(item.qty) || 0, harga: Number(item.harga) || 0 });
    });
    const formSph = document.querySelector('form[data-form="sph"]');
    const kenaPpn = !formSph || !formSph.elements.kenaPpn || formSph.elements.kenaPpn.checked;
    isiElemen('total-sph', htmlTotalPenawaran(hitungTotalPenawaran(valid, kenaPpn), kenaPpn));
    const form = formSph;
    const tanggal = form ? form.elements.tanggal.value : '';
    const keluaran = elById('berlaku-sph');
    if (keluaran) keluaran.textContent = tanggal ? formatTanggalIndonesia(hitungTanggalBerlaku(tanggal)) : '-';
  } else if (modalState.jenis === 'sj') {
    const valid = modalState.items.filter(function (item) {
      return item.itemId && Number.isInteger(Number(item.qty)) && Number(item.qty) > 0;
    }).map(function (item) {
      return { itemId: item.itemId, qty: Number(item.qty) };
    });
    const kurang=periksaStokSuratJalan(valid);
    isiElemen('peringatan-stok-sj', htmlPeringatanStokSj(kurang));
    isiElemen('doc-sj-summary','<strong>'+valid.length+' baris barang</strong><span>'+(valid.length?(kurang.length?'Stok belum cukup':'Stok saat ini mencukupi'):'Pilih barang dan jumlah valid')+'</span>');
  } else if (modalState.jenis === 'lks') {
    const terpakai = {};
    const valid = [];
    modalState.items.forEach(function (item) {
      if (!item.itemId) return;
      terpakai[item.itemId] = (terpakai[item.itemId] || 0) + 1;
      if (Number.isInteger(Number(item.qty)) && Number(item.qty) > 0) valid.push({ itemId: item.itemId, qty: Number(item.qty) });
    });
    const ganda = Object.keys(terpakai).filter(function (k) { return terpakai[k] > 1; });
    let html = '';
    if (ganda.length) {
      html += '<div class="peringatan">Barang yang sama muncul lebih dari satu baris: ' +
        ganda.map(function (k) { return escapeHtml(namaItem(k)); }).join(', ') + '. Gabungkan jumlahnya sebelum menyimpan.</div>';
    }
    const kurang=periksaStokServis(valid);
    html += htmlPeringatanStokSj(kurang);
    isiElemen('peringatan-stok-lks', html);
    const invalid=modalState.items.some(i=>i.itemId&&(!Number.isInteger(Number(i.qty))||Number(i.qty)<=0));
    isiElemen('lks-part-summary','<strong>'+valid.length+' baris sparepart</strong><span>'+(ganda.length?'Gabungkan barang ganda':invalid?'Periksa jumlah':kurang.length?'Stok belum cukup':valid.length?'Stok saat ini mencukupi':'Tanpa sparepart')+'</span>');
    const f=document.querySelector('form[data-form="lks"]');
    if(f){const e=f.elements;const data=Object.fromEntries(new FormData(f));data.partDipakai=kumpulkanItemForm();const pesan=validasiLaporanServis(data)
        ||validasiKelengkapanFinal(data)||(kurang.length?'Stok sparepart belum mencukupi':'');isiElemen('lks-readiness',
          '<div class="prod-result '+(pesan?'':'prod-ready')+'"><strong>'+(pesan?'Persiapan penerbitan':'Siap untuk disimpan dan diterbitkan')
          +'</strong><p>'+escapeHtml(pesan||'Data saat ini lengkap. Simpan draft sebelum menerbitkan.')+'</p></div>');}
  }
}

function kumpulkanItemForm() {
  return modalState.items.filter(function (item) {
    return item.itemId;
  }).map(function (item) {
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
  if (stock) stock.textContent=docItemInfo(item);
  perbaruiRingkasanForm();
}

function bukaFormPenawaran(id) {
  const q = id ? cariRecord('quotations', id) : null;
  if (id && !q) return laporkanGagal('Penawaran tidak ditemukan');
  if (q && q.status === 'Disetujui') return laporkanGagal('Penawaran yang sudah disetujui tidak dapat diubah');
  const items = q
    ? q.items.map(function (i) { return { itemId: i.itemId, qty: i.qty, harga: i.harga }; })
    : [barisBaru('sph')];
  const html = '<form data-form="sph" class="doc-form"><p class="doc-form-intro">Isi informasi customer, pilih barang, lalu periksa total penawaran.</p><h3 class="doc-form-section">1 · Informasi penawaran</h3>' +
    '<div class="baris-form">' +
      fieldHtml('Tanggal terbit', '<input class="input" type="date" name="tanggal" required value="' + escapeHtml(q ? q.tanggal : tanggalHariIni()) + '">') +
      fieldHtml('Berlaku sampai', '<output class="output" id="berlaku-sph">-</output>') +
    '</div>' +
    docCustomerSearch(q ? q.klien : '') +
    fieldHtml('PIC klien', '<input class="input" type="text" name="pic" value="' + escapeHtml(q ? q.pic : '') + '">') +
    fieldHtml('Alamat klien', '<textarea class="input" name="alamat" rows="2">' + escapeHtml(q ? q.alamat : '') + '</textarea>') +
    fieldPenandatangan('Penandatangan', idPenandatanganAman(q ? q.penandatangan : '')) +
    '<label class="cek"><input type="checkbox" name="kenaPpn"' + (penawaranKenaPpn(q) ? ' checked' : '') + '> Kenakan PPN 11%</label>' +
    '<h3 class="doc-form-section">2 · Daftar barang</h3><div id="editor-baris"></div>' +
    htmlTombol('+ Tambah Barang', 'tambah-baris', null, 'doc-add') +
    '<div class="total-panel" id="total-sph"></div>' +
    kakiFormHtml('Simpan Penawaran') +
    '</form>';
  bukaModal(q ? 'Ubah Penawaran ' + q.noSph : 'Buat Penawaran', html, { jenis: 'sph', id: q ? q.id : null, items: items }, 'besar');
  renderBarisEditor();
  perbaruiRingkasanForm();
}

async function simpanFormPenawaran(form) {
  const f = form.elements;
  const klien = ambilKlienForm(form);
  if (!klien) return laporkanGagal('Pilih customer atau isi nama klien');
  const hasil = await simpanPenawaran({
    id: modalState.id || undefined,
    tanggal: f.tanggal.value,
    klien: klien,
    pic: f.pic.value,
    alamat: f.alamat.value,
    penandatangan: f.penandatangan.value,
    kenaPpn: f.kenaPpn.checked,
    items: kumpulkanItemForm()
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Penawaran ' + hasil.data.noSph + ' tersimpan', 'ok');
  segarkanTab();
  bukaModalBagikan('sph', hasil.data.id);
}

function bukaModalStatusPenawaran(id) {
  const q = cariRecord('quotations', id);
  if (!q) return;
  const html = '<form data-form="sph-status" data-id="' + escapeHtml(id) + '">' +
    '<p class="info-baris"><strong>' + escapeHtml(q.noSph) + '</strong> ' + escapeHtml(q.klien) + '</p>' +
    fieldHtml('Status penawaran', '<select class="input" name="status">' + opsiSelect(STATUS_SPH.map(function (s) { return { nilai: s, label: s }; }), q.status) + '</select>') +
    kakiFormHtml('Simpan') +
    '</form>';
  bukaModal('Ubah Status Penawaran', html, { jenis: 'status' }, 'kecil');
}

async function simpanFormStatusPenawaran(form) {
  const hasil = await ubahStatusPenawaran(form.dataset.id, form.elements.status.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Status diperbarui', 'ok');
  segarkanTab();
}

function bukaFormSuratJalan(opsi) {
  const o = opsi || {};
  let data = { tanggal: tanggalHariIni(), refSph: '', klien: '', alamat: '', kurirTeknisi: '', items: [] };
  let id = null;
  if (o.id) {
    const sj = cariRecord('deliveryOrders', o.id);
    if (!sj) return laporkanGagal('Surat Jalan tidak ditemukan');
    if (sj.status === 'Final') return laporkanGagal('Surat Jalan yang sudah diterbitkan tidak dapat diubah');
    data = sj;
    id = sj.id;
  } else if (o.noSph) {
    const hasil = buatDraftDariPenawaran(o.noSph);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    data = hasil.data;
  }
  const items = data.items.length
    ? data.items.map(function (i) { return { itemId: i.itemId, qty: i.qty, sn: i.sn || '' }; })
    : [barisBaru('sj')];
  const penawaran = getPenawaranDisetujui().map(function (q) {
    return { nilai: q.noSph, label: q.noSph + ' - ' + q.klien };
  });
  const html = '<form data-form="sj" class="doc-form"><p class="doc-form-intro">Draft tidak memotong stok. Stok dipotong saat Surat Jalan diterbitkan.</p><h3 class="doc-form-section">1 · Referensi dan penerima</h3>'+docSearchBlock('Cari nomor penawaran atau customer','sph') +
    fieldHtml('Tarik dari penawaran (opsional)', '<select class="input" data-tarik-sph>' + opsiSelect(penawaran, data.refSph, 'Tanpa penawaran') + '</select>') +
    '<input type="hidden" name="refSph" value="' + escapeHtml(data.refSph || '') + '">' +
    '<div class="baris-form">' +
      fieldHtml('Tanggal', '<input class="input" type="date" name="tanggal" required value="' + escapeHtml(data.tanggal) + '">') +
      fieldHtml('Pengirim (teknisi / kurir)', '<input class="input" type="text" name="kurirTeknisi" value="' + escapeHtml(data.kurirTeknisi || '') + '">') +
    '</div>' +
    docCustomerSearch(data.klien || '') +
    fieldHtml('Alamat pengiriman', '<textarea class="input" name="alamat" rows="2">' + escapeHtml(data.alamat || '') + '</textarea>') +
    fieldPenandatangan('Dibuat oleh (penandatangan)', idPenandatanganAman(data.penandatangan)) +
    '<h3 class="doc-form-section">2 · Daftar barang</h3><div id="editor-baris"></div>' +
    htmlTombol('+ Tambah Barang', 'tambah-baris', null, 'doc-add') +
    '<div id="doc-sj-summary" class="doc-sj-summary"></div><div id="peringatan-stok-sj"></div>' +
    kakiFormHtml('Simpan Draft') +
    '</form>';
  bukaModal(id ? 'Ubah Surat Jalan' : 'Buat Surat Jalan', html, { jenis: 'sj', id: id, items: items }, 'besar');
  renderBarisEditor();
  perbaruiRingkasanForm();
}

function tarikDariPenawaran(noSph) {
  const form = document.querySelector('form[data-form="sj"]');
  if (!form || !modalState) return;
  if (!noSph) {
    form.elements.refSph.value = '';
    return;
  }
  const hasil = buatDraftDariPenawaran(noSph);
  if (!hasil.ok) {
    laporkanGagal(hasil.pesan);
    return;
  }
  const d = hasil.data;
  form.elements.refSph.value = d.refSph;
  aturCustomerForm(form, d.klien);
  form.elements.alamat.value = d.alamat;
  form.elements.penandatangan.value = idPenandatanganAman(d.penandatangan);
  modalState.items = d.items.map(function (i) { return { itemId: i.itemId, qty: i.qty, sn: '' }; });
  renderBarisEditor();
  perbaruiRingkasanForm();
}

async function simpanFormSuratJalan(form) {
  const f = form.elements;
  const klien = ambilKlienForm(form);
  if (!klien) return laporkanGagal('Pilih customer atau isi nama penerima');
  const hasil = await simpanSuratJalan({
    id: modalState.id || undefined,
    tanggal: f.tanggal.value,
    refSph: f.refSph.value,
    klien: klien,
    alamat: f.alamat.value,
    kurirTeknisi: f.kurirTeknisi.value,
    penandatangan: f.penandatangan.value,
    items: kumpulkanItemForm()
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tutupModal();
  tampilkanToast('Draft Surat Jalan tersimpan', 'ok');
  segarkanTab();
}

async function aksiTerbitSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return;
  const lanjut = await konfirmasi(
    'Terbitkan Surat Jalan',
    'Stok ' + sj.items.length + ' jenis barang akan dipotong permanen dan dokumen tidak dapat diubah lagi. Lanjutkan?',
    'Terbitkan & Cetak'
  );
  if (!lanjut) return;
  const hasil = await terbitkanSuratJalan(id);
  if (!hasil.ok) {
    await tampilkanDialog('Surat Jalan tidak diterbitkan', hasil.pesan);
    return;
  }
  tampilkanToast('Surat Jalan ' + hasil.data.noSj + ' diterbitkan', 'ok');
  segarkanTab();
  bukaModalBagikan('sj', id);
}

function aturSkalaPratinjau() {
  const kertas = document.querySelector('.bagikan-kertas');
  const bingkai = document.querySelector('.bagikan-bingkai');
  if (!kertas || !bingkai) return;
  const skala = Math.min(1, kertas.clientWidth / LEBAR_HALAMAN_PX);
  bingkai.style.width = LEBAR_HALAMAN_PX + 'px';
  bingkai.style.height = TINGGI_HALAMAN_PX + 'px';
  bingkai.style.transformOrigin = 'top left';
  bingkai.style.transform = 'scale(' + skala + ')';
  kertas.querySelector('.bagikan-skala').style.height = Math.round(TINGGI_HALAMAN_PX * skala) + 'px';
}

async function bukaModalBagikan(jenis, id) {
  const hasil = getDokumenBagikan(jenis, id);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  const dok = hasil.data;
  let halaman;
  try {
    halaman = await buatHalamanPratinjau(dok);
  } catch (err) {
    return laporkanGagal(err.message);
  }
  const html = '<div class="bagikan-kertas"><div class="bagikan-skala">' +
      '<iframe class="bagikan-bingkai" title="Pratinjau ' + escapeHtml(dok.judul) + '" srcdoc="' + escapeHtml(halaman) + '"></iframe>' +
    '</div></div>' +
    '<p class="info bagikan-info"><strong>' + escapeHtml(dok.nomor) + '</strong>' + (dok.klien ? ' untuk ' + escapeHtml(dok.klien) : '') + '</p>' +
    '<p class="info" id="bagikan-status" aria-live="polite">Menyiapkan PDF...</p>' +
    '<div class="bagikan-aksi">' +
      htmlTombol('WhatsApp', 'bagikan-wa', null, 'tombol-bagikan tombol-wa') +
      htmlTombol('Pratinjau', 'bagikan-pratinjau', null, 'tombol-bagikan') +
      htmlTombol('Email', 'bagikan-email', null, 'tombol-bagikan tombol-email') +
    '</div>' +
    '<div class="modal-kaki">' + htmlTombol('Tutup', 'tutup-modal') + '</div>';
  bukaModal(dok.judul + ' Diterbitkan', html, { jenis: 'bagikan', dok: dok }, 'besar');
  aturSkalaPratinjau();
  const tombol = document.querySelectorAll('.bagikan-aksi button');
  tombol.forEach(function (b) { b.disabled = true; });
  const status = elById('bagikan-status');
  try {
    await siapkanPdfDokumen(dok);
    if (!modalState || modalState.dok !== dok) return;
    tombol.forEach(function (b) { b.disabled = false; });
    if (status) status.textContent = 'PDF siap: ' + dok.namaFile;
  } catch (err) {
    if (!modalState || modalState.dok !== dok) return;
    if (status) status.textContent = 'PDF gagal dibuat: ' + (err && err.message ? err.message : 'kesalahan tidak diketahui');
  }
}

async function jalankanBagikan(saluran) {
  if (!modalState || modalState.jenis !== 'bagikan') return;
  const hasil = await bagikanDokumen(modalState.dok, saluran);
  if (hasil.pesan) tampilkanToast(hasil.pesan, hasil.ok ? 'ok' : 'error');
}

function bukaPratinjauPdf() {
  if (!modalState || modalState.jenis !== 'bagikan') return;
  const file = getPdfSiap(modalState.dok);
  if (!file) return tampilkanToast('PDF masih disiapkan, tunggu sebentar lalu coba lagi', 'error');
  const url = URL.createObjectURL(file);
  const jendela = window.open(url, '_blank');
  setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  if (!jendela) tampilkanToast('Jendela pratinjau diblokir browser. Izinkan pop-up lalu coba lagi.', 'error');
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

const TAB_VIEW = {
  dashboard: { shell: shellDashboard, isi: isiDashboard },
  stok: { shell: shellStok, isi: isiStok },
  produksi: { shell: shellProduksi, isi: isiProduksi },
  dokumen: { shell: shellDokumen, isi: isiDokumen },
  customer: { shell: shellCustomer, isi: isiCustomer }
};

function renderTab() {
  const konten = elById('konten');
  const view = TAB_VIEW[uiState.tab];
  if (!konten || !view) return;
  const meta = {
    dashboard: ['Beranda', 'Pantau aktivitas dan prioritas perusahaan'],
    stok: ['Manajemen Stok', 'Cari dan kelola inventaris barang'],
    produksi: ['Produksi', 'Kelola produksi, repacking, dan riwayat'],
    dokumen: ['Dokumen', 'Penawaran, surat jalan, laporan servis, dan invoice'],
    customer: ['Customer', 'Pantau pelanggan dan tindak lanjut']
  }[uiState.tab];
  konten.innerHTML = '<div class="page-heading"><div><h1>' + escapeHtml(meta[0]) + '</h1><p>' + escapeHtml(meta[1]) + '</p></div></div>' + view.shell();
  view.isi();
}

function segarkanTab() {
  if (!uiState.siap) return;
  const view = TAB_VIEW[uiState.tab];
  if (view) view.isi();
}

function pindahTab(id) {
  if (!TAB_VIEW[id]) return;
  uiState.tab = id;
  renderNavigasi();
  renderTab();
  window.scrollTo(0, 0);
}

function jadwalkanRefresh() {
  if (!uiState.siap || refreshTerjadwal) return;
  refreshTerjadwal = true;
  setTimeout(function () {
    refreshTerjadwal = false;
    segarkanTab();
  }, 80);
}

function layarKesalahan(judul, pesan, bisaCobaLagi) {
  return '<div class="kartu layar-pesan"><h2>' + escapeHtml(judul) + '</h2><p>' + escapeHtml(pesan) + '</p>' +
    (bisaCobaLagi ? htmlTombol('Coba Lagi', 'muat-ulang', null, 'tombol-utama') : '') + '</div>';
}

async function mulaiAplikasi() {
  renderNavigasi();
  renderStatusKoneksi();
  const konten = elById('konten');
  if (!konten) return;
  if (!konfigurasiFirebaseTerisi()) {
    konten.innerHTML = layarKesalahan('Konfigurasi Firebase belum diisi', 'Isi FIREBASE_CONFIG di bagian atas js/storage.js lalu muat ulang halaman.', false);
    return;
  }
  konten.innerHTML = '<div class="memuat">Memuat data...</div>';
  try {
    await initStorage(jadwalkanRefresh);
    pantauKoneksi(function (online) {
      uiState.online = online;
      renderStatusKoneksi();
    });
    uiState.siap = true;
    renderTab();
  } catch (err) {
    console.error(err);
    konten.innerHTML = layarKesalahan('Gagal memuat data', err.message, true);
  }
}

const AKSI = {
  'inv-baru': function(el) { bukaFormInvoice({customerId:el.dataset.customer}); },
  'inv-pilih-sj': bukaPilihSuratJalanInvoice,
  'inv-dari-sj': function(el) { bukaFormInvoice({suratJalanId:el.dataset.id}); },
  'inv-ubah': function(el) { bukaFormInvoice({id:el.dataset.id}); },
  'inv-detail': function(el) { bukaDetailInvoice(el.dataset.id); },
  'inv-terbit': function(el) { return aksiTerbitInvoice(el.dataset.id); },
  'inv-lunas': function(el) { bukaFormLunasInvoice(el.dataset.id); },
  'inv-cetak': function(el) {
    const inv = cariRecord('invoices',el.dataset.id);
    if (!inv || inv.status !== 'Final') return laporkanGagal('Hanya Invoice Final dapat dicetak');
    const hasil = cetakInvoice(inv.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'inv-hapus': function(el) {
    const inv = cariRecord('invoices',el.dataset.id);
    if (!inv || inv.status !== 'Draft') return laporkanGagal('Hanya Invoice Draft dapat dihapus');
    return aksiHapus('Hapus Draft Invoice','Hapus Draft Invoice untuk ' + inv.klien + '?',function() { return hapusInvoice(inv.id); },function() { if (modalState && modalState.id === inv.id) tutupModal(); });
  },
  'inv-tambah-baris': function() {
    if (!modalState || modalState.jenis !== 'inv' || modalState.suratJalanId) return;
    modalState.invItems.push(barisInvoiceBaru());
    renderBarisInvoice();
  },
  'inv-hapus-baris': function(el) {
    if (!modalState || modalState.jenis !== 'inv' || modalState.suratJalanId) return;
    modalState.invItems.splice(Number(el.dataset.idx),1);
    if (!modalState.invItems.length) modalState.invItems.push(barisInvoiceBaru());
    renderBarisInvoice();
  },
  'inv-reset': function() {
    Object.assign(uiState.invoice,{cari:'',status:'',pembayaran:'',jatuhTempo:false});
    renderTab();
  },
  'produksi-maks': function () {
    const form = document.querySelector('form[data-form="produksi"]');
    if (!form) return;
    const max = hitungMaksProduksi(form.elements.produk.value);
    if (Number.isFinite(max) && max > 0) { form.elements.qty.value = max; isiPreviewProduksi(); }
  },
  tab: function (el) { if (uiState.siap) pindahTab(el.dataset.tab); },
  'lihat-menipis': function () {
    uiState.stok.cari = '';
    uiState.stok.kategori = '';
    uiState.stok.status = 'minimum';
    pindahTab('stok');
  },
  'lihat-followup': function () { Object.assign(uiState.customer,{cari:'',status:STATUS_CUSTOMER.PERLU_FOLLOW_UP,tren:'',urut:'prioritas'});pindahTab('customer'); },
  'lihat-menurun': function () { Object.assign(uiState.customer,{cari:'',status:'',tren:'turun',urut:'prioritas'});pindahTab('customer'); },
  'crm-metric': function(el){Object.assign(uiState.customer,{status:el.dataset.status,tren:el.dataset.tren});document.querySelector('[data-filter=cust-status]').value=uiState.customer.status;document.querySelector('[data-filter=cust-tren]').value=uiState.customer.tren;segarkanTab();},
  'crm-reset': function(){Object.assign(uiState.customer,{cari:'',status:'',tren:'',urut:'prioritas'});['cari','status','tren','urut'].forEach(k=>document.querySelector('[data-filter=cust-'+k+']').value=uiState.customer[k]);segarkanTab();},
  'lihat-servis': function () { bukaSubDokumen('laporan-servis'); },
  'sub-dokumen': function (el) {
    uiState.dokumen.sub = el.dataset.sub;
    renderTab();
  },
  'ke-customer': function () {
    tutupModal();
    pindahTab('customer');
  },
  'muat-ulang': function () { mulaiAplikasi(); },
  'tutup-modal': function () { tutupModal(); },
  'dialog-ok': function () { tutupDialog(true); },
  'dialog-batal': function () { tutupDialog(false); },
  'stok-status': function (el) {
    uiState.stok.status = el.dataset.status;
    const select = document.querySelector('[data-filter="stok-status"]');
    if (select) select.value = uiState.stok.status;
    isiStok();
  },
  'stok-reset': function () {
    Object.assign(uiState.stok, {cari:'',kategori:'',status:'',urut:'kode'});
    ['cari','kategori','status','urut'].forEach(function(k) { const el = document.querySelector('[data-filter="stok-' + k + '"]'); if (el) el.value = uiState.stok[k]; });
    isiStok();
  },
  'detail-barang': function(el) { bukaDetailBarang(el.dataset.id); },
  'atur-barang': function (el) { bukaModalBarang(el.dataset.id); },
  'barang-baru': function () { bukaModalBarangBaru(); },
  'tambah-baris': function () {
    if (!modalState || !modalState.items) return;
    modalState.items.push(barisBaru(modalState.jenis));
    renderBarisEditor();
    perbaruiRingkasanForm();
  },
  'hapus-baris': function (el) {
    if (!modalState || !modalState.items) return;
    modalState.items.splice(Number(el.dataset.idx), 1);
    if (!modalState.items.length) modalState.items.push(barisBaru(modalState.jenis));
    renderBarisEditor();
    perbaruiRingkasanForm();
  },
  'doc-status': function(el) { const j=el.dataset.jenis; const st=j==='sph'?uiState.penawaran:uiState.suratJalan; st.status=el.dataset.status; const sel=document.querySelector('[data-filter="'+j+'-status"]'); if(sel)sel.value=st.status;segarkanTab(); },
  'doc-reset': function(el) { const j=el.dataset.jenis; const st=j==='sph'?uiState.penawaran:uiState.suratJalan; st.status='';st.cari=''; document.querySelector('[data-filter="'+j+'-status"]').value='';document.querySelector('[data-filter="'+j+'-cari"]').value='';segarkanTab(); },
  bagikan: function (el) { return bukaModalBagikan(el.dataset.jenis, el.dataset.id); },
  'bagikan-wa': function () { return jalankanBagikan('wa'); },
  'bagikan-email': function () { return jalankanBagikan('email'); },
  'bagikan-pratinjau': function () { bukaPratinjauPdf(); },
  'sph-baru': function () { bukaFormPenawaran(null); },
  'sph-ubah': function (el) { bukaFormPenawaran(el.dataset.id); },
  'sph-status': function (el) { bukaModalStatusPenawaran(el.dataset.id); },
  'sph-cetak': function (el) {
    const hasil = cetakPenawaran(el.dataset.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'sph-hapus': function (el) {
    const q = cariRecord('quotations', el.dataset.id);
    if (!q) return;
    return aksiHapus('Hapus Penawaran', 'Hapus penawaran ' + q.noSph + ' untuk ' + q.klien + '?', function () { return hapusPenawaran(q.id); });
  },
  'sph-buat-sj': function (el) {
    const q = cariRecord('quotations', el.dataset.id);
    if (!q) return;
    bukaSubDokumen('surat-jalan');
    bukaFormSuratJalan({ noSph: q.noSph });
  },
  'sj-baru': function () { bukaFormSuratJalan({}); },
  'sj-ubah': function (el) { bukaFormSuratJalan({ id: el.dataset.id }); },
  'sj-terbit': function (el) { return aksiTerbitSuratJalan(el.dataset.id); },
  'sj-cetak': function (el) {
    const hasil = cetakSuratJalan(el.dataset.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'sj-hapus': function (el) {
    const sj = cariRecord('deliveryOrders', el.dataset.id);
    if (!sj) return;
    return aksiHapus('Hapus Draft Surat Jalan', 'Hapus draft Surat Jalan untuk ' + sj.klien + '?', function () { return hapusSuratJalan(sj.id); });
  },
  'lks-metric': function(el){const st=uiState.laporanServis;st.status=el.dataset.status;st.follow=el.dataset.follow;document.querySelector('[data-filter=lks-status]').value=st.status;document.querySelector('[data-filter=lks-follow]').value=st.follow;segarkanTab();},
  'lks-reset': function(){const st=uiState.laporanServis;Object.assign(st,{cari:'',status:'',jenis:'',follow:''});['cari','status','jenis','follow'].forEach(k=>document.querySelector('[data-filter=lks-'+k+']').value='');segarkanTab();},
  'lks-detail': function(el){bukaDetailLks(el.dataset.id);},
  'lks-baru': function (el) { bukaFormLaporanServis({ customerId: el.dataset.customer }); },
  'lks-ubah': function (el) { bukaFormLaporanServis({ id: el.dataset.id }); },
  'lks-terbit': function (el) { return aksiTerbitLaporanServis(el.dataset.id); },
  'lks-cetak': function (el) {
    const hasil = cetakLaporanServis(el.dataset.id);
    if (!hasil.ok) laporkanGagal(hasil.pesan);
  },
  'lks-hapus': function (el) {
    const lap = cariRecord('serviceReports', el.dataset.id);
    if (!lap) return;
    return aksiHapus('Hapus Draft Laporan Servis', 'Hapus draft laporan servis untuk ' + lap.klien + '?', function () { return hapusLaporanServis(lap.id); });
  },
  'lks-selesai': async function (el) {
    const hasil = await tandaiTindakLanjutSelesai(el.dataset.id, el.dataset.selesai === '1');
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    tampilkanToast(hasil.pesan, 'ok');
    segarkanTab();
  },
  'customer-baru': function () { bukaFormCustomer(null, false); },
  'customer-ubah': function (el) { bukaFormCustomer(el.dataset.id, el.dataset.detail === '1'); },
  'customer-detail': function (el) { bukaDetailCustomer(el.dataset.id); },
  'customer-aktif': async function (el) {
    const hasil = await ubahStatusAktifCustomer(el.dataset.id, el.dataset.aktif === '1');
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    tampilkanToast(hasil.pesan, 'ok');
    segarkanTab();
    bukaDetailCustomer(el.dataset.id);
  },
  'hapus-barang': function (el) {
    const item = cariRecord('masterItems', el.dataset.id);
    if (!item) return;
    return aksiHapus('Hapus Barang', 'Hapus barang ' + item.kode + ' - ' + namaLengkap(item) + ' dari daftar stok?\nDokumen lama tetap bisa dicetak.', function () { return hapusBarang(item.id); }, tutupModal);
  },
  'customer-hapus': function (el) {
    const c = cariRecord('customers', el.dataset.id);
    if (!c) return;
    return aksiHapus('Hapus Customer', 'Hapus customer ' + c.nama + ' beserta catatan follow up-nya?', function () { return hapusCustomer(c.id); }, tutupModal);
  },
  'followup-baru': function (el) { bukaFormFollowUp(el.dataset.id, el.dataset.detail === '1'); },
  'followup-hapus': function (el) {
    const customerId = el.dataset.customer;
    return aksiHapus('Hapus Catatan Follow Up', 'Hapus catatan follow up ini?', function () { return hapusFollowUp(el.dataset.id); }, function () { bukaDetailCustomer(customerId); });
  },
  'unduh-backup': function () { return unduhBackupJson(); },
  'pilih-berkas-backup': function () {
    const input = elById('berkas-backup');
    if (input) input.click();
  }
};

const FORM = {
  inv: simpanFormInvoice,
  'inv-pilih-sj': function(form) { bukaFormInvoice({suratJalanId:form.elements.suratJalanId.value}); },
  'inv-lunas': simpanFormLunasInvoice,
  barang: simpanFormBarang,
  'barang-baru': simpanFormBarangBaru,
  produksi: simpanFormProduksi,
  sph: simpanFormPenawaran,
  'sph-status': simpanFormStatusPenawaran,
  sj: simpanFormSuratJalan,
  lks: simpanFormLaporanServis,
  customer: simpanFormCustomer,
  followup: simpanFormFollowUp
};

const FILTER = {
  'inv-cari': function(el) { uiState.invoice.cari = el.value; },
  'inv-status': function(el) { uiState.invoice.status = el.value; },
  'inv-pembayaran': function(el) { uiState.invoice.pembayaran = el.value; },
  'inv-jatuh-tempo': function(el) { uiState.invoice.jatuhTempo = el.checked; },
  'prod-cari': function(el) { uiState.produksiRiwayat.cari = el.value; },
  'prod-periode': function(el) { uiState.produksiRiwayat.periode = el.value; },
  'stok-cari': function (el) { uiState.stok.cari = el.value; },
  'stok-kategori': function (el) { uiState.stok.kategori = el.value; },
  'stok-status': function (el) { uiState.stok.status = el.value; },
  'stok-urut': function (el) { uiState.stok.urut = el.value; },
  'sph-cari': function (el) { uiState.penawaran.cari = el.value; },
  'sph-status': function (el) { uiState.penawaran.status = el.value; },
  'sj-cari': function (el) { uiState.suratJalan.cari = el.value; },
  'sj-status': function (el) { uiState.suratJalan.status = el.value; },
  'lks-cari': function (el) { uiState.laporanServis.cari = el.value; },
  'lks-status': function (el) { uiState.laporanServis.status = el.value; },
  'lks-follow': function(el){uiState.laporanServis.follow=el.value;},
  'lks-jenis': function (el) { uiState.laporanServis.jenis = el.value; },
  'cust-cari': function (el) { uiState.customer.cari = el.value; },
  'cust-status': function (el) { uiState.customer.status = el.value; },
  'cust-tren': function(el){uiState.customer.tren=el.value;},
  'cust-urut': function(el){uiState.customer.urut=el.value;}
};

function tanganiKlik(e) {
  const target = e.target;
  if (target.classList && target.classList.contains('modal-lapis') && target.parentNode && target.parentNode.id === 'dialog-root') {
    tutupDialog(false);
    return;
  }
  const el = target.closest ? target.closest('[data-aksi]') : null;
  if (!el) return;
  const fn = AKSI[el.dataset.aksi];
  if (!fn) return;
  Promise.resolve().then(function () { return fn(el); }).catch(laporkanKesalahan);
}

function tanganiSubmit(e) {
  const form = e.target;
  if (!form.dataset || !form.dataset.form) return;
  e.preventDefault();
  const penangan = FORM[form.dataset.form];
  if (!penangan || form.dataset.sibuk === '1') return;
  form.dataset.sibuk = '1';
  kunciTombol(form, true);
  Promise.resolve().then(function () { return penangan(form); }).catch(laporkanKesalahan).then(function () {
    form.dataset.sibuk = '0';
    kunciTombol(form, false);
  });
}

function tanganiPerubahan(e) {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.docPicker) { if(e.type==='input')filterDocPicker(t);return; }
  if (t.dataset.filter && FILTER[t.dataset.filter]) {
    if ((t.dataset.filter === 'stok-cari' && t.value === uiState.stok.cari)||(t.dataset.filter==='sph-cari'
          &&t.value===uiState.penawaran.cari)||(t.dataset.filter==='sj-cari'&&t.value===uiState.suratJalan.cari)
        ||(t.dataset.filter==='lks-cari'&&t.value===uiState.laporanServis.cari)||(t.dataset.filter==='cust-cari'
          &&t.value===uiState.customer.cari)) return;
    FILTER[t.dataset.filter](t);
    if (t.dataset.filter.indexOf("prod-") === 0) { isiRiwayatProduksi(); return; }
    segarkanTab();
    return;
  }
  if (t.closest('form[data-form="inv"]')) {
    if (t.dataset.invField && modalState && modalState.jenis === 'inv') {
      const baris = t.closest('[data-inv-baris]');
      const item = baris && modalState.invItems[Number(baris.dataset.invBaris)];
      if (item && (!modalState.suratJalanId || t.dataset.invField === 'harga')) item[t.dataset.invField] = t.value;
      perbaruiTotalInvoice();
    } else if (t.name === 'kenaPpn') perbaruiTotalInvoice();
    else if ('pilihCustomer' in t.dataset && e.type === 'change') tanganiPilihCustomer(t);
    return;
  }
  if (t.closest('[data-baris]')) {
    tanganiInputBaris(t);
    return;
  }
  if (t.closest('form[data-form="produksi"]')) {
    if (t.name === "qty" || t.name === "produk") isiPreviewProduksi();
    return;
  }
  if (t.closest('form[data-form="sph"]') && (t.name === 'tanggal' || t.name === 'kenaPpn')) {
    perbaruiRingkasanForm();
    return;
  }
  if(t.closest('form[data-form="lks"]')) {if('pilihCustomer' in t.dataset && e.type==='change')tanganiPilihCustomer(t);perbaruiRingkasanForm();return;}
  if ('pilihCustomer' in t.dataset && e.type === 'change') {
    tanganiPilihCustomer(t);
    return;
  }
  if ('tarikSph' in t.dataset && e.type === 'change') {
    tarikDariPenawaran(t.value);
    return;
  }
  if (t.id === 'berkas-backup' && e.type === 'change') {
    pulihkanDariBerkas(t).catch(laporkanKesalahan);
  }
}

function tanganiTombolKeyboard(e) {
  if (e.key !== 'Escape') return;
  if (dialogResolver) tutupDialog(false);
  else if (modalState) tutupModal();
}

document.addEventListener('click', tanganiKlik);
document.addEventListener('submit', tanganiSubmit);
document.addEventListener('input', tanganiPerubahan);
document.addEventListener('change', tanganiPerubahan);
document.addEventListener('keydown', tanganiTombolKeyboard);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mulaiAplikasi);
} else {
  mulaiAplikasi();
}