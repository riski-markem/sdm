const STATUS_INV = ['Draft', 'Final'];
const STATUS_PEMBAYARAN_INV = ['Belum Lunas', 'Lunas'];
const invoiceSedangDiterbitkan = new Set();

function formatNomorInvoice(urut, tanggalIso) {
  const t = parseTanggalIso(tanggalIso);
  return formatNomorUrut(urut, 3) + '/INV-CV/' + bulanRomawi(t.getMonth() + 1) + '/' + t.getFullYear();
}

function tanggalInvoiceValid(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && dateKeIso(parseTanggalIso(iso)) === iso;
}

function daftarInvoiceLokal() {
  return dataApp.invoices || [];
}

function invoiceUntukSuratJalan(id, kecualiId) {
  return daftarInvoiceLokal().find(function (inv) {
    return inv.suratJalanId === id && inv.id !== kecualiId;
  }) || null;
}

function getSuratJalanSiapInvoice() {
  return dataApp.deliveryOrders.filter(function (sj) {
    return sj.status === 'Final' && sj.noSj && !invoiceUntukSuratJalan(sj.id);
  });
}

function buatDraftInvoiceDariSuratJalan(id) {
  const sj = cariRecord('deliveryOrders', id);
  if (!sj || sj.status !== 'Final' || !sj.noSj) return { ok: false, pesan: 'Surat Jalan Final tidak ditemukan' };
  if (invoiceUntukSuratJalan(id)) return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
  const q = sj.refSph ? dataApp.quotations.find(function (r) { return r.noSph === sj.refSph && r.status === 'Disetujui'; }) : null;
  const items = (sj.items || []).map(function (item) {
    const harga = q ? (q.items || []).filter(function (r) { return r.itemId === item.itemId; }) : [];
    const cocok = harga.length && harga.every(function (r) { return r.harga !== '' && r.harga != null && Number.isSafeInteger(Number(r.harga)) && Number(r.harga) >= 0 && Number(r.harga) === Number(harga[0].harga); });
    return { itemId: item.itemId, kode: item.kode || '', nama: item.nama, satuan: item.satuan || '', qty: Number(item.qty), harga: cocok ? Number(harga[0].harga) : '' };
  });
  return { ok: true, pesan: '', data: {
    suratJalanId: sj.id, refSj: sj.noSj, refSph: sj.refSph || '', customerId: sj.customerId || (q && q.customerId) || '',
    klien: sj.klien, alamat: sj.alamat || '', pic: (q && q.pic) || '', tanggal: tanggalHariIni(), jatuhTempo: '',
    kenaPpn: q ? penawaranKenaPpn(q) : true, penandatangan: idPenandatanganAman(sj.penandatangan), items: items,
    bank: '', nomorRekening: '', atasNama: '', catatan: ''
  } };
}

function hitungTotalInvoice(items, kenaPpn) {
  return hitungTotalPenawaran(items, kenaPpn);
}

function siapkanRecordInvoice(data, lama) {
  if (!tanggalInvoiceValid(data.tanggal)) return { ok: false, pesan: 'Tanggal Invoice tidak valid' };
  if (!tanggalInvoiceValid(data.jatuhTempo) || data.jatuhTempo < data.tanggal) return { ok: false, pesan: 'Jatuh tempo wajib diisi dan tidak boleh sebelum tanggal Invoice' };
  const sjId = String(data.suratJalanId || '');
  const sj = sjId ? cariRecord('deliveryOrders', sjId) : null;
  if (sjId && (!sj || sj.status !== 'Final' || !sj.noSj)) return { ok: false, pesan: 'Referensi Surat Jalan harus berstatus Final' };
  if (sjId && invoiceUntukSuratJalan(sjId, lama && lama.id)) return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
  const klien = String(sj ? sj.klien : data.klien || '').trim();
  if (!klien) return { ok: false, pesan: 'Nama klien wajib diisi' };
  if (!Array.isArray(data.items) || !data.items.length) return { ok: false, pesan: 'Minimal satu barang wajib ditambahkan' };
  if (sj && data.items.length !== (sj.items || []).length) return { ok: false, pesan: 'Daftar barang harus sesuai Surat Jalan' };
  const items = [];
  for (let i = 0; i < data.items.length; i++) {
    const input = data.items[i];
    const sumber = sj ? sj.items[i] : cariRecord('masterItems', input.itemId) || (lama && (lama.items || []).find(function (r) { return r.itemId === input.itemId; }));
    const qty = Number(input.qty);
    const harga = Number(input.harga);
    const awalan = 'Baris ' + (i + 1) + ': ';
    if (!sumber) return { ok: false, pesan: awalan + 'barang tidak ditemukan' };
    if (!Number.isSafeInteger(qty) || qty <= 0) return { ok: false, pesan: awalan + 'jumlah harus bilangan bulat lebih dari 0' };
    if (sj && (input.itemId !== sumber.itemId || qty !== Number(sumber.qty))) return { ok: false, pesan: awalan + 'barang dan jumlah harus sesuai Surat Jalan' };
    if (input.harga == null || String(input.harga).trim() === '' || !Number.isSafeInteger(harga) || harga < 0 || !Number.isSafeInteger(qty * harga)) return { ok: false, pesan: awalan + 'harga satuan wajib diisi dengan rupiah yang valid' };
    const nama = sumber.seri ? sumber.nama + ' ' + sumber.seri : sumber.nama;
    items.push({ itemId: input.itemId, kode: sumber.kode || '', nama: nama, satuan: sumber.satuan || '', qty: qty, harga: harga, total: qty * harga });
  }
  const kenaPpn = data.kenaPpn === undefined ? (lama ? lama.kenaPpn !== false : true) : data.kenaPpn !== false;
  const total = hitungTotalInvoice(items, kenaPpn);
  if (!Number.isSafeInteger(total.grandTotal) || total.grandTotal <= 0) return { ok: false, pesan: 'Total Invoice harus lebih dari 0 dan dalam batas rupiah yang valid' };
  const bank = String(data.bank || '').trim();
  const nomorRekening = String(data.nomorRekening || '').trim();
  const atasNama = String(data.atasNama || '').trim();
  if ((bank || nomorRekening || atasNama) && !(bank && nomorRekening && atasNama)) return { ok: false, pesan: 'Nama bank, nomor rekening dan atas nama harus diisi lengkap' };
  return { ok: true, pesan: '', data: {
    id: lama ? lama.id : buatId('invoices'), noInvoice: '', suratJalanId: sjId, refSj: sj ? sj.noSj : '', refSph: sj ? sj.refSph || '' : '',
    customerId: sj ? sj.customerId || data.customerId || '' : data.customerId || '', klien: klien,
    alamat: String(sj ? sj.alamat || '' : data.alamat || '').trim(), pic: String(data.pic || '').trim(),
    tanggal: data.tanggal, jatuhTempo: data.jatuhTempo, items: items, kenaPpn: kenaPpn,
    subtotal: total.subtotal, ppn11: total.ppn11, grandTotal: total.grandTotal,
    penandatangan: idPenandatanganAman(data.penandatangan || (lama && lama.penandatangan)),
    bank: bank, nomorRekening: nomorRekening, atasNama: atasNama, catatan: String(data.catatan || '').trim(),
    status: 'Draft', statusPembayaran: 'Belum Lunas', tanggalBayar: ''
  } };
}

async function transaksiInvoice(ubah) {
  const ref = refData('invoices');
  let pesan = '';
  let record = null;
  await ref.once('value');
  const hasil = await ref.transaction(function (current) {
    const daftar = Object.assign({}, current || {});
    const perubahan = ubah(daftar);
    pesan = perubahan.pesan;
    record = perubahan.data || null;
    if (!perubahan.ok) return undefined;
    return daftar;
  }, undefined, false);
  if (!hasil.committed) return { ok: false, pesan: pesan || 'Perubahan Invoice gagal' };
  dataApp.invoices = objekKeArray(hasil.snapshot.val());
  return { ok: true, pesan: pesan, data: record };
}

async function simpanInvoice(data) {
  const lama = data.id ? cariRecord('invoices', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Invoice tidak ditemukan' };
  if (lama && lama.status !== 'Draft') return { ok: false, pesan: 'Invoice Final tidak dapat diubah' };
  const siap = siapkanRecordInvoice(data, lama);
  if (!siap.ok) return siap;
  const inv = siap.data;
  try {
    return await transaksiInvoice(function (daftar) {
      if (lama && (!daftar[inv.id] || daftar[inv.id].status !== 'Draft')) return { ok: false, pesan: 'Invoice bukan Draft lagi' };
      if (inv.suratJalanId && Object.values(daftar).some(function (r) { return r.id !== inv.id && r.suratJalanId === inv.suratJalanId; })) return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
      daftar[inv.id] = inv;
      return { ok: true, pesan: 'Draft Invoice tersimpan', data: inv };
    });
  } catch (err) { return { ok: false, pesan: 'Gagal menyimpan Invoice: ' + err.message }; }
}

async function hapusInvoice(id) {
  try {
    return await transaksiInvoice(function (daftar) {
      if (!daftar[id] || daftar[id].status !== 'Draft') return { ok: false, pesan: 'Hanya Invoice Draft yang dapat dihapus' };
      delete daftar[id];
      return { ok: true, pesan: 'Draft Invoice dihapus' };
    });
  } catch (err) { return { ok: false, pesan: 'Gagal menghapus Invoice: ' + err.message }; }
}

function sidikInvoice(nilai) {
  if (Array.isArray(nilai)) return '[' + nilai.map(sidikInvoice).join(',') + ']';
  if (nilai && typeof nilai === 'object') return '{' + Object.keys(nilai).sort().map(function (kunci) { return JSON.stringify(kunci) + ':' + sidikInvoice(nilai[kunci]); }).join(',') + '}';
  return JSON.stringify(nilai);
}

async function terbitkanInvoice(id) {
  if (invoiceSedangDiterbitkan.has(id)) return { ok: false, pesan: 'Invoice sedang diproses' };
  invoiceSedangDiterbitkan.add(id);
  try {
    const snap = await refData('invoices/' + id).once('value');
    const inv = snap.val();
    if (!inv || inv.status !== 'Draft') return { ok: false, pesan: 'Hanya Invoice Draft yang dapat diterbitkan' };
    const siap = siapkanRecordInvoice(inv, inv);
    if (!siap.ok) return siap;
    const tahun = parseTanggalIso(inv.tanggal).getFullYear();
    const urut = await ambilNomorUrut('inv', tahun);
    const final = Object.assign({}, inv, { noInvoice: formatNomorInvoice(urut, inv.tanggal), status: 'Final', diterbitkanPada: new Date().toISOString() });
    return await transaksiInvoice(function (daftar) {
      if (!daftar[id] || daftar[id].status !== 'Draft') return { ok: false, pesan: 'Invoice sudah diterbitkan atau dihapus' };
      if (sidikInvoice(daftar[id]) !== sidikInvoice(inv)) return { ok: false, pesan: 'Draft berubah. Muat ulang sebelum menerbitkan' };
      if (final.suratJalanId && Object.values(daftar).some(function (r) { return r.id !== id && r.suratJalanId === final.suratJalanId; })) return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
      daftar[id] = final;
      return { ok: true, pesan: 'Invoice diterbitkan', data: final };
    });
  } catch (err) { return { ok: false, pesan: 'Gagal menerbitkan Invoice: ' + err.message }; }
  finally { invoiceSedangDiterbitkan.delete(id); }
}

async function tandaiInvoiceLunas(id, tanggalBayar) {
  const tanggal = tanggalBayar || tanggalHariIni();
  if (!tanggalInvoiceValid(tanggal) || tanggal > tanggalHariIni()) return { ok: false, pesan: 'Tanggal pembayaran tidak valid' };
  try {
    return await transaksiInvoice(function (daftar) {
      const inv = daftar[id];
      if (!inv || inv.status !== 'Final') return { ok: false, pesan: 'Invoice Final tidak ditemukan' };
      if (inv.statusPembayaran === 'Lunas') return { ok: false, pesan: 'Invoice sudah lunas' };
      if (tanggal < inv.tanggal) return { ok: false, pesan: 'Tanggal pembayaran tidak boleh sebelum tanggal Invoice' };
      daftar[id] = Object.assign({}, inv, { statusPembayaran: 'Lunas', tanggalBayar: tanggal });
      return { ok: true, pesan: 'Invoice ditandai lunas', data: daftar[id] };
    });
  } catch (err) { return { ok: false, pesan: 'Gagal memperbarui pembayaran: ' + err.message }; }
}

function isInvoiceJatuhTempo(inv, hariIni) {
  return inv.status === 'Final' && inv.statusPembayaran !== 'Lunas' && !!inv.jatuhTempo && inv.jatuhTempo < (hariIni || tanggalHariIni());
}

function getDaftarInvoice(filter) {
  const f = filter || {};
  const kata = String(f.cari || '').toLowerCase();
  return daftarInvoiceLokal().filter(function (inv) {
    if (f.status && inv.status !== f.status) return false;
    if (f.pembayaran && (inv.status !== 'Final' || inv.statusPembayaran !== f.pembayaran)) return false;
    if (f.jatuhTempo && !isInvoiceJatuhTempo(inv)) return false;
    return [inv.noInvoice, inv.klien, inv.refSj, inv.refSph].join(' ').toLowerCase().includes(kata);
  }).sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal) || b.id.localeCompare(a.id); });
}

function renderLembarInvoice(inv) {
  const p = PROFIL_PERUSAHAAN;
  const penanda = idPenandatanganAman(inv.penandatangan);
  const baris = inv.items.map(function (item, i) {
    return '<tr><td class="kolom-no">' + (i + 1) + '</td><td>' + escapeHtml(item.nama) + '</td><td class="kolom-angka">' + escapeHtml(item.qty) + '</td><td>' + escapeHtml(item.satuan) + '</td><td class="kolom-uang">' + formatRupiah(item.harga) + '</td><td class="kolom-uang">' + formatRupiah(item.total) + '</td></tr>';
  }).join('');
  const meta = function (label, nilai) { return '<tr><td>' + escapeHtml(label) + '</td><td>:</td><td>' + escapeHtml(nilai) + '</td></tr>'; };
  const total = inv.kenaPpn !== false ? '<tr><td colspan="5" class="label-total">Subtotal</td><td class="kolom-uang">' + formatRupiah(inv.subtotal) + '</td></tr><tr><td colspan="5" class="label-total">PPN ' + Math.round(PPN_RATE * 100) + '%</td><td class="kolom-uang">' + formatRupiah(inv.ppn11) + '</td></tr>' : '';
  const rekening = inv.bank && inv.nomorRekening && inv.atasNama ? '<div class="keterangan"><strong>Informasi pembayaran</strong><div>Bank: ' + escapeHtml(inv.bank) + '</div><div>No. rekening: ' + escapeHtml(inv.nomorRekening) + '</div><div>Atas nama: ' + escapeHtml(inv.atasNama) + '</div></div>' : '';
  return '<div class="lembar-cetak lembar-inv lembar-sph"><div class="kop-surat"><img class="kop-logo" src="' + escapeHtml(p.logo) + '" alt=""><div class="kop-teks"><div>' + escapeHtml(p.alamat) + '</div><div>Telp. ' + escapeHtml(p.telepon) + ' | ' + escapeHtml(p.email) + '</div></div></div>' +
    '<h1 class="judul-dokumen">INVOICE</h1><table class="meta-dokumen"><tbody>' + meta('Nomor', inv.noInvoice || 'DRAFT') + meta('Tanggal', formatTanggalIndonesia(inv.tanggal)) + meta('Jatuh tempo', formatTanggalIndonesia(inv.jatuhTempo)) + (inv.refSj ? meta('Ref. Surat Jalan', inv.refSj) : '') + (inv.refSph ? meta('Ref. Penawaran', inv.refSph) : '') + '</tbody></table>' +
    '<div class="tujuan-dokumen"><div>Ditagihkan kepada</div><div class="tujuan-nama">' + escapeHtml(inv.klien) + '</div>' + (inv.pic ? '<div>Up. ' + escapeHtml(inv.pic) + '</div>' : '') + '<div>' + escapeHtml(inv.alamat).replace(/\n/g, '<br>') + '</div></div>' +
    '<table class="tabel-cetak"><thead><tr><th class="kolom-no">No</th><th>Deskripsi Barang</th><th>Qty</th><th>Satuan</th><th>Harga Satuan</th><th>Jumlah</th></tr></thead><tbody>' + baris + '</tbody><tfoot>' + total + '<tr class="baris-grand"><td colspan="5" class="label-total">Total Tagihan</td><td class="kolom-uang">' + formatRupiah(inv.grandTotal) + '</td></tr></tfoot></table>' +
    rekening + (inv.catatan ? '<p class="keterangan">' + escapeHtml(inv.catatan).replace(/\n/g, '<br>') + '</p>' : '') + '<div class="blok-ttd"><div class="ttd-kolom"><div>Hormat kami,</div><div class="ttd-ruang">' + htmlGambarTtd(penanda) + '</div><div class="ttd-nama">' + escapeHtml(namaPenandatangan(penanda)) + '</div><div>' + escapeHtml(p.nama) + '</div></div></div></div>';
}

function cetakInvoice(id) {
  const inv = cariRecord('invoices', id);
  if (!inv) return { ok: false, pesan: 'Invoice tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarInvoice(inv)));
  return { ok: true, pesan: '' };
}
