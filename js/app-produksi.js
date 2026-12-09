function opsiProdukProduksi(mode) {
  return getDaftarProdukRepacking()
    .filter(function (p) { return resepPerakitan(p.resep) === (mode === 'perakitan'); })
    .map(function (p) { return { nilai: p.produk.id, label: namaLengkap(p.produk) }; });
}

function htmlBarisProduksi(mode, terpilih) {
  const daftar = opsiProdukProduksi(mode);
  const pilih = daftar.some(function (p) { return p.nilai === terpilih; }) ? terpilih : (daftar.length ? daftar[0].nilai : '');
  const labelQty = mode === 'perakitan' ? 'Jumlah unit dirakit' : 'Jumlah botol hasil';
  return '<div class="prod-baris" data-prod-baris>' +
    fieldHtml('Produk jadi', '<select class="input" name="produk" required>' + opsiSelect(daftar, pilih, 'Pilih produk...') + '</select>') +
    '<div class="prod-qty-row">' +
    fieldHtml(labelQty, '<input class="input" type="number" name="qty" min="1" step="1" placeholder="0" required inputmode="numeric">') +
    '<button type="button" class="tombol prod-max" data-prod="hapus" style="display:none">Hapus</button></div>' +
    '<p class="prod-capacity prod-baris-info" aria-live="polite"></p></div>';
}

function shellProduksi() {
  const mode = uiState.produksiMode === 'perakitan' ? 'perakitan' : 'cairan';
  const jenis = [
    { nilai: 'cairan', label: 'Cairan (isi ulang botol)' },
    { nilai: 'perakitan', label: 'Perakitan cartridge' }
  ];
  return '<form data-form="produksi" class="prod-form"><section class="kartu panel prod-plan">' +
    fieldHtml('Jenis produksi', '<select class="input" name="mode" data-prod="mode">' + opsiSelect(jenis, mode) + '</select>') +
    '<div id="prod-baris-wadah">' + htmlBarisProduksi(mode, uiState.produksiProdukId) + '</div>' +
    '<button type="button" class="tombol" data-prod="tambah"' + (mode === 'perakitan' ? ' style="display:none"' : '') + '>+ Tambah hasil</button>' +
    fieldHtml('PIC / operator', '<input class="input" type="text" name="pic" placeholder="Nama operator">') +
    '<details class="prod-opsi"><summary>Ubah tanggal produksi</summary>' +
    fieldHtml('Tanggal', '<input class="input" type="date" name="tanggal" value="' + tanggalHariIni() + '">') + '</details>' +
    '<div id="preview-produksi" class="prod-preview" aria-live="polite"></div>' +
    '<button type="submit" class="tombol tombol-utama prod-simpan">Simpan Produksi</button></section></form>' +
    '<button type="button" class="tombol prod-riwayat-tautan" data-aksi="prod-riwayat">Lihat riwayat produksi</button>';
}

function modeProduksi(form) {
  return form.elements.mode.value === 'perakitan' ? 'perakitan' : 'cairan';
}

function ambilBarisProduksi(form) {
  return Array.prototype.map.call(form.querySelectorAll('[data-prod-baris]'), function (el) {
    return {
      el: el,
      produkJadiId: el.querySelector('select[name="produk"]').value,
      qtyProduksi: el.querySelector('input[name="qty"]').value
    };
  });
}

function perbaruiTombolHapusProduksi(form) {
  const jumlah = form.querySelectorAll('[data-prod-baris]').length;
  Array.prototype.forEach.call(form.querySelectorAll('[data-prod="hapus"]'), function (tombol) {
    tombol.style.display = jumlah > 1 ? '' : 'none';
  });
}

function tambahBarisProduksi(form) {
  const dipakai = ambilBarisProduksi(form).map(function (b) { return b.produkJadiId; });
  const sisa = opsiProdukProduksi('cairan').filter(function (p) { return dipakai.indexOf(p.nilai) < 0; });
  if (!sisa.length) {
    tampilkanToast('Semua produk sudah ada di daftar hasil', 'error');
    return;
  }
  elById('prod-baris-wadah').insertAdjacentHTML('beforeend', htmlBarisProduksi('cairan', sisa[0].nilai));
  perbaruiTombolHapusProduksi(form);
  isiPreviewProduksi();
}

function hapusBarisProduksi(form, tombol) {
  const baris = tombol.closest('[data-prod-baris]');
  if (!baris || form.querySelectorAll('[data-prod-baris]').length < 2) return;
  baris.remove();
  perbaruiTombolHapusProduksi(form);
  isiPreviewProduksi();
}

function ubahModeProduksi(form, mode) {
  uiState.produksiMode = mode;
  isiElemen('prod-baris-wadah', htmlBarisProduksi(mode, ''));
  const tambah = form.querySelector('[data-prod="tambah"]');
  if (tambah) tambah.style.display = mode === 'perakitan' ? 'none' : '';
  perbaruiTombolHapusProduksi(form);
  isiPreviewProduksi();
}

function daftarBahanProduksi(resep, butuh) {
  return butuh.komponen.map(function (k, i) {
    const per = resep.komponen[i] ? resep.komponen[i].qty : 0;
    return { id: k.itemId, jumlah: k.qty, per: per, label: 'Komponen', pembagi: 'unit' };
  });
}

function daftarBahanBatch(baris) {
  const peta = {};
  const urut = [];
  baris.forEach(function (b) {
    const resep = getResepByProduk(b.produkJadiId);
    const k = hitungKebutuhanBotol(resep, Number(b.qtyProduksi));
    [
      [resep.bulkId, k.bulkKg, 'Bahan baku'],
      [resep.botolId, k.botol, 'Kemasan'],
      [resep.stickerId, k.sticker, 'Label / sticker']
    ].forEach(function (x) {
      if (!x[0] || !x[1]) return;
      if (!peta[x[0]]) {
        peta[x[0]] = { id: x[0], jumlah: 0, label: x[2] };
        urut.push(peta[x[0]]);
      }
      peta[x[0]].jumlah = bulatkan3(peta[x[0]].jumlah + x[1]);
    });
  });
  return urut;
}

function htmlKapasitasProduksi(resep, kapasitas) {
  const angka = Number.isFinite(kapasitas) ? formatAngka(kapasitas) : '-';
  if (resepPerakitan(resep)) {
    return 'Bisa dirakit sampai ' + angka + ' unit dari stok saat ini.';
  }
  return 'Stok cukup untuk maksimal ' + angka + ' botol (' + formatAngka(resep.takaranKg) + ' Kg bahan baku per botol).';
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
  const perUnit = b.per === undefined ? '' : '<small>' + formatAngka(b.per) + satuan + ' / ' + escapeHtml(b.pembagi) + '</small>';
  return '<div class="prod-material"><div class="prod-material-top"><div><span>' + escapeHtml(b.label) + '</span><strong>' +
    escapeHtml(master ? namaLengkap(master) : b.id || 'Bahan tidak tersedia') + '</strong>' + perUnit +
    '</div><span class="inv-badge ' + (cukup ? 'inv-aman' : 'inv-habis') +
    '"><span></span>' + (cukup ? 'Cukup' : 'Kurang') + '</span></div><div class="prod-material-numbers"><div><span>Dibutuhkan</span><strong>' +
    formatAngka(b.jumlah) + satuan + '</strong></div><div><span>Tersedia</span><strong>' + formatAngka(tersedia) +
    satuan + '</strong></div></div><div class="prod-progress" role="progressbar" aria-label="Kecukupan bahan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    Math.round(persen) + '"><span class="' + (cukup ? '' : 'prod-short') + '" style="width:' + persen + '%"></span></div></div>';
}

function htmlRincianBahan(bahan, validasi) {
  const kurang = bahan.filter(function (b) { return !bahanCukup(b, validasi); });
  const cukup = bahan.filter(function (b) { return bahanCukup(b, validasi); });
  let html = kurang.map(function (b) { return htmlBahanProduksi(b, validasi); }).join('');
  if (cukup.length) {
    html += '<details class="prod-rincian"><summary>' + (kurang.length ? 'Bahan yang cukup' : 'Lihat rincian bahan') + '</summary>' +
      cukup.map(function (b) { return htmlBahanProduksi(b, validasi); }).join('') + '</details>';
  }
  return html;
}

function htmlHasilProduksi(resep, produk, qty, validasi, butuh) {
  if (!validasi.valid) {
    return '<div class="prod-result prod-blocked"><strong>Bahan belum mencukupi</strong><p>' + escapeHtml(validasi.pesan) + '</p></div>';
  }
  const stokSesudah = formatAngka(Number(produk ? produk.stok || 0 : 0) + butuh.hasil);
  return '<div class="prod-result prod-ready"><strong>Semua bahan cukup</strong><p>Hasil perakitan ' + formatAngka(butuh.hasil) +
    ' unit. Estimasi stok barang jadi: ' + stokSesudah + ' unit setelah produksi.</p></div>';
}

function htmlHasilBatch(baris, validasi, bahan) {
  if (!validasi.valid) {
    return '<div class="prod-result prod-blocked"><strong>Bahan belum mencukupi</strong><p>' + escapeHtml(validasi.pesan) + '</p></div>';
  }
  const ringkas = baris.map(function (b) {
    return formatAngka(b.qtyProduksi) + ' ' + namaItem(b.produkJadiId);
  }).join(', ');
  const bulk = bahan.filter(function (b) { return b.label === 'Bahan baku'; })[0];
  const kg = bulk ? ' Bahan baku terpakai ' + formatAngka(bulk.jumlah) + ' Kg.' : '';
  return '<div class="prod-result prod-ready"><strong>Semua bahan cukup</strong><p>Hasil: ' + escapeHtml(ringkas) + '.' + kg +
    ' Sisa cairan yang kurang dari satu botol tidak dicatat.</p></div>';
}

function isiInfoBarisProduksi(b) {
  const info = b.el.querySelector('.prod-baris-info');
  if (!info) return;
  const resep = getResepByProduk(b.produkJadiId);
  if (!resep) {
    info.textContent = '';
    return;
  }
  const kapasitas = resepPerakitan(resep) ? hitungMaksProduksi(b.produkJadiId) : hitungMaksBotol(b.produkJadiId);
  info.textContent = htmlKapasitasProduksi(resep, kapasitas);
}

function isiPreviewPerakitan(b) {
  const resep = b ? getResepByProduk(b.produkJadiId) : null;
  if (!resep) {
    isiElemen('preview-produksi', '<p class="prod-hint">Pilih produk yang akan dirakit.</p>');
    return;
  }
  const qty = Number(b.qtyProduksi);
  if (!Number.isInteger(qty) || qty <= 0) {
    isiElemen('preview-produksi', '<p class="prod-hint">Isi jumlah unit untuk melihat kebutuhan komponen.</p>');
    return;
  }
  const butuh = hitungKebutuhanProduksi(resep, qty);
  const validasi = validasiProduksi(b.produkJadiId, qty);
  isiElemen('preview-produksi',
    htmlHasilProduksi(resep, cariRecord('masterItems', b.produkJadiId), qty, validasi, butuh) +
    htmlRincianBahan(daftarBahanProduksi(resep, butuh), validasi));
}

function isiPreviewCairan(baris) {
  const terisi = baris
    .filter(function (b) { return b.produkJadiId && String(b.qtyProduksi).trim() !== ''; })
    .map(function (b) { return { produkJadiId: b.produkJadiId, qtyProduksi: b.qtyProduksi }; });
  if (!terisi.length) {
    isiElemen('preview-produksi', '<p class="prod-hint">Isi jumlah botol hasil untuk melihat kebutuhan bahan.</p>');
    return;
  }
  const validasi = validasiProduksiBatch(terisi);
  if (!validasi.valid && !validasi.kekurangan.length) {
    isiElemen('preview-produksi', '<div class="prod-result prod-blocked"><strong>Periksa isian</strong><p>' + escapeHtml(validasi.pesan) + '</p></div>');
    return;
  }
  const bahan = daftarBahanBatch(terisi);
  isiElemen('preview-produksi', htmlHasilBatch(terisi, validasi, bahan) + htmlRincianBahan(bahan, validasi));
}

function isiPreviewProduksi() {
  const form = document.querySelector('form[data-form="produksi"]');
  if (!form) return;
  const baris = ambilBarisProduksi(form);
  if (baris.length) uiState.produksiProdukId = baris[0].produkJadiId;
  baris.forEach(isiInfoBarisProduksi);
  if (modeProduksi(form) === 'perakitan') isiPreviewPerakitan(baris[0]);
  else isiPreviewCairan(baris);
}

function ringkasLogProduksi(log) {
  if (Array.isArray(log.baris)) {
    return { masukan: formatAngka(log.totalKgTerpakai || 0) + ' Kg', hasil: formatAngka(log.qtyProduksi || 0), sisa: '-' };
  }
  const drigen = Number(log.qtyDrigen || 0);
  const unit = Number(log.qtyUnit || 0);
  let masukan = '-';
  if (drigen > 0) masukan = formatAngka(drigen) + ' drigen';
  else if (unit > 0) masukan = formatAngka(unit) + ' unit';
  const sisa = drigen > 0 ? formatAngka(log.sisaKg || 0) + ' Kg' : '-';
  return { masukan: masukan, hasil: formatAngka(log.qtyProduksi || 0), sisa: sisa };
}

function namaProdukLog(log) {
  if (Array.isArray(log.baris)) {
    return log.baris.map(function (b) {
      return namaItem(b.produkJadiId) + ' (' + formatAngka(b.qtyProduksi) + ')';
    }).join(', ');
  }
  return namaItem(log.produkJadiId);
}

function isiRiwayatProduksi() {
  const filter = uiState.produksiRiwayat;
  const hari = tanggalHariIni();
  const query = filter.cari.trim().toLowerCase();
  const semua = getRiwayatProduksi().filter(function (l) {
    const t = String(l.tanggal || '');
    if (filter.periode === 'hari' && t !== hari) return false;
    if (filter.periode === 'bulan' && t.slice(0, 7) !== hari.slice(0, 7)) return false;
    return !query || [namaProdukLog(l), l.pic, t, formatTanggalIndonesia(t)].join(' ').toLowerCase().includes(query);
  });
  const logs = semua.slice(0, 50);
  const rows = logs.map(function (l) {
    const r = ringkasLogProduksi(l);
    return [formatTanggalIndonesia(l.tanggal), escapeHtml(namaProdukLog(l)), escapeHtml(r.masukan), escapeHtml(r.hasil), escapeHtml(r.sisa), escapeHtml(l.pic || '-')];
  });
  const cards = logs.map(function (l) {
    const r = ringkasLogProduksi(l);
    return '<article class="prod-log"><div><span>' + formatTanggalIndonesia(l.tanggal) + '</span><strong>' +
      escapeHtml(namaProdukLog(l)) + '</strong><small>PIC: ' + escapeHtml(l.pic || '-') + '</small></div><div><strong>' +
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

async function simpanPerakitan(b, tanggal, pic, form) {
  const resep = b ? getResepByProduk(b.produkJadiId) : null;
  if (!resep) { await tampilkanDialog('Produksi tidak disimpan', 'Pilih produk yang akan dirakit'); return; }
  const qty = Number(b.qtyProduksi);
  const validasi = validasiProduksi(b.produkJadiId, qty);
  if (!validasi.valid) { await tampilkanDialog('Produksi tidak disimpan', validasi.pesan); return; }
  const lanjut = await konfirmasi('Konfirmasi produksi', namaItem(b.produkJadiId) + ': ' + formatAngka(qty) + ' unit dirakit. Simpan transaksi dan perbarui stok komponen serta barang jadi?', 'Simpan');
  if (!lanjut) return;
  const hasil = await prosesProduksi({ produkJadiId: b.produkJadiId, qtyUnit: qty, tanggal: tanggal, pic: pic });
  if (!hasil.ok) { await tampilkanDialog('Produksi tidak disimpan', hasil.pesan); return; }
  b.el.querySelector('input[name="qty"]').value = '';
  tampilkanToast('Produksi tersimpan', 'ok');
  isiProduksi();
}

async function simpanCairan(baris, tanggal, pic, form) {
  const data = baris.map(function (b) { return { produkJadiId: b.produkJadiId, qtyProduksi: b.qtyProduksi }; });
  const validasi = validasiProduksiBatch(data);
  if (!validasi.valid) { await tampilkanDialog('Produksi tidak disimpan', validasi.pesan); return; }
  const ringkas = data.map(function (b) {
    return namaItem(b.produkJadiId) + ' ' + formatAngka(b.qtyProduksi) + ' botol';
  }).join('; ');
  const kg = daftarBahanBatch(data).filter(function (b) { return b.label === 'Bahan baku'; })[0];
  const lanjut = await konfirmasi('Konfirmasi produksi', ringkas + '. Bahan baku terpakai ' + formatAngka(kg ? kg.jumlah : 0) +
    ' Kg. Simpan transaksi dan perbarui stok bahan serta barang jadi?', 'Simpan');
  if (!lanjut) return;
  const hasil = await prosesProduksiBatch({ tanggal: tanggal, pic: pic, baris: data });
  if (!hasil.ok) { await tampilkanDialog('Produksi tidak disimpan', hasil.pesan); return; }
  ubahModeProduksi(form, 'cairan');
  tampilkanToast('Produksi tersimpan', 'ok');
}

async function simpanFormProduksi(form) {
  const f = form.elements;
  const baris = ambilBarisProduksi(form);
  if (modeProduksi(form) === 'perakitan') await simpanPerakitan(baris[0], f.tanggal.value, f.pic.value, form);
  else await simpanCairan(baris, f.tanggal.value, f.pic.value, form);
}

function tanganiKlikProduksi(e) {
  const el = e.target && e.target.closest ? e.target.closest('[data-prod]') : null;
  if (!el) return;
  const form = el.closest('form[data-form="produksi"]');
  if (!form) return;
  if (el.dataset.prod === 'tambah') tambahBarisProduksi(form);
  else if (el.dataset.prod === 'hapus') hapusBarisProduksi(form, el);
}

function tanganiUbahModeProduksi(e) {
  const t = e.target;
  if (!t || !t.dataset || t.dataset.prod !== 'mode') return;
  const form = t.closest('form[data-form="produksi"]');
  if (form) ubahModeProduksi(form, t.value === 'perakitan' ? 'perakitan' : 'cairan');
}

document.addEventListener('click', tanganiKlikProduksi);
document.addEventListener('change', tanganiUbahModeProduksi);
