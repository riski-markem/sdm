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
    customer: ['Customer', 'Pantau pelanggan dan tindak lanjut'],
    keuangan: ['Keuangan', 'Laba rugi, pembelian, dan biaya']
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
  'inv-tambah-jasa': function() {
    if (!modalState || modalState.jenis !== 'inv') return;
    modalState.invItems.push(barisJasaInvoiceBaru());
    renderBarisInvoice();
  },
  'inv-hapus-baris': function(el) {
    if (!modalState || modalState.jenis !== 'inv') return;
    const idx = Number(el.dataset.idx);
    const baris = modalState.invItems[idx];
    if (!baris || (modalState.suratJalanId && baris.jenis !== 'jasa')) return;
    modalState.invItems.splice(idx,1);
    if (!modalState.invItems.length) modalState.invItems.push(barisInvoiceBaru());
    renderBarisInvoice();
  },
  'prod-riwayat': function () { bukaRiwayatProduksi(); },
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
  'crm-metric': function (el) {
    Object.assign(uiState.customer, { status: el.dataset.status, tren: el.dataset.tren });
    ['status', 'tren'].forEach(function (k) {
      const kontrol = document.querySelector('[data-filter="cust-' + k + '"]');
      if (kontrol) kontrol.value = uiState.customer[k];
    });
    segarkanTab();
  },
  'cust-tab': function (el) {
    const akar = el.closest('.crm-detail');
    if (!akar) return;
    akar.querySelectorAll('[data-cust-tab]').forEach(function (tombol) {
      tombol.setAttribute('aria-pressed', String(tombol === el));
    });
    akar.querySelectorAll('[data-cust-panel]').forEach(function (panel) {
      panel.hidden = panel.dataset.custPanel !== el.dataset.custTab;
    });
  },
  'crm-reset': function () {
    Object.assign(uiState.customer, { cari: '', status: '', tren: '', urut: 'prioritas' });
    ['cari', 'status', 'tren', 'urut'].forEach(function (k) {
      const kontrol = document.querySelector('[data-filter="cust-' + k + '"]');
      if (kontrol) kontrol.value = uiState.customer[k];
    });
    segarkanTab();
  },
  'lihat-servis': function () {
    uiState.dokumen.cari = '';
    uiState.dokumen.draft = false;
    uiState.laporanServis.follow = 'perhatian';
    bukaSubDokumen('laporan-servis');
  },
  'dok-buat': function () { bukaMenuBuatDokumen(); },
  'sub-dokumen': function (el) {
    uiState.dokumen.sub = el.dataset.sub;
    uiState.invoice.pembayaran = '';
    uiState.invoice.jatuhTempo = false;
    uiState.laporanServis.follow = '';
    segarkanTab();
  },
  'dok-draft': function () {
    uiState.dokumen.draft = !uiState.dokumen.draft;
    segarkanTab();
  },
  'dok-inv-bayar': function () {
    uiState.invoice.pembayaran = uiState.invoice.pembayaran === 'Belum Lunas' ? '' : 'Belum Lunas';
    segarkanTab();
  },
  'dok-inv-lewat': function () {
    uiState.invoice.jatuhTempo = !uiState.invoice.jatuhTempo;
    segarkanTab();
  },
  'dok-lks-perhatian': function () {
    uiState.laporanServis.follow = uiState.laporanServis.follow === 'perhatian' ? '' : 'perhatian';
    segarkanTab();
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
  'bagikan-langsung': function (el) { return bagikanLangsung(el); },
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

if (typeof AKSI_KEUANGAN !== 'undefined') {
  Object.assign(AKSI, AKSI_KEUANGAN);
  Object.assign(FORM, FORM_KEUANGAN);
  TAB_VIEW.keuangan = { shell: shellKeuangan, isi: isiKeuangan };
}

const FILTER = {
  'dok-cari': function (el) { uiState.dokumen.cari = el.value; },
  'prod-cari': function(el) { uiState.produksiRiwayat.cari = el.value; },
  'prod-periode': function(el) { uiState.produksiRiwayat.periode = el.value; },
  'stok-cari': function (el) { uiState.stok.cari = el.value; },
  'stok-kategori': function (el) { uiState.stok.kategori = el.value; },
  'stok-status': function (el) { uiState.stok.status = el.value; },
  'stok-urut': function (el) { uiState.stok.urut = el.value; },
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
    if ((t.dataset.filter === 'stok-cari' && t.value === uiState.stok.cari) ||
        (t.dataset.filter === 'dok-cari' && t.value === uiState.dokumen.cari) ||
        (t.dataset.filter === 'cust-cari' && t.value === uiState.customer.cari)) return;
    FILTER[t.dataset.filter](t);
    if (t.dataset.filter.indexOf("prod-") === 0) { isiRiwayatProduksi(); return; }
    segarkanTab();
    return;
  }
  if (t.closest('form[data-form="inv"]')) {
    if (t.dataset.invField && modalState && modalState.jenis === 'inv') {
      const baris = t.closest('[data-inv-baris]');
      const item = baris && modalState.invItems[Number(baris.dataset.invBaris)];
      if (item && (item.jenis === 'jasa' || !modalState.suratJalanId || t.dataset.invField === 'harga')) item[t.dataset.invField] = t.value;
      perbaruiTotalInvoice();
    } else if (t.name === 'kenaPpn' || t.name === 'tampilPpn') perbaruiTotalInvoice();
    else if (NAMA_FIELD_SKEMA_INV.includes(t.name)) {
      perbaruiSkemaInvoice();
      perbaruiTotalInvoice();
    } else if ('pilihCustomer' in t.dataset && e.type === 'change') tanganiPilihCustomer(t);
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
  if (t.closest('form[data-form="sph"]') && (t.name === 'tanggal' || t.name === 'kenaPpn' || t.name === 'tampilPpn')) {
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
