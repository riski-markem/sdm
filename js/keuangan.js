const PENYETUJU_KEUANGAN = ['yudi', 'andi'];
const MIN_ALASAN_KEUANGAN = 10;
const keuanganSedangDiproses = new Set();

function bulanDariTanggal(iso) {
  return String(iso || '').slice(0, 7);
}

function bulanValid(bulan) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(bulan || ''));
}

function bulanSekarang() {
  return tanggalHariIni().slice(0, 7);
}

function bulanSebelumnya(bulan) {
  const bagian = bulan.split('-').map(Number);
  return bagian[1] === 1 ? (bagian[0] - 1) + '-12' : bagian[0] + '-' + String(bagian[1] - 1).padStart(2, '0');
}

function labelBulan(bulan) {
  const bagian = bulan.split('-').map(Number);
  return NAMA_BULAN[bagian[1] - 1] + ' ' + bagian[0];
}

function tanggalKeuanganValid(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && dateKeIso(parseTanggalIso(iso)) === iso;
}

function bulatkanSen(angka) {
  return Math.round(Number(angka) * 100) / 100;
}

function adalahPenyetuju(id) {
  return PENYETUJU_KEUANGAN.includes(String(id || ''));
}

async function jalankanDenganKunci(kunci, kerja) {
  if (keuanganSedangDiproses.has(kunci)) return { ok: false, pesan: 'Proses sedang berjalan, tunggu sebentar' };
  keuanganSedangDiproses.add(kunci);
  try {
    return await kerja();
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan: ' + err.message };
  } finally {
    keuanganSedangDiproses.delete(kunci);
  }
}

function getClosingBulan(bulan) {
  return cariRecord('monthlyClosings', bulan);
}

function isBulanTerkunci(bulan) {
  const closing = getClosingBulan(bulan);
  return !!closing && closing.status === 'Terkunci';
}

function periksaTanggalTransaksi(tanggal, namaTanggal) {
  if (!tanggalKeuanganValid(tanggal)) return namaTanggal + ' tidak valid';
  if (tanggal > tanggalHariIni()) return namaTanggal + ' tidak boleh melewati hari ini';
  if (isBulanTerkunci(bulanDariTanggal(tanggal))) return 'Bulan ' + labelBulan(bulanDariTanggal(tanggal)) + ' sudah ditutup';
  return '';
}

function validasiPembelian(input) {
  const pesanTanggal = periksaTanggalTransaksi(input.tanggal, 'Tanggal pembelian');
  if (pesanTanggal) return { ok: false, pesan: pesanTanggal };
  const supplier = String(input.supplier || '').trim();
  if (!supplier || supplier.length > 100) return { ok: false, pesan: 'Nama supplier wajib diisi (maksimal 100 karakter)' };
  const noNota = String(input.noNota || '').trim();
  if (noNota.length > 50) return { ok: false, pesan: 'Nomor nota maksimal 50 karakter' };
  if (!Array.isArray(input.baris) || !input.baris.length) return { ok: false, pesan: 'Minimal satu barang wajib diisi' };
  const dipakai = new Set();
  const baris = [];
  for (let i = 0; i < input.baris.length; i++) {
    const b = input.baris[i];
    const awalan = 'Baris ' + (i + 1) + ': ';
    const item = cariRecord('masterItems', b.itemId);
    if (!item) return { ok: false, pesan: awalan + 'barang tidak ditemukan' };
    if (dipakai.has(item.id)) return { ok: false, pesan: awalan + 'barang sudah ada di baris lain' };
    dipakai.add(item.id);
    const qty = Number(b.qty);
    const desimal = String(item.satuan || '').toLowerCase() === 'kg';
    if (!isFinite(qty) || qty <= 0) return { ok: false, pesan: awalan + 'jumlah harus lebih dari 0' };
    if (desimal ? bulatkan3(qty) !== qty : !Number.isInteger(qty)) return { ok: false, pesan: awalan + (desimal ? 'jumlah maksimal tiga desimal' : 'jumlah harus bilangan bulat') };
    const harga = Number(b.harga);
    if (b.harga === '' || b.harga == null || !Number.isSafeInteger(harga) || harga <= 0) return { ok: false, pesan: awalan + 'harga beli harus bilangan bulat lebih dari 0' };
    const total = Math.round(qty * harga);
    if (!Number.isSafeInteger(total)) return { ok: false, pesan: awalan + 'total di luar batas rupiah' };
    baris.push({ itemId: item.id, kode: item.kode || item.id, nama: item.seri ? item.nama + ' ' + item.seri : item.nama, satuan: item.satuan || '', qty: qty, harga: harga, total: total });
  }
  const total = baris.reduce(function (n, r) { return n + r.total; }, 0);
  if (!Number.isSafeInteger(total) || total <= 0) return { ok: false, pesan: 'Total pembelian tidak valid' };
  return { ok: true, pesan: '', data: { tanggal: input.tanggal, supplier: supplier, supplierId: String(input.supplierId || ''), noNota: noNota, baris: baris, total: total, pic: String(input.pic || '').trim().slice(0, 60) } };
}

async function simpanPembelian(input) {
  return jalankanDenganKunci('pembelian-baru', async function () {
    const valid = validasiPembelian(input || {});
    if (!valid.ok) return valid;
    const rec = Object.assign({
      id: buatId('purchases'), jenis: 'pembelian', bulan: bulanDariTanggal(valid.data.tanggal),
      status: 'Aktif', dikoreksiOleh: '', dibuatPada: new Date().toISOString()
    }, valid.data);
    const perubahan = {};
    rec.baris.forEach(function (b) { perubahan[b.itemId] = b.qty; });
    const tulisan = {};
    tulisan['purchases/' + rec.id] = rec;
    const hasil = await jalankanTransaksiStok(perubahan, tulisan);
    if (!hasil.ok) return { ok: false, pesan: 'Pembelian gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui') };
    return { ok: true, pesan: 'Pembelian tersimpan dan stok bertambah', data: rec };
  });
}

async function koreksiPembelian(id, alasan, pic) {
  return jalankanDenganKunci('koreksi-' + id, async function () {
    const alasanBersih = String(alasan || '').trim();
    if (alasanBersih.length < MIN_ALASAN_KEUANGAN) return { ok: false, pesan: 'Alasan koreksi wajib diisi (minimal ' + MIN_ALASAN_KEUANGAN + ' karakter)' };
    const snap = await refData('purchases/' + id).once('value');
    const asli = snap.val();
    if (!asli || asli.jenis !== 'pembelian') return { ok: false, pesan: 'Pembelian tidak ditemukan' };
    if (asli.dikoreksiOleh) return { ok: false, pesan: 'Pembelian ini sudah dikoreksi' };
    const tanggal = tanggalHariIni();
    const pesanTanggal = periksaTanggalTransaksi(tanggal, 'Tanggal koreksi');
    if (pesanTanggal) return { ok: false, pesan: pesanTanggal };
    const korId = buatId('purchases');
    const klaim = await refData('purchases/' + id + '/dikoreksiOleh').transaction(function (cur) {
      return cur ? undefined : korId;
    });
    if (!klaim.committed) return { ok: false, pesan: 'Pembelian ini sudah dikoreksi' };
    const baris = (asli.baris || []).map(function (b) {
      return Object.assign({}, b, { qty: -b.qty, total: -b.total });
    });
    const kor = {
      id: korId, jenis: 'koreksi', refId: id, refNota: asli.noNota || '', tanggal: tanggal, bulan: bulanDariTanggal(tanggal),
      supplier: asli.supplier, supplierId: asli.supplierId || '', noNota: '', baris: baris, total: -asli.total,
      alasan: alasanBersih, pic: String(pic || '').trim().slice(0, 60), status: 'Aktif', dikoreksiOleh: '', dibuatPada: new Date().toISOString()
    };
    const perubahan = {};
    baris.forEach(function (b) { perubahan[b.itemId] = b.qty; });
    const tulisan = {};
    tulisan['purchases/' + korId] = kor;
    tulisan['purchases/' + id] = Object.assign({}, asli, { id: id, dikoreksiOleh: korId });
    const hasil = await jalankanTransaksiStok(perubahan, tulisan);
    if (!hasil.ok) {
      await refData('purchases/' + id + '/dikoreksiOleh').remove().catch(function () {});
      const pesan = hasil.kekurangan.length
        ? 'Koreksi dibatalkan, barang sudah terpakai dan stok tidak mencukupi:\n' + formatPesanKekurangan(hasil.kekurangan)
        : 'Koreksi gagal disimpan: ' + (hasil.error || 'kesalahan tidak diketahui');
      return { ok: false, pesan: pesan };
    }
    return { ok: true, pesan: 'Koreksi pembelian tersimpan dan stok dikurangi', data: kor };
  });
}

function getDaftarPembelian(bulan) {
  return dataApp.purchases.filter(function (p) {
    return p.status === 'Aktif' && (!bulan || p.bulan === bulan);
  }).sort(function (a, b) {
    return String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.dibuatPada || '').localeCompare(String(a.dibuatPada || ''));
  });
}

function getDaftarKategoriBiaya(semua) {
  return dataApp.expenseCategories.filter(function (k) {
    return semua || k.aktif !== false;
  }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
}

function validasiBiaya(input) {
  const pesanTanggal = periksaTanggalTransaksi(input.tanggal, 'Tanggal biaya');
  if (pesanTanggal) return { ok: false, pesan: pesanTanggal };
  const kategori = cariRecord('expenseCategories', input.kategoriId);
  if (!kategori || kategori.aktif === false) return { ok: false, pesan: 'Kategori tidak ditemukan atau tidak aktif' };
  const nominal = Number(input.nominal);
  if (input.nominal === '' || input.nominal == null || !Number.isSafeInteger(nominal) || nominal === 0) return { ok: false, pesan: 'Nominal harus bilangan bulat dan tidak boleh 0' };
  const bolehNegatif = kategori.jenis === 'biaya' && kategori.nominalTetap !== null && kategori.nominalTetap !== undefined && Number(kategori.nominalTetap) < 0;
  if (nominal < 0 && !bolehNegatif) return { ok: false, pesan: 'Nominal harus lebih dari 0' };
  const keterangan = String(input.keterangan || '').trim();
  if (keterangan.length > 200) return { ok: false, pesan: 'Keterangan maksimal 200 karakter' };
  if (kategori.sifat !== 'tetap' && !keterangan) return { ok: false, pesan: 'Keterangan wajib diisi' };
  let persetujuan = '';
  if (kategori.perluPersetujuan) {
    persetujuan = String(input.persetujuan || '');
    if (!adalahPenyetuju(persetujuan)) return { ok: false, pesan: 'Kategori ini wajib mendapat persetujuan Yudi atau Andi' };
  }
  return { ok: true, pesan: '', data: {
    tanggal: input.tanggal, bulan: bulanDariTanggal(input.tanggal), kategoriId: kategori.id, kategoriNama: kategori.nama,
    jenis: kategori.jenis, kelompok: kategori.kelompok, nominal: nominal, keterangan: keterangan,
    persetujuan: persetujuan, pic: String(input.pic || '').trim().slice(0, 60)
  } };
}

async function simpanBiaya(input) {
  return jalankanDenganKunci('biaya-baru', async function () {
    const valid = validasiBiaya(input || {});
    if (!valid.ok) return valid;
    const rec = Object.assign({ id: buatId('expenses'), status: 'Aktif', sumber: 'manual', dibuatPada: new Date().toISOString() }, valid.data);
    await simpanRecord('expenses', rec);
    return { ok: true, pesan: 'Biaya tersimpan', data: rec };
  });
}

async function batalkanBiaya(id, alasan) {
  return jalankanDenganKunci('batal-biaya-' + id, async function () {
    const alasanBersih = String(alasan || '').trim();
    if (alasanBersih.length < MIN_ALASAN_KEUANGAN) return { ok: false, pesan: 'Alasan pembatalan wajib diisi (minimal ' + MIN_ALASAN_KEUANGAN + ' karakter)' };
    const snap = await refData('expenses/' + id).once('value');
    const biaya = snap.val();
    if (!biaya || biaya.status !== 'Aktif') return { ok: false, pesan: 'Biaya aktif tidak ditemukan' };
    if (isBulanTerkunci(biaya.bulan)) return { ok: false, pesan: 'Bulan ' + labelBulan(biaya.bulan) + ' sudah ditutup' };
    const baru = Object.assign({}, biaya, { id: id, status: 'Dibatalkan', alasanBatal: alasanBersih, dibatalkanPada: new Date().toISOString() });
    await simpanRecord('expenses', baru);
    return { ok: true, pesan: 'Biaya dibatalkan', data: baru };
  });
}

function getDaftarBiaya(bulan) {
  return dataApp.expenses.filter(function (e) {
    return e.status === 'Aktif' && (!bulan || e.bulan === bulan);
  }).sort(function (a, b) {
    return String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.dibuatPada || '').localeCompare(String(a.dibuatPada || ''));
  });
}

function susunDraftBiayaTetap(bulan) {
  if (!bulanValid(bulan)) return [];
  const sudah = new Set(getDaftarBiaya(bulan).map(function (e) { return e.kategoriId; }));
  return getDaftarKategoriBiaya().filter(function (k) {
    return k.jenis === 'biaya' && k.sifat === 'tetap' && k.nominalTetap !== null && k.nominalTetap !== undefined && !sudah.has(k.id);
  }).map(function (k) {
    return { kategoriId: k.id, nama: k.nama, nominal: Number(k.nominalTetap), tanggal: bulan + '-01' };
  });
}

async function konfirmasiBiayaTetap(bulan, daftar, pic) {
  return jalankanDenganKunci('biaya-tetap-' + bulan, async function () {
    if (!bulanValid(bulan) || bulan > bulanSekarang()) return { ok: false, pesan: 'Bulan tidak valid' };
    if (!Array.isArray(daftar) || !daftar.length) return { ok: false, pesan: 'Tidak ada biaya tetap untuk dikonfirmasi' };
    const sudah = new Set(getDaftarBiaya(bulan).map(function (e) { return e.kategoriId; }));
    const tulisan = {};
    const hasil = [];
    for (let i = 0; i < daftar.length; i++) {
      const d = daftar[i];
      if (sudah.has(d.kategoriId)) return { ok: false, pesan: 'Biaya tetap ' + (d.nama || d.kategoriId) + ' sudah tercatat bulan ini' };
      sudah.add(d.kategoriId);
      const valid = validasiBiaya({ tanggal: d.tanggal || bulan + '-01', kategoriId: d.kategoriId, nominal: d.nominal, keterangan: 'Biaya tetap ' + labelBulan(bulan), pic: pic });
      if (!valid.ok) return { ok: false, pesan: (d.nama || d.kategoriId) + ': ' + valid.pesan };
      if (valid.data.bulan !== bulan) return { ok: false, pesan: (d.nama || d.kategoriId) + ': tanggal harus berada di ' + labelBulan(bulan) };
      const rec = Object.assign({ id: buatId('expenses'), status: 'Aktif', sumber: 'biaya-tetap', dibuatPada: new Date().toISOString() }, valid.data);
      tulisan['expenses/' + rec.id] = rec;
      hasil.push(rec);
    }
    const data = bersihkanData(tulisan);
    await refData().update(data);
    Object.keys(data).forEach(function (path) { sinkronLokalDariPath(path, data[path]); });
    return { ok: true, pesan: hasil.length + ' biaya tetap dikonfirmasi', data: hasil };
  });
}

function hitungPenjualanBulan(bulan) {
  const daftar = dataApp.invoices.filter(function (inv) {
    return inv.status === 'Final' && bulanDariTanggal(inv.tanggal) === bulan && (inv.skema || 'penuh') !== 'dp';
  });
  return { total: daftar.reduce(function (n, inv) { return n + Number(inv.subtotal || 0); }, 0), jumlah: daftar.length, daftar: daftar };
}

function hitungPembelianBulan(bulan) {
  const daftar = getDaftarPembelian(bulan);
  return { total: daftar.reduce(function (n, p) { return n + Number(p.total || 0); }, 0), jumlah: daftar.length };
}

function hitungBiayaBulan(bulan) {
  const peta = {};
  let pendapatanLain = 0;
  let biayaLain = 0;
  getDaftarBiaya(bulan).forEach(function (e) {
    if (e.kelompok === 'lain') {
      if (e.jenis === 'pendapatan') pendapatanLain += Number(e.nominal);
      else biayaLain += Number(e.nominal);
      return;
    }
    if (!peta[e.kategoriId]) peta[e.kategoriId] = { kategoriId: e.kategoriId, nama: e.kategoriNama, total: 0 };
    peta[e.kategoriId].total += Number(e.nominal);
  });
  const rincian = Object.keys(peta).sort().map(function (k) { return peta[k]; });
  const operasional = rincian.reduce(function (n, r) { return n + r.total; }, 0);
  return { operasional: operasional, rincian: rincian, pendapatanLain: pendapatanLain, biayaLain: biayaLain };
}

function getPersediaanAwalBulan(bulan) {
  const sebelumnya = getClosingBulan(bulanSebelumnya(bulan));
  if (sebelumnya && sebelumnya.status === 'Terkunci') return { nilai: sebelumnya.persediaanAkhir, sumber: 'bulan-lalu' };
  const adaSebelumnya = dataApp.monthlyClosings.some(function (c) { return c.status === 'Terkunci' && c.id < bulan; });
  return { nilai: null, sumber: adaSebelumnya ? 'celah' : 'belum-ada' };
}

function hitungLabaRugi(bulan, opsi) {
  const pilihan = opsi || {};
  const closing = getClosingBulan(bulan);
  if (closing && closing.status === 'Terkunci') return Object.assign({}, closing, { siap: true, terkunci: true, sementara: false });
  const awal = getPersediaanAwalBulan(bulan);
  let persediaanAwal = awal.nilai;
  if (persediaanAwal === null && awal.sumber === 'belum-ada' && pilihan.persediaanAwal !== undefined && pilihan.persediaanAwal !== null && pilihan.persediaanAwal !== '') {
    persediaanAwal = Number(pilihan.persediaanAwal);
  }
  const penjualan = hitungPenjualanBulan(bulan).total;
  const pembelian = hitungPembelianBulan(bulan).total;
  const biaya = hitungBiayaBulan(bulan);
  const akhirTerisi = pilihan.persediaanAkhir !== undefined && pilihan.persediaanAkhir !== null && pilihan.persediaanAkhir !== '';
  const persediaanAkhir = akhirTerisi ? Number(pilihan.persediaanAkhir) : null;
  const hasil = {
    bulan: bulan, siap: persediaanAwal !== null && isFinite(persediaanAwal), terkunci: false, sementara: true,
    sumberAwal: awal.sumber, penjualan: penjualan, persediaanAwal: persediaanAwal, pembelian: pembelian,
    persediaanAkhir: persediaanAkhir, rincianBiaya: biaya.rincian, biayaOperasional: biaya.operasional,
    pendapatanLain: biaya.pendapatanLain, biayaLain: biaya.biayaLain,
    labaLain: bulatkanSen(biaya.pendapatanLain - biaya.biayaLain),
    barangTersedia: null, hpp: null, labaKotor: null, labaUsaha: null, labaBersih: null, biayaRekap: null
  };
  if (!hasil.siap) return hasil;
  hasil.barangTersedia = bulatkanSen(persediaanAwal + pembelian);
  if (persediaanAkhir === null || !isFinite(persediaanAkhir)) return hasil;
  hasil.hpp = bulatkanSen(hasil.barangTersedia - persediaanAkhir);
  hasil.labaKotor = bulatkanSen(penjualan - hasil.hpp);
  hasil.labaUsaha = bulatkanSen(hasil.labaKotor - biaya.operasional);
  hasil.labaBersih = bulatkanSen(hasil.labaUsaha + hasil.labaLain);
  hasil.biayaRekap = bulatkanSen(biaya.operasional - hasil.labaLain);
  hasil.sementara = false;
  return hasil;
}

function periksaKesiapanTutup(bulan) {
  const peringatan = [];
  const draf = susunDraftBiayaTetap(bulan);
  if (draf.length) peringatan.push(draf.length + ' biaya tetap belum dikonfirmasi: ' + draf.map(function (d) { return d.nama; }).join(', '));
  const draftInvoice = dataApp.invoices.filter(function (i) { return i.status === 'Draft' && bulanDariTanggal(i.tanggal) === bulan; });
  if (draftInvoice.length) peringatan.push(draftInvoice.length + ' Invoice masih Draft pada bulan ini dan tidak masuk penjualan');
  const awal = getPersediaanAwalBulan(bulan);
  return { peringatan: peringatan, sumberAwal: awal.sumber, persediaanAwal: awal.nilai };
}

function validasiNilaiPersediaan(nilai, nama) {
  const angka = Number(nilai);
  if (nilai === '' || nilai === null || nilai === undefined || !isFinite(angka) || angka < 0) return nama + ' harus berupa angka tidak negatif';
  if (bulatkanSen(angka) !== angka) return nama + ' maksimal dua desimal';
  if (angka > 1e13) return nama + ' di luar batas yang wajar';
  return '';
}

async function tutupBulan(bulan, opsi) {
  return jalankanDenganKunci('tutup-' + bulan, async function () {
    const pilihan = opsi || {};
    if (!bulanValid(bulan)) return { ok: false, pesan: 'Bulan tidak valid' };
    if (bulan > bulanSekarang()) return { ok: false, pesan: 'Bulan yang belum berjalan tidak dapat ditutup' };
    if (isBulanTerkunci(bulan)) return { ok: false, pesan: 'Bulan ' + labelBulan(bulan) + ' sudah ditutup' };
    const pesanAkhir = validasiNilaiPersediaan(pilihan.persediaanAkhir, 'Persediaan Akhir');
    if (pesanAkhir) return { ok: false, pesan: pesanAkhir };
    const awal = getPersediaanAwalBulan(bulan);
    if (awal.sumber === 'celah') return { ok: false, pesan: 'Tutup bulan ' + labelBulan(bulanSebelumnya(bulan)) + ' terlebih dahulu' };
    if (awal.sumber === 'belum-ada') {
      const pesanAwal = validasiNilaiPersediaan(pilihan.persediaanAwal, 'Persediaan Awal');
      if (pesanAwal) return { ok: false, pesan: 'Penutupan pertama: ' + pesanAwal };
    }
    const laporan = hitungLabaRugi(bulan, { persediaanAwal: pilihan.persediaanAwal, persediaanAkhir: Number(pilihan.persediaanAkhir) });
    if (!laporan.siap || laporan.hpp === null) return { ok: false, pesan: 'Laporan belum dapat dihitung' };
    const peringatan = periksaKesiapanTutup(bulan).peringatan;
    const waktu = new Date().toISOString();
    const hasil = await refData('monthlyClosings/' + bulan).transaction(function (cur) {
      if (cur && cur.status === 'Terkunci') return undefined;
      const riwayat = ((cur && cur.riwayat) || []).concat([{ tipe: 'tutup', waktu: waktu, pic: String(pilihan.pic || '').trim().slice(0, 60) }]);
      const rec = Object.assign({}, laporan, {
        id: bulan, bulan: bulan, status: 'Terkunci', sumber: 'aplikasi', ditutupPada: waktu,
        pic: String(pilihan.pic || '').trim().slice(0, 60), riwayat: riwayat
      });
      delete rec.siap;
      delete rec.terkunci;
      delete rec.sementara;
      return bersihkanData(rec);
    });
    if (!hasil.committed) return { ok: false, pesan: 'Bulan ' + labelBulan(bulan) + ' sudah ditutup' };
    upsertLokal('monthlyClosings', Object.assign({ id: bulan }, hasil.snapshot.val()));
    return { ok: true, pesan: 'Bulan ' + labelBulan(bulan) + ' ditutup', data: getClosingBulan(bulan), peringatan: peringatan };
  });
}

async function bukaKembaliBulan(bulan, alasan, penyetuju) {
  return jalankanDenganKunci('buka-' + bulan, async function () {
    const alasanBersih = String(alasan || '').trim();
    if (alasanBersih.length < MIN_ALASAN_KEUANGAN) return { ok: false, pesan: 'Alasan wajib diisi (minimal ' + MIN_ALASAN_KEUANGAN + ' karakter)' };
    if (!adalahPenyetuju(penyetuju)) return { ok: false, pesan: 'Pembukaan bulan wajib disetujui Yudi atau Andi' };
    if (!bulanValid(bulan)) return { ok: false, pesan: 'Bulan tidak valid' };
    const closing = getClosingBulan(bulan);
    if (!closing || closing.status !== 'Terkunci') return { ok: false, pesan: 'Bulan ini tidak dalam keadaan terkunci' };
    if (closing.sumber === 'impor') return { ok: false, pesan: 'Bulan hasil impor riwayat tidak dapat dibuka kembali' };
    const berikutnya = dataApp.monthlyClosings.some(function (c) { return c.status === 'Terkunci' && c.id > bulan; });
    if (berikutnya) return { ok: false, pesan: 'Buka kembali bulan yang lebih baru terlebih dahulu' };
    const waktu = new Date().toISOString();
    const hasil = await refData('monthlyClosings/' + bulan).transaction(function (cur) {
      if (!cur || cur.status !== 'Terkunci') return undefined;
      return bersihkanData(Object.assign({}, cur, {
        status: 'Dibuka',
        riwayat: (cur.riwayat || []).concat([{ tipe: 'buka', waktu: waktu, penyetuju: penyetuju, alasan: alasanBersih }])
      }));
    });
    if (!hasil.committed) return { ok: false, pesan: 'Bulan tidak dalam keadaan terkunci' };
    upsertLokal('monthlyClosings', Object.assign({ id: bulan }, hasil.snapshot.val()));
    return { ok: true, pesan: 'Bulan ' + labelBulan(bulan) + ' dibuka kembali', data: getClosingBulan(bulan) };
  });
}

function siapkanRiwayatBulan(input) {
  const bulan = String(input.bulan || '');
  if (!bulanValid(bulan)) return { ok: false, pesan: 'Bulan tidak valid: ' + bulan };
  const medan = ['penjualan', 'persediaanAwal', 'pembelian', 'persediaanAkhir', 'biayaOperasional', 'labaLain'];
  for (let i = 0; i < medan.length; i++) {
    const nilai = Number(input[medan[i]]);
    if (input[medan[i]] === '' || input[medan[i]] == null || !isFinite(nilai)) return { ok: false, pesan: labelBulan(bulan) + ': ' + medan[i] + ' tidak valid' };
    if (medan[i] !== 'labaLain' && nilai < 0) return { ok: false, pesan: labelBulan(bulan) + ': ' + medan[i] + ' tidak boleh negatif' };
  }
  const penjualan = bulatkanSen(input.penjualan);
  const persediaanAwal = bulatkanSen(input.persediaanAwal);
  const pembelian = bulatkanSen(input.pembelian);
  const persediaanAkhir = bulatkanSen(input.persediaanAkhir);
  const biayaOperasional = bulatkanSen(input.biayaOperasional);
  const labaLain = bulatkanSen(input.labaLain);
  const barangTersedia = bulatkanSen(persediaanAwal + pembelian);
  const hpp = bulatkanSen(barangTersedia - persediaanAkhir);
  const labaKotor = bulatkanSen(penjualan - hpp);
  const labaUsaha = bulatkanSen(labaKotor - biayaOperasional);
  const labaBersih = bulatkanSen(labaUsaha + labaLain);
  if (input.hpp !== undefined && Math.abs(bulatkanSen(input.hpp) - hpp) > 0.01) return { ok: false, pesan: labelBulan(bulan) + ': HPP acuan tidak sama dengan hitungan' };
  if (input.labaBersih !== undefined && Math.abs(bulatkanSen(input.labaBersih) - labaBersih) > 0.01) return { ok: false, pesan: labelBulan(bulan) + ': Laba Bersih acuan tidak sama dengan hitungan' };
  return { ok: true, pesan: '', data: {
    id: bulan, bulan: bulan, status: 'Terkunci', sumber: 'impor', sumberAwal: 'impor', penjualan: penjualan, persediaanAwal: persediaanAwal,
    pembelian: pembelian, barangTersedia: barangTersedia, persediaanAkhir: persediaanAkhir, hpp: hpp, labaKotor: labaKotor,
    rincianBiaya: [], biayaOperasional: biayaOperasional, pendapatanLain: labaLain > 0 ? labaLain : 0, biayaLain: labaLain < 0 ? -labaLain : 0,
    labaLain: labaLain, labaUsaha: labaUsaha, labaBersih: labaBersih, biayaRekap: bulatkanSen(biayaOperasional - labaLain)
  } };
}

async function imporRiwayatBulan(daftar, pic) {
  return jalankanDenganKunci('impor-riwayat', async function () {
    if (!Array.isArray(daftar) || !daftar.length) return { ok: false, pesan: 'Tidak ada data riwayat untuk diimpor' };
    const sekarang = bulanSekarang();
    const tulisan = {};
    const waktu = new Date().toISOString();
    const dilihat = new Set();
    for (let i = 0; i < daftar.length; i++) {
      const siap = siapkanRiwayatBulan(daftar[i]);
      if (!siap.ok) return siap;
      const bulan = siap.data.bulan;
      if (bulan >= sekarang) return { ok: false, pesan: labelBulan(bulan) + ': hanya bulan yang sudah lewat yang dapat diimpor' };
      if (dilihat.has(bulan)) return { ok: false, pesan: labelBulan(bulan) + ' muncul dua kali' };
      dilihat.add(bulan);
      if (getClosingBulan(bulan)) return { ok: false, pesan: labelBulan(bulan) + ' sudah memiliki data penutupan' };
      const rec = Object.assign({}, siap.data, { ditutupPada: waktu, pic: String(pic || '').trim().slice(0, 60), riwayat: [{ tipe: 'impor', waktu: waktu, pic: String(pic || '').trim().slice(0, 60) }] });
      tulisan['monthlyClosings/' + bulan] = rec;
    }
    const data = bersihkanData(tulisan);
    await refData().update(data);
    Object.keys(data).forEach(function (path) { sinkronLokalDariPath(path, data[path]); });
    return { ok: true, pesan: dilihat.size + ' bulan riwayat diimpor dan dikunci', jumlah: dilihat.size };
  });
}

function getRekapTahunan(tahun) {
  const baris = [];
  const jumlah = { penjualan: 0, hpp: 0, biaya: 0, labaBersih: 0, bulanTerkunci: 0 };
  for (let m = 1; m <= 12; m++) {
    const bulan = tahun + '-' + String(m).padStart(2, '0');
    const baru = { bulan: bulan, label: NAMA_BULAN[m - 1], status: 'Belum', penjualan: null, hpp: null, biaya: null, labaBersih: null, rugi: false };
    if (isBulanTerkunci(bulan)) {
      const l = getClosingBulan(bulan);
      Object.assign(baru, { status: 'Terkunci', penjualan: l.penjualan, hpp: l.hpp, biaya: l.biayaRekap, labaBersih: l.labaBersih, rugi: l.labaBersih < 0 });
      jumlah.penjualan = bulatkanSen(jumlah.penjualan + l.penjualan);
      jumlah.hpp = bulatkanSen(jumlah.hpp + l.hpp);
      jumlah.biaya = bulatkanSen(jumlah.biaya + l.biayaRekap);
      jumlah.labaBersih = bulatkanSen(jumlah.labaBersih + l.labaBersih);
      jumlah.bulanTerkunci++;
    } else if (bulan <= bulanSekarang()) {
      const l = hitungLabaRugi(bulan);
      Object.assign(baru, { status: 'Berjalan', penjualan: l.penjualan, biaya: bulatkanSen(l.biayaOperasional - l.labaLain) });
    }
    baris.push(baru);
  }
  return { tahun: tahun, baris: baris, jumlah: jumlah };
}