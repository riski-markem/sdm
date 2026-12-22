import { BATAS_TUNGGU_GAMBAR_MS, UKURAN_HALAMAN, cachePdf } from './dokumen.js';

let cssCetakJanji = null;
function ukuranHalaman(jenis) {
  return UKURAN_HALAMAN[jenis] || UKURAN_HALAMAN.a4;
}

function muatCssCetak() {
  if (!cssCetakJanji) {
    cssCetakJanji = fetch('css/print.css')
      .then(function (res) {
        if (!res.ok) throw new Error('Gaya cetak tidak dapat dimuat');
        return res.text();
      })
      .then(function (teks) {
        const awal = teks.indexOf('@media print');
        if (awal < 0) throw new Error('Gaya cetak tidak dikenali');
        const buka = teks.indexOf('{', awal);
        const isi = teks.slice(buka + 1, teks.lastIndexOf('}'));
        return isi.replace(/body\s*>\s*\*:not\(#area-cetak\)\s*\{[^}]*\}/, '');
      })
      .catch(function (err) {
        cssCetakJanji = null;
        throw err;
      });
  }
  return cssCetakJanji;
}

function susunHalamanDokumen(html, css, pratinjau, ukuran) {
  const latar = pratinjau
    ? 'body{background:#d9dde3;padding:16px 0}#area-cetak{margin:0 ' +
      'auto;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.18)}'
    : 'body{background:#fff}';
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<style>' +
    css +
    'html,body{margin:0}' +
    '#area-cetak{display:block;box-sizing:border-box;width:' +
    ukuran.lebarPx +
    'px;min-height:' +
    ukuran.tinggiPx +
    'px;padding:' +
    ukuran.paddingPx +
    '}' +
    latar +
    '</style></head>' +
    '<body><div id="area-cetak">' +
    html +
    '</div></body></html>'
  );
}

function buatHalamanPratinjau(dok) {
  return muatCssCetak().then(function (css) {
    return susunHalamanDokumen(dok.html, css, true, ukuranHalaman(dok.jenis));
  });
}

function tungguGambarDokumen(doc) {
  const tunggu = Array.prototype.slice.call(doc.images).map(function (img) {
    if (img.complete) return Promise.resolve();
    return new Promise(function (selesai) {
      img.addEventListener('load', selesai, { once: true });
      img.addEventListener('error', selesai, { once: true });
    });
  });
  const batas = new Promise(function (selesai) {
    setTimeout(selesai, BATAS_TUNGGU_GAMBAR_MS);
  });
  return Promise.race([Promise.all(tunggu), batas]);
}

async function buatPdfDariHtml(html, ukuran) {
  if (!window.html2canvas || !window.jspdf) {
    throw new Error(
      'Pustaka PDF belum termuat. Periksa koneksi internet lalu muat ulang aplikasi.'
    );
  }
  const css = await muatCssCetak();
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText =
    'position:fixed;left:-10000px;top:0;border:0;width:' +
    ukuran.lebarPx +
    'px;height:' +
    ukuran.tinggiPx +
    'px';
  const dimuat = new Promise(function (selesai) {
    frame.addEventListener('load', selesai, { once: true });
  });
  frame.srcdoc = susunHalamanDokumen(html, css, false, ukuran);
  document.body.appendChild(frame);
  try {
    await dimuat;
    const doc = frame.contentDocument;
    await tungguGambarDokumen(doc);
    const target = doc.getElementById('area-cetak');
    const kanvas = await window.html2canvas(target, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      windowWidth: ukuran.lebarPx,
    });
    const pdf = new window.jspdf.jsPDF({
      unit: 'mm',
      format: [ukuran.lebarMm, ukuran.tinggiMm],
      orientation: ukuran.lebarMm > ukuran.tinggiMm ? 'landscape' : 'portrait',
    });
    const lebarMm = ukuran.lebarMm;
    const tinggiMm = ukuran.tinggiMm;
    const tinggiGambar = (kanvas.height * lebarMm) / kanvas.width;
    const gambar = kanvas.toDataURL('image/jpeg', 0.92);
    let sisa = tinggiGambar;
    let posisi = 0;
    pdf.addImage(gambar, 'JPEG', 0, posisi, lebarMm, tinggiGambar);
    sisa -= tinggiMm;
    while (sisa > 0.5) {
      posisi -= tinggiMm;
      pdf.addPage();
      pdf.addImage(gambar, 'JPEG', 0, posisi, lebarMm, tinggiGambar);
      sisa -= tinggiMm;
    }
    return pdf.output('blob');
  } finally {
    frame.remove();
  }
}

function siapkanPdfDokumen(dok) {
  if (cachePdf.kunci === dok.html && cachePdf.janji) return cachePdf.janji;
  cachePdf.kunci = dok.html;
  cachePdf.file = null;
  const janji = buatPdfDariHtml(dok.html, ukuranHalaman(dok.jenis)).then(function (blob) {
    const file = new File([blob], dok.namaFile, { type: 'application/pdf' });
    if (cachePdf.janji === janji) cachePdf.file = file;
    return file;
  });
  cachePdf.janji = janji;
  janji.catch(function () {
    if (cachePdf.janji === janji) {
      cachePdf.kunci = null;
      cachePdf.janji = null;
    }
  });
  return janji;
}

function getPdfSiap(dok) {
  return cachePdf.kunci === dok.html ? cachePdf.file : null;
}

export { buatHalamanPratinjau, getPdfSiap, siapkanPdfDokumen, ukuranHalaman };
