const PENANDATANGAN = [
  { id: 'yudi', nama: 'Yudi', ttd: 'assets/ttd-yudi.png' },
  { id: 'andi', nama: 'Andi', ttd: 'assets/ttd-andi.png' }
];

const PENANDATANGAN_DEFAULT = 'yudi';
const UKURAN_HALAMAN = {
  a4: { lebarMm: 210, tinggiMm: 297, lebarPx: 794, tinggiPx: 1123, paddingPx: '57px 57px 68px' },
  sj: { lebarMm: 218, tinggiMm: 137, lebarPx: 824, tinggiPx: 518, paddingPx: '23px 30px' }
};
const LEBAR_HALAMAN_PX = UKURAN_HALAMAN.a4.lebarPx;
const TINGGI_HALAMAN_PX = UKURAN_HALAMAN.a4.tinggiPx;
const BATAS_TUNGGU_GAMBAR_MS = 4000;
const PANJANG_MAKS_NAMA_FILE = 120;

const JENIS_BAGIKAN = {
  sph: {
    koleksi: 'quotations',
    judul: 'Surat Penawaran Harga',
    nomor: function (d) { return d.noSph; },
    layak: function (d) { return !!d.noSph; },
    render: function (d) { return renderLembarPenawaran(d); }
  },
  sj: {
    koleksi: 'deliveryOrders',
    judul: 'Surat Jalan',
    nomor: function (d) { return d.noSj; },
    layak: function (d) { return d.status === 'Final' && !!d.noSj; },
    render: function (d) { return renderLembarSuratJalan(d); }
  },
  lks: {
    koleksi: 'serviceReports',
    judul: 'Laporan Kunjungan Servis',
    nomor: function (d) { return d.noLaporan; },
    layak: function (d) { return d.status === 'Final' && !!d.noLaporan; },
    render: function (d) { return renderLembarLaporanServis(d); }
  },
  inv: {
    koleksi: 'invoices',
    judul: 'Invoice',
    nomor: function (d) { return d.noInvoice; },
    layak: function (d) { return d.status === 'Final' && !!d.noInvoice; },
    render: function (d) { return renderLembarInvoice(d); }
  }
};

const cachePdf = { kunci: null, janji: null, file: null };
let cssCetakJanji = null;

function cariPenandatangan(id) {
  return PENANDATANGAN.find(function (p) { return p.id === id; }) || null;
}

function idPenandatanganAman(id, izinKosong) {
  if (cariPenandatangan(id)) return id;
  if (izinKosong && !id) return '';
  return PENANDATANGAN_DEFAULT;
}

function htmlOpsiPenandatangan(terpilih, labelKosong) {
  const awal = labelKosong
    ? '<option value=""' + (!terpilih ? ' selected' : '') + '>' + escapeHtml(labelKosong) + '</option>'
    : '';
  return awal + PENANDATANGAN.map(function (p) {
    return '<option value="' + p.id + '"' + (p.id === terpilih ? ' selected' : '') + '>' +
      escapeHtml(p.nama) + '</option>';
  }).join('');
}

function htmlGambarTtd(id) {
  const p = cariPenandatangan(id);
  if (!p) return '';
  return '<img class="ttd-gambar" src="' + escapeHtml(p.ttd) + '" alt="" onerror="this.style.display=\'none\'">';
}

function namaPenandatangan(id) {
  const p = cariPenandatangan(id);
  return p ? p.nama : '';
}

function bersihkanNamaFile(teks) {
  return String(teks || '')
    .replace(/["<>]/g, '')
    .replace(/[\\/:*?|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/-{2,}/g, '-')
    .slice(0, PANJANG_MAKS_NAMA_FILE)
    .replace(/^[\s-]+|[\s-]+$/g, '');
}

function normalisasiTelepon(teks) {
  let angka = String(teks || '').replace(/\D/g, '');
  if (!angka) return '';
  if (angka.indexOf('0') === 0) angka = '62' + angka.slice(1);
  else if (angka.indexOf('8') === 0) angka = '62' + angka;
  return angka;
}

function cariTeleponDokumen(dokumen, jenis) {
  const customers = dataApp.customers || [];
  if (jenis === 'inv') {
    const cocok = customers.filter(function (c) { return cocokInvoiceCustomer(c, dokumen); });
    return cocok.length === 1 ? normalisasiTelepon(cocok[0].telepon) : '';
  }
  const customer = customers.find(function (c) { return cocokKlien(c, dokumen); });
  return customer ? normalisasiTelepon(customer.telepon) : '';
}

function getDokumenBagikan(jenis, id, opsi) {
  const def = JENIS_BAGIKAN[jenis];
  if (!def) return { ok: false, pesan: 'Jenis dokumen tidak dikenal' };
  const record = cariRecord(def.koleksi, id);
  if (!record) return { ok: false, pesan: def.judul + ' tidak ditemukan' };
  const draf = !!(opsi && opsi.draf) && jenis === 'sj' && record.status === 'Draft';
  if (!draf && !def.layak(record)) return { ok: false, pesan: def.judul + ' belum diterbitkan' };

  const nomor = draf ? 'DRAFT' : def.nomor(record);
  const klien = record.klien || '';
  const penanda = namaPenandatangan(jenis === 'inv' ? idPenandatanganAman(record.penandatangan) : record.penandatangan);
  const penutup = (penanda ? penanda + '\n' : '') + PROFIL_PERUSAHAAN.nama;
  const pembuka = 'Yth. ' + (klien || 'Bapak/Ibu') + ',\n\n';
  const inti = 'Terlampir ' + def.judul + ' Nomor ' + nomor + ' dari ' + PROFIL_PERUSAHAAN.nama + '.';

  return {
    ok: true,
    pesan: '',
    data: {
      jenis: jenis,
      id: id,
      judul: def.judul,
      nomor: nomor,
      klien: klien,
      namaFile: bersihkanNamaFile(nomor + (klien ? ' - ' + klien : '')) + '.pdf',
      html: def.render(record),
      telepon: cariTeleponDokumen(record, jenis),
      subjek: def.judul + ' ' + nomor + ' - ' + PROFIL_PERUSAHAAN.nama,
      teksWa: pembuka + inti + '\n\nTerima kasih.\n' + penutup,
      teksEmail: pembuka + inti + '\n\nAtas perhatian dan kerja samanya kami ucapkan terima kasih.\n\nHormat kami,\n' + penutup
    }
  };
}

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
    ? 'body{background:#d9dde3;padding:16px 0}#area-cetak{margin:0 auto;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.18)}'
    : 'body{background:#fff}';
  return '<!doctype html><html><head><meta charset="utf-8">' +
    '<style>' + css +
    'html,body{margin:0}' +
    '#area-cetak{display:block;box-sizing:border-box;width:' + ukuran.lebarPx + 'px;min-height:' + ukuran.tinggiPx +
    'px;padding:' + ukuran.paddingPx + '}' + latar + '</style></head>' +
    '<body><div id="area-cetak">' + html + '</div></body></html>';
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
  const batas = new Promise(function (selesai) { setTimeout(selesai, BATAS_TUNGGU_GAMBAR_MS); });
  return Promise.race([Promise.all(tunggu), batas]);
}

async function buatPdfDariHtml(html, ukuran) {
  if (!window.html2canvas || !window.jspdf) {
    throw new Error('Pustaka PDF belum termuat. Periksa koneksi internet lalu muat ulang aplikasi.');
  }
  const css = await muatCssCetak();
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;border:0;width:' + ukuran.lebarPx + 'px;height:' + ukuran.tinggiPx + 'px';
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
      windowWidth: ukuran.lebarPx
    });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: [ukuran.lebarMm, ukuran.tinggiMm], orientation: ukuran.lebarMm > ukuran.tinggiMm ? 'landscape' : 'portrait' });
    const lebarMm = ukuran.lebarMm;
    const tinggiMm = ukuran.tinggiMm;
    const tinggiGambar = kanvas.height * lebarMm / kanvas.width;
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

function unduhFile(file) {
  const url = URL.createObjectURL(file);
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = file.name;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
}

function bagikanDokumen(dok, saluran) {
  const file = getPdfSiap(dok);
  if (!file) return Promise.resolve({ ok: false, pesan: 'PDF masih disiapkan, tunggu sebentar lalu coba lagi' });

  const email = saluran === 'email';
  const data = { files: [file], title: dok.judul, text: email ? dok.teksEmail : dok.teksWa };

  if (navigator.share && navigator.canShare && navigator.canShare(data)) {
    return navigator.share(data)
      .then(function () { return { ok: true, pesan: '' }; })
      .catch(function (err) {
        if (err && err.name === 'AbortError') return { ok: true, pesan: '' };
        return { ok: false, pesan: 'Menu bagikan tidak dapat dibuka: ' + (err && err.message ? err.message : 'kesalahan tidak diketahui') };
      });
  }

  unduhFile(file);
  if (email) {
    const badan = dok.teksEmail + '\n\n(Lampirkan file ' + file.name + ' yang baru diunduh.)';
    window.location.href = 'mailto:?subject=' + encodeURIComponent(dok.subjek) + '&body=' + encodeURIComponent(badan);
    return Promise.resolve({ ok: true, pesan: 'File ' + file.name + ' diunduh. Lampirkan ke email yang terbuka.' });
  }
  window.open('https://wa.me/' + dok.telepon + '?text=' + encodeURIComponent(dok.teksWa), '_blank', 'noopener');
  return Promise.resolve({ ok: true, pesan: 'File ' + file.name + ' diunduh. Lampirkan ke chat WhatsApp yang terbuka.' });
      }
