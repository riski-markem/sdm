import { escapeHtml } from '../dokumen/format.js';
import { elById, pastikanRoot } from './elemen.js';

let modalState = null;
let dialogResolver = null;
function tampilkanToast(pesan, tipe) {
  const root = pastikanRoot('toast-root');
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + (tipe || 'info');
  toast.textContent = pesan;
  root.appendChild(toast);
  setTimeout(function () {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 4500);
}

function tutupDialog(hasil) {
  const root = elById('dialog-root');
  if (root) root.innerHTML = '';
  const resolver = dialogResolver;
  dialogResolver = null;
  if (resolver) resolver(hasil);
}

function tampilkanDialog(judul, pesan, opsi) {
  const o = opsi || {};
  const root = pastikanRoot('dialog-root');
  if (dialogResolver) tutupDialog(false);
  return new Promise(function (resolve) {
    dialogResolver = resolve;
    root.innerHTML =
      '<div class="modal-lapis"><div class="modal-kotak modal-kecil" role="alertdia' +
      'log" aria-modal="true">' +
      '<div class="modal-kepala"><h2>' +
      escapeHtml(judul) +
      '</h2></div>' +
      '<div class="modal-isi"><p class="teks-dialog">' +
      escapeHtml(pesan) +
      '</p></div>' +
      '<div class="modal-kaki">' +
      (o.tampilBatal
        ? '<button type="button" class="tombol" data-aksi="dialog-batal">Batal</button>'
        : '') +
      '<button type="button" class="tombol ' +
      (o.bahaya ? 'tombol-bahaya' : 'tombol-utama') +
      '" data-aksi="dialog-ok">' +
      escapeHtml(o.labelOk || 'OK') +
      '</button>' +
      '</div></div></div>';
  });
}

function konfirmasi(judul, pesan, labelOk, bahaya) {
  return tampilkanDialog(judul, pesan, {
    tampilBatal: true,
    labelOk: labelOk,
    bahaya: bahaya,
  });
}

function laporkanGagal(pesan) {
  if (String(pesan).indexOf('\n') >= 0)
    return tampilkanDialog('Tidak dapat diproses', pesan, { labelOk: 'Tutup' });
  tampilkanToast(pesan, 'error');
  return Promise.resolve();
}

function laporkanKesalahan(err) {
  console.error(err);
  tampilkanToast('Terjadi kesalahan: ' + (err && err.message ? err.message : err), 'error');
}

function bukaModal(judul, isiHtml, state, ukuran) {
  const root = pastikanRoot('modal-root');
  modalState = state || {};
  root.innerHTML =
    '<div class="modal-lapis"><div class="modal-kotak' +
    (ukuran ? ' modal-' + ukuran : '') +
    '" role="dialog" aria-modal="true">' +
    '<div class="modal-kepala"><h2>' +
    escapeHtml(judul) +
    '</h2>' +
    ('<button type="button" class="tombol-ikon" data-aksi="tutup-modal" ' +
      'aria-label="Tutup">&times;</button></div>') +
    '<div class="modal-isi">' +
    isiHtml +
    '</div></div></div>';
  document.body.classList.add('modal-terbuka');
}

function tutupModal() {
  const root = elById('modal-root');
  if (root) root.innerHTML = '';
  modalState = null;
  document.body.classList.remove('modal-terbuka');
}

function kunciTombol(form, terkunci) {
  form.querySelectorAll('button[type="submit"]').forEach(function (b) {
    b.disabled = terkunci;
  });
}

export {
  bukaModal,
  dialogResolver,
  konfirmasi,
  kunciTombol,
  laporkanGagal,
  laporkanKesalahan,
  modalState,
  tampilkanDialog,
  tampilkanToast,
  tutupDialog,
  tutupModal,
};
