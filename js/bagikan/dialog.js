import { getDokumenBagikan } from './dokumen.js';
import { bagikanDokumen } from './kirim.js';
import { buatHalamanPratinjau, getPdfSiap, siapkanPdfDokumen, ukuranHalaman } from './pdf.js';
import { escapeHtml } from '../dokumen/format.js';
import { elById, htmlTombol } from '../inti/elemen.js';
import { bukaModal, laporkanGagal, modalState, tampilkanToast } from '../inti/modal.js';

function aturSkalaPratinjau(jenis) {
  const kertas = document.querySelector('.bagikan-kertas');
  const bingkai = document.querySelector('.bagikan-bingkai');
  if (!kertas || !bingkai) return;
  const ukuran = ukuranHalaman(jenis);
  const skala = Math.min(1, kertas.clientWidth / ukuran.lebarPx);
  bingkai.style.width = ukuran.lebarPx + 'px';
  bingkai.style.height = ukuran.tinggiPx + 'px';
  bingkai.style.transformOrigin = 'top left';
  bingkai.style.transform = 'scale(' + skala + ')';
  kertas.querySelector('.bagikan-skala').style.height =
    Math.round(ukuran.tinggiPx * skala) + 'px';
}

async function bukaModalBagikan(jenis, id) {
  const hasil = getDokumenBagikan(jenis, id);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  const dok = hasil.data;
  let halaman;
  try {
    halaman = await buatHalamanPratinjau(dok);
  } catch (err) {
    return laporkanGagal(err.message);
  }
  const html =
    '<div class="bagikan-kertas"><div class="bagikan-skala">' +
    '<iframe class="bagikan-bingkai" title="Pratinjau ' +
    escapeHtml(dok.judul) +
    '" srcdoc="' +
    escapeHtml(halaman) +
    '"></iframe>' +
    '</div></div>' +
    '<p class="info bagikan-info"><strong>' +
    escapeHtml(dok.nomor) +
    '</strong>' +
    (dok.klien ? ' untuk ' + escapeHtml(dok.klien) : '') +
    '</p>' +
    '<p class="info" id="bagikan-status" aria-live="polite">Menyiapkan PDF...</p>' +
    '<div class="bagikan-aksi">' +
    htmlTombol('WhatsApp', 'bagikan-wa', null, 'tombol-bagikan tombol-wa') +
    htmlTombol('Pratinjau', 'bagikan-pratinjau', null, 'tombol-bagikan') +
    htmlTombol('Email', 'bagikan-email', null, 'tombol-bagikan tombol-email') +
    '</div>' +
    '<div class="modal-kaki">' +
    htmlTombol('Tutup', 'tutup-modal') +
    '</div>';
  bukaModal(dok.judul + ' Diterbitkan', html, { jenis: 'bagikan', dok: dok }, 'besar');
  aturSkalaPratinjau(dok.jenis);
  const tombol = document.querySelectorAll('.bagikan-aksi button');
  tombol.forEach(function (b) {
    b.disabled = true;
  });
  const status = elById('bagikan-status');
  try {
    await siapkanPdfDokumen(dok);
    if (!modalState || modalState.dok !== dok) return;
    tombol.forEach(function (b) {
      b.disabled = false;
    });
    if (status) status.textContent = 'PDF siap: ' + dok.namaFile;
  } catch (err) {
    if (!modalState || modalState.dok !== dok) return;
    if (status)
      status.textContent =
        'PDF gagal dibuat: ' +
        (err && err.message ? err.message : 'kesalahan tidak diketahui');
  }
}

function htmlAksiBagikan(jenis, id) {
  const kecil = 'tombol-kecil';
  return (
    htmlTombol(
      'WhatsApp',
      'bagikan-langsung',
      { jenis: jenis, id: id, saluran: 'wa' },
      kecil + ' tombol-wa'
    ) +
    htmlTombol(
      'Pratinjau',
      'bagikan-langsung',
      { jenis: jenis, id: id, saluran: 'pratinjau' },
      kecil
    ) +
    htmlTombol(
      'Email',
      'bagikan-langsung',
      { jenis: jenis, id: id, saluran: 'email' },
      kecil + ' tombol-email'
    )
  );
}

async function bagikanLangsung(el) {
  const saluran = el.dataset.saluran;
  const hasil = getDokumenBagikan(el.dataset.jenis, el.dataset.id, {
    draf: el.dataset.draf === '1',
  });
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  const dok = hasil.data;
  const pratinjau = saluran === 'pratinjau';
  const jendela = pratinjau ? window.open('', '_blank') : null;
  if (jendela) {
    jendela.document.write(
      '<title>' +
        escapeHtml(dok.nomor) +
        '</title><p style="font:16px sans-serif;padding:24px">Menyiapkan PDF...</p>'
    );
  }
  const sudahSiap = !!getPdfSiap(dok);
  const label = el.textContent;
  el.disabled = true;
  if (!sudahSiap) el.textContent = 'Menyiapkan...';
  let file;
  try {
    file = getPdfSiap(dok) || (await siapkanPdfDokumen(dok));
  } catch (err) {
    el.disabled = false;
    el.textContent = label;
    if (jendela) jendela.close();
    return laporkanGagal(
      'PDF gagal dibuat: ' + (err && err.message ? err.message : 'kesalahan tidak diketahui')
    );
  }
  el.disabled = false;
  el.textContent = label;
  if (pratinjau) {
    if (!jendela)
      return tampilkanToast(
        'Jendela pratinjau diblokir browser. Izinkan pop-up lalu coba lagi.',
        'error'
      );
    const url = URL.createObjectURL(file);
    jendela.location.href = url;
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 60000);
    return;
  }
  const hasilBagikan = await bagikanDokumen(dok, saluran);
  if (!hasilBagikan.pesan) return;
  const catatan = !hasilBagikan.ok && !sudahSiap ? ' PDF sudah siap, ketuk sekali lagi.' : '';
  tampilkanToast(hasilBagikan.pesan + catatan, hasilBagikan.ok ? 'ok' : 'error');
}

async function jalankanBagikan(saluran) {
  if (!modalState || modalState.jenis !== 'bagikan') return;
  const hasil = await bagikanDokumen(modalState.dok, saluran);
  if (hasil.pesan) tampilkanToast(hasil.pesan, hasil.ok ? 'ok' : 'error');
}

function bukaPratinjauPdf() {
  if (!modalState || modalState.jenis !== 'bagikan') return;
  const file = getPdfSiap(modalState.dok);
  if (!file)
    return tampilkanToast('PDF masih disiapkan, tunggu sebentar lalu coba lagi', 'error');
  const url = URL.createObjectURL(file);
  const jendela = window.open(url, '_blank');
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 60000);
  if (!jendela)
    tampilkanToast(
      'Jendela pratinjau diblokir browser. Izinkan pop-up lalu coba lagi.',
      'error'
    );
}

export {
  bagikanLangsung,
  bukaModalBagikan,
  bukaPratinjauPdf,
  htmlAksiBagikan,
  jalankanBagikan,
};
