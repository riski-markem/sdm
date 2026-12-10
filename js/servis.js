const STATUS_LKS = ['Draft', 'Final'];
const JENIS_KUNJUNGAN = ['Perawatan', 'Perbaikan', 'Inspeksi', 'Penanganan Keluhan'];
const STATUS_AKHIR_UNIT = ['Berfungsi normal', 'Berfungsi dengan catatan', 'Perlu tindak lanjut', 'Tidak berfungsi'];
const STATUS_AKHIR_PERLU_TINDAK_LANJUT = ['Perlu tindak lanjut', 'Tidak berfungsi'];
const BATAS_HARI_TINDAK_LANJUT = 7;
const POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;
const laporanServisSedangDiterbitkan = new Set();

function formatNomorLks(urut, tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  return formatNomorUrut(urut, 3) + '/LKS-CV/' + bulanRomawi(tanggal.getMonth() + 1) + '/' + tanggal.getFullYear();
}

function buatItemPartServis(itemId, qty) {
  const master = cariRecord('masterItems', itemId);
  if (!master) return null;
  return {
    itemId: master.id,
    kode: master.kode,
    nama: master.seri ? master.nama + ' ' + master.seri : master.nama,
    satuan: master.satuan,
    qty: Number(qty)
  };
}

function susunPerubahanStokServis(parts) {
  const perubahan = {};
  (parts || []).forEach(function (item) {
    tambahPerubahan(perubahan, item.itemId, -Number(item.qty));
  });
  return perubahan;
}

function periksaStokServis(parts) {
  return periksaKecukupanStok(susunPerubahanStokServis(parts));
}

function validasiLaporanServis(data) {
  if (!data.customerId || !cariRecord('customers', data.customerId)) return 'Customer wajib dipilih';
  if (!data.tanggal || parseIsoUtc(data.tanggal) === null) return 'Tanggal kunjungan tidak valid';
  if (!data.teknisi || !String(data.teknisi).trim()) return 'Nama teknisi wajib diisi';
  if (JENIS_KUNJUNGAN.indexOf(data.jenisKunjungan) < 0) return 'Jenis kunjungan wajib dipilih';
  if (data.statusAkhir && STATUS_AKHIR_UNIT.indexOf(data.statusAkhir) < 0) return 'Status akhir unit tidak valid';

  const mulai = String(data.jamMulai || '').trim();
  const selesai = String(data.jamSelesai || '').trim();
  if (mulai && !POLA_JAM.test(mulai)) return 'Jam mulai tidak valid';
  if (selesai && !POLA_JAM.test(selesai)) return 'Jam selesai tidak valid';
  if (mulai && selesai && selesai < mulai) return 'Jam selesai tidak boleh sebelum jam mulai';

  const lanjut = String(data.tanggalTindakLanjut || '').trim();
  if (lanjut) {
    if (parseIsoUtc(lanjut) === null) return 'Tanggal tindak lanjut tidak valid';
    if (lanjut < data.tanggal) return 'Tanggal tindak lanjut tidak boleh sebelum tanggal kunjungan';
  }

  const parts = data.partDipakai || [];
  if (!Array.isArray(parts)) return 'Daftar sparepart tidak valid';
  const dipakai = {};
  for (let i = 0; i < parts.length; i++) {
    const item = parts[i];
    const baris = 'Sparepart baris ' + (i + 1) + ': ';
    if (!cariRecord('masterItems', item.itemId)) return baris + 'barang tidak ditemukan di master';
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0) return baris + 'jumlah harus bilangan bulat lebih dari 0';
    if (dipakai[item.itemId]) return baris + 'barang yang sama sudah ada di baris lain, gabungkan jumlahnya';
    dipakai[item.itemId] = true;
  }
  return '';
}

function validasiKelengkapanFinal(lap) {
  if (!String(lap.tindakan || '').trim()) return 'Tindakan yang dilakukan wajib diisi sebelum diterbitkan';
  if (!lap.statusAkhir) return 'Status akhir unit wajib dipilih sebelum diterbitkan';
  if (STATUS_AKHIR_PERLU_TINDAK_LANJUT.indexOf(lap.statusAkhir) >= 0 && !lap.tanggalTindakLanjut && !String(lap.rekomendasi || '').trim()) {
    return 'Isi rekomendasi atau tanggal tindak lanjut karena unit belum normal';
  }
  return '';
}

async function simpanLaporanServis(data) {
  const pesan = validasiLaporanServis(data);
  if (pesan) return { ok: false, pesan: pesan };

  const lama = data.id ? cariRecord('serviceReports', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  if (lama && lama.status === 'Final') {
    return { ok: false, pesan: 'Laporan servis yang sudah diterbitkan tidak dapat diubah' };
  }

  const customer = cariRecord('customers', data.customerId);
  const alamat = String(data.alamat === undefined ? '' : data.alamat).trim();
  const mengetahui = data.mengetahui === undefined
    ? idPenandatanganAman(lama && lama.mengetahui, true)
    : idPenandatanganAman(data.mengetahui, true);

  const record = {
    id: lama ? lama.id : undefined,
    noLaporan: '',
    tanggal: data.tanggal,
    jamMulai: String(data.jamMulai || '').trim(),
    jamSelesai: String(data.jamSelesai || '').trim(),
    customerId: customer.id,
    klien: customer.nama,
    alamat: alamat || customer.alamat || '',
    lokasi: String(data.lokasi || '').trim(),
    picPelanggan: String(data.picPelanggan === undefined ? (customer.pic || '') : data.picPelanggan).trim(),
    teknisi: String(data.teknisi).trim(),
    jenisKunjungan: data.jenisKunjungan,
    unitMesin: String(data.unitMesin || '').trim(),
    serialUnit: String(data.serialUnit || '').trim(),
    keluhan: String(data.keluhan || '').trim(),
    temuan: String(data.temuan || '').trim(),
    tindakan: String(data.tindakan || '').trim(),
    partDipakai: (data.partDipakai || []).map(function (item) {
      return buatItemPartServis(item.itemId, item.qty);
    }),
    statusAkhir: data.statusAkhir || '',
    rekomendasi: String(data.rekomendasi || '').trim(),
    tanggalTindakLanjut: String(data.tanggalTindakLanjut || '').trim(),
    tindakLanjutSelesai: false,
    mengetahui: mengetahui,
    status: 'Draft'
  };

  try {
    const tersimpan = await simpanRecord('serviceReports', record);
    return { ok: true, pesan: 'Draft laporan servis tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan laporan servis: ' + err.message };
  }
}

async function hapusLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  if (lap.status !== 'Draft') return { ok: false, pesan: 'Hanya laporan servis berstatus Draft yang dapat dihapus' };
  try {
    await hapusRecord('serviceReports', id);
    return { ok: true, pesan: 'Draft laporan servis dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus laporan servis: ' + err.message };
  }
}

async function terbitkanLaporanServis(id) {
  if (laporanServisSedangDiterbitkan.has(id)) {
    return { ok: false, pesan: 'Laporan servis sedang diproses', kekurangan: [] };
  }
  laporanServisSedangDiterbitkan.add(id);
  try {
    return await prosesTerbitLaporanServis(id);
  } finally {
    laporanServisSedangDiterbitkan.delete(id);
  }
}

async function prosesTerbitLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan', kekurangan: [] };

  const statusServer = await refData('serviceReports/' + id + '/status').once('value');
  if (statusServer.val() !== 'Draft') {
    return { ok: false, pesan: 'Laporan servis ini sudah diterbitkan', kekurangan: [] };
  }

  const pesan = validasiLaporanServis(lap) || validasiKelengkapanFinal(lap);
  if (pesan) return { ok: false, pesan: pesan, kekurangan: [] };

  const perubahan = susunPerubahanStokServis(lap.partDipakai);
  const kurang = periksaKecukupanStok(perubahan);
  if (kurang.length) {
    return {
      ok: false,
      pesan: 'Laporan servis tidak dapat diterbitkan, stok sparepart tidak mencukupi:\n' + formatPesanKekurangan(kurang),
      kekurangan: kurang
    };
  }

  const tahun = parseTanggalIso(lap.tanggal).getFullYear();
  const urut = await ambilNomorUrut('lks', tahun);
  const final = Object.assign({}, lap, {
    noLaporan: formatNomorLks(urut, lap.tanggal),
    status: 'Final',
    diterbitkanPada: new Date().toISOString()
  });

  if (Object.keys(perubahan).length) {
    const tulisan = {};
    tulisan['serviceReports/' + id] = final;
    const hasil = await jalankanTransaksiStok(perubahan, tulisan);
    if (!hasil.ok) {
      return {
        ok: false,
        pesan: hasil.kekurangan.length
          ? 'Laporan servis tidak dapat diterbitkan, stok sparepart tidak mencukupi:\n' + formatPesanKekurangan(hasil.kekurangan)
          : 'Laporan servis gagal diterbitkan: ' + (hasil.error || 'kesalahan tidak diketahui'),
        kekurangan: hasil.kekurangan
      };
    }
  } else {
    try {
      await simpanRecord('serviceReports', final);
    } catch (err) {
      return { ok: false, pesan: 'Laporan servis gagal diterbitkan: ' + err.message, kekurangan: [] };
    }
  }

  cetakLaporanServis(id);
  return { ok: true, pesan: 'Laporan servis diterbitkan', kekurangan: [], data: final };
}

async function tandaiTindakLanjutSelesai(id, selesai) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  if (lap.status !== 'Final') return { ok: false, pesan: 'Hanya laporan servis yang sudah diterbitkan yang dapat ditandai' };
  const nilai = selesai !== false;
  try {
    await refData('serviceReports/' + id).update({ tindakLanjutSelesai: nilai });
    lap.tindakLanjutSelesai = nilai;
    return { ok: true, pesan: nilai ? 'Tindak lanjut ditandai selesai' : 'Tanda selesai dibatalkan' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal memperbarui tindak lanjut: ' + err.message };
  }
}

function getDaftarLaporanServis(filter) {
  const opsi = filter || {};
  const kata = (opsi.cari || '').toLowerCase();
  return dataApp.serviceReports
    .filter(function (lap) {
      if (opsi.status && lap.status !== opsi.status) return false;
      if (opsi.jenis && lap.jenisKunjungan !== opsi.jenis) return false;
      if (opsi.customerId && lap.customerId !== opsi.customerId) return false;
      if (!kata) return true;
      return ((lap.noLaporan || '') + ' ' + lap.klien + ' ' + (lap.teknisi || '') + ' ' + (lap.unitMesin || '') + ' ' + (lap.serialUnit || '')).toLowerCase().indexOf(kata) >= 0;
    })
    .sort(function (a, b) {
      if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
      return a.tanggal < b.tanggal ? 1 : -1;
    });
}

function getTindakLanjutServis(batasHari) {
  const hari = tanggalHariIni();
  const batas = geserHariIso(hari, batasHari === undefined ? BATAS_HARI_TINDAK_LANJUT : batasHari);
  return dataApp.serviceReports
    .filter(function (lap) {
      return lap.status === 'Final' && !lap.tindakLanjutSelesai && lap.tanggalTindakLanjut && lap.tanggalTindakLanjut <= batas;
    })
    .sort(function (a, b) {
      return a.tanggalTindakLanjut < b.tanggalTindakLanjut ? -1 : 1;
    });
}

function teksBerbaris(teks) {
  const bersih = String(teks || '').trim();
  return bersih ? escapeHtml(bersih).replace(/\n/g, '<br>') : '-';
}

function renderLembarLaporanServis(lap) {
  const p = PROFIL_PERUSAHAAN;
  const jam = lap.jamMulai
    ? lap.jamMulai + (lap.jamSelesai ? ' - ' + lap.jamSelesai : '')
    : '';

  const baris = (lap.partDipakai || []).map(function (item, idx) {
    return '<tr>' +
      '<td class="kolom-no">' + (idx + 1) + '</td>' +
      '<td>' + escapeHtml(item.nama) + '</td>' +
      '<td class="kolom-angka">' + formatAngka(item.qty) + '</td>' +
      '<td>' + escapeHtml(item.satuan) + '</td>' +
      '</tr>';
  }).join('');

  const tabelPart = baris
    ? '<table class="tabel-cetak"><thead><tr>' +
        '<th class="kolom-no">No</th><th>Nama Barang</th><th>Qty</th><th>Satuan</th>' +
      '</tr></thead><tbody>' + baris + '</tbody></table>'
    : '<p class="keterangan">Tidak ada sparepart yang dipakai.</p>';

  const idMengetahui = idPenandatanganAman(lap.mengetahui, true);
  const kolomMengetahui = idMengetahui
    ? '<div class="ttd-kolom"><div>Mengetahui,</div><div class="ttd-ruang">' + htmlGambarTtd(idMengetahui) + '</div>' +
        '<div class="ttd-nama">' + escapeHtml(namaPenandatangan(idMengetahui)) + '</div><div>' + escapeHtml(p.nama) + '</div></div>'
    : '';

  const tindakLanjut = lap.tanggalTindakLanjut
    ? '<tr><td class="kolom-label">Jadwal tindak lanjut</td><td>' + formatTanggalIndonesia(lap.tanggalTindakLanjut) + '</td></tr>'
    : '';

  return '<div class="lembar-cetak lembar-lks">' +
    '<div class="kop-surat">' +
      '<img class="kop-logo" src="' + escapeHtml(p.logo) + '" alt="" onerror="this.style.display=\'none\'">' +
      '<div class="kop-teks">' +
        '<div>' + escapeHtml(p.alamat) + '</div>' +
        '<div>Telp. ' + escapeHtml(p.telepon) + ' | ' + escapeHtml(p.email) + '</div>' +
      '</div>' +
    '</div>' +
    '<h1 class="judul-dokumen">LAPORAN KUNJUNGAN SERVIS</h1>' +
    '<table class="meta-dokumen"><tbody>' +
      '<tr><td>Nomor</td><td>:</td><td>' + escapeHtml(lap.noLaporan || 'DRAFT') + '</td></tr>' +
      '<tr><td>Tanggal</td><td>:</td><td>' + formatTanggalIndonesia(lap.tanggal) + (jam ? ', pukul ' + escapeHtml(jam) : '') + '</td></tr>' +
      '<tr><td>Jenis kunjungan</td><td>:</td><td>' + escapeHtml(lap.jenisKunjungan) + '</td></tr>' +
      '<tr><td>Teknisi</td><td>:</td><td>' + escapeHtml(lap.teknisi) + '</td></tr>' +
    '</tbody></table>' +
    '<div class="tujuan-dokumen">' +
      '<div>Pelanggan</div>' +
      '<div class="tujuan-nama">' + escapeHtml(lap.klien) + '</div>' +
      (lap.picPelanggan ? '<div>Up. ' + escapeHtml(lap.picPelanggan) + '</div>' : '') +
      '<div>' + escapeHtml(lap.alamat).replace(/\n/g, '<br>') + '</div>' +
      (lap.lokasi ? '<div>Lokasi kerja: ' + escapeHtml(lap.lokasi) + '</div>' : '') +
    '</div>' +
    '<table class="tabel-cetak"><tbody>' +
      '<tr><td class="kolom-label">Unit / mesin</td><td>' + escapeHtml(lap.unitMesin || '-') + (lap.serialUnit ? ' (SN: ' + escapeHtml(lap.serialUnit) + ')' : '') + '</td></tr>' +
      '<tr><td class="kolom-label">Keluhan / permintaan</td><td>' + teksBerbaris(lap.keluhan) + '</td></tr>' +
      '<tr><td class="kolom-label">Temuan di lapangan</td><td>' + teksBerbaris(lap.temuan) + '</td></tr>' +
      '<tr><td class="kolom-label">Tindakan yang dilakukan</td><td>' + teksBerbaris(lap.tindakan) + '</td></tr>' +
      '<tr><td class="kolom-label">Status akhir unit</td><td>' + escapeHtml(lap.statusAkhir || '-') + '</td></tr>' +
      '<tr><td class="kolom-label">Rekomendasi</td><td>' + teksBerbaris(lap.rekomendasi) + '</td></tr>' +
      tindakLanjut +
    '</tbody></table>' +
    '<h3 class="keterangan">Sparepart / barang yang dipakai</h3>' +
    tabelPart +
    '<div class="blok-ttd' + (idMengetahui ? ' blok-ttd-tiga' : '') + '">' +
      '<div class="ttd-kolom"><div>Teknisi,</div><div class="ttd-ruang"></div>' +
        '<div class="ttd-nama">' + escapeHtml(lap.teknisi) + '</div><div>Teknisi</div></div>' +
      kolomMengetahui +
    '</div>' +
  '</div>';
}

function cetakLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return { ok: false, pesan: 'Laporan servis tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarLaporanServis(lap)));
  return { ok: true, pesan: '' };
}
