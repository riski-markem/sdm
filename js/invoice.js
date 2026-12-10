const STATUS_INV = ['Draft', 'Final'];
const STATUS_PEMBAYARAN_INV = ['Belum Lunas', 'Lunas'];
const invoiceSedangDiterbitkan = new Set();
const SKEMA_INV = ['penuh', 'dp', 'pelunasan'];
const LABEL_SKEMA_INV = { penuh: 'Tagihan penuh', dp: 'Uang muka (DP)', pelunasan: 'Pelunasan' };
const NET_PILIHAN_INV = [0, 7, 14, 30, 45, 60];

function formatNomorInvoice(urut, tanggalIso) {
  const t = parseTanggalIso(tanggalIso);
  return formatNomorUrut(urut, 3) + '/INV-CV/' + bulanRomawi(t.getMonth() + 1) + '/' + t.getFullYear();
}

function tanggalInvoiceValid(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) && dateKeIso(parseTanggalIso(iso)) === iso;
}

function tambahHariIso(iso, hari) {
  const t = parseTanggalIso(iso);
  t.setDate(t.getDate() + Number(hari));
  return dateKeIso(t);
}

function skemaInvoice(inv) {
  return inv && SKEMA_INV.includes(inv.skema) ? inv.skema : 'penuh';
}

function labelSyaratInvoice(inv) {
  const net = inv.netHari;
  if (net === null || net === undefined || net === '') return '';
  if (Number(inv.diskonPersen) > 0) return formatAngka(inv.diskonPersen) + '/' + inv.diskonHari + ', Net ' + net;
  return Number(net) === 0 ? 'Tunai' : 'NET ' + net;
}

function hitungDiskonCepat(inv, tanggalBayar) {
  const persen = Number(inv.diskonPersen);
  if (!(persen > 0)) return 0;
  if (tanggalBayar > tambahHariIso(inv.tanggal, inv.diskonHari)) return 0;
  return Math.round(Number(inv.grandTotal) * persen / 100);
}

function invoiceKlienSama(inv, klien, customerId) {
  if (inv.customerId && customerId) return inv.customerId === customerId;
  return String(inv.klien || '').trim().toLowerCase() === String(klien || '').trim().toLowerCase();
}

function getDpTersediaInvoice(kecualiId) {
  const dipakai = new Set(daftarInvoiceLokal().filter(function (r) { return r.refDpId && r.id !== kecualiId; }).map(function (r) { return r.refDpId; }));
  return daftarInvoiceLokal().filter(function (r) {
    return r.status === 'Final' && skemaInvoice(r) === 'dp' && !dipakai.has(r.id);
  }).sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal); });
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
    return { jenis: 'barang', itemId: item.itemId, kode: item.kode || '', nama: item.nama, satuan: item.satuan || '', qty: Number(item.qty), harga: cocok ? Number(harga[0].harga) : '' };
  });
  const customer = cariRecord('customers', sj.customerId || (q && q.customerId) || '');
  return { ok: true, pesan: '', data: {
    suratJalanId: sj.id, refSj: sj.noSj, refSph: sj.refSph || '', customerId: sj.customerId || (q && q.customerId) || '',
    klien: sj.klien, alamat: sj.alamat || '', pic: (q && q.pic) || '', tanggal: tanggalHariIni(), jatuhTempo: '', skema: 'penuh', netHari: 30,
    kenaPpn: q ? penawaranKenaPpn(q) : true, tampilPpn: q ? penawaranTampilPpn(q) : 'ringkas',
    npwp: customer ? customer.npwp || '' : '', nitku: customer ? customer.nitku || '' : '', penandatangan: idPenandatanganAman(sj.penandatangan), items: items,
    bank: '', nomorRekening: '', atasNama: '', catatan: ''
  } };
}

function hitungTotalInvoice(items, kenaPpn) {
  return hitungTotalPenawaran(items, kenaPpn);
}

function siapkanRecordInvoice(data, lama) {
  if (!tanggalInvoiceValid(data.tanggal)) return { ok: false, pesan: 'Tanggal Invoice tidak valid' };
  const skema = data.skema === undefined ? skemaInvoice(lama) : data.skema;
  if (!SKEMA_INV.includes(skema)) return { ok: false, pesan: 'Skema tagihan tidak dikenal' };
  const netMentah = data.netHari;
  const manual = netMentah === undefined || netMentah === null || netMentah === '' || netMentah === 'manual';
  let netHari = null;
  let jatuhTempo = data.jatuhTempo;
  if (manual) {
    if (!tanggalInvoiceValid(jatuhTempo) || jatuhTempo < data.tanggal) return { ok: false, pesan: 'Jatuh tempo wajib diisi dan tidak boleh sebelum tanggal Invoice' };
  } else {
    netHari = Number(netMentah);
    if (!NET_PILIHAN_INV.includes(netHari)) return { ok: false, pesan: 'Termin pembayaran tidak valid' };
    jatuhTempo = tambahHariIso(data.tanggal, netHari);
  }
  let diskonPersen = 0;
  let diskonHari = 0;
  const diskonMentah = data.diskonPersen === undefined || data.diskonPersen === null ? '' : String(data.diskonPersen).trim();
  if (diskonMentah !== '' && Number(diskonMentah) !== 0) {
    diskonPersen = Number(diskonMentah);
    diskonHari = Number(data.diskonHari);
    if (netHari === null || netHari <= 1) return { ok: false, pesan: 'Diskon bayar cepat hanya untuk termin NET lebih dari 1 hari' };
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(diskonMentah) || !(diskonPersen > 0 && diskonPersen <= 50)) return { ok: false, pesan: 'Persen diskon harus lebih dari 0 sampai 50 (maksimal dua desimal)' };
    if (!Number.isInteger(diskonHari) || diskonHari < 1 || diskonHari >= netHari) return { ok: false, pesan: 'Batas hari diskon harus bilangan bulat antara 1 dan NET dikurangi 1' };
  }
  const sjId = String(data.suratJalanId || '');
  const sj = sjId ? cariRecord('deliveryOrders', sjId) : null;
  if (sjId && (!sj || sj.status !== 'Final' || !sj.noSj)) return { ok: false, pesan: 'Referensi Surat Jalan harus berstatus Final' };
  if (sjId && invoiceUntukSuratJalan(sjId, lama && lama.id)) return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
  const klien = String(sj ? sj.klien : data.klien || '').trim();
  if (!klien) return { ok: false, pesan: 'Nama klien wajib diisi' };
  if (!Array.isArray(data.items) || !data.items.length) return { ok: false, pesan: 'Minimal satu baris barang atau jasa wajib ditambahkan' };
  const jumlahSj = sj ? (sj.items || []).length : 0;
  if (sj && data.items.length < jumlahSj) return { ok: false, pesan: 'Daftar barang harus sesuai Surat Jalan' };
  const daftarItem = [];
  for (let i = 0; i < data.items.length; i++) {
    const input = data.items[i];
    const jasa = input.jenis === 'jasa';
    const qty = Number(input.qty);
    const harga = Number(input.harga);
    const awalan = 'Baris ' + (i + 1) + ': ';
    if (sj && i < jumlahSj && jasa) return { ok: false, pesan: awalan + 'baris dari Surat Jalan tidak boleh diganti Jasa' };
    if (sj && i >= jumlahSj && !jasa) return { ok: false, pesan: awalan + 'baris tambahan di luar Surat Jalan harus berjenis Jasa' };
    if (!Number.isSafeInteger(qty) || qty <= 0) return { ok: false, pesan: awalan + 'jumlah harus bilangan bulat lebih dari 0' };
    if (input.harga == null || String(input.harga).trim() === '' || !Number.isSafeInteger(harga) || harga < 0 || !Number.isSafeInteger(qty * harga)) return { ok: false, pesan: awalan + 'harga satuan wajib diisi dengan rupiah yang valid' };
    if (jasa) {
      const namaJasa = String(input.nama || '').trim();
      const satuanJasa = String(input.satuan || '').trim();
      if (!namaJasa || namaJasa.length > 150) return { ok: false, pesan: awalan + 'uraian jasa wajib diisi (maksimal 150 karakter)' };
      if (!satuanJasa || satuanJasa.length > 20) return { ok: false, pesan: awalan + 'satuan jasa wajib diisi (maksimal 20 karakter)' };
      daftarItem.push({ jenis: 'jasa', itemId: '', kode: '', nama: namaJasa, satuan: satuanJasa, qty: qty, harga: harga, total: qty * harga });
      continue;
    }
    const sumber = sj ? sj.items[i] : cariRecord('masterItems', input.itemId) || (lama && (lama.items || []).find(function (r) { return r.itemId === input.itemId; }));
    if (!sumber) return { ok: false, pesan: awalan + 'barang tidak ditemukan' };
    if (sj && (input.itemId !== sumber.itemId || qty !== Number(sumber.qty))) return { ok: false, pesan: awalan + 'barang dan jumlah harus sesuai Surat Jalan' };
    const nama = sumber.seri ? sumber.nama + ' ' + sumber.seri : sumber.nama;
    daftarItem.push({ jenis: 'barang', itemId: input.itemId, kode: sumber.kode || '', nama: nama, satuan: sumber.satuan || '', qty: qty, harga: harga, total: qty * harga });
  }
  const items = daftarItem.filter(function (r) { return r.jenis !== 'jasa'; }).concat(daftarItem.filter(function (r) { return r.jenis === 'jasa'; }));
  const kenaPpn = data.kenaPpn === undefined ? (lama ? lama.kenaPpn !== false : true) : data.kenaPpn !== false;
  const tampilPpn = TAMPIL_PPN.includes(data.tampilPpn) ? data.tampilPpn : penawaranTampilPpn(lama);
  const npwp = bersihkanDigitPajak(data.npwp === undefined ? (lama ? lama.npwp : '') : data.npwp);
  const nitku = bersihkanDigitPajak(data.nitku === undefined ? (lama ? lama.nitku : '') : data.nitku);
  const pesanPajak = validasiIdentitasPajak(npwp, nitku);
  if (pesanPajak) return { ok: false, pesan: pesanPajak };
  const total = hitungTotalInvoice(items, kenaPpn);
  if (!Number.isSafeInteger(total.grandTotal) || total.grandTotal <= 0) return { ok: false, pesan: 'Total Invoice harus lebih dari 0 dan dalam batas rupiah yang valid' };
  let tagihan = total.grandTotal;
  let dpPersen = 0;
  let refPo = '';
  let refDpId = '';
  let refDpNo = '';
  let potongan = 0;
  if (skema === 'dp') {
    dpPersen = Number(data.dpPersen);
    if (!Number.isInteger(dpPersen) || dpPersen < 1 || dpPersen > 99) return { ok: false, pesan: 'Persen DP harus bilangan bulat 1 sampai 99' };
    tagihan = Math.round(total.grandTotal * dpPersen / 100);
    refPo = String(data.refPo || '').trim();
  } else if (skema === 'pelunasan') {
    const dp = cariRecord('invoices', String(data.refDpId || ''));
    if (!dp || dp.status !== 'Final' || skemaInvoice(dp) !== 'dp') return { ok: false, pesan: 'Pilih Invoice DP yang sudah terbit' };
    if (!invoiceKlienSama(dp, klien, sj ? sj.customerId : data.customerId)) return { ok: false, pesan: 'Invoice DP harus untuk customer yang sama' };
    const dipakai = daftarInvoiceLokal().find(function (r) { return r.refDpId === dp.id && r.id !== (lama && lama.id); });
    if (dipakai) return { ok: false, pesan: 'Invoice DP ini sudah dipakai pada Invoice pelunasan lain' };
    refDpId = dp.id;
    refDpNo = dp.noInvoice;
    potongan = Number(dp.grandTotal);
    tagihan = total.grandTotal - potongan;
    if (tagihan <= 0) return { ok: false, pesan: 'Total Invoice harus lebih besar dari DP yang dikurangkan' };
  }
  if (!Number.isSafeInteger(tagihan) || tagihan <= 0) return { ok: false, pesan: 'Nominal tagihan tidak valid' };
  const bank = String(data.bank || '').trim();
  const nomorRekening = String(data.nomorRekening || '').trim();
  const atasNama = String(data.atasNama || '').trim();
  if ((bank || nomorRekening || atasNama) && !(bank && nomorRekening && atasNama)) return { ok: false, pesan: 'Nama bank, nomor rekening dan atas nama harus diisi lengkap' };
  return { ok: true, pesan: '', data: {
    id: lama ? lama.id : buatId('invoices'), noInvoice: '', suratJalanId: sjId, refSj: sj ? sj.noSj : '', refSph: sj ? sj.refSph || '' : '',
    customerId: sj ? sj.customerId || data.customerId || '' : data.customerId || '', klien: klien,
    alamat: String(sj ? sj.alamat || '' : data.alamat || '').trim(), pic: String(data.pic || '').trim(),
    tanggal: data.tanggal, jatuhTempo: jatuhTempo, netHari: netHari, items: items, kenaPpn: kenaPpn, tampilPpn: tampilPpn, npwp: npwp, nitku: nitku,
    skema: skema, dpPersen: dpPersen, refPo: refPo, refDpId: refDpId, refDpNo: refDpNo, potongan: potongan,
    diskonPersen: diskonPersen, diskonHari: diskonHari, diskonDiberikan: 0,
    subtotal: total.subtotal, ppn11: total.ppn11, totalPenuh: total.grandTotal, grandTotal: tagihan,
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
      if (inv.refDpId && Object.values(daftar).some(function (r) { return r.id !== inv.id && r.refDpId === inv.refDpId; })) return { ok: false, pesan: 'Invoice DP ini sudah dipakai pada Invoice pelunasan lain' };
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
      if (final.refDpId && Object.values(daftar).some(function (r) { return r.id !== id && r.refDpId === final.refDpId; })) return { ok: false, pesan: 'Invoice DP ini sudah dipakai pada Invoice pelunasan lain' };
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
      daftar[id] = Object.assign({}, inv, { statusPembayaran: 'Lunas', tanggalBayar: tanggal, diskonDiberikan: hitungDiskonCepat(inv, tanggal) });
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

function susunTabelInvoice(inv, barisBarang, rincianPpn) {
  const skema = skemaInvoice(inv);
  const baris = function (label, nilai, kelas) {
    return '<tr' + (kelas ? ' class="' + kelas + '"' : '') + '><td colspan="5" class="label-total">' + escapeHtml(label) + '</td><td class="kolom-uang">' + nilai + '</td></tr>';
  };
  if (skema === 'dp') {
    const rujukan = inv.refPo ? 'Purchase Order (PO) No. ' + inv.refPo : inv.refSph ? 'Penawaran No. ' + inv.refSph : 'pesanan ' + inv.klien;
    const uraian = 'Pembayaran DP ' + inv.dpPersen + '% untuk ' + escapeHtml(rujukan) + '<br>Dari total pesanan ' + formatRupiah(inv.totalPenuh);
    return {
      baris: '<tr><td class="kolom-no">1</td><td>' + uraian + '</td><td class="kolom-angka">1</td><td></td><td class="kolom-uang">' + formatRupiah(inv.grandTotal) + '</td><td class="kolom-uang">' + formatRupiah(inv.grandTotal) + '</td></tr>',
      footer: baris('Total Tagihan', formatRupiah(inv.grandTotal), 'baris-grand')
    };
  }
  if (skema === 'pelunasan') {
    return {
      baris: barisBarang,
      footer: rincianPpn + baris(inv.kenaPpn !== false ? 'Grand Total' : 'Total', formatRupiah(inv.totalPenuh)) +
        baris('Dikurangi DP (Invoice No. ' + inv.refDpNo + ')', '-' + formatRupiah(inv.potongan)) +
        baris('Sisa Tagihan', formatRupiah(inv.grandTotal), 'baris-grand')
    };
  }
  return { baris: barisBarang, footer: rincianPpn + baris('Total Tagihan', formatRupiah(inv.grandTotal), 'baris-grand') };
}

function catatanDiskonInvoice(inv) {
  if (!(Number(inv.diskonPersen) > 0)) return '';
  const batas = formatTanggalIndonesia(tambahHariIso(inv.tanggal, inv.diskonHari));
  const nominal = formatRupiah(Math.round(Number(inv.grandTotal) * Number(inv.diskonPersen) / 100));
  return '<p class="keterangan">Syarat pembayaran ' + escapeHtml(labelSyaratInvoice(inv)) + ': potongan ' + formatAngka(inv.diskonPersen) + '% (' + nominal + ') apabila dilunasi paling lambat ' + batas + '. Setelah tanggal tersebut, pembayaran penuh paling lambat ' + formatTanggalIndonesia(inv.jatuhTempo) + '.</p>';
}

function renderLembarInvoice(inv) {
  const p = PROFIL_PERUSAHAAN;
  const penanda = idPenandatanganAman(inv.penandatangan);
  const barang = inv.items.filter(function (item) { return item.jenis !== 'jasa'; });
  const jasa = inv.items.filter(function (item) { return item.jenis === 'jasa'; });
  let nomor = 0;
  const barisItem = function (item) {
    nomor += 1;
    return '<tr><td class="kolom-no">' + nomor + '</td><td>' + escapeHtml(item.nama) + '</td><td class="kolom-angka">' + formatAngka(item.qty) + '</td><td>' + escapeHtml(item.satuan) + '</td><td class="kolom-uang">' + formatRupiah(item.harga) + '</td><td class="kolom-uang">' + formatRupiah(item.total) + '</td></tr>';
  };
  const kelompok = function (judul) { return '<tr><td colspan="6"><strong>' + judul + '</strong></td></tr>'; };
  const baris = jasa.length
    ? (barang.length ? kelompok('Barang') + barang.map(barisItem).join('') : '') + kelompok('Jasa') + jasa.map(barisItem).join('')
    : barang.map(barisItem).join('');
  const jumlahKelompok = function (daftar) { return daftar.reduce(function (n, item) { return n + Number(item.total); }, 0); };
  const barisSubtotal = function (label, nilai) { return '<tr><td colspan="5" class="label-total">' + label + '</td><td class="kolom-uang">' + formatRupiah(nilai) + '</td></tr>'; };
  const meta = function (label, nilai) { return '<tr><td>' + escapeHtml(label) + '</td><td>:</td><td>' + escapeHtml(nilai) + '</td></tr>'; };
  const total = (jasa.length && barang.length ? barisSubtotal('Subtotal Barang', jumlahKelompok(barang)) + barisSubtotal('Subtotal Jasa', jumlahKelompok(jasa)) : '') + htmlBarisPpnLembar(inv, 5);
  const rekening = inv.bank && inv.nomorRekening && inv.atasNama ? '<div class="keterangan"><strong>Informasi pembayaran</strong><div>Bank: ' + escapeHtml(inv.bank) + '</div><div>No. rekening: ' + escapeHtml(inv.nomorRekening) + '</div><div>Atas nama: ' + escapeHtml(inv.atasNama) + '</div></div>' : '';
  const bagianTabel = susunTabelInvoice(inv, baris, total);
  return '<div class="lembar-cetak lembar-inv lembar-sph"><div class="kop-surat"><img class="kop-logo" src="' + escapeHtml(p.logo) + '" alt=""><div class="kop-teks"><div>' + escapeHtml(p.alamat) + '</div><div>Telp. ' + escapeHtml(p.telepon) + ' | ' + escapeHtml(p.email) + '</div></div></div>' +
    '<h1 class="judul-dokumen">INVOICE</h1><table class="meta-dokumen"><tbody>' + meta('Nomor', inv.noInvoice || 'DRAFT') + meta('Tanggal', formatTanggalIndonesia(inv.tanggal)) + meta('Jatuh tempo', formatTanggalIndonesia(inv.jatuhTempo)) + (labelSyaratInvoice(inv) ? meta('Syarat pembayaran', labelSyaratInvoice(inv)) : '') + (inv.refSj ? meta('Ref. Surat Jalan', inv.refSj) : '') + (inv.refSph ? meta('Ref. Penawaran', inv.refSph) : '') + '</tbody></table>' +
    '<div class="tujuan-dokumen"><div>Ditagihkan kepada</div><div class="tujuan-nama">' + escapeHtml(inv.klien) + '</div>' + (inv.pic ? '<div>Up. ' + escapeHtml(inv.pic) + '</div>' : '') + '<div>' + escapeHtml(inv.alamat).replace(/\n/g, '<br>') + '</div>' + (inv.npwp ? '<div>NPWP: ' + escapeHtml(inv.npwp) + '</div>' : '') + (inv.nitku ? '<div>NITKU: ' + escapeHtml(inv.nitku) + '</div>' : '') + '</div>' +
    '<table class="tabel-cetak"><thead><tr><th class="kolom-no">No</th><th>' + (jasa.length ? 'Deskripsi Barang / Jasa' : 'Deskripsi Barang') + '</th><th>Qty</th><th>Satuan</th><th>Harga Satuan</th><th>Jumlah</th></tr></thead><tbody>' + bagianTabel.baris + '</tbody><tfoot>' + bagianTabel.footer + '</tfoot></table>' + catatanDiskonInvoice(inv) +
    rekening + (inv.catatan ? '<p class="keterangan">' + escapeHtml(inv.catatan).replace(/\n/g, '<br>') + '</p>' : '') + '<div class="blok-ttd"><div class="ttd-kolom"><div>Hormat kami,</div><div class="ttd-ruang">' + htmlGambarTtd(penanda) + '</div><div class="ttd-nama">' + escapeHtml(namaPenandatangan(penanda)) + '</div><div>' + escapeHtml(p.nama) + '</div></div></div></div>';
}

function cetakInvoice(id) {
  const inv = cariRecord('invoices', id);
  if (!inv) return { ok: false, pesan: 'Invoice tidak ditemukan' };
  cetakArea(siapkanAreaCetak(renderLembarInvoice(inv)));
  return { ok: true, pesan: '' };
}
