const STATUS_SJ = ['Draft', 'Final'];
const suratJalanSedangDiterbitkan = new Set();

function formatNomorSj(urut, tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  return formatNomorUrut(urut, 3) + '/SJ-CV/' + bulanRomawi(tanggal.getMonth() + 1) + '/' + tanggal.getFullYear();
}

function buatItemSuratJalan(itemId, qty, sn) {
  const master = cariRecord('masterItems', itemId);
  if (!master) return null;
  return {
    itemId: master.id,
    kode: master.kode,
    nama: master.seri ? master.nama + ' ' + master.seri : master.nama,
    satuan: master.satuan,
    qty: Number(qty),
    sn: (sn || '').trim()
  };
}

function susunPerubahanStokSuratJalan(items) {
  const perubahan = {};
  items.forEach(function (item) {
    tambahPerubahan(perubahan, item.itemId, -Number(item.qty));
  });
  return perubahan;
}

function periksaStokSuratJalan(items) {
  return periksaKecukupanStok(susunPerubahanStokSuratJalan(items));
}

function validasiSuratJalan(data) {
  if (!data.klien || !String(data.klien).trim()) return 'Nama penerima/klien wajib diisi';
  if (!data.tanggal) return 'Tanggal wajib diisi';
  if (!Array.isArray(data.items) || !data.items.length) return 'Minimal satu barang harus ditambahkan';
  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    const baris = 'Baris ' + (i + 1) + ': ';
    if (!cariRecord('masterItems', item.itemId)) return baris + 'barang tidak ditemukan di master';
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0) return baris + 'jumlah harus bilangan bulat lebih dari 0';
  }
  if (data.refSph) {
    const sph = dataApp.quotations.find(function (q) { return q.noSph === data.refSph; });
    if (!sph) return 'Nomor penawaran ' + data.refSph + ' tidak ditemukan';
    if (sph.status !== 'Disetujui') return 'Penawaran ' + data.refSph + ' belum berstatus Disetujui';
  }
  return '';
}

function buatDraftDariPenawaran(noSph) {
  const sph = dataApp.quotations.find(function (q) { return q.noSph === noSph; });
  if (!sph) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  if (sph.status !== 'Disetujui') return { ok: false, pesan: 'Hanya penawaran berstatus Disetujui yang dapat ditarik' };
  return {
    ok: true,
    pesan: '',
    data: {
      tanggal: tanggalHariIni(),
      refSph: sph.noSph,
      klien: sph.klien,
      alamat: sph.alamat || '',
      kurirTeknisi: '',
      penandatangan: idPenandatanganAman(sph.penandatangan),
      items: sph.items.map(function (item) {
        return buatItemSuratJalan(item.itemId, item.qty, '') || {
          itemId: item.itemId,
          kode: item.kode,
          nama: item.nama,
          satuan: item.satuan,
          qty: item.qty,
          sn: ''
        };
      })
    }
  };
}

async function simpanSuratJalan(data) {
  const pesan = validasiSuratJalan(data);
  if (pesan) return { ok: false, pesan: pesan };

  const lama = data.id ? cariRecord('deliveryOrders', data.id) : null;
  if (lama && lama.status === 'Final') {
    return { ok: false, pesan: 'Surat Jalan yang sudah diterbitkan tidak dapat diubah' };
  }

  const record = {
    id: lama ? lama.id : undefined,
    noSj: '',
    tanggal: data.tanggal,
    refSph: data.refSph || '',
    klien: String(data.klien).trim(),
    alamat: (data.alamat || '').trim(),
    kurirTeknisi: (data.kurirTeknisi || '').trim(),
    penandatangan: idPenandatanganAman(data.penandatangan || (lama && lama.penandatangan)),
    items: data.items.map(function (item) {
      return buatItemSuratJalan(item.itemId, item.qty, item.sn);
    }),
    status: 'Draft'
  };

  try {
    const tersimpan = await simpanRecord('deliveryOrders', record);
    return { ok: true, pesan: 'Draft Surat Jalan tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan Surat Jalan: ' + err.message };
  }
}

async function hapusSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return { ok: false, pesan: 'Surat Jalan tidak ditemukan' };
  if (sj.status !== 'Draft') return { ok: false, pesan: 'Hanya Surat Jalan berstatus Draft yang dapat dihapus' };
  try {
    await hapusRecord('deliveryOrders', id);
    return { ok: true, pesan: 'Draft Surat Jalan dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus Surat Jalan: ' + err.message };
  }
}

async function terbitkanSuratJalan(id) {
  if (suratJalanSedangDiterbitkan.has(id)) {
    return { ok: false, pesan: 'Surat Jalan sedang diproses', kekurangan: [] };
  }
  suratJalanSedangDiterbitkan.add(id);
  try {
    return await prosesTerbitSuratJalan(id);
  } finally {
    suratJalanSedangDiterbitkan.delete(id);
  }
}

async function prosesTerbitSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return { ok: false, pesan: 'Surat Jalan tidak ditemukan', kekurangan: [] };

  const statusServer = await refData('deliveryOrders/' + id + '/status').once('value');
  if (statusServer.val() !== 'Draft') {
    return { ok: false, pesan: 'Surat Jalan ini sudah diterbitkan', kekurangan: [] };
  }

  const pesan = validasiSuratJalan(sj);
  if (pesan) return { ok: false, pesan: pesan, kekurangan: [] };

  const perubahan = susunPerubahanStokSuratJalan(sj.items);
  const kurang = periksaKecukupanStok(perubahan);
  if (kurang.length) {
    return {
      ok: false,
      pesan: 'Surat Jalan tidak dapat diterbitkan, stok tidak mencukupi:\n' + formatPesanKekurangan(kurang),
      kekurangan: kurang
    };
  }

  const tahun = parseTanggalIso(sj.tanggal).getFullYear();
  const urut = await ambilNomorUrut('sj', tahun);
  const final = Object.assign({}, sj, {
    noSj: formatNomorSj(urut, sj.tanggal),
    status: 'Final',
    diterbitkanPada: new Date().toISOString()
  });

  const tulisan = {};
  tulisan['deliveryOrders/' + id] = final;
  const hasil = await jalankanTransaksiStok(perubahan, tulisan);
  if (!hasil.ok) {
    return {
      ok: false,
      pesan: hasil.kekurangan.length
        ? 'Surat Jalan tidak dapat diterbitkan, stok tidak mencukupi:\n' + formatPesanKekurangan(hasil.kekurangan)
        : 'Surat Jalan gagal diterbitkan: ' + (hasil.error || 'kesalahan tidak diketahui'),
      kekurangan: hasil.kekurangan
    };
  }

  cetakSuratJalan(id);
  return { ok: true, pesan: 'Surat Jalan diterbitkan', kekurangan: [], data: final };
}

function getDaftarSuratJalan(filter) {
  const opsi = filter || {};
  const kata = (opsi.cari || '').toLowerCase();
  return dataApp.deliveryOrders
    .filter(function (sj) {
      if (opsi.status && sj.status !== opsi.status) return false;
      if (!kata) return true;
      return ((sj.noSj || '') + ' ' + sj.klien + ' ' + (sj.refSph || '') + ' ' + (sj.kurirTeknisi || '')).toLowerCase().indexOf(kata) >= 0;
    })
    .sort(function (a, b) {
      if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
      return a.tanggal < b.tanggal ? 1 : -1;
    });
}

function renderLembarSuratJalan(sj) {
  const p = PROFIL_PERUSAHAAN;
  const idPenanda = idPenandatanganAman(sj.penandatangan);
  const baris = sj.items.map(function (item, idx) {
    return '<tr>' +
      '<td class="kolom-no">' + (idx + 1) + '</td>' +
      '<td>' + escapeHtml(item.nama) + '</td>' +
      '<td class="kolom-angka">' + formatAngka(item.qty) + '</td>' +
      '<td>' + escapeHtml(item.satuan) + '</td>' +
      '</tr>';
  }).join('');

  const refSph = sj.refSph
    ? '<tr><td>Ref. Penawaran</td><td>:</td><td>' + escapeHtml(sj.refSph) + '</td></tr>'
    : '';
  const kurir = sj.kurirTeknisi
    ? '<tr><td>Pengirim</td><td>:</td><td>' + escapeHtml(sj.kurirTeknisi) + '</td></tr>'
    : '';

  return '<div class="lembar-cetak lembar-sj">' +
    '<div class="kop-surat">' +
      '<img class="kop-logo" src="' + escapeHtml(p.logo) + '" alt="" onerror="this.style.display=\'none\'">' +
      '<div class="kop-teks">' +
        '<div>' + escapeHtml(p.alamat) + '</div>' +
        '<div>Telp. ' + escapeHtml(p.telepon) + ' | ' + escapeHtml(p.email) + '</div>' +
      '</div>' +
    '</div>' +
    '<h1 class="judul-dokumen">SURAT JALAN</h1>' +
    '<table class="meta-dokumen"><tbody>' +
      '<tr><td>Nomor</td><td>:</td><td>' + escapeHtml(sj.noSj || 'DRAFT') + '</td></tr>' +
      '<tr><td>Tanggal</td><td>:</td><td>' + formatTanggalIndonesia(sj.tanggal) + '</td></tr>' +
      refSph +
      kurir +
    '</tbody></table>' +
    '<div class="tujuan-dokumen">' +
      '<div>Kepada Yth.</div>' +
      '<div class="tujuan-nama">' + escapeHtml(sj.klien) + '</div>' +
      '<div>' + escapeHtml(sj.alamat).replace(/\n/g, '<br>') + '</div>' +
    '</div>' +
    '<p>Mohon diterima barang-barang berikut dalam keadaan baik dan cukup:</p>' +
    '<table class="tabel-cetak"><thead><tr>' +
      '<th class="kolom-no">No</th><th>Nama Barang</th><th>Qty</th><th>Satuan</th>' +
    '</tr></thead><tbody>' + baris + '</tbody></table>' +
    '<div class="blok-ttd blok-ttd-tiga">' +
      '<div class="ttd-kolom"><div>Dibuat oleh,</div><div class="ttd-ruang">' + htmlGambarTtd(idPenanda) + '</div>' +
        '<div class="ttd-nama">' + escapeHtml(namaPenandatangan(idPenanda)) + '</div></div>' +
      '<div class="ttd-kolom"><div>Pengirim,</div><div class="ttd-ruang"></div>' +
        '<div class="ttd-nama">(.....................)</div></div>' +
      '<div class="ttd-kolom"><div>Penerima,</div><div class="ttd-ruang"></div>' +
        '<div class="ttd-nama">(.....................)</div></div>' +
    '</div>' +
  '</div>';
}

function cetakSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj) return { ok: false, pesan: 'Surat Jalan tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarSuratJalan(sj)));
  return { ok: true, pesan: '' };
}
