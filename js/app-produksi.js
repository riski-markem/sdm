function shellProduksi() {
  const produk = getDaftarProdukRepacking().map(function (p) {
    return { nilai: p.produk.id, label: namaLengkap(p.produk) };
  });
  const terpilih = produk.some(p => p.nilai === uiState.produksiProdukId) ? uiState.produksiProdukId : (produk.length ? produk[0].nilai : '');
  return '<form data-form="produksi" class="prod-form"><section class="kartu panel prod-plan">' +
    fieldHtml('Produk jadi', '<select class="input" name="produk" required>' + opsiSelect(produk, terpilih, 'Pilih produk...') + '</select>') +
    '<div class="prod-qty-row"><label class="field"><span class="field-label" id="prod-qty-label">Jumlah drigen</span>' +
    '<input class="input" type="number" name="qty" min="1" step="1" placeholder="0" required inputmode="numeric"></label>' +
    '<button type="button" class="tombol prod-max" data-aksi="produksi-maks">Maks.</button></div>' +
    '<p class="prod-capacity" id="prod-capacity" aria-live="polite"></p>' +
    fieldHtml('PIC / operator', '<input class="input" type="text" name="pic" placeholder="Nama operator">') +
    '<details class="prod-opsi"><summary>Ubah tanggal produksi</summary>' +
    fieldHtml('Tanggal', '<input class="input" type="date" name="tanggal" value="' + tanggalHariIni() + '">') + '</details>' +
    '<div id="preview-produksi" class="prod-preview" aria-live="polite"></div>' +
    '<button type="submit" class="tombol tombol-utama prod-simpan">Simpan Produksi</button></section></form>' +
    '<button type="button" class="tombol prod-riwayat-tautan" data-aksi="prod-riwayat">Lihat riwayat produksi</button>';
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
    return 'Bisa dirakit sampai ' + angka + ' unit dari stok saat ini.';
  }
  return 'Maksimal ' + angka + ' drigen dari stok saat ini. Tiap drigen ' + BERAT_DRIGEN_KG + ' Kg menjadi ' +
    hitungHasilPerDrigen(resep) + ' botol, sisa ' + formatAngka(hitungSisaPerDrigen(resep)) + ' Kg terbuang.';
}

function bahanCukup(b, validasi) {
  const master = cariRecord('masterItems', b.id);
  const tersedia = master ? Number(master.stok || 0) : 0;
  const kurangGabungan = !!validasi && validasi.kekurangan.some(function (k) { return k.id === b.id; });
  return !!master && tersedia >= b.jumlah && !kurangGabungan;
}

function htmlBahanProduksi(b, validasi) {
  const master = cariRecord('masterItems', b.id);
  const tersedia = master ? Number(master.stok || 0) : 0;
  const cukup = bahanCukup(b, validasi);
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
  return '<div class="prod-result prod-ready"><strong>Semua bahan cukup</strong><p>' + rincian +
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
    isiElemen('prod-capacity', '');
    isiElemen('preview-produksi', '<p class="prod-hint">Pilih produk yang akan diproduksi.</p>');
    return;
  }
  const perakitan = resepPerakitan(resep);
  isiElemen('prod-qty-label', perakitan ? 'Jumlah unit dirakit' : 'Jumlah drigen');
  const kapasitas = hitungMaksProduksi(produkId);
  maxButton.disabled = !Number.isFinite(kapasitas) || kapasitas < 1;
  isiElemen('prod-capacity', htmlKapasitasProduksi(resep, kapasitas));
  const qty = Number(form.elements.qty.value);
  if (!Number.isInteger(qty) || qty <= 0) {
    isiElemen('preview-produksi', '<p class="prod-hint">Isi jumlah ' + (perakitan ? 'unit' : 'drigen') + ' untuk melihat kebutuhan bahan.</p>');
    return;
  }
  const butuh = hitungKebutuhanProduksi(resep, qty);
  const validasi = validasiProduksi(produkId, qty);
  const bahan = daftarBahanProduksi(resep, butuh);
  const kurang = bahan.filter(function (b) { return !bahanCukup(b, validasi); });
  const cukup = bahan.filter(function (b) { return bahanCukup(b, validasi); });
  let html = htmlHasilProduksi(resep, cariRecord('masterItems', produkId), qty, validasi, butuh);
  html += kurang.map(function (b) { return htmlBahanProduksi(b, validasi); }).join('');
  if (cukup.length) {
    html += '<details class="prod-rincian"><summary>' + (kurang.length ? 'Bahan yang cukup' : 'Lihat rincian bahan') + '</summary>' +
      cukup.map(function (b) { return htmlBahanProduksi(b, validasi); }).join('') + '</details>';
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

function bukaRiwayatProduksi() {
  const riwayat = uiState.produksiRiwayat;
  const html = '<div class="prod-history-controls"><label class="field"><span class="field-label">Cari riwayat</span>' +
    '<input type="search" class="input" data-filter="prod-cari" placeholder="Produk, PIC, tanggal…" value="' + escapeHtml(riwayat.cari) + '"></label>' +
    fieldHtml('Periode', '<select class="input" data-filter="prod-periode">' +
      opsiSelect([{ nilai: 'hari', label: 'Hari ini' }, { nilai: 'bulan', label: 'Bulan ini' }], riwayat.periode, 'Semua tanggal') + '</select>') +
    '</div><div id="isi-riwayat-produksi"></div>';
  bukaModal('Riwayat produksi', html, { jenis: 'riwayat-produksi' });
  isiRiwayatProduksi();
}

function isiProduksi() {
  isiPreviewProduksi();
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
