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
  const chip = [['', 'Semua', 'semua'], ['minimum', 'Menipis', 'minimum']].map(function (c) {
    return '<button type="button" class="stok-chip" data-aksi="stok-status" data-status="' + c[0] + '" aria-pressed="false">' +
      c[1] + ' <span data-inv-count="' + c[2] + '">0</span></button>';
  }).join('');
  return '<div class="stok-atas"><div class="inv-search">' + uiIcon('search') +
    '<input type="search" class="input" aria-label="Cari kode, nama atau seri barang" placeholder="Cari barang…" data-filter="stok-cari" value="' + escapeHtml(st.cari) + '"></div>' +
    '<button type="button" class="tombol tombol-utama stok-tambah" data-aksi="barang-baru" aria-label="Tambah barang">' + uiIcon('plus') + '<span>Tambah</span></button></div>' +
    '<div class="stok-chip-baris">' + chip +
    '<button type="button" class="stok-chip" style="margin-left:auto" data-aksi="keu-pembelian-baru">+ Pembelian</button></div><div id="isi-stok"></div>';
}

function barisStok(item) {
  const status = statusInventaris(item);
  const peringatan = status === 'aman' ? '' : '<span class="stok-peringatan stok-' + status + '">' + labelStatusInventaris(status) + '</span>';
  return '<button type="button" class="stok-baris" data-aksi="detail-barang" data-id="' + escapeHtml(item.id) + '">' +
    '<span class="stok-info"><span class="stok-nama">' + escapeHtml(namaLengkap(item)) + '</span><span class="stok-sub">' +
    escapeHtml(item.kode) + peringatan + '</span></span><span class="stok-jumlah stok-' + status + '">' +
    formatAngka(item.stok || 0) + ' <small>' + escapeHtml(item.satuan || '') + '</small></span></button>';
}

function isiStok() {
  const st = uiState.stok;
  const kata = st.cari.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const semua = masterUrut();
  const jumlah = { semua: semua.length, minimum: getStokMenipis().length };
  document.querySelectorAll('[data-inv-count]').forEach(function (el) { el.textContent = jumlah[el.dataset.invCount]; });
  document.querySelectorAll('[data-aksi="stok-status"]').forEach(function (el) { el.setAttribute('aria-pressed', String(el.dataset.status === st.status)); });
  const daftar = semua.filter(function (item) {
    if (st.status === 'minimum') {
      if (!(Number(item.minStok || 0) > 0 && Number(item.stok || 0) <= Number(item.minStok))) return false;
    } else if (st.status && statusInventaris(item) !== st.status) return false;
    const teks = [item.kode, item.nama, item.seri, item.kategori].join(' ').toLowerCase();
    return kata.every(function (k) { return teks.includes(k); });
  });
  if (st.status === 'minimum') {
    const rank = { habis: 0, menipis: 1, aman: 2 };
    daftar.sort(function (a, b) { return rank[statusInventaris(a)] - rank[statusInventaris(b)] || a.kode.localeCompare(b.kode); });
  }
  const kosong = '<div class="inv-empty">' + uiIcon('search') + '<h3>' + (semua.length ? 'Barang tidak ditemukan' : 'Belum ada barang') +
    '</h3><p>' + (semua.length ? 'Coba kata kunci yang berbeda.' : 'Tambahkan barang pertama ke inventaris.') + '</p>' +
    (semua.length ? htmlTombol('Reset filter', 'stok-reset', null, '') : htmlTombol('Tambah Barang', 'barang-baru', null, 'tombol-utama')) + '</div>';
  isiElemen('isi-stok', daftar.length
    ? '<p class="stok-hitung" role="status">' + daftar.length + ' dari ' + semua.length + ' barang</p><div class="stok-daftar">' + daftar.map(barisStok).join('') + '</div>'
    : kosong);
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
