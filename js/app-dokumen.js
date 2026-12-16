const JENIS_DOKUMEN = {
  penawaran: 'Penawaran',
  'surat-jalan': 'Surat Jalan',
  'laporan-servis': 'Laporan Servis',
  invoice: 'Invoice'
};

function aksiPenawaranHtml(q) {
  const kecil = 'tombol-kecil';
  const aksi = [JENIS_BAGIKAN.sph.layak(q) ? htmlAksiBagikan('sph', q.id) : htmlTombol('Cetak', 'sph-cetak', { id: q.id }, kecil)];
  if (q.status !== 'Disetujui') aksi.push(htmlTombol('Ubah', 'sph-ubah', { id: q.id }, kecil));
  aksi.push(htmlTombol('Status', 'sph-status', { id: q.id }, kecil));
  if (q.status === 'Disetujui') aksi.push(htmlTombol('Buat SJ', 'sph-buat-sj', { id: q.id }, kecil + ' tombol-utama'));
  if (q.status === 'Draft') aksi.push(htmlTombol('Hapus', 'sph-hapus', { id: q.id }, kecil + ' tombol-bahaya'));
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function aksiSuratJalanHtml(sj) {
  const kecil = 'tombol-kecil';
  const aksi = [];
  if (sj.status === 'Draft') {
    aksi.push(htmlTombol('Terbitkan & Cetak', 'sj-terbit', { id: sj.id }, kecil + ' tombol-utama'));
    aksi.push(htmlTombol('Pratinjau', 'bagikan-langsung', { jenis: 'sj', id: sj.id, saluran: 'pratinjau', draf: '1' }, kecil));
    aksi.push(htmlTombol('Ubah', 'sj-ubah', { id: sj.id }, kecil));
    aksi.push(htmlTombol('Hapus', 'sj-hapus', { id: sj.id }, kecil + ' tombol-bahaya'));
  } else {
    aksi.push(JENIS_BAGIKAN.sj.layak(sj) ? htmlAksiBagikan('sj', sj.id) : htmlTombol('Cetak Ulang', 'sj-cetak', { id: sj.id }, kecil));
    const inv = invoiceUntukSuratJalan(sj.id);
    aksi.push(inv ? htmlTombol('Lihat Invoice', 'inv-detail', { id: inv.id }, kecil) : htmlTombol('Buat Invoice', 'inv-dari-sj', { id: sj.id }, kecil + ' tombol-utama'));
  }
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function itemDokumenPenawaran(q) {
  return {
    jenis: 'penawaran', id: q.id, nomor: q.noSph, tanggal: q.tanggal, klien: q.klien,
    nilai: formatRupiah(q.grandTotal), badge: badgeStatus(q.status, isPenawaranKedaluwarsa(q)),
    rincian: [['PIC', escapeHtml(q.pic || '-')], ['Berlaku sampai', formatTanggalIndonesia(q.berlakuSampai)]],
    aksi: aksiPenawaranHtml(q)
  };
}

function itemDokumenSuratJalan(sj) {
  return {
    jenis: 'surat-jalan', id: sj.id, nomor: sj.noSj || 'DRAFT', tanggal: sj.tanggal, klien: sj.klien,
    nilai: '', badge: badgeStatus(sj.status),
    rincian: [['Ref. Penawaran', escapeHtml(sj.refSph || '-')], ['Pengirim', escapeHtml(sj.kurirTeknisi || '-')]],
    aksi: aksiSuratJalanHtml(sj)
  };
}

function itemDokumenServis(lap) {
  const tindakLanjut = lap.tanggalTindakLanjut ? formatTanggalIndonesia(lap.tanggalTindakLanjut) : 'Belum dijadwalkan';
  return {
    jenis: 'laporan-servis', id: lap.id, nomor: lap.noLaporan || 'DRAFT', tanggal: lap.tanggal, klien: lap.klien,
    nilai: '', badge: badgeStatus(lap.status) + ' ' + lksFollowBadge(lap),
    rincian: [
      ['Unit', escapeHtml(lap.unitMesin || 'Belum diisi') + (lap.serialUnit ? ' · SN ' + escapeHtml(lap.serialUnit) : '')],
      ['Kunjungan', escapeHtml(lap.jenisKunjungan || '-')],
      ['Teknisi', escapeHtml(lap.teknisi || '-')],
      ['Kondisi akhir', lksCondition(lap)],
      ['Tindak lanjut', tindakLanjut]
    ],
    aksi: lksActions(lap)
  };
}

function itemDokumenInvoice(inv) {
  const syarat = labelSyaratInvoice(inv);
  return {
    jenis: 'invoice', id: inv.id, nomor: inv.noInvoice || 'DRAFT', tanggal: inv.tanggal, klien: inv.klien,
    nilai: formatRupiah(inv.grandTotal), badge: badgeInvoice(inv),
    rincian: [
      ['Skema', escapeHtml(LABEL_SKEMA_INV[skemaInvoice(inv)])],
      ['Jatuh tempo', formatTanggalIndonesia(inv.jatuhTempo) + (syarat ? ' (' + escapeHtml(syarat) + ')' : '')],
      ['Ref. Surat Jalan', escapeHtml(inv.refSj || '-')]
    ],
    aksi: aksiInvoiceHtml(inv)
  };
}

function getDaftarDokumen() {
  const st = uiState.dokumen;
  const filter = { cari: st.cari };
  const tampil = function (jenis) { return !st.sub || st.sub === jenis; };
  const aktif = function (jenis) { return st.sub === jenis; };
  const lolos = function (rec) { return !st.draft || rec.status === 'Draft'; };
  const hasil = [];
  if (tampil('penawaran')) getDaftarPenawaran(filter).filter(lolos).forEach(function (q) { hasil.push(itemDokumenPenawaran(q)); });
  if (tampil('surat-jalan')) getDaftarSuratJalan(filter).filter(lolos).forEach(function (sj) { hasil.push(itemDokumenSuratJalan(sj)); });
  if (tampil('laporan-servis')) {
    getDaftarLaporanServis(filter).filter(lolos).filter(function (lap) {
      return !aktif('laporan-servis') || lksMatchFollow(lap, uiState.laporanServis.follow);
    }).forEach(function (lap) { hasil.push(itemDokumenServis(lap)); });
  }
  if (tampil('invoice')) {
    const saring = aktif('invoice') ? { cari: st.cari, pembayaran: uiState.invoice.pembayaran, jatuhTempo: uiState.invoice.jatuhTempo } : filter;
    getDaftarInvoice(saring).filter(lolos).forEach(function (inv) { hasil.push(itemDokumenInvoice(inv)); });
  }
  return hasil.sort(function (a, b) {
    return String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.nomor).localeCompare(String(a.nomor));
  });
}

function htmlChipDokumen(label, aksi, data, aktif) {
  const atribut = Object.keys(data || {}).map(function (k) { return ' data-' + k + '="' + escapeHtml(data[k]) + '"'; }).join('');
  return '<button type="button" class="dok-chip" aria-pressed="' + (aktif ? 'true' : 'false') + '" data-aksi="' + aksi + '"' + atribut + '>' + escapeHtml(label) + '</button>';
}

function htmlFilterDokumen() {
  const st = uiState.dokumen;
  const jenis = [{ id: '', label: 'Semua' }].concat(SUB_DOKUMEN).map(function (t) {
    return htmlChipDokumen(t.label, 'sub-dokumen', { sub: t.id }, st.sub === t.id);
  }).join('');
  const lanjut = [htmlChipDokumen('Draft', 'dok-draft', null, st.draft)];
  if (st.sub === 'invoice') {
    lanjut.push(htmlChipDokumen('Belum lunas', 'dok-inv-bayar', null, uiState.invoice.pembayaran === 'Belum Lunas'));
    lanjut.push(htmlChipDokumen('Lewat jatuh tempo', 'dok-inv-lewat', null, uiState.invoice.jatuhTempo));
  }
  if (st.sub === 'laporan-servis') {
    lanjut.push(htmlChipDokumen('Perlu perhatian', 'dok-lks-perhatian', null, uiState.laporanServis.follow === 'perhatian'));
  }
  return '<div class="dok-chip-baris">' + jenis + '</div><div class="dok-chip-baris dok-chip-lanjut">' + lanjut.join('') + '</div>';
}

function htmlKartuDokumen(d) {
  const rincian = d.rincian.map(function (r) {
    return '<div><dt>' + escapeHtml(r[0]) + '</dt><dd>' + r[1] + '</dd></div>';
  }).join('');
  return '<details class="dok-item"><summary class="dok-ringkas"><span class="dok-info"><span class="dok-nomor">' + escapeHtml(d.nomor) +
    '</span><span class="dok-klien">' + escapeHtml(d.klien) + '</span><span class="dok-sub">' + escapeHtml(JENIS_DOKUMEN[d.jenis]) + ' · ' +
    formatTanggalIndonesia(d.tanggal) + '</span></span><span class="dok-kanan">' + (d.nilai ? '<strong class="dok-nilai">' + d.nilai + '</strong>' : '') +
    d.badge + '</span></summary><div class="dok-rinci"><dl class="dok-meta">' + rincian + '</dl>' + d.aksi + '</div></details>';
}

function bukaMenuBuatDokumen() {
  const opsi = [
    ['Penawaran', 'Surat penawaran harga ke customer', 'sph-baru'],
    ['Surat Jalan', 'Pengiriman barang, stok berkurang saat terbit', 'sj-baru'],
    ['Laporan Servis', 'Kunjungan dan tindakan teknisi', 'lks-baru'],
    ['Invoice', 'Tagihan dengan barang dan harga diisi sendiri', 'inv-baru'],
    ['Invoice dari Surat Jalan', 'Barang dan jumlah mengikuti Surat Jalan Final', 'inv-pilih-sj']
  ];
  const html = '<div class="dok-buat-daftar">' + opsi.map(function (o) {
    return '<button type="button" class="dok-buat-opsi" data-aksi="' + o[2] + '"><strong>' + escapeHtml(o[0]) + '</strong><small>' + escapeHtml(o[1]) + '</small></button>';
  }).join('') + '</div>';
  bukaModal('Buat dokumen', html, { jenis: 'dok-buat' }, 'kecil');
}

function shellDokumen() {
  return '<div class="dok-atas"><input type="search" class="input" aria-label="Cari dokumen" placeholder="Cari nomor, customer, atau referensi" data-filter="dok-cari" value="' +
    escapeHtml(uiState.dokumen.cari) + '">' + htmlTombol('+ Buat', 'dok-buat', null, 'tombol-utama dok-buat-tombol') + '</div><div id="isi-dokumen"></div>';
}

function isiDokumen() {
  const st = uiState.dokumen;
  const daftar = getDaftarDokumen();
  const ringkasan = st.sub === 'invoice'
    ? '<details class="dok-ringkasan"><summary>Ringkasan tagihan</summary>' + ringkasanInvoiceHtml(getDaftarInvoice()) + '</details>'
    : '';
  const kosong = '<div class="kosong">' + (st.cari || st.draft || st.sub ? 'Tidak ada dokumen sesuai pencarian atau filter.' : 'Belum ada dokumen. Ketuk Buat untuk memulai.') + '</div>';
  isiElemen('isi-dokumen', htmlFilterDokumen() + ringkasan + '<p class="dok-hitung" aria-live="polite">' + daftar.length + ' dokumen</p>' +
    (daftar.length ? '<div class="dok-daftar">' + daftar.map(htmlKartuDokumen).join('') + '</div>' : kosong));
}

function bukaSubDokumen(sub) {
  if (sub && !JENIS_DOKUMEN[sub]) return;
  uiState.dokumen.sub = sub;
  pindahTab('dokumen');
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
    fieldHtml('Tampilan PPN di lembar', '<select class="input" name="tampilPpn">' + opsiSelect([
      { nilai: 'ringkas', label: 'Ringkas: PPN 11%' },
      { nilai: 'dpp', label: 'Rincian: DPP Nilai Lain (11/12) dan PPN 12%' }
    ], penawaranTampilPpn(q)) + '</select>') +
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
    tampilPpn: f.tampilPpn.value,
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
