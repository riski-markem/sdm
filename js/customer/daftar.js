import { getDaftarCustomer } from './analisis.js';
import { STATUS_CUSTOMER } from './riwayat.js';
import { escapeHtml, formatTanggalIndonesia } from '../dokumen/format.js';
import { htmlTombol, isiElemen } from '../inti/elemen.js';
import { uiState } from '../inti/state.js';
import { formatAngka } from '../produksi/perhitungan.js';

function labelPantau(pantau) {
  return pantau === 'semua' ? 'Semua barang' : 'Cairan';
}

function teksHariLalu(hari) {
  if (hari === null || hari === undefined) return '';
  if (hari === 0) return 'hari ini';
  return hari + ' hari lalu';
}

function htmlTren(tren) {
  if (tren.persen === null) return '-';
  const tanda = tren.persen > 0 ? '+' : '';
  return (
    '<span class="' +
    (tren.menurun ? 'teks-bahaya' : '') +
    '">' +
    tanda +
    formatAngka(tren.persen) +
    '%</span>' +
    '<div class="sub">' +
    formatAngka(tren.sekarang) +
    ' vs ' +
    formatAngka(tren.sebelumnya) +
    '</div>'
  );
}

function crmDate(date) {
  return date ? formatTanggalIndonesia(date) : 'Belum ada';
}
function crmTrend(tren) {
  const max = Math.max(tren.sekarang, tren.sebelumnya, 1);
  const bar = (label, n) =>
    '<div class="crm-bar-row"><span>' +
    label +
    '</span><div class="crm-bar-track"><i style="width:' +
    Math.max(0, Math.min(100, (n / max) * 100)) +
    '%"></i></div><strong>' +
    formatAngka(n) +
    '</strong></div>';
  return (
    '<div class="crm-trend"><div class="crm-trend-title"><span>' +
    'Tren volume cairan</span><strong class="' +
    (tren.menurun ? 'teks-bahaya' : '') +
    '">' +
    (tren.persen === null
      ? 'Tanpa pembanding'
      : (tren.persen > 0 ? '+' : '') + formatAngka(tren.persen) + '%') +
    '</strong></div>' +
    bar('90 hari ini', tren.sekarang) +
    bar('90 hari lalu', tren.sebelumnya) +
    '</div>'
  );
}
function crmChip(label, status, tren, jumlah) {
  const st = uiState.customer;
  const aktif = st.status === status && st.tren === tren;
  return (
    '<button type="button" class="dok-chip" aria-pressed="' +
    aktif +
    '" data-aksi="crm-metric" data-status="' +
    escapeHtml(status) +
    '" data-tren="' +
    tren +
    '">' +
    escapeHtml(label) +
    ' <span>' +
    jumlah +
    '</span></button>'
  );
}

function crmMetrics(all) {
  const perlu = all.filter(function (r) {
    return r.ringkasan.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP;
  }).length;
  const turun = all.filter(function (r) {
    return r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun;
  }).length;
  return (
    '<div class="dok-chip-baris">' +
    crmChip('Semua', '', '', all.length) +
    crmChip('Perlu follow up', STATUS_CUSTOMER.PERLU_FOLLOW_UP, '', perlu) +
    crmChip('Menurun', '', 'turun', turun) +
    '</div>'
  );
}

function shellCustomer() {
  return (
    '<div class="dok-atas"><input type="search" class="input" aria-label="Cari cu' +
    'stomer" placeholder="Cari nama, alias, PIC, telepon" data-filter="cust-cari" ' +
    'value="' +
    escapeHtml(uiState.customer.cari) +
    '">' +
    htmlTombol('+ Tambah', 'customer-baru', null, 'tombol-utama dok-buat-tombol') +
    '</div><div id="crm-summary"></div><div id="isi-customer"></div>'
  );
}

function crmTitik(status) {
  const peta = { 'Perlu Follow Up': 'bahaya', Ditunda: 'info', Normal: 'ok' };
  return peta[status] || 'netral';
}

function crmLabelStatus(m) {
  const bagian = [];
  if (m.status === STATUS_CUSTOMER.PERLU_FOLLOW_UP)
    bagian.push('Terlambat ' + m.hariTerlambat + ' hari');
  else if (m.status === STATUS_CUSTOMER.DITUNDA) bagian.push('Ditunda');
  else if (m.status === STATUS_CUSTOMER.NONAKTIF) bagian.push('Nonaktif');
  else if (m.status === STATUS_CUSTOMER.BELUM_ORDER) bagian.push('Belum order');
  if (m.status !== STATUS_CUSTOMER.NONAKTIF && m.tren.menurun) bagian.push('Menurun');
  return bagian.join(' · ');
}

function crmBaris(r) {
  const c = r.customer;
  const m = r.ringkasan;
  const order = m.terakhirOrder ? 'Order ' + teksHariLalu(m.hariSejak) : 'Belum ada order';
  return (
    '<button type="button" class="cust-baris" data-aksi="customer-detail" data-id="' +
    escapeHtml(c.id) +
    '"><span class="cust-info"><span class="cust-nama">' +
    escapeHtml(c.nama) +
    '</span><span class="cust-sub">' +
    escapeHtml(c.pic || 'PIC belum diisi') +
    ' · ' +
    escapeHtml(order) +
    '</span></span><span class="cust-status"><span class="cust-label">' +
    escapeHtml(crmLabelStatus(m)) +
    '</span><span class="cust-titik cust-titik-' +
    crmTitik(m.status) +
    '" role="img" aria-label="' +
    escapeHtml(m.status) +
    '"></span></span></button>'
  );
}

function isiCustomer() {
  const all = getDaftarCustomer();
  const st = uiState.customer;
  const kata = st.cari.trim().toLowerCase();
  isiElemen('crm-summary', crmMetrics(all));
  const list = all.filter(function (r) {
    const c = r.customer;
    const m = r.ringkasan;
    if (
      kata &&
      ![c.nama, c.alias, c.pic, c.telepon, c.alamat].join(' ').toLowerCase().includes(kata)
    )
      return false;
    if (st.status && m.status !== st.status) return false;
    if (st.tren === 'turun') return m.status !== STATUS_CUSTOMER.NONAKTIF && m.tren.menurun;
    return true;
  });
  const kosong =
    '<div class="kosong">' +
    (all.length
      ? 'Tidak ada customer sesuai pencarian atau filter.'
      : 'Belum ada customer. Ketuk Tambah untuk memulai.') +
    '</div>';
  isiElemen(
    'isi-customer',
    '<p class="dok-hitung" aria-live="polite">' +
      list.length +
      ' customer</p>' +
      (list.length
        ? '<div class="dok-daftar">' + list.map(crmBaris).join('') + '</div>'
        : kosong)
  );
}

export { crmDate, crmTrend, htmlTren, isiCustomer, labelPantau, shellCustomer, teksHariLalu };
