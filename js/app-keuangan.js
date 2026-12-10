TAB_APLIKASI.push({ id: 'keuangan', label: 'Keuangan' });
UI_ICON.keuangan = '<path d="M19 14V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-9-1c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm13-6v11c0 1.1-.9 2-2 2H4v-2h17V7h2z"/>';

uiState.keuangan = { sub: 'laporan', bulan: '', tahun: 0 };

const SUB_KEUANGAN = [
  { id: 'laporan', label: 'Laporan' },
  { id: 'pembelian', label: 'Pembelian' },
  { id: 'biaya', label: 'Biaya' },
  { id: 'rekap', label: 'Rekap' }
];

function stateKeuangan() {
  const st = uiState.keuangan;
  if (!st.bulan) st.bulan = bulanSekarang();
  if (!st.tahun) st.tahun = Number(st.bulan.slice(0, 4));
  return st;
}

function geserBulan(bulan, selisih) {
  const bagian = bulan.split('-').map(Number);
  const indeks = bagian[0] * 12 + (bagian[1] - 1) + selisih;
  return Math.floor(indeks / 12) + '-' + String((indeks % 12) + 1).padStart(2, '0');
}

function opsiPenyetuju(terpilih) {
  return opsiSelect(PENANDATANGAN.filter(function (p) {
    return adalahPenyetuju(p.id);
  }).map(function (p) { return { nilai: p.id, label: p.nama }; }), terpilih, 'Pilih penyetuju...');
}

function namaPenyetuju(id) {
  const p = PENANDATANGAN.find(function (x) { return x.id === id; });
  return p ? p.nama : id;
}

function nilaiRupiah(nilai) {
  return nilai === null || nilai === undefined ? '–' : formatRupiah(nilai);
}

function persenPenjualan(nilai, penjualan) {
  if (nilai === null || nilai === undefined || !penjualan) return '';
  return (Math.round(nilai / penjualan * 1000) / 10).toLocaleString('id-ID') + '%';
}

function barisLaporan(label, nilai, penjualan, kelas) {
  return '<div class="keu-lap-baris' + (kelas ? ' ' + kelas : '') + '"><span class="keu-lap-label">' + escapeHtml(label) +
    '</span><span class="keu-lap-nilai">' + nilaiRupiah(nilai) + '</span><span class="keu-lap-persen">' + persenPenjualan(nilai, penjualan) + '</span></div>';
}

function htmlLaporanKeuangan(l) {
  const p = l.penjualan;
  let html = '<div class="kartu keu-laporan">';
  html += barisLaporan('Penjualan', l.penjualan, p, 'keu-tebal');
  html += barisLaporan('Persediaan Awal', l.persediaanAwal, p);
  html += barisLaporan('Pembelian', l.pembelian, p);
  html += barisLaporan('Barang Tersedia', l.barangTersedia, p);
  html += barisLaporan('Persediaan Akhir', l.persediaanAkhir, p);
  html += barisLaporan('Harga Pokok Penjualan', l.hpp, p, 'keu-tebal');
  html += barisLaporan('Laba Kotor', l.labaKotor, p, 'keu-total');
  html += barisLaporan('Biaya Operasional', l.biayaOperasional, p, 'keu-tebal');
  (l.rincianBiaya || []).forEach(function (r) {
    html += barisLaporan(r.nama, r.total, p, 'keu-rinci');
  });
  html += barisLaporan('Laba Usaha', l.labaUsaha, p, 'keu-total');
  html += barisLaporan('Pendapatan dan Biaya Lain-lain', l.labaLain, p);
  html += barisLaporan('Laba Bersih', l.labaBersih, p, 'keu-total keu-akhir' + (l.labaBersih !== null && l.labaBersih < 0 ? ' keu-rugi' : ''));
  return html + '</div>';
}

function shellKeuangan() {
  const st = stateKeuangan();
  const chip = SUB_KEUANGAN.map(function (s) {
    return '<button type="button" class="stok-chip" data-aksi="keu-sub" data-sub="' + s.id + '" aria-pressed="' + (st.sub === s.id) + '">' + escapeHtml(s.label) + '</button>';
  }).join('');
  return '<div class="stok-chip-baris">' + chip + '</div><div id="isi-keuangan"></div>';
}

function htmlPilihBulan(st) {
  const maks = bulanSekarang();
  return '<div class="keu-bulan"><button type="button" class="tombol" data-aksi="keu-bulan" data-arah="-1" aria-label="Bulan sebelumnya">&lsaquo;</button>' +
    '<strong>' + escapeHtml(labelBulan(st.bulan)) + '</strong>' +
    '<button type="button" class="tombol" data-aksi="keu-bulan" data-arah="1" aria-label="Bulan berikutnya"' + (st.bulan >= maks ? ' disabled' : '') + '>&rsaquo;</button></div>';
}

function isiLaporanKeuangan(st) {
  const l = hitungLabaRugi(st.bulan);
  const closing = getClosingBulan(st.bulan);
  const terkunci = !!closing && closing.status === 'Terkunci';
  let html = htmlPilihBulan(st);
  html += '<div class="keu-status">' + (terkunci
    ? '<span class="badge badge-ok">Terkunci</span> ' + (closing.sumber === 'impor' ? '<span class="badge badge-netral">Riwayat impor</span>' : '')
    : '<span class="badge badge-info">Berjalan</span>') + '</div>';
  if (!l.siap) {
    const pesan = l.sumberAwal === 'celah'
      ? 'Tutup bulan ' + labelBulan(bulanSebelumnya(st.bulan)) + ' terlebih dahulu.'
      : 'Belum ada penutupan bulan. Muat riwayat atau isi Persediaan Awal saat Tutup Bulan pertama.';
    html += '<div class="kartu"><p>' + escapeHtml(pesan) + '</p></div>';
  }
  html += '<div class="kartu-grid keu-kartu">' + kartuAngka('Penjualan', formatRupiah(l.penjualan)) + kartuAngka('Pembelian', formatRupiah(l.pembelian)) +
    kartuAngka('Biaya Operasional', formatRupiah(l.biayaOperasional)) + '</div>';
  html += htmlLaporanKeuangan(l);
  let aksi = '';
  if (!terkunci && st.bulan <= bulanSekarang()) {
    if (susunDraftBiayaTetap(st.bulan).length) aksi += htmlTombol('Konfirmasi Biaya Tetap', 'keu-tetap', null, '');
    if (l.sumberAwal !== 'celah') aksi += htmlTombol('Tutup Bulan', 'keu-tutup', null, 'tombol-utama');
  }
  if (terkunci && closing.sumber !== 'impor') aksi += htmlTombol('Buka Kembali Bulan', 'keu-buka', null, '');
  if (!dataApp.monthlyClosings.length && typeof getRiwayatImporAwal === 'function') aksi += htmlTombol('Muat Riwayat Excel', 'keu-impor', null, '');
  if (aksi) html += '<div class="keu-aksi">' + aksi + '</div>';
  return html;
}

function isiPembelianKeuangan(st) {
  const daftar = getDaftarPembelian(st.bulan);
  const rows = daftar.map(function (p) {
    const badge = p.jenis === 'koreksi' ? ' <span class="badge badge-bahaya">Koreksi</span>' : (p.dikoreksiOleh ? ' <span class="badge badge-netral">Sudah dikoreksi</span>' : '');
    return '<button type="button" class="stok-baris" data-aksi="keu-pembelian-detail" data-id="' + escapeHtml(p.id) + '"><span class="stok-info"><span class="stok-nama">' +
      escapeHtml(p.supplier) + badge + '</span><span class="stok-sub">' + escapeHtml(formatTanggalIndonesia(p.tanggal) + (p.noNota ? ' · ' + p.noNota : '')) +
      '</span></span><span class="stok-jumlah">' + formatRupiah(p.total) + '</span></button>';
  }).join('');
  const total = hitungPembelianBulan(st.bulan).total;
  return htmlPilihBulan(st) + '<div class="keu-aksi">' + htmlTombol('+ Pembelian', 'keu-pembelian-baru', null, 'tombol-utama') + '</div>' +
    '<div class="kartu-grid keu-kartu">' + kartuAngka('Total Pembelian', formatRupiah(total)) + '</div>' +
    (rows || '<div class="kosong">Belum ada pembelian bulan ini.</div>');
}

function isiBiayaKeuangan(st) {
  const daftar = getDaftarBiaya(st.bulan);
  const terbuka = !isBulanTerkunci(st.bulan);
  const rows = daftar.map(function (e) {
    const batal = terbuka ? '<button type="button" class="tombol tombol-bahaya" data-aksi="keu-biaya-batal" data-id="' + escapeHtml(e.id) + '">Batalkan</button>' : '';
    return '<div class="stok-baris keu-biaya-baris"><span class="stok-info"><span class="stok-nama">' + escapeHtml(e.kategoriNama) +
      '</span><span class="stok-sub">' + escapeHtml(formatTanggalIndonesia(e.tanggal) + (e.keterangan ? ' · ' + e.keterangan : '')) +
      '</span></span><span class="stok-jumlah">' + formatRupiah(e.nominal) + '</span>' + batal + '</div>';
  }).join('');
  const b = hitungBiayaBulan(st.bulan);
  let aksi = htmlTombol('+ Biaya', 'keu-biaya-baru', null, 'tombol-utama');
  if (terbuka && st.bulan <= bulanSekarang() && susunDraftBiayaTetap(st.bulan).length) aksi += htmlTombol('Konfirmasi Biaya Tetap', 'keu-tetap', null, '');
  return htmlPilihBulan(st) + '<div class="keu-aksi">' + aksi + '</div>' +
    '<div class="kartu-grid keu-kartu">' + kartuAngka('Biaya Operasional', formatRupiah(b.operasional)) + kartuAngka('Pendapatan Lain', formatRupiah(b.pendapatanLain)) +
    kartuAngka('Biaya Lain', formatRupiah(b.biayaLain)) + '</div>' + (rows || '<div class="kosong">Belum ada biaya bulan ini.</div>');
}

function isiRekapKeuangan(st) {
  const rekap = getRekapTahunan(st.tahun);
  const baris = rekap.baris.map(function (r) {
    const kelas = r.rugi ? 'keu-rugi' : '';
    return [escapeHtml(r.label) + (r.status === 'Berjalan' ? ' <span class="badge badge-info">Berjalan</span>' : ''),
      nilaiRupiah(r.penjualan), nilaiRupiah(r.hpp), nilaiRupiah(r.biaya), '<span class="' + kelas + '">' + nilaiRupiah(r.labaBersih) + '</span>'];
  });
  baris.push(['<strong>Jumlah (bulan terkunci)</strong>', '<strong>' + formatRupiah(rekap.jumlah.penjualan) + '</strong>', '<strong>' + formatRupiah(rekap.jumlah.hpp) + '</strong>',
    '<strong>' + formatRupiah(rekap.jumlah.biaya) + '</strong>', '<strong>' + formatRupiah(rekap.jumlah.labaBersih) + '</strong>']);
  const tabel = tabelHtml([{ label: 'Bulan' }, { label: 'Penjualan', kelas: 'angka' }, { label: 'HPP', kelas: 'angka' }, { label: 'Biaya', kelas: 'angka' }, { label: 'Laba Bersih', kelas: 'angka' }], baris, 'Belum ada data');
  return '<div class="keu-bulan"><button type="button" class="tombol" data-aksi="keu-tahun" data-arah="-1" aria-label="Tahun sebelumnya">&lsaquo;</button><strong>' + st.tahun +
    '</strong><button type="button" class="tombol" data-aksi="keu-tahun" data-arah="1" aria-label="Tahun berikutnya">&rsaquo;</button></div>' + tabel;
}

function isiKeuangan() {
  const st = stateKeuangan();
  const akar = elById('isi-keuangan');
  if (!akar) return;
  const peta = { laporan: isiLaporanKeuangan, pembelian: isiPembelianKeuangan, biaya: isiBiayaKeuangan, rekap: isiRekapKeuangan };
  akar.innerHTML = (peta[st.sub] || isiLaporanKeuangan)(st);
}

function htmlBarisPembelian() {
  return '<div class="baris-item keu-baris-form" data-keu-baris>' +
    '<select class="input" name="itemId" aria-label="Barang">' + opsiBarang('') + '</select>' +
    '<input class="input" name="qty" type="number" min="0" step="any" inputmode="decimal" placeholder="Jumlah" aria-label="Jumlah">' +
    '<input class="input" name="harga" type="number" min="0" step="1" inputmode="numeric" placeholder="Harga beli / satuan" aria-label="Harga beli per satuan">' +
    '<button type="button" class="tombol tombol-bahaya" data-keu="hapus-baris" aria-label="Hapus baris">&times;</button></div>';
}

function bukaFormPembelian() {
  const pemasok = {};
  dataApp.customers.forEach(function (c) { pemasok[c.nama] = true; });
  dataApp.purchases.forEach(function (p) { if (p.supplier) pemasok[p.supplier] = true; });
  const daftar = '<datalist id="daftar-supplier">' + Object.keys(pemasok).sort().map(function (n) { return '<option value="' + escapeHtml(n) + '"></option>'; }).join('') + '</datalist>';
  const html = '<form data-form="keu-pembelian">' +
    fieldHtml('Tanggal', '<input class="input" type="date" name="tanggal" value="' + tanggalHariIni() + '" max="' + tanggalHariIni() + '" required>') +
    fieldHtml('Supplier', '<input class="input" name="supplier" list="daftar-supplier" maxlength="100" autocomplete="off" required>' + daftar) +
    fieldHtml('Nomor Nota Supplier (opsional)', '<input class="input" name="noNota" maxlength="50">') +
    '<div id="keu-baris-pembelian">' + htmlBarisPembelian() + '</div>' +
    '<button type="button" class="tombol" data-keu="tambah-baris">+ Tambah barang</button>' +
    '<p class="keu-total-form">Total: <strong data-keu-total>Rp 0</strong></p>' +
    fieldHtml('PIC', '<input class="input" name="pic" maxlength="60" value="' + escapeHtml(uiState.petugas || '') + '">') +
    kakiFormHtml('Simpan Pembelian') + '</form>';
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
  const cocok = dataApp.customers.find(function (c) { return c.nama === nama; });
  const hasil = await simpanPembelian({
    tanggal: f.tanggal.value, supplier: nama, supplierId: cocok ? cocok.id : '', noNota: f.noNota.value,
    baris: ambilBarisPembelian(form).map(function (b) { return { itemId: b.itemId, qty: b.qty === '' ? NaN : Number(b.qty), harga: b.harga }; }), pic: f.pic.value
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
    return [escapeHtml(b.nama), escapeHtml(formatAngka(b.qty) + ' ' + b.satuan), formatRupiah(b.harga), formatRupiah(b.total)];
  });
  const tabel = tabelHtml([{ label: 'Barang' }, { label: 'Jumlah', kelas: 'angka' }, { label: 'Harga', kelas: 'angka' }, { label: 'Total', kelas: 'angka' }], baris, 'Tidak ada barang');
  let html = '<p><strong>' + escapeHtml(p.supplier) + '</strong><br>' + escapeHtml(formatTanggalIndonesia(p.tanggal) + (p.noNota ? ' · Nota ' + p.noNota : '')) + '</p>' + tabel +
    '<p class="keu-total-form">Total: <strong>' + formatRupiah(p.total) + '</strong></p>';
  if (p.jenis === 'koreksi') html += '<p>Koreksi atas pembelian lain. Alasan: ' + escapeHtml(p.alasan || '-') + '</p>';
  if (p.pic) html += '<p>PIC: ' + escapeHtml(p.pic) + '</p>';
  const bisaKoreksi = p.jenis === 'pembelian' && !p.dikoreksiOleh;
  html += '<div class="modal-kaki"><button type="button" class="tombol" data-aksi="tutup-modal">Tutup</button>' +
    (bisaKoreksi ? htmlTombol('Koreksi Pembelian', 'keu-pembelian-koreksi', { id: p.id }, 'tombol-bahaya') : '') + '</div>';
  bukaModal('Detail Pembelian', html, { jenis: 'keu-detail-pembelian', id: id });
}

function bukaFormKoreksiPembelian(id) {
  const p = cariRecord('purchases', id);
  if (!p || p.jenis !== 'pembelian' || p.dikoreksiOleh) return laporkanGagal('Pembelian ini tidak dapat dikoreksi');
  const html = '<form data-form="keu-koreksi"><p>Koreksi membatalkan seluruh pembelian <strong>' + escapeHtml(p.supplier) + '</strong> (' + formatRupiah(p.total) +
    '). Stok barang akan dikurangi dan koreksi dicatat pada tanggal hari ini. Untuk memperbaiki isi, buat pembelian baru setelahnya.</p>' +
    fieldHtml('Alasan koreksi', '<textarea class="input" name="alasan" rows="3" maxlength="200" required></textarea>') +
    fieldHtml('PIC', '<input class="input" name="pic" maxlength="60" value="' + escapeHtml(uiState.petugas || '') + '">') +
    kakiFormHtml('Koreksi Pembelian') + '</form>';
  bukaModal('Koreksi Pembelian', html, { jenis: 'keu-koreksi', id: id });
}

async function simpanFormKoreksi(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-koreksi') return;
  const hasil = await koreksiPembelian(st.id, form.elements.alasan.value, form.elements.pic.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function htmlOpsiKategoriBiaya(terpilih) {
  const grup = [['Biaya Operasional', 'operasional'], ['Pendapatan dan Biaya Lain-lain', 'lain']];
  return '<option value="">Pilih kategori...</option>' + grup.map(function (g) {
    const isi = getDaftarKategoriBiaya().filter(function (k) { return k.kelompok === g[1]; }).map(function (k) {
      return '<option value="' + escapeHtml(k.id) + '"' + (k.id === terpilih ? ' selected' : '') + '>' + escapeHtml(k.nama) + '</option>';
    }).join('');
    return '<optgroup label="' + g[0] + '">' + isi + '</optgroup>';
  }).join('');
}

function bukaFormBiaya() {
  const html = '<form data-form="keu-biaya">' +
    fieldHtml('Tanggal', '<input class="input" type="date" name="tanggal" value="' + tanggalHariIni() + '" max="' + tanggalHariIni() + '" required>') +
    fieldHtml('Kategori', '<select class="input" name="kategoriId" data-keu-kategori required>' + htmlOpsiKategoriBiaya('') + '</select>') +
    fieldHtml('Nominal (Rp)', '<input class="input" type="number" name="nominal" step="1" inputmode="numeric" required>') +
    fieldHtml('Keterangan', '<input class="input" name="keterangan" maxlength="200">') +
    '<div data-keu-persetujuan hidden>' + fieldHtml('Disetujui oleh', '<select class="input" name="persetujuan">' + opsiPenyetuju('') + '</select>') + '</div>' +
    fieldHtml('PIC', '<input class="input" name="pic" maxlength="60" value="' + escapeHtml(uiState.petugas || '') + '">') +
    kakiFormHtml('Simpan Biaya') + '</form>';
  bukaModal('Catat Biaya', html, { jenis: 'keu-biaya' });
}

async function simpanFormBiaya(form) {
  const f = form.elements;
  const hasil = await simpanBiaya({
    tanggal: f.tanggal.value, kategoriId: f.kategoriId.value, nominal: f.nominal.value, keterangan: f.keterangan.value,
    persetujuan: f.persetujuan.value, pic: f.pic.value
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (f.pic.value.trim()) uiState.petugas = f.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaFormBatalBiaya(id) {
  const e = cariRecord('expenses', id);
  if (!e || e.status !== 'Aktif') return laporkanGagal('Biaya tidak ditemukan');
  const html = '<form data-form="keu-batal-biaya"><p>Batalkan biaya <strong>' + escapeHtml(e.kategoriNama) + '</strong> sebesar ' + formatRupiah(e.nominal) + '?</p>' +
    fieldHtml('Alasan pembatalan', '<textarea class="input" name="alasan" rows="3" maxlength="200" required></textarea>') + kakiFormHtml('Batalkan Biaya') + '</form>';
  bukaModal('Batalkan Biaya', html, { jenis: 'keu-batal-biaya', id: id });
}

async function simpanFormBatalBiaya(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-batal-biaya') return;
  const hasil = await batalkanBiaya(st.id, form.elements.alasan.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaFormBiayaTetap() {
  const st = stateKeuangan();
  const draf = susunDraftBiayaTetap(st.bulan);
  if (!draf.length) return tampilkanToast('Semua biaya tetap bulan ini sudah tercatat', 'ok');
  const baris = draf.map(function (d, i) {
    return '<div class="baris-item keu-baris-form" data-keu-tetap data-kategori="' + escapeHtml(d.kategoriId) + '" data-nama="' + escapeHtml(d.nama) + '" data-tanggal="' + escapeHtml(d.tanggal) + '">' +
      '<label class="keu-centang"><input type="checkbox" name="pilih" checked> <span>' + escapeHtml(d.nama) + '</span></label>' +
      '<input class="input" type="number" name="nominal" step="1" inputmode="numeric" value="' + d.nominal + '" aria-label="Nominal ' + escapeHtml(d.nama) + '"></div>';
  }).join('');
  const html = '<form data-form="keu-tetap"><p>Biaya tetap ' + escapeHtml(labelBulan(st.bulan)) + '. Ubah nominal bila bulan ini berbeda, hilangkan centang bila tidak ada.</p>' + baris +
    fieldHtml('PIC', '<input class="input" name="pic" maxlength="60" value="' + escapeHtml(uiState.petugas || '') + '">') + kakiFormHtml('Konfirmasi') + '</form>';
  bukaModal('Konfirmasi Biaya Tetap', html, { jenis: 'keu-tetap', bulan: st.bulan });
}

async function simpanFormBiayaTetap(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-tetap') return;
  const daftar = [];
  form.querySelectorAll('[data-keu-tetap]').forEach(function (baris) {
    if (!baris.querySelector('[name="pilih"]').checked) return;
    daftar.push({ kategoriId: baris.dataset.kategori, nama: baris.dataset.nama, tanggal: baris.dataset.tanggal, nominal: baris.querySelector('[name="nominal"]').value });
  });
  if (!daftar.length) return laporkanGagal('Pilih minimal satu biaya tetap');
  const hasil = await konfirmasiBiayaTetap(st.bulan, daftar, form.elements.pic.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (form.elements.pic.value.trim()) uiState.petugas = form.elements.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function htmlPratinjauTutup(l) {
  if (!l.siap || l.hpp === null) return '<p>Isi Persediaan Akhir untuk melihat hasil.</p>';
  return '<div class="keu-lap-baris"><span class="keu-lap-label">HPP</span><span class="keu-lap-nilai">' + formatRupiah(l.hpp) + '</span></div>' +
    '<div class="keu-lap-baris"><span class="keu-lap-label">Laba Kotor</span><span class="keu-lap-nilai">' + formatRupiah(l.labaKotor) + '</span></div>' +
    '<div class="keu-lap-baris keu-total"><span class="keu-lap-label">Laba Bersih</span><span class="keu-lap-nilai' + (l.labaBersih < 0 ? ' keu-rugi' : '') + '">' + formatRupiah(l.labaBersih) + '</span></div>';
}

function bukaFormTutupBulan() {
  const st = stateKeuangan();
  const kesiapan = periksaKesiapanTutup(st.bulan);
  if (kesiapan.sumberAwal === 'celah') return laporkanGagal('Tutup bulan ' + labelBulan(bulanSebelumnya(st.bulan)) + ' terlebih dahulu');
  const peringatan = kesiapan.peringatan.map(function (p) { return '<li>' + escapeHtml(p) + '</li>'; }).join('');
  const awal = kesiapan.sumberAwal === 'belum-ada'
    ? fieldHtml('Persediaan Awal (Rp) — penutupan pertama', '<input class="input" type="number" name="persediaanAwal" min="0" step="0.01" inputmode="decimal" required>')
    : '<p>Persediaan Awal: <strong>' + formatRupiah(kesiapan.persediaanAwal) + '</strong> (dari Persediaan Akhir bulan lalu)</p>';
  const html = '<form data-form="keu-tutup">' + (peringatan ? '<div class="kartu keu-peringatan"><strong>Periksa dulu:</strong><ul>' + peringatan + '</ul></div>' : '') + awal +
    fieldHtml('Persediaan Akhir (Rp) — hasil opname akhir bulan', '<input class="input" type="number" name="persediaanAkhir" min="0" step="0.01" inputmode="decimal" required>') +
    '<div data-keu-pratinjau>' + htmlPratinjauTutup({ siap: false }) + '</div>' +
    fieldHtml('PIC', '<input class="input" name="pic" maxlength="60" value="' + escapeHtml(uiState.petugas || '') + '">') +
    kakiFormHtml('Tutup Bulan') + '</form>';
  bukaModal('Tutup Bulan ' + labelBulan(st.bulan), html, { jenis: 'keu-tutup', bulan: st.bulan });
}

function perbaruiPratinjauTutup(form) {
  const st = modalState;
  const node = form.querySelector('[data-keu-pratinjau]');
  if (!st || !node) return;
  const awal = form.elements.persediaanAwal ? form.elements.persediaanAwal.value : undefined;
  const akhir = form.elements.persediaanAkhir.value;
  node.innerHTML = htmlPratinjauTutup(hitungLabaRugi(st.bulan, { persediaanAwal: awal, persediaanAkhir: akhir === '' ? null : Number(akhir) }));
}

async function simpanFormTutupBulan(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-tutup') return;
  const f = form.elements;
  const ya = await konfirmasi('Tutup Bulan', 'Setelah ditutup, pembelian dan biaya ' + labelBulan(st.bulan) + ' tidak dapat diubah. Lanjutkan?', 'Tutup Bulan', false);
  if (!ya) return;
  const hasil = await tutupBulan(st.bulan, {
    persediaanAkhir: f.persediaanAkhir.value, persediaanAwal: f.persediaanAwal ? f.persediaanAwal.value : undefined, pic: f.pic.value
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (f.pic.value.trim()) uiState.petugas = f.pic.value.trim();
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

function bukaFormBukaBulan() {
  const st = stateKeuangan();
  const html = '<form data-form="keu-buka"><p>Membuka ' + escapeHtml(labelBulan(st.bulan)) + ' kembali akan membuat laporannya dihitung ulang. Riwayat pembukaan dicatat.</p>' +
    fieldHtml('Alasan', '<textarea class="input" name="alasan" rows="3" maxlength="200" required></textarea>') +
    fieldHtml('Disetujui oleh', '<select class="input" name="penyetuju" required>' + opsiPenyetuju('') + '</select>') + kakiFormHtml('Buka Kembali') + '</form>';
  bukaModal('Buka Kembali Bulan', html, { jenis: 'keu-buka', bulan: st.bulan });
}

async function simpanFormBukaBulan(form) {
  const st = modalState;
  if (!st || st.jenis !== 'keu-buka') return;
  const hasil = await bukaKembaliBulan(st.bulan, form.elements.alasan.value, form.elements.penyetuju.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  tutupModal();
  segarkanTab();
}

async function aksiImporRiwayat() {
  const daftar = getRiwayatImporAwal();
  const ya = await konfirmasi('Muat Riwayat', 'Muat ' + daftar.length + ' bulan riwayat dari Excel sebagai bulan terkunci? Bulan ini tidak dapat dibuka kembali.', 'Muat Riwayat', false);
  if (!ya) return;
  const hasil = await imporRiwayatBulan(daftar, uiState.petugas || '');
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan, 'ok');
  segarkanTab();
}

const AKSI_KEUANGAN = {
  'keu-sub': function (el) { stateKeuangan().sub = el.dataset.sub; renderTab(); },
  'keu-bulan': function (el) {
    const st = stateKeuangan();
    const baru = geserBulan(st.bulan, Number(el.dataset.arah));
    if (baru > bulanSekarang()) return;
    st.bulan = baru;
    isiKeuangan();
  },
  'keu-tahun': function (el) { const st = stateKeuangan(); st.tahun += Number(el.dataset.arah); isiKeuangan(); },
  'keu-pembelian-baru': bukaFormPembelian,
  'keu-pembelian-detail': function (el) { bukaDetailPembelian(el.dataset.id); },
  'keu-pembelian-koreksi': function (el) { bukaFormKoreksiPembelian(el.dataset.id); },
  'keu-biaya-baru': bukaFormBiaya,
  'keu-biaya-batal': function (el) { bukaFormBatalBiaya(el.dataset.id); },
  'keu-tetap': bukaFormBiayaTetap,
  'keu-tutup': bukaFormTutupBulan,
  'keu-buka': bukaFormBukaBulan,
  'keu-impor': aksiImporRiwayat
};

const FORM_KEUANGAN = {
  'keu-pembelian': simpanFormPembelian,
  'keu-koreksi': simpanFormKoreksi,
  'keu-biaya': simpanFormBiaya,
  'keu-batal-biaya': simpanFormBatalBiaya,
  'keu-tetap': simpanFormBiayaTetap,
  'keu-tutup': simpanFormTutupBulan,
  'keu-buka': simpanFormBukaBulan
};

function tanganiKlikKeuangan(e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-keu]') : null;
  if (!el) return;
  const form = el.closest('form[data-form="keu-pembelian"]');
  if (!form) return;
  if (el.dataset.keu === 'tambah-baris') {
    form.querySelector('#keu-baris-pembelian').insertAdjacentHTML('beforeend', htmlBarisPembelian());
  } else if (el.dataset.keu === 'hapus-baris') {
    const wadah = form.querySelector('#keu-baris-pembelian');
    const baris = el.closest('[data-keu-baris]');
    if (baris && wadah.children.length > 1) baris.remove();
    perbaruiTotalPembelian(form);
  }
}

function tanganiInputKeuangan(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const pembelian = t.closest('form[data-form="keu-pembelian"]');
  if (pembelian) {
    perbaruiTotalPembelian(pembelian);
    return;
  }
  const tutup = t.closest('form[data-form="keu-tutup"]');
  if (tutup) {
    perbaruiPratinjauTutup(tutup);
    return;
  }
  const biaya = t.closest('form[data-form="keu-biaya"]');
  if (biaya && t.dataset.keuKategori !== undefined) {
    const k = cariRecord('expenseCategories', t.value);
    const kotak = biaya.querySelector('[data-keu-persetujuan]');
    if (kotak) kotak.hidden = !(k && k.perluPersetujuan);
    if (k && k.nominalTetap !== null && k.nominalTetap !== undefined && biaya.elements.nominal.value === '') biaya.elements.nominal.value = k.nominalTetap;
  }
}

document.addEventListener('click', tanganiKlikKeuangan);
document.addEventListener('input', tanganiInputKeuangan);
document.addEventListener('change', tanganiInputKeuangan);