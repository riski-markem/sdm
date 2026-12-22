import { htmlOpsiPenandatangan } from '../config/penandatangan.js';
import { PROFIL_PERUSAHAAN } from '../config/perusahaan.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { escapeHtml } from '../dokumen/format.js';
import { uiIcon } from './ikon.js';

function elById(id) {
  return document.getElementById(id);
}

function pastikanRoot(id) {
  let root = elById(id);
  if (!root) {
    root = document.createElement('div');
    root.id = id;
    document.body.appendChild(root);
  }
  return root;
}

function isiElemen(id, html) {
  const node = elById(id);
  if (node) node.innerHTML = html;
}

function masterUrut() {
  return dataApp.masterItems.slice().sort(function (a, b) {
    return a.kode < b.kode ? -1 : 1;
  });
}

function namaLengkap(item) {
  if (!item) return '';
  return item.seri ? item.nama + ' ' + item.seri : item.nama;
}

function namaItem(id) {
  const master = cariRecord('masterItems', id);
  return master ? namaLengkap(master) : id;
}

function kodeBarangBerikutnya() {
  let maks = 0;
  dataApp.masterItems.forEach(function (item) {
    const cocok = /^ITM-(\d+)$/.exec(item.kode);
    if (cocok) maks = Math.max(maks, Number(cocok[1]));
  });
  return 'ITM-' + String(maks + 1).padStart(2, '0');
}

function profilBelumDiisi() {
  return String(PROFIL_PERUSAHAAN.nama).indexOf('ISI NAMA') >= 0;
}

function opsiSelect(daftar, terpilih, labelKosong) {
  let html =
    labelKosong === undefined
      ? ''
      : '<option value="">' + escapeHtml(labelKosong) + '</option>';
  daftar.forEach(function (d) {
    const dipilih = String(d.nilai) === String(terpilih) ? ' selected' : '';
    html +=
      '<option value="' +
      escapeHtml(d.nilai) +
      '"' +
      dipilih +
      '>' +
      escapeHtml(d.label) +
      '</option>';
  });
  return html;
}

function opsiBarang(terpilih) {
  return opsiSelect(
    masterUrut().map(function (item) {
      return {
        nilai: item.id,
        label: item.kode + ' - ' + namaLengkap(item) + ' (' + item.satuan + ')',
      };
    }),
    terpilih,
    'Pilih barang...'
  );
}

function htmlTombol(label, aksi, data, kelas) {
  const atribut = Object.keys(data || {})
    .map(function (k) {
      return ' data-' + k + '="' + escapeHtml(data[k]) + '"';
    })
    .join('');
  return (
    '<button type="button" class="tombol ' +
    (kelas || '') +
    '" data-aksi="' +
    aksi +
    '"' +
    atribut +
    '>' +
    escapeHtml(label) +
    '</button>'
  );
}

function fieldHtml(label, inputHtml, kelas) {
  return (
    '<label class="field' +
    (kelas ? ' ' + kelas : '') +
    '"><span class="field-label">' +
    escapeHtml(label) +
    '</span>' +
    inputHtml +
    '</label>'
  );
}

function fieldPenandatangan(label, terpilih, labelKosong) {
  return fieldHtml(
    label,
    '<select class="input" name="penandatangan">' +
      htmlOpsiPenandatangan(terpilih, labelKosong) +
      '</select>'
  );
}

function kakiFormHtml(labelSimpan) {
  return (
    '<div class="modal-kaki">' +
    '<button type="button" class="tombol" data-aksi="tutup-modal">Batal</button>' +
    '<button type="submit" class="tombol tombol-utama">' +
    escapeHtml(labelSimpan) +
    '</button>' +
    '</div>'
  );
}

function badgeStatus(status, kedaluwarsa) {
  const peta = {
    Draft: 'netral',
    Terkirim: 'info',
    Disetujui: 'ok',
    Ditolak: 'bahaya',
    Final: 'ok',
    'Perlu Follow Up': 'bahaya',
    Ditunda: 'info',
    'Belum Ada Order': 'netral',
    Normal: 'ok',
    Nonaktif: 'netral',
  };
  let html =
    '<span class="badge badge-' +
    (peta[status] || 'netral') +
    '">' +
    escapeHtml(status) +
    '</span>';
  if (kedaluwarsa) html += ' <span class="badge badge-peringatan">Kedaluwarsa</span>';
  return html;
}

function tabelHtml(kolom, baris, pesanKosong) {
  if (!baris.length) return '<div class="kosong">' + escapeHtml(pesanKosong) + '</div>';
  const kepala = kolom
    .map(function (k) {
      return (
        '<th' +
        (k.kelas ? ' class="' + k.kelas + '"' : '') +
        '>' +
        escapeHtml(k.label) +
        '</th>'
      );
    })
    .join('');
  const isi = baris
    .map(function (sel) {
      return (
        '<tr>' +
        sel
          .map(function (c, i) {
            return (
              '<td' +
              (kolom[i].kelas ? ' class="' + kolom[i].kelas + '"' : '') +
              ' data-label="' +
              escapeHtml(kolom[i].label) +
              '">' +
              '<div class="nilai-sel">' +
              c +
              '</div></td>'
            );
          })
          .join('') +
        '</tr>'
      );
    })
    .join('');
  return (
    '<div class="tabel-bungkus"><table class="tabel"><thead><tr>' +
    kepala +
    '</tr></thead><tbody>' +
    isi +
    '</tbody></table></div>'
  );
}

function kartuAngka(label, nilai, nada) {
  const ikon = {
    'Perlu Follow Up': 'customer',
    'Customer Menurun': 'trend',
    Menurun: 'trend',
    'Tindak Lanjut Servis': 'servis',
    'Stok Menipis': 'alert',
    'Jenis Barang': 'stok',
    'Penawaran Aktif': 'dokumen',
    'Surat Jalan Draft': 'sj',
    'Produksi Hari Ini': 'produksi',
    Customer: 'customer',
  };
  return (
    '<div class="kartu kartu-angka' +
    (nada ? ' kartu-' + nada : '') +
    '">' +
    (nada ? '<div class="kpi-icon">' + uiIcon(ikon[label] || 'alert') + '</div>' : '') +
    '<div class="angka">' +
    escapeHtml(nilai) +
    '</div><div class="label">' +
    escapeHtml(label) +
    '</div></div>'
  );
}

export {
  badgeStatus,
  elById,
  fieldHtml,
  fieldPenandatangan,
  htmlTombol,
  isiElemen,
  kakiFormHtml,
  kartuAngka,
  kodeBarangBerikutnya,
  masterUrut,
  namaItem,
  namaLengkap,
  opsiBarang,
  opsiSelect,
  pastikanRoot,
  profilBelumDiisi,
  tabelHtml,
};
