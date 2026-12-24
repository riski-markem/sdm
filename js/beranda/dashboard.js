import { getDaftarCustomer } from '../customer/analisis.js';
import { STATUS_CUSTOMER } from '../customer/riwayat.js';
import { dataApp } from '../data/penyimpanan.js';
import { escapeHtml } from '../dokumen/format.js';
import { htmlTombol, isiElemen, profilBelumDiisi } from '../inti/elemen.js';
import { ikonGaris } from '../inti/ikon-garis.js';
import { uiIcon } from '../inti/ikon.js';
import { formatAngka } from '../produksi/perhitungan.js';
import { getTindakLanjutServis } from '../servis/daftar.js';
import { getStokMenipis } from '../stok/operasi.js';

const IKON_3D = {
  stok:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#ffd27a" d="M32 6 56 18 32 30 8 18Z"/><path fill="#e8a23d" d="M8 18 32 30V56L8 44Z"/><path fill="#c67f22" d="M56 18 32 30V56L56 44Z"/><path fill="#fff1cf" d="M18 13 42 25V35L37 32.500V27.500L13 15.500Z"/>',
  produksi:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#5b9bf0" d="M8 30 20 23V32L32 25V34L44 27V55H8Z"/><path fill="#2a62b8" d="M44 27 56 33V49L44 55Z"/><path fill="#f0705a" d="M45 9H53V32L45 28Z"/><path fill="#bf4534" d="M53 9 57 11V34L53 32Z"/><ellipse cx="49" cy="9" rx="4" ry="2" fill="#ff9a86"/><path fill="#fff3b0" d="M13 39H20V46H13ZM24 39H31V46H24ZM35 39H40V46H35Z"/>',
  dokumen:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#2a62b8" d="M18 10H42L54 22V56H18Z"/><path fill="#6aa8f7" d="M12 6H36L48 18V52H12Z"/><path fill="#d7e8ff" d="M36 6 48 18H36Z"/><path fill="#fff" d="M19 24H38V28H19ZM19 33H41V37H19ZM19 42H33V46H19Z"/>',
  customer:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><circle cx="43" cy="21" r="10" fill="#2f9e8f"/><path fill="#2f9e8f" d="M28 52C28 29 58 29 58 52Q43 58 28 52Z"/><circle cx="24" cy="21" r="12" fill="#5b9bf0"/><ellipse cx="20" cy="17" rx="4.5" ry="3.5" fill="#fff" opacity=".45"/><path fill="#3f7fdc" d="M5 53C5 27 43 27 43 53Q24 61 5 53Z"/><path fill="#8fbefa" d="M9 46C13 34 30 32 37 40C27 37 16 39 9 46Z"/>',
  keuangan:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#4cc38a" d="M12 18 44 8 50 22 18 32Z"/><path fill="#2a62b8" d="M8 21H50Q54 21 54 25V51Q54 55 50 55H12Q8 55 8 51Z"/><path fill="#4a8ae6" d="M8 21H47Q51 21 51 25V48Q51 52 47 52H8Z"/><path fill="#1d4a8f" d="M36 31H56V43H36Q31 43 31 37T36 31Z"/><circle cx="39" cy="37" r="3.500" fill="#ffd27a"/>',
  penawaran:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#2a62b8" d="M16 10H40L52 22V56H16Z"/><path fill="#6aa8f7" d="M10 6H34L46 18V52H10Z"/><path fill="#d7e8ff" d="M34 6 46 18H34Z"/><path fill="#fff" d="M17 22H34V26H17ZM17 31H36V35H17Z"/><circle cx="44" cy="44" r="13" fill="#c67f22"/><circle cx="42" cy="42" r="13" fill="#ffc857"/><path fill="#fff" d="M35 42 40 47 50 37 47 34 40 41 38 39Z"/>',
  sj:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#8fbefa" d="M4 18 12 12H44L36 18Z"/><path fill="#2a62b8" d="M36 18 44 12V40L36 46Z"/><path fill="#4a8ae6" d="M4 18H36V46H4Z"/><path fill="#ffb03a" d="M38 26H50L59 37V48H38Z"/><path fill="#ffd27a" d="M50 26 55 23 62 33 59 37Z"/><path fill="#d7e8ff" d="M42 30H49L54 37H42Z"/><circle cx="15" cy="48" r="7" fill="#102b49"/><circle cx="15" cy="48" r="3" fill="#c9d6e6"/><circle cx="48" cy="48" r="7" fill="#102b49"/><circle cx="48" cy="48" r="3" fill="#c9d6e6"/>',
  invoice:
    '<ellipse cx="32" cy="57" rx="23" ry="4" fill="#102b49" opacity=".14"/><path fill="#1f8a68" d="M18 10H52V56L46 52 40 56 34 52 28 56 22 52 18 56Z"/><path fill="#4cc38a" d="M12 6H46V52L40 48 34 52 28 48 22 52 16 48 12 52Z"/><path fill="#fff" d="M19 16H39V20H19ZM19 26H39V30H19ZM28 38H39V43H28Z"/>',
};

function ikon3d(nama) {
  return (
    '<svg aria-hidden="true" width="64" height="64" viewBox="0 0 64 64">' + IKON_3D[nama] + '</svg>'
  );
}

function shellDashboard() {
  const aksi = [
    { label: 'Penawaran', ikon: 'penawaran', aksi: 'sph-baru' },
    { label: 'Surat Jalan', ikon: 'sj', aksi: 'sj-baru' },
    { label: 'Invoice', ikon: 'invoice', aksi: 'inv-baru' },
  ];
  const tombol = aksi
    .map(function (a) {
      return (
        '<button type="button" class="quick-button" data-aksi="' +
        a.aksi +
        '"><span>' +
        ikon3d(a.ikon) +
        '</span><span>' +
        a.label +
        '</span></button>'
      );
    })
    .join('');
  return (
    '<div id="menu-utama"></div><section class="quick-actions">' +
    '<div class="section-heading"><h2>Buat baru</h2></div>' +
    '<div class="quick-grid quick-grid-tiga">' +
    tombol +
    '</div></section><div id="isi-dashboard"></div>'
  );
}

function htmlBarisPerhatian(b) {
  return (
    '<button type="button" class="perhatian-baris perhatian-' +
    b.nada +
    '" data-aksi="' +
    b.aksi +
    '">' +
    '<span class="perhatian-angka">' +
    formatAngka(b.jumlah) +
    '</span><span class="perhatian-teks">' +
    escapeHtml(b.teks) +
    '</span><span class="perhatian-panah" aria-hidden="true">' +
    uiIcon('chevron') +
    '</span></button>'
  );
}

function isiDashboard() {
  const menipis = getStokMenipis();
  const semuaCustomer = getDaftarCustomer();
  isiElemen('menu-utama', htmlMenuUtama(semuaCustomer.length));
  const perluFollowUp = semuaCustomer.filter(function (r) {
    return r.ringkasan.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP;
  });
  const menurun = semuaCustomer.filter(function (r) {
    return r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun;
  });
  const tindakLanjut = getTindakLanjutServis();
  const perhatian = [
    {
      jumlah: perluFollowUp.length,
      teks: 'customer perlu follow up',
      aksi: 'lihat-followup',
      nada: 'bahaya',
    },
    {
      jumlah: menipis.length,
      teks: 'barang di bawah stok minimum',
      aksi: 'lihat-menipis',
      nada: 'bahaya',
    },
    {
      jumlah: tindakLanjut.length,
      teks: 'tindak lanjut servis terjadwal',
      aksi: 'lihat-servis',
      nada: 'peringatan',
    },
    {
      jumlah: menurun.length,
      teks: 'customer dengan order menurun',
      aksi: 'lihat-menurun',
      nada: 'peringatan',
    },
  ]
    .filter(function (b) {
      return b.jumlah > 0;
    })
    .slice(0, 3);

  let html = '';
  if (profilBelumDiisi()) {
    html +=
      '<div class="peringatan">Profil perusahaan belum diisi. Ubah PROFIL_PERUSAHAA' +
      'N di js/config/perusahaan.js agar kop surat tampil benar.</div>';
  }
  html += '<div class="section-heading"><h2>Perlu perhatian</h2></div>';
  html += perhatian.length
    ? '<div class="perhatian-daftar">' + perhatian.map(htmlBarisPerhatian).join('') + '</div>'
    : '<div class="kosong">Semua aman. Tidak ada yang perlu ditindaklanjuti.</div>';
  html +=
    '<details class="panel backup-lipat"><summary>Backup data</summary>' +
    panelBackup() +
    '</details>';
  isiElemen('isi-dashboard', html);
}

function panelBackup() {
  return (
    '<p>Unduh seluruh data (master, produksi, penawaran, Surat Jalan, customer, ' +
    'laporan servis, follow up) sebagai file JSON, atau pulihkan dari file ' +
    'backup.</p>' +
    '<div class="aksi-grup">' +
    htmlTombol('Unduh Backup JSON', 'unduh-backup', null, 'tombol-utama') +
    htmlTombol('Pulihkan dari Backup', 'pilih-berkas-backup', null, 'tombol-bahaya') +
    '</div>' +
    '<input type="file" id="berkas-backup" accept=".json,application/json" hidden>'
  );
}

function htmlMenuUtama(jumlahCustomer) {
  const jumlahDokumen =
    dataApp.quotations.length +
    dataApp.deliveryOrders.length +
    dataApp.serviceReports.length +
    dataApp.invoices.length;
  const menu = [
    ['stok', 'Stok', formatAngka(dataApp.masterItems.length) + ' barang'],
    ['produksi', 'Produksi', 'Repacking'],
    ['dokumen', 'Dokumen', formatAngka(jumlahDokumen) + ' dokumen'],
    ['customer', 'Customer', formatAngka(jumlahCustomer) + ' customer'],
    ['keuangan', 'Keuangan', 'Laba rugi'],
  ];
  return (
    '<section class="quick-actions" aria-label="Menu utama">' +
    '<div class="section-heading"><h2>Menu utama</h2></div>' +
    '<div class="quick-grid menu-utama">' +
    menu
      .map(function ([tab, label, info]) {
        return (
          '<button type="button" class="quick-button" data-aksi="tab" data-tab="' +
          tab +
          '"><span>' +
          ikon3d(tab) +
          '</span><span>' +
          label +
          '</span><small>' +
          info +
          '</small></button>'
        );
      })
      .join('') +
    '</div></section>'
  );
}

export { isiDashboard, shellDashboard };
