import { getPdfSiap } from './pdf.js';

function unduhFile(file) {
  const url = URL.createObjectURL(file);
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = file.name;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 10000);
}

function bagikanDokumen(dok, saluran) {
  const file = getPdfSiap(dok);
  if (!file)
    return Promise.resolve({
      ok: false,
      pesan: 'PDF masih disiapkan, tunggu sebentar lalu coba lagi',
    });

  const email = saluran === 'email';
  const data = { files: [file], title: dok.judul, text: email ? dok.teksEmail : dok.teksWa };

  if (navigator.share && navigator.canShare && navigator.canShare(data)) {
    return navigator
      .share(data)
      .then(function () {
        return { ok: true, pesan: '' };
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') return { ok: true, pesan: '' };
        return {
          ok: false,
          pesan:
            'Menu bagikan tidak dapat dibuka: ' +
            (err && err.message ? err.message : 'kesalahan tidak diketahui'),
        };
      });
  }

  unduhFile(file);
  if (email) {
    const badan = dok.teksEmail + '\n\n(Lampirkan file ' + file.name + ' yang baru diunduh.)';
    window.location.href =
      'mailto:?subject=' +
      encodeURIComponent(dok.subjek) +
      '&body=' +
      encodeURIComponent(badan);
    return Promise.resolve({
      ok: true,
      pesan: 'File ' + file.name + ' diunduh. Lampirkan ke email yang terbuka.',
    });
  }
  window.open(
    'https://wa.me/' + dok.telepon + '?text=' + encodeURIComponent(dok.teksWa),
    '_blank',
    'noopener'
  );
  return Promise.resolve({
    ok: true,
    pesan: 'File ' + file.name + ' diunduh. Lampirkan ke chat WhatsApp yang terbuka.',
  });
}

export { bagikanDokumen };
