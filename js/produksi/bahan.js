import { cariRecord } from '../data/penyimpanan.js';
import { escapeHtml } from '../dokumen/format.js';
import { namaItem, namaLengkap } from '../inti/elemen.js';
import { hitungKebutuhanBotol } from './batch.js';
import { bulatkan3, formatAngka, getResepByProduk, resepPerakitan } from './perhitungan.js';

function daftarBahanProduksi(resep, butuh) {
  return butuh.komponen.map(function (k, i) {
    const per = resep.komponen[i] ? resep.komponen[i].qty : 0;
    return { id: k.itemId, jumlah: k.qty, per: per, label: 'Komponen', pembagi: 'unit' };
  });
}

function daftarBahanBatch(baris) {
  const peta = {};
  const urut = [];
  baris.forEach(function (b) {
    const resep = getResepByProduk(b.produkJadiId);
    const k = hitungKebutuhanBotol(resep, Number(b.qtyProduksi));
    [
      [resep.bulkId, k.bulkKg, 'Bahan baku'],
      [resep.botolId, k.botol, 'Kemasan'],
      [resep.stickerId, k.sticker, 'Label / sticker'],
    ].forEach(function (x) {
      if (!x[0] || !x[1]) return;
      if (!peta[x[0]]) {
        peta[x[0]] = { id: x[0], jumlah: 0, label: x[2] };
        urut.push(peta[x[0]]);
      }
      peta[x[0]].jumlah = bulatkan3(peta[x[0]].jumlah + x[1]);
    });
  });
  return urut;
}

function htmlKapasitasProduksi(resep, kapasitas) {
  const angka = Number.isFinite(kapasitas) ? formatAngka(kapasitas) : '-';
  if (resepPerakitan(resep)) {
    return 'Bisa dirakit sampai ' + angka + ' unit dari stok saat ini.';
  }
  return (
    'Stok cukup untuk maksimal ' +
    angka +
    ' botol (' +
    formatAngka(resep.takaranKg) +
    ' Kg bahan baku per botol).'
  );
}

function bahanCukup(b, validasi) {
  const master = cariRecord('masterItems', b.id);
  const tersedia = master ? Number(master.stok || 0) : 0;
  const kurangGabungan =
    !!validasi &&
    validasi.kekurangan.some(function (k) {
      return k.id === b.id;
    });
  return !!master && tersedia >= b.jumlah && !kurangGabungan;
}

function htmlBahanProduksi(b, validasi) {
  const master = cariRecord('masterItems', b.id);
  const tersedia = master ? Number(master.stok || 0) : 0;
  const cukup = bahanCukup(b, validasi);
  const satuan = master ? ' ' + escapeHtml(master.satuan) : '';
  const persen = b.jumlah > 0 ? Math.max(0, Math.min(100, (tersedia / b.jumlah) * 100)) : 100;
  const perUnit =
    b.per === undefined
      ? ''
      : '<small>' + formatAngka(b.per) + satuan + ' / ' + escapeHtml(b.pembagi) + '</small>';
  return (
    '<div class="prod-material"><div class="prod-material-top"><div><span>' +
    escapeHtml(b.label) +
    '</span><strong>' +
    escapeHtml(master ? namaLengkap(master) : b.id || 'Bahan tidak tersedia') +
    '</strong>' +
    perUnit +
    '</div><span class="inv-badge ' +
    (cukup ? 'inv-aman' : 'inv-habis') +
    '"><span></span>' +
    (cukup ? 'Cukup' : 'Kurang') +
    '</span></div><div class="prod-material-numbers"><div><span>Dibutuhkan</span><strong>' +
    formatAngka(b.jumlah) +
    satuan +
    '</strong></div><div><span>Tersedia</span><strong>' +
    formatAngka(tersedia) +
    satuan +
    ('</strong></div></div><div class="prod-progress" role="progressbar" aria-labe' +
      'l="Kecukupan bahan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="') +
    Math.round(persen) +
    '"><span class="' +
    (cukup ? '' : 'prod-short') +
    '" style="width:' +
    persen +
    '%"></span></div></div>'
  );
}

function htmlRincianBahan(bahan, validasi) {
  const kurang = bahan.filter(function (b) {
    return !bahanCukup(b, validasi);
  });
  const cukup = bahan.filter(function (b) {
    return bahanCukup(b, validasi);
  });
  let html = kurang
    .map(function (b) {
      return htmlBahanProduksi(b, validasi);
    })
    .join('');
  if (cukup.length) {
    html +=
      '<details class="prod-rincian"><summary>' +
      (kurang.length ? 'Bahan yang cukup' : 'Lihat rincian bahan') +
      '</summary>' +
      cukup
        .map(function (b) {
          return htmlBahanProduksi(b, validasi);
        })
        .join('') +
      '</details>';
  }
  return html;
}

function htmlHasilProduksi(resep, produk, qty, validasi, butuh) {
  if (!validasi.valid) {
    return (
      '<div class="prod-result prod-blocked"><strong>Bahan belum mencukupi</strong><p>' +
      escapeHtml(validasi.pesan) +
      '</p></div>'
    );
  }
  const stokSesudah = formatAngka(Number(produk ? produk.stok || 0 : 0) + butuh.hasil);
  return (
    '<div class="prod-result prod-ready"><strong>Semua bahan cukup</strong><p>' +
    'Hasil perakitan ' +
    formatAngka(butuh.hasil) +
    ' unit. Estimasi stok barang jadi: ' +
    stokSesudah +
    ' unit setelah produksi.</p></div>'
  );
}

function htmlHasilBatch(baris, validasi, bahan) {
  if (!validasi.valid) {
    return (
      '<div class="prod-result prod-blocked"><strong>Bahan belum mencukupi</strong><p>' +
      escapeHtml(validasi.pesan) +
      '</p></div>'
    );
  }
  const ringkas = baris
    .map(function (b) {
      return formatAngka(b.qtyProduksi) + ' ' + namaItem(b.produkJadiId);
    })
    .join(', ');
  const bulk = bahan.filter(function (b) {
    return b.label === 'Bahan baku';
  })[0];
  const kg = bulk ? ' Bahan baku terpakai ' + formatAngka(bulk.jumlah) + ' Kg.' : '';
  return (
    '<div class="prod-result prod-ready"><strong>Semua bahan cukup</strong><p>Hasil: ' +
    escapeHtml(ringkas) +
    '.' +
    kg +
    ' Sisa cairan yang kurang dari satu botol tidak dicatat.</p></div>'
  );
}

export {
  daftarBahanBatch,
  daftarBahanProduksi,
  htmlHasilBatch,
  htmlHasilProduksi,
  htmlKapasitasProduksi,
  htmlRincianBahan,
};
