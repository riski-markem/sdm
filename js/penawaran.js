const PROFIL_PERUSAHAAN = {
  nama: 'CV. Sinergi Dua Mandiri',
  alamat: 'Jl. Kedoya Raya, SMU 57, RT 003 / RW 02, No. 20A, Kel. Kedoya Selatan, Kec. Kebon Jeruk, Jakarta Barat 11520',
  telepon: '0851-2383-2006',
  email: 'sinergiduamandiri@gmail.com',
  direktur: 'Nama Direktur',
  sales: 'Yudi',
  logo: 'assets/logo-cv.png'
};

const STATUS_SPH = ['Draft', 'Terkirim', 'Disetujui', 'Ditolak'];
const AREA_CETAK_ID = 'area-cetak';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const BULAN_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function escapeHtml(nilai) {
  return String(nilai === null || nilai === undefined ? '' : nilai)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRupiah(angka) {
  const nilai = Math.round((Number(angka) || 0) * 100) / 100;
  return 'Rp ' + nilai.toLocaleString('id-ID', { minimumFractionDigits: Number.isInteger(nilai) ? 0 : 2, maximumFractionDigits: 2 });
}

function parseTanggalIso(iso) {
  const bagian = String(iso).split('-').map(Number);
  return new Date(bagian[0], bagian[1] - 1, bagian[2]);
}

function dateKeIso(tanggal) {
  const bulan = String(tanggal.getMonth() + 1).padStart(2, '0');
  const hari = String(tanggal.getDate()).padStart(2, '0');
  return tanggal.getFullYear() + '-' + bulan + '-' + hari;
}

function formatTanggalIndonesia(iso) {
  if (!iso) return '';
  const t = parseTanggalIso(iso);
  return t.getDate() + ' ' + NAMA_BULAN[t.getMonth()] + ' ' + t.getFullYear();
}

function hitungTanggalBerlaku(tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  tanggal.setDate(tanggal.getDate() + MASA_BERLAKU_HARI);
  return dateKeIso(tanggal);
}

function bulanRomawi(nomorBulan) {
  return BULAN_ROMAWI[nomorBulan - 1];
}

function formatNomorSph(urut, tanggalIso) {
  const tanggal = parseTanggalIso(tanggalIso);
  return formatNomorUrut(urut, 3) + '/SPH-CV/' + bulanRomawi(tanggal.getMonth() + 1) + '/' + tanggal.getFullYear();
}

const TAMPIL_PPN = ['ringkas', 'dpp'];
const FAKTOR_DPP_NILAI_LAIN = 11 / 12;
const TARIF_PPN_FAKTUR = 0.12;

function penawaranKenaPpn(q) {
  return !q || q.kenaPpn !== false;
}

function penawaranTampilPpn(q) {
  return q && q.tampilPpn === 'dpp' ? 'dpp' : 'ringkas';
}

function hitungPpnDppNilaiLain(subtotal) {
  const dpp = Math.round(Number(subtotal) * FAKTOR_DPP_NILAI_LAIN);
  return { dpp: dpp, ppn: Math.round(dpp * TARIF_PPN_FAKTUR) };
}

function htmlBarisPpnLembar(dok, kolomLabel) {
  if (dok.kenaPpn === false) return '';
  const baris = function (label, nilai) {
    return '<tr><td colspan="' + kolomLabel + '" class="label-total">' + label + '</td><td class="kolom-uang">' + formatRupiah(nilai) + '</td></tr>';
  };
  if (penawaranTampilPpn(dok) === 'dpp') {
    return baris('Subtotal', dok.subtotal) +
      baris('DPP Nilai Lain (11/12 \u00d7 Subtotal)', hitungPpnDppNilaiLain(dok.subtotal).dpp) +
      baris('PPN 12% \u00d7 DPP Nilai Lain', dok.ppn11);
  }
  return baris('Subtotal', dok.subtotal) + baris('PPN ' + Math.round(PPN_RATE * 100) + '%', dok.ppn11);
}

function hitungTotalPenawaran(items, kenaPpn) {
  const subtotal = items.reduce(function (total, item) {
    return total + Math.round(Number(item.qty) * Number(item.harga));
  }, 0);
  const ppn11 = kenaPpn === false ? 0 : hitungPpnDppNilaiLain(subtotal).ppn;
  return { subtotal: subtotal, ppn11: ppn11, grandTotal: subtotal + ppn11 };
}

function buatItemPenawaran(itemId, qty, harga) {
  const master = cariRecord('masterItems', itemId);
  if (!master) return null;
  const hargaSatuan = harga === undefined || harga === null || harga === '' ? master.hargaDefault : harga;
  const jumlah = Number(qty);
  const satuan = Number(hargaSatuan);
  return {
    itemId: master.id,
    kode: master.kode,
    nama: master.seri ? master.nama + ' ' + master.seri : master.nama,
    satuan: master.satuan,
    qty: jumlah,
    harga: satuan,
    total: Math.round(jumlah * satuan)
  };
}

function validasiPenawaran(data) {
  if (!data.klien || !String(data.klien).trim()) return 'Nama klien wajib diisi';
  if (!data.tanggal) return 'Tanggal terbit wajib diisi';
  if (!Array.isArray(data.items) || !data.items.length) return 'Minimal satu barang harus ditambahkan';
  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    const baris = 'Baris ' + (i + 1) + ': ';
    if (!cariRecord('masterItems', item.itemId)) return baris + 'barang tidak ditemukan di master';
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0) return baris + 'jumlah harus bilangan bulat lebih dari 0';
    if (!isFinite(Number(item.harga)) || Number(item.harga) < 0) return baris + 'harga satuan tidak valid';
  }
  return '';
}

function isPenawaranKedaluwarsa(q) {
  if (q.status !== 'Draft' && q.status !== 'Terkirim') return false;
  return q.berlakuSampai < tanggalHariIni();
}

function getSuratJalanTerkait(noSph) {
  return dataApp.deliveryOrders.filter(function (sj) { return sj.refSph === noSph; });
}

async function simpanPenawaran(data) {
  const pesan = validasiPenawaran(data);
  if (pesan) return { ok: false, pesan: pesan };

  const lama = data.id ? cariRecord('quotations', data.id) : null;
  if (lama && lama.status === 'Disetujui') {
    return { ok: false, pesan: 'Penawaran yang sudah disetujui tidak dapat diubah' };
  }

  const items = data.items.map(function (item) {
    return buatItemPenawaran(item.itemId, item.qty, item.harga);
  });
  const kenaPpn = data.kenaPpn === undefined || data.kenaPpn === null
    ? penawaranKenaPpn(lama)
    : data.kenaPpn !== false;
  const tampilPpn = TAMPIL_PPN.includes(data.tampilPpn) ? data.tampilPpn : penawaranTampilPpn(lama);
  const total = hitungTotalPenawaran(items, kenaPpn);
  const penandatangan = idPenandatanganAman(data.penandatangan || (lama && lama.penandatangan));

  let noSph = lama ? lama.noSph : null;
  if (!noSph) {
    const tahun = parseTanggalIso(data.tanggal).getFullYear();
    const urut = await ambilNomorUrut('sph', tahun);
    noSph = formatNomorSph(urut, data.tanggal);
  }

  const record = {
    id: lama ? lama.id : undefined,
    noSph: noSph,
    tanggal: data.tanggal,
    berlakuSampai: hitungTanggalBerlaku(data.tanggal),
    klien: String(data.klien).trim(),
    pic: (data.pic || '').trim(),
    alamat: (data.alamat || '').trim(),
    items: items,
    kenaPpn: kenaPpn,
    tampilPpn: tampilPpn,
    penandatangan: penandatangan,
    subtotal: total.subtotal,
    ppn11: total.ppn11,
    grandTotal: total.grandTotal,
    status: lama ? lama.status : 'Draft'
  };

  try {
    const tersimpan = await simpanRecord('quotations', record);
    return { ok: true, pesan: 'Penawaran tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan penawaran: ' + err.message };
  }
}

async function ubahStatusPenawaran(id, statusBaru) {
  const q = cariRecord('quotations', id);
  if (!q) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  if (STATUS_SPH.indexOf(statusBaru) < 0) return { ok: false, pesan: 'Status tidak valid' };
  if (q.status === 'Disetujui' && statusBaru !== 'Disetujui' && getSuratJalanTerkait(q.noSph).length) {
    return { ok: false, pesan: 'Penawaran sudah dipakai di Surat Jalan, status tidak dapat diubah' };
  }
  try {
    await simpanRecord('quotations', Object.assign({}, q, { status: statusBaru }));
    return { ok: true, pesan: 'Status diperbarui' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal memperbarui status: ' + err.message };
  }
}

async function hapusPenawaran(id) {
  const q = cariRecord('quotations', id);
  if (!q) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  if (q.status !== 'Draft') return { ok: false, pesan: 'Hanya penawaran berstatus Draft yang dapat dihapus' };
  if (getSuratJalanTerkait(q.noSph).length) {
    return { ok: false, pesan: 'Penawaran sudah dipakai di Surat Jalan' };
  }
  try {
    await hapusRecord('quotations', id);
    return { ok: true, pesan: 'Penawaran dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus penawaran: ' + err.message };
  }
}

function getDaftarPenawaran(filter) {
  const opsi = filter || {};
  const kata = (opsi.cari || '').toLowerCase();
  return dataApp.quotations
    .filter(function (q) {
      if (opsi.status && q.status !== opsi.status) return false;
      if (!kata) return true;
      return (q.noSph + ' ' + q.klien + ' ' + (q.pic || '')).toLowerCase().indexOf(kata) >= 0;
    })
    .sort(function (a, b) {
      if (a.tanggal === b.tanggal) return a.noSph < b.noSph ? 1 : -1;
      return a.tanggal < b.tanggal ? 1 : -1;
    });
}

function getPenawaranDisetujui() {
  return getDaftarPenawaran({ status: 'Disetujui' });
}

function renderLembarPenawaran(q) {
  const p = PROFIL_PERUSAHAAN;
  const baris = q.items.map(function (item, idx) {
    return '<tr>' +
      '<td class="kolom-no">' + (idx + 1) + '</td>' +
      '<td>' + escapeHtml(item.nama) + '</td>' +
      '<td class="kolom-angka">' + formatAngka(item.qty) + '</td>' +
      '<td>' + escapeHtml(item.satuan) + '</td>' +
      '<td class="kolom-uang">' + formatRupiah(item.harga) + '</td>' +
      '<td class="kolom-uang">' + formatRupiah(item.total) + '</td>' +
      '</tr>';
  }).join('');

  const barisTotal = penawaranKenaPpn(q)
    ? htmlBarisPpnLembar(q, 5) +
      '<tr class="baris-grand"><td colspan="5" class="label-total">Grand Total</td><td class="kolom-uang">' + formatRupiah(q.grandTotal) + '</td></tr>'
    : '<tr class="baris-grand"><td colspan="5" class="label-total">Total</td><td class="kolom-uang">' + formatRupiah(q.subtotal) + '</td></tr>';

  const alamatKlien = escapeHtml(q.alamat).replace(/\n/g, '<br>');
  const idPenanda = idPenandatanganAman(q.penandatangan);
  const picKlien = q.pic ? '<div>Up. ' + escapeHtml(q.pic) + '</div>' : '';

  return '<div class="lembar-cetak lembar-sph">' +
    '<div class="kop-surat">' +
      '<img class="kop-logo" src="' + escapeHtml(p.logo) + '" alt="" onerror="this.style.display=\'none\'">' +
      '<div class="kop-teks">' +
        '<div>' + escapeHtml(p.alamat) + '</div>' +
        '<div>Telp. ' + escapeHtml(p.telepon) + ' | ' + escapeHtml(p.email) + '</div>' +
      '</div>' +
    '</div>' +
    '<h1 class="judul-dokumen">SURAT PENAWARAN HARGA</h1>' +
    '<table class="meta-dokumen"><tbody>' +
      '<tr><td>Nomor</td><td>:</td><td>' + escapeHtml(q.noSph) + '</td></tr>' +
      '<tr><td>Tanggal</td><td>:</td><td>' + formatTanggalIndonesia(q.tanggal) + '</td></tr>' +
      '<tr><td>Berlaku s/d</td><td>:</td><td>' + formatTanggalIndonesia(q.berlakuSampai) + '</td></tr>' +
    '</tbody></table>' +
    '<div class="tujuan-dokumen">' +
      '<div>Kepada Yth.</div>' +
      '<div class="tujuan-nama">' + escapeHtml(q.klien) + '</div>' +
      picKlien +
      '<div>' + alamatKlien + '</div>' +
    '</div>' +
    '<p>Dengan hormat, bersama ini kami sampaikan penawaran harga sebagai berikut:</p>' +
    '<table class="tabel-cetak"><thead><tr>' +
      '<th class="kolom-no">No</th><th>Deskripsi Barang</th><th>Qty</th><th>Satuan</th>' +
      '<th>Harga Satuan</th><th>Jumlah</th>' +
    '</tr></thead><tbody>' + baris + '</tbody>' +
    '<tfoot>' + barisTotal + '</tfoot></table>' +
    '<p class="keterangan">Penawaran ini berlaku ' + MASA_BERLAKU_HARI + ' hari sejak tanggal terbit, yaitu sampai dengan ' +
      formatTanggalIndonesia(q.berlakuSampai) + '.</p>' +
    '<p>Demikian penawaran ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.</p>' +
    '<div class="blok-ttd">' +
      '<div class="ttd-kolom"><div>Hormat kami,</div><div class="ttd-ruang">' + htmlGambarTtd(idPenanda) + '</div>' +
        '<div class="ttd-nama">' + escapeHtml(namaPenandatangan(idPenanda)) + '</div><div>' + escapeHtml(p.nama) + '</div></div>' +
    '</div>' +
  '</div>';
}

function siapkanAreaCetak(html) {
  let area = document.getElementById(AREA_CETAK_ID);
  if (!area) {
    area = document.createElement('div');
    area.id = AREA_CETAK_ID;
    document.body.appendChild(area);
  }
  area.innerHTML = html;
  window.addEventListener('afterprint', function () {
    area.innerHTML = '';
  }, { once: true });
  return area;
}

function cetakArea(area) {
  const tunggu = Array.prototype.slice.call(area.querySelectorAll('img')).map(function (img) {
    if (img.complete) {
      return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    }
    return new Promise(function (selesai) {
      img.addEventListener('load', selesai, { once: true });
      img.addEventListener('error', selesai, { once: true });
    });
  });
  const batas = new Promise(function (selesai) { setTimeout(selesai, 4000); });
  return Promise.race([Promise.all(tunggu), batas]).then(function () {
    window.print();
  });
}

function cetakPenawaran(id) {
  const q = cariRecord('quotations', id);
  if (!q) return { ok: false, pesan: 'Penawaran tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarPenawaran(q)));
  return { ok: true, pesan: '' };
            }
