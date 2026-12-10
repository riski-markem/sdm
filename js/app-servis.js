function lksFollowStatus(lap) {
  if (lap.status !== 'Final') return '';
  if (lap.tanggalTindakLanjut) {
    if (lap.tindakLanjutSelesai) return 'selesai';
    const hari = tanggalHariIni();
    if (lap.tanggalTindakLanjut < hari) return 'terlambat';
    if (lap.tanggalTindakLanjut <= geserHariIso(hari,BATAS_HARI_TINDAK_LANJUT)) return 'dekat';
    return 'jadwal';
  }
  return STATUS_AKHIR_PERLU_TINDAK_LANJUT.includes(lap.statusAkhir) ? 'tanpa-jadwal' : '';
}
const LKS_FOLLOW_LABEL = {'terlambat':'Terlambat','dekat':'Jatuh tempo ≤ 7 hari','jadwal':'Terjadwal','selesai':'Selesai','tanpa-jadwal':'Belum ada jadwal'};
function lksMatchFollow(lap,filter) {
  const f=lksFollowStatus(lap);
  return !filter || (filter==='perhatian' ? ['terlambat','dekat','tanpa-jadwal'].includes(f) : f===filter);
}
function lksFollowBadge(lap) {
  const f=lksFollowStatus(lap);
  return f?'<span class="badge badge-'+(f==='selesai'?'ok':f==='terlambat'?'bahaya':f==='jadwal'?'info':'peringatan')+'">'+LKS_FOLLOW_LABEL[f]+'</span>':'';
}
function lksCondition(lap) {
  const x=lap.statusAkhir||'Belum ditentukan';
  return '<span class="badge badge-'+(x==='Berfungsi normal'?'ok':x==='Tidak berfungsi'?'bahaya':x==='Belum ditentukan'?'netral':'peringatan')+'">'+escapeHtml(x)+'</span>';
}
function lksActions(lap) {
    const aksi = [];
    if (lap.status === 'Draft') {
      aksi.push(htmlTombol('Terbitkan & Cetak', 'lks-terbit', { id: lap.id }, 'tombol-kecil tombol-utama'));
      aksi.push(htmlTombol('Ubah', 'lks-ubah', { id: lap.id }, 'tombol-kecil'));
      aksi.push(htmlTombol('Hapus', 'lks-hapus', { id: lap.id }, 'tombol-kecil tombol-bahaya'));
    } else {
      aksi.push(JENIS_BAGIKAN.lks.layak(lap) ? htmlAksiBagikan('lks', lap.id) : htmlTombol('Cetak Ulang', 'lks-cetak', { id: lap.id }, 'tombol-kecil'));
      if (lap.tanggalTindakLanjut) {
        aksi.push(lap.tindakLanjutSelesai
          ? htmlTombol('Batal Selesai', 'lks-selesai', { id: lap.id, selesai: '0' }, 'tombol-kecil')
          : htmlTombol('Tandai Selesai', 'lks-selesai', { id: lap.id, selesai: '1' }, 'tombol-kecil tombol-utama'));
      }
    }
    if (!JENIS_BAGIKAN.lks.layak(lap)) aksi.unshift(htmlTombol('Detail','lks-detail',{id:lap.id},'tombol-kecil'));
    return '<div class="aksi-grup">'+aksi.join('')+'</div>';
}
function bukaDetailLks(id) {
  const l=cariRecord('serviceReports',id);if(!l)return laporkanGagal('Laporan servis tidak ditemukan');
  const fields=[['Tanggal',formatTanggalIndonesia(l.tanggal)],['Jam', [l.jamMulai,l.jamSelesai].filter(Boolean).join(' – ')],
      ['Teknisi',l.teknisi],['Jenis kunjungan',l.jenisKunjungan],['PIC pelanggan',l.picPelanggan],['Alamat',
        l.alamat],['Lokasi kerja',l.lokasi],['Unit / mesin',l.unitMesin],['Serial number',l.serialUnit],['Keluhan',
        l.keluhan],['Temuan',l.temuan],['Tindakan',l.tindakan],['Kondisi akhir',l.statusAkhir],['Rekomendasi',
        l.rekomendasi],['Jadwal tindak lanjut',l.tanggalTindakLanjut?formatTanggalIndonesia(l.tanggalTindakLanjut):'']];
  const parts=(l.partDipakai||[]).map(x=>'<div class="lks-detail-part"><span>'+escapeHtml(x.nama||namaItem(x.itemId))+'</span><strong>'+formatAngka(x.qty)+' '+escapeHtml(x.satuan||'')+'</strong></div>').join('');
  bukaModal('Detail Laporan Servis','<div class="lks-detail"><div class="doc-form-intro"><strong>'+escapeHtml(l.klien)
      +'</strong><div>'+escapeHtml(l.noLaporan||'DRAFT')+' '+badgeStatus(l.status)+' '+lksFollowBadge(l)+'</div></div><dl>'
      +fields.map(([label,val])=>'<dt>'+label+'</dt><dd>'+escapeHtml(val||'-')+'</dd>').join('')+'</dl><h3>Sparepart dipakai</h3>'
      +(parts||'<p>Tidak ada sparepart.</p>')+'</div><div class="modal-kaki">'+htmlTombol('Tutup','tutup-modal')
      +'</div>',{jenis:'info'},'besar');
}

function bukaFormLaporanServis(opsi) {
  const o = opsi || {};
  const lap = o.id ? cariRecord('serviceReports', o.id) : null;
  if (o.id && !lap) return laporkanGagal('Laporan servis tidak ditemukan');
  if (lap && lap.status === 'Final') return laporkanGagal('Laporan servis yang sudah diterbitkan tidak dapat diubah');
  if (!dataApp.customers.length) {
    bukaModal('Buat Laporan Servis',
      '<div class="peringatan">Belum ada customer di master. Tambahkan customer terlebih dahulu.</div>' +
      '<div class="modal-kaki">' +
        htmlTombol('Batal', 'tutup-modal') +
        htmlTombol('Buka Tab Customer', 'ke-customer', null, 'tombol-utama') +
      '</div>', { jenis: 'info' }, 'kecil');
    return;
  }
  const customer = lap ? cariRecord('customers', lap.customerId) : (o.customerId ? cariRecord('customers', o.customerId) : null);
  const d = lap || {
    tanggal: tanggalHariIni(), jamMulai: '', jamSelesai: '', lokasi: '', teknisi: uiState.petugas,
    jenisKunjungan: JENIS_KUNJUNGAN[0], unitMesin: '', serialUnit: '', keluhan: '', temuan: '', tindakan: '',
    statusAkhir: '', rekomendasi: '', tanggalTindakLanjut: '', partDipakai: [],
    alamat: customer ? customer.alamat || '' : '', picPelanggan: customer ? customer.pic || '' : ''
  };
  const items = d.partDipakai && d.partDipakai.length
    ? d.partDipakai.map(function (i) { return { itemId: i.itemId, qty: i.qty }; })
    : [barisBaru('lks')];
  const teks = function (nama, nilai, label, opsiAtribut) {
    return fieldHtml(label, '<input class="input" type="text" name="' + nama + '" maxlength="120" value="' + escapeHtml(nilai || '') + '"' + (opsiAtribut || '') + '>');
  };
  const area = function (nama, nilai, label, baris) {
    return fieldHtml(label, '<textarea class="input" name="' + nama + '" rows="' + (baris || 3) + '">' + escapeHtml(nilai || '') + '</textarea>');
  };
  const html = '<form data-form="lks" class="doc-form lks-form"><p class="doc-form-intro">Isi laporan kunjungan di lokasi customer. Simpan sebagai draft, lalu terbitkan setelah data lengkap.</p><h3 class="doc-form-section">1 · Informasi kunjungan</h3>' +
    docSearchBlock('Cari nama customer','customer') + fieldCustomerHtml(customer ? customer.nama : '', customer ? customer.id : '', false) +
    '<div class="baris-form">' +
      fieldHtml('Tanggal kunjungan', '<input class="input" type="date" name="tanggal" required value="' + escapeHtml(d.tanggal) + '">') +
      fieldHtml('Jam mulai', '<input class="input" type="time" name="jamMulai" value="' + escapeHtml(d.jamMulai || '') + '">') +
      fieldHtml('Jam selesai', '<input class="input" type="time" name="jamSelesai" value="' + escapeHtml(d.jamSelesai || '') + '">') +
    '</div>' +
    '<div class="baris-form">' +
      teks('teknisi', d.teknisi, 'Teknisi', ' required') +
      fieldHtml('Jenis kunjungan', '<select class="input" name="jenisKunjungan">' +
        opsiSelect(JENIS_KUNJUNGAN.map(function (x) { return { nilai: x, label: x }; }), d.jenisKunjungan) + '</select>') +
    '</div>' +
    '<div class="baris-form">' +
      teks('picPelanggan', d.picPelanggan, 'PIC pelanggan') +
      teks('lokasi', d.lokasi, 'Lokasi kerja (line / ruangan)') +
    '</div>' +
    area('alamat', d.alamat, 'Alamat', 2) +
    '<h3 class="doc-form-section">2 · Identitas mesin & pemeriksaan</h3><div class="baris-form">' +
      teks('unitMesin', d.unitMesin, 'Unit / mesin') +
      teks('serialUnit', d.serialUnit, 'Serial number unit') +
    '</div>' +
    area('keluhan', d.keluhan, 'Keluhan / permintaan') +
    area('temuan', d.temuan, 'Temuan di lapangan') +
    area('tindakan', d.tindakan, 'Tindakan yang dilakukan') +
    '<h3 class="doc-form-section">3 · Sparepart / barang yang dipakai</h3><p class="lks-hint">Opsional jika tidak menggunakan sparepart.</p><div id="editor-baris"></div>' +
    htmlTombol('+ Tambah Sparepart', 'tambah-baris', null, 'doc-add') +
    '<div id="lks-part-summary" class="doc-sj-summary" aria-live="polite"></div><div id="peringatan-stok-lks"></div>' +
    '<h3 class="doc-form-section">4 · Kondisi akhir & tindak lanjut</h3><div class="baris-form">' +
      fieldHtml('Status akhir unit', '<select class="input" name="statusAkhir">' +
        opsiSelect(STATUS_AKHIR_UNIT.map(function (x) { return { nilai: x, label: x }; }), d.statusAkhir, 'Belum ditentukan') + '</select>') +
      fieldHtml('Jadwal tindak lanjut', '<input class="input" type="date" name="tanggalTindakLanjut" value="' + escapeHtml(d.tanggalTindakLanjut || '') + '">') +
    '</div>' +
    area('rekomendasi', d.rekomendasi, 'Rekomendasi') +
    fieldPenandatangan('Mengetahui (opsional)', idPenandatanganAman(d.mengetahui, true), 'Tanpa Mengetahui') +
    '<div id="lks-readiness" aria-live="polite"></div>' +
    '<p class="info">Stok sparepart dipotong saat laporan diterbitkan. Draft tidak memotong stok.</p>' +
    kakiFormHtml('Simpan Draft') +
    '</form>';
  bukaModal(lap ? 'Ubah Laporan Servis' : 'Buat Laporan Servis', html, { jenis: 'lks', id: lap ? lap.id : null, items: items }, 'besar');
  renderBarisEditor();
  perbaruiRingkasanForm();
}

async function simpanFormLaporanServis(form) {
  const f = form.elements;
  const hasil = await simpanLaporanServis({
    id: modalState.id || undefined,
    customerId: f.customerId.value,
    tanggal: f.tanggal.value,
    jamMulai: f.jamMulai.value,
    jamSelesai: f.jamSelesai.value,
    alamat: f.alamat.value,
    lokasi: f.lokasi.value,
    picPelanggan: f.picPelanggan.value,
    teknisi: f.teknisi.value,
    jenisKunjungan: f.jenisKunjungan.value,
    unitMesin: f.unitMesin.value,
    serialUnit: f.serialUnit.value,
    keluhan: f.keluhan.value,
    temuan: f.temuan.value,
    tindakan: f.tindakan.value,
    partDipakai: kumpulkanItemForm(),
    statusAkhir: f.statusAkhir.value,
    rekomendasi: f.rekomendasi.value,
    tanggalTindakLanjut: f.tanggalTindakLanjut.value,
    mengetahui: f.penandatangan.value
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  uiState.petugas = f.teknisi.value.trim() || uiState.petugas;
  tutupModal();
  tampilkanToast('Draft laporan servis tersimpan', 'ok');
  segarkanTab();
}

async function aksiTerbitLaporanServis(id) {
  const lap = cariRecord('serviceReports', id);
  if (!lap) return;
  const jumlahPart = (lap.partDipakai || []).length;
  const lanjut = await konfirmasi(
    'Terbitkan Laporan Servis',
    (jumlahPart ? 'Stok ' + jumlahPart + ' jenis sparepart akan dipotong permanen dan ' : '') + 'laporan tidak dapat diubah lagi. Lanjutkan?',
    'Terbitkan & Cetak'
  );
  if (!lanjut) return;
  const hasil = await terbitkanLaporanServis(id);
  if (!hasil.ok) {
    await tampilkanDialog('Laporan servis tidak diterbitkan', hasil.pesan);
    return;
  }
  tampilkanToast('Laporan servis ' + hasil.data.noLaporan + ' diterbitkan', 'ok');
  segarkanTab();
  bukaModalBagikan('lks', id);
}
