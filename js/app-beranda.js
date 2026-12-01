function shellDashboard() {
  const aksi = [
    { label: 'Produksi', ikon: 'produksi', aksi: 'tab', tab: 'produksi' },
    { label: 'Penawaran', ikon: 'dokumen', aksi: 'sph-baru' },
    { label: 'Surat Jalan', ikon: 'sj', aksi: 'sj-baru' }
  ];
  const tombol = aksi.map(function (a) {
    return '<button type="button" class="quick-button" data-aksi="' + a.aksi + '"' + (a.tab ? ' data-tab="' + a.tab + '"' : '') +
      '><span class="quick-icon quick-' + a.ikon + '">' + uiIcon(a.ikon) + '</span><span>' + a.label + '</span></button>';
  }).join('');
  return '<section class="quick-actions"><div class="quick-grid quick-grid-tiga">' + tombol + '</div></section><div id="isi-dashboard"></div>';
}

function htmlBarisPerhatian(b) {
  return '<button type="button" class="perhatian-baris perhatian-' + b.nada + '" data-aksi="' + b.aksi + '">' +
    '<span class="perhatian-angka">' + formatAngka(b.jumlah) + '</span><span class="perhatian-teks">' + escapeHtml(b.teks) +
    '</span><span class="perhatian-panah" aria-hidden="true">' + uiIcon('chevron') + '</span></button>';
}

function isiDashboard() {
  const menipis = getStokMenipis();
  const semuaCustomer = getDaftarCustomer();
  const perluFollowUp = semuaCustomer.filter(function (r) { return r.ringkasan.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP; });
  const menurun = semuaCustomer.filter(function (r) {
    return r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun;
  });
  const tindakLanjut = getTindakLanjutServis();
  const perhatian = [
    { jumlah: perluFollowUp.length, teks: 'customer perlu follow up', aksi: 'lihat-followup', nada: 'bahaya' },
    { jumlah: menipis.length, teks: 'barang di bawah stok minimum', aksi: 'lihat-menipis', nada: 'bahaya' },
    { jumlah: tindakLanjut.length, teks: 'tindak lanjut servis terjadwal', aksi: 'lihat-servis', nada: 'peringatan' },
    { jumlah: menurun.length, teks: 'customer dengan order menurun', aksi: 'lihat-menurun', nada: 'peringatan' }
  ].filter(function (b) { return b.jumlah > 0; }).slice(0, 3);

  let html = '';
  if (profilBelumDiisi()) {
    html += '<div class="peringatan">Profil perusahaan belum diisi. Ubah PROFIL_PERUSAHAAN di js/penawaran.js agar kop surat tampil benar.</div>';
  }
  html += '<div class="section-heading"><h2>Perlu perhatian</h2></div>';
  html += perhatian.length
    ? '<div class="perhatian-daftar">' + perhatian.map(htmlBarisPerhatian).join('') + '</div>'
    : '<div class="kosong">Semua aman. Tidak ada yang perlu ditindaklanjuti.</div>';
  html += '<details class="panel backup-lipat"><summary>Backup data</summary>' + panelBackup() + '</details>';
  isiElemen('isi-dashboard', html);
}

function panelBackup() {
  return '<p>Unduh seluruh data (master, produksi, penawaran, Surat Jalan, customer, laporan servis, follow up) sebagai file JSON, atau pulihkan dari file backup.</p>' +
    '<div class="aksi-grup">' +
      htmlTombol('Unduh Backup JSON', 'unduh-backup', null, 'tombol-utama') +
      htmlTombol('Pulihkan dari Backup', 'pilih-berkas-backup', null, 'tombol-bahaya') +
    '</div>' +
    '<input type="file" id="berkas-backup" accept=".json,application/json" hidden>';
}

async function pulihkanDariBerkas(input) {
  const berkas = input.files && input.files[0];
  if (!berkas) return;
  const teks = await berkas.text();
  input.value = '';
  const lanjut = await konfirmasi('Pulihkan dari backup', 'Seluruh data saat ini akan DIGANTI dengan isi file ' + berkas.name + '. Lanjutkan?', 'Ganti Data', true);
  if (!lanjut) return;
  try {
    await imporDataJson(teks);
    tampilkanToast('Data berhasil dipulihkan', 'ok');
    segarkanTab();
  } catch (err) {
    await tampilkanDialog('Pemulihan gagal', err.message);
  }
}
