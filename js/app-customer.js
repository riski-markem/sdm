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
  return '<span class="' + (tren.menurun ? 'teks-bahaya' : '') + '">' + tanda + formatAngka(tren.persen) + '%</span>' +
    '<div class="sub">' + formatAngka(tren.sekarang) + ' vs ' + formatAngka(tren.sebelumnya) + '</div>';
}

function crmDate(date) { return date?formatTanggalIndonesia(date):'Belum ada'; }
function crmTrend(tren) {
  const max=Math.max(tren.sekarang,tren.sebelumnya,1);
  const bar=(label,n)=>'<div class="crm-bar-row"><span>'+label+'</span><div class="crm-bar-track"><i style="width:'+Math.max(0,Math.min(100,n/max*100))+'%"></i></div><strong>'+formatAngka(n)+'</strong></div>';
  return '<div class="crm-trend"><div class="crm-trend-title"><span>Tren volume cairan</span><strong class="'
    +(tren.menurun?'teks-bahaya':'')+'">'+(tren.persen===null?'Tanpa pembanding':(tren.persen>0?'+':'')+formatAngka(tren.persen)
      +'%')+'</strong></div>'+bar('90 hari ini',tren.sekarang)+bar('90 hari lalu',tren.sebelumnya)+'</div>';
}
function crmChip(label, status, tren, jumlah) {
  const st = uiState.customer;
  const aktif = st.status === status && st.tren === tren;
  return '<button type="button" class="dok-chip" aria-pressed="' + aktif + '" data-aksi="crm-metric" data-status="' + escapeHtml(status) +
    '" data-tren="' + tren + '">' + escapeHtml(label) + ' <span>' + jumlah + '</span></button>';
}

function crmMetrics(all) {
  const perlu = all.filter(function (r) { return r.ringkasan.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP; }).length;
  const turun = all.filter(function (r) { return r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun; }).length;
  return '<div class="dok-chip-baris">' + crmChip('Semua', '', '', all.length) + crmChip('Perlu follow up', STATUS_CUSTOMER.PERLU_FOLLOW_UP, '', perlu) +
    crmChip('Menurun', '', 'turun', turun) + '</div>';
}

function shellCustomer() {
  return '<div class="dok-atas"><input type="search" class="input" aria-label="Cari customer" placeholder="Cari nama, alias, PIC, telepon" data-filter="cust-cari" value="' +
    escapeHtml(uiState.customer.cari) + '">' + htmlTombol('+ Tambah', 'customer-baru', null, 'tombol-utama dok-buat-tombol') +
    '</div><div id="crm-summary"></div><div id="isi-customer"></div>';
}

function crmTitik(status) {
  const peta = { 'Perlu Follow Up': 'bahaya', Ditunda: 'info', Normal: 'ok' };
  return peta[status] || 'netral';
}

function crmLabelStatus(m) {
  const bagian = [];
  if (m.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP) bagian.push('Terlambat ' + m.hariTerlambat + ' hari');
  else if (m.status === STATUS_CUSTOMER.DITUNDA) bagian.push('Ditunda');
  else if (m.status === STATUS_CUSTOMER.NONAKTIF) bagian.push('Nonaktif');
  else if (m.status === STATUS_CUSTOMER.BELUM_ORDER) bagian.push('Belum order');
  if (m.status !== STATUS_CUSTOMER.NONAKTIF && m.tren.menurun) bagian.push('Menurun');
  return bagian.join(' · ');
}

function crmBaris(r) {
  const c = r.customer;
  const m = r.ringkasan;
  const order = m.terakhirOrder ? 'Order ' + teksHariLalu(m.hariSejak) : 'Belum ada order';
  return '<button type="button" class="cust-baris" data-aksi="customer-detail" data-id="' + escapeHtml(c.id) + '"><span class="cust-info"><span class="cust-nama">' +
    escapeHtml(c.nama) + '</span><span class="cust-sub">' + escapeHtml(c.pic || 'PIC belum diisi') + ' · ' + escapeHtml(order) +
    '</span></span><span class="cust-status"><span class="cust-label">' + escapeHtml(crmLabelStatus(m)) + '</span><span class="cust-titik cust-titik-' +
    crmTitik(m.status) + '" role="img" aria-label="' + escapeHtml(m.status) + '"></span></span></button>';
}

function isiCustomer() {
  const all = getDaftarCustomer();
  const st = uiState.customer;
  const kata = st.cari.trim().toLowerCase();
  isiElemen('crm-summary', crmMetrics(all));
  const list = all.filter(function (r) {
    const c = r.customer;
    const m = r.ringkasan;
    if (kata && ![c.nama, c.alias, c.pic, c.telepon, c.alamat].join(' ').toLowerCase().includes(kata)) return false;
    if (st.status && m.status !== st.status) return false;
    if (st.tren === 'turun') return m.status !== STATUS_CUSTOMER.NONAKTIF && m.tren.menurun;
    return true;
  });
  const kosong = '<div class="kosong">' + (all.length ? 'Tidak ada customer sesuai pencarian atau filter.' : 'Belum ada customer. Ketuk Tambah untuk memulai.') + '</div>';
  isiElemen('isi-customer', '<p class="dok-hitung" aria-live="polite">' + list.length + ' customer</p>' +
    (list.length ? '<div class="dok-daftar">' + list.map(crmBaris).join('') + '</div>' : kosong));
}

function itemDetail(label, nilaiHtml) {
  return '<div class="detail-item"><div class="detail-label">' + escapeHtml(label) + '</div><div>' + nilaiHtml + '</div></div>';
}

function bukaDetailCustomer(id, tab) {
  const c = cariRecord('customers', id);
  if (!c) return laporkanGagal('Customer tidak ditemukan');
  const m = hitungRingkasanCustomer(c, tanggalHariIni());
  const aktif = c.aktif !== false;
  const quotes = dataApp.quotations.filter(function (q) { return cocokKlien(c, q); }).sort(urutTanggalMenurun);
  const orders = getRiwayatOrderCustomer(c.id);
  const services = getRiwayatServisCustomer(c.id);
  const follow = getRiwayatFollowUp(c.id);
  const invoices = getRiwayatInvoiceCustomer(c.id);
  const tagihan = hitungRingkasanTagihanCustomer(c);
  const kecil = 'tombol-kecil';
  const list = function (rows, kosong) { return rows.length ? '<div class="crm-history">' + rows.join('') + '</div>' : '<div class="kosong">' + kosong + '</div>'; };
  const entry = function (judul, sub, isi, aksi) {
    return '<article class="crm-entry"><div><strong>' + judul + '</strong><div class="sub">' + sub + '</div></div><div class="crm-entry-body">' + isi + '</div>' + (aksi || '') + '</article>';
  };
  const bagian = function (label, jumlah, isi) { return '<section class="crm-section"><h3>' + label + ' <span class="crm-count">' + jumlah + '</span></h3>' + isi + '</section>'; };

  const grid = '<div class="detail-grid">' +
    itemDetail('Order terakhir', m.terakhirOrder ? formatTanggalIndonesia(m.terakhirOrder) + ' (' + escapeHtml(teksHariLalu(m.hariSejak)) + ')' : '-') +
    itemDetail('Jadwal order berikut', m.jadwalOrderBerikut ? formatTanggalIndonesia(m.jadwalOrderBerikut) : '-') +
    itemDetail('Batas tanpa order', m.interval + ' hari') +
    itemDetail('Pantau', escapeHtml(labelPantau(c.pantau))) +
    itemDetail('Jumlah order', escapeHtml(m.jumlahOrder)) +
    itemDetail('Tren 90 hari', htmlTren(m.tren)) +
    itemDetail('Telepon', escapeHtml(c.telepon || '-')) +
    itemDetail('NPWP', escapeHtml(c.npwp || '-')) +
    itemDetail('NITKU', escapeHtml(c.nitku || '-')) +
    itemDetail('Alamat', escapeHtml(c.alamat || '-')) +
    itemDetail('Alias', escapeHtml(c.alias || '-')) +
    '</div>' + (c.catatan ? '<p class="info">' + escapeHtml(c.catatan) + '</p>' : '');

  const quoteList = list(quotes.slice(0, 10).map(function (q) {
    return entry(escapeHtml(q.noSph || 'Draft'), crmDate(q.tanggal), badgeStatus(q.status, isPenawaranKedaluwarsa(q)) + ' <strong>' + formatRupiah(q.grandTotal) + '</strong>',
      htmlTombol('Cetak', 'sph-cetak', { id: q.id }, kecil));
  }), 'Belum ada penawaran');
  const orderList = list(orders.slice(0, 10).map(function (o) {
    return entry(escapeHtml(o.noSj || '-'), crmDate(o.tanggal), escapeHtml((o.items || []).map(function (i) { return i.nama + ' × ' + formatAngka(i.qty); }).join(', ')),
      htmlTombol('Cetak ulang', 'sj-cetak', { id: o.id }, kecil));
  }), 'Belum ada Surat Jalan final');
  const invoiceList = list(invoices.slice(0, 10).map(function (i) {
    return entry(escapeHtml(i.noInvoice || 'DRAFT'), crmDate(i.tanggal) + ' · Jatuh tempo: ' + crmDate(i.jatuhTempo), badgeInvoice(i) + ' <strong>' + formatRupiah(i.grandTotal) + '</strong>',
      htmlTombol('Detail', 'inv-detail', { id: i.id }, kecil));
  }), 'Belum ada Invoice');
  const tagihanHtml = '<div class="detail-grid">' + itemDetail('Total tagihan', formatRupiah(tagihan.totalTagihan)) + itemDetail('Lunas', formatRupiah(tagihan.totalLunas)) +
    itemDetail('Piutang', formatRupiah(tagihan.totalBelumLunas)) + itemDetail('Lewat jatuh tempo', formatRupiah(tagihan.totalJatuhTempo)) + '</div>';
  const serviceList = list(services.slice(0, 10).map(function (l) {
    return entry(escapeHtml(l.noLaporan || 'DRAFT'), crmDate(l.tanggal) + ' · ' + escapeHtml(l.jenisKunjungan || '-'),
      escapeHtml(l.unitMesin || '-') + ' ' + badgeStatus(l.status) + ' ' + lksCondition(l) + ' ' + lksFollowBadge(l), htmlTombol('Detail', 'lks-detail', { id: l.id }, kecil));
  }), 'Belum ada laporan servis');
  const followList = list(follow.map(function (f) {
    return entry(escapeHtml(f.alasan), crmDate(f.tanggal) + ' · ' + escapeHtml(f.petugas || '-'),
      escapeHtml(f.hasil || '-') + (f.tanggalFollowUpBerikut ? '<div class="sub">Jadwal berikut: ' + crmDate(f.tanggalFollowUpBerikut) + '</div>' : ''),
      htmlTombol('Hapus', 'followup-hapus', { id: f.id, customer: c.id }, kecil + ' tombol-bahaya'));
  }), 'Belum ada catatan follow up');

  const panel = {
    ringkasan: crmTrend(m.tren) + grid,
    follow: followList,
    dokumen: '<p class="crm-hint">Hingga 10 dokumen terbaru per jenis. Order berasal dari Surat Jalan final, bukan pembayaran.</p>' +
      bagian('Penawaran', quotes.length, quoteList) + bagian('Pengiriman final', orders.length, orderList) + bagian('Invoice', invoices.length, tagihanHtml + invoiceList),
    servis: serviceList
  };
  const label = {
    ringkasan: 'Ringkasan',
    follow: 'Follow up (' + follow.length + ')',
    dokumen: 'Dokumen (' + (quotes.length + orders.length + invoices.length) + ')',
    servis: 'Servis (' + services.length + ')'
  };
  const awal = panel[tab] ? tab : 'ringkasan';
  const tombolTab = Object.keys(panel).map(function (k) {
    return '<button type="button" class="dok-chip" aria-pressed="' + (k === awal) + '" data-aksi="cust-tab" data-cust-tab="' + k + '">' + escapeHtml(label[k]) + '</button>';
  }).join('');
  const isiPanel = Object.keys(panel).map(function (k) {
    return '<div data-cust-panel="' + k + '"' + (k === awal ? '' : ' hidden') + '>' + panel[k] + '</div>';
  }).join('');

  const aksi = '<div class="aksi-grup">' +
    htmlTombol('Catat Follow Up', 'followup-baru', { id: c.id, detail: '1' }, 'tombol-utama') +
    htmlTombol('Ubah', 'customer-ubah', { id: c.id, detail: '1' }) + '</div>' +
    '<details class="crm-lainnya"><summary>Lainnya</summary><div class="aksi-grup">' +
    htmlTombol('Buat Laporan Servis', 'lks-baru', { customer: c.id }) +
    htmlTombol('Buat Invoice', 'inv-baru', { customer: c.id }) +
    htmlTombol(aktif ? 'Nonaktifkan' : 'Aktifkan', 'customer-aktif', { id: c.id, aktif: aktif ? '0' : '1' }) +
    htmlTombol('Hapus', 'customer-hapus', { id: c.id }, 'tombol-bahaya') + '</div></details>';

  const html = '<div class="crm-detail"><div class="crm-profile-head"><div><strong>' + escapeHtml(c.nama) + '</strong><div class="sub">' +
    escapeHtml(c.pic || 'PIC belum diisi') + '</div></div>' + badgeStatus(m.status) + '</div>' + aksi +
    '<div class="dok-chip-baris crm-tab">' + tombolTab + '</div>' + isiPanel + '</div>';
  bukaModal(c.nama, html, { jenis: 'customer-detail', id: c.id }, 'besar');
}

function bukaFormCustomer(id, dariDetail) {
  const c = id ? cariRecord('customers', id) : null;
  if (id && !c) return laporkanGagal('Customer tidak ditemukan');
  const d = c || { nama: '', alias: '', alamat: '', pic: '', telepon: '', npwp: '', nitku: '', catatan: '', intervalOrderHari: INTERVAL_ORDER_DEFAULT, pantau: 'cairan', aktif: true };
  const html = '<form data-form="customer" class="doc-form crm-form"><p class="doc-form-intro">Lengkapi identitas customer dan aturan pemantauan order.</p><h3 class="doc-form-section">1 · Identitas & kontak</h3>' +
    fieldHtml('Nama customer', '<input class="input" type="text" name="nama" required maxlength="120" value="' + escapeHtml(d.nama) + '">') +
    fieldHtml('Alias (nama lain di dokumen)', '<input class="input" type="text" name="alias" maxlength="300" placeholder="Pisahkan dengan koma, contoh: Pabrik A, PT Pabrik A" value="' + escapeHtml(d.alias || '') + '">') +
    fieldHtml('Alamat', '<textarea class="input" name="alamat" rows="2">' + escapeHtml(d.alamat || '') + '</textarea>') +
    '<div class="baris-form">' +
      fieldHtml('PIC', '<input class="input" type="text" name="pic" maxlength="120" value="' + escapeHtml(d.pic || '') + '">') +
      fieldHtml('Telepon', '<input class="input" type="tel" name="telepon" maxlength="40" value="' + escapeHtml(d.telepon || '') + '">') +
    '</div>' +
    '<div class="baris-form">' +
      fieldHtml('NPWP (16 digit)', '<input class="input" type="text" name="npwp" inputmode="numeric" maxlength="24" placeholder="Opsional" value="' + escapeHtml(d.npwp || '') + '">') +
      fieldHtml('NITKU (22 digit)', '<input class="input" type="text" name="nitku" inputmode="numeric" maxlength="30" placeholder="Opsional, untuk cabang atau pabrik" value="' + escapeHtml(d.nitku || '') + '">') +
    '</div>' +
    '<p class="info">NPWP dan NITKU dicetak di Invoice agar cocok dengan Faktur Pajak. NITKU terdiri dari NPWP 16 digit ditambah 6 digit.</p>' +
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
    npwp: f.npwp.value,
    nitku: f.nitku.value,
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
  if (kembali) bukaDetailCustomer(customerId, 'follow');
}
