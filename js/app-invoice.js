function badgeInvoice(inv) {
  if (inv.status === 'Draft') return badgeStatus('Draft');
  if (inv.statusPembayaran === 'Lunas') return '<span class="badge badge-ok">Lunas</span>';
  if (isInvoiceJatuhTempo(inv)) return '<span class="badge badge-bahaya">Lewat jatuh tempo</span>';
  return '<span class="badge badge-peringatan">Belum Lunas</span>';
}

function aksiInvoiceHtml(inv) {
  const id = { id: inv.id };
  const kecil = 'tombol-kecil';
  const aksi = [];
  if (inv.status !== 'Final') aksi.push(htmlTombol('Detail', 'inv-detail', id, kecil));
  if (inv.status === 'Draft') {
    aksi.push(htmlTombol('Ubah', 'inv-ubah', id, kecil));
    aksi.push(htmlTombol('Terbitkan', 'inv-terbit', id, kecil + ' tombol-utama'));
    aksi.push(htmlTombol('Hapus', 'inv-hapus', id, kecil + ' tombol-bahaya'));
  } else if (inv.status === 'Final') {
    aksi.push(htmlAksiBagikan('inv', inv.id));
    if (inv.statusPembayaran !== 'Lunas') aksi.push(htmlTombol('Tandai Lunas', 'inv-lunas', id, kecil + ' tombol-utama'));
  }
  return '<div class="aksi-grup">' + aksi.join('') + '</div>';
}

function ringkasanInvoiceHtml(daftar) {
  const final = daftar.filter(i => i.status === 'Final');
  const belum = final.filter(i => i.statusPembayaran !== 'Lunas');
  const lunas = final.filter(i => i.statusPembayaran === 'Lunas');
  const lewat = belum.filter(i => isInvoiceJatuhTempo(i));
  const jumlah = arr => formatRupiah(arr.reduce((n, i) => n + (Number(i.grandTotal) || 0), 0));
  const kartu = (label, arr, nada) => kartuAngka(label + ' (' + arr.length + ')', jumlah(arr), nada);
  return '<div class="grid-kartu inv-metrics">' + kartu('Total tagihan', final) + kartu('Lunas', lunas) +
    kartu('Piutang', belum, belum.length ? 'peringatan' : '') + kartu('Lewat jatuh tempo', lewat, lewat.length ? 'bahaya' : '') + '</div>';
}

function bukaPilihSuratJalanInvoice() {
  const daftar = getSuratJalanSiapInvoice();
  const html = daftar.length ? '<form data-form="inv-pilih-sj">' + fieldHtml('Surat Jalan Final', '<select class="input" name="suratJalanId" required>' + opsiSelect(daftar.map(s => ({nilai:s.id,label:s.noSj + ' - ' + s.klien})), '', 'Pilih Surat Jalan...') + '</select>') + '<p class="info">Barang dan jumlah mengikuti Surat Jalan. Harga dapat dilengkapi sebelum Invoice disimpan.</p>' + kakiFormHtml('Lanjut') + '</form>' : '<div class="kosong">Tidak ada Surat Jalan Final yang belum memiliki Invoice.</div>' + '<div class="modal-kaki">' + htmlTombol('Tutup','tutup-modal') + '</div>';
  bukaModal('Buat Invoice dari Surat Jalan', html, {jenis:'inv-pilih-sj'});
}

function fieldCustomerInvoice(inv) {
  const customer = inv.customerId ? cariRecord('customers', inv.customerId) : null;
  const manual = !customer && !!inv.klien;
  const opsi = opsiCustomer(customer ? customer.id : '');
  opsi.push({nilai:KLIEN_MANUAL,label:'Tulis nama manual (di luar master)'});
  return fieldHtml('Customer', '<select class="input" name="customerId" required data-pilih-customer>' + opsiSelect(opsi, customer ? customer.id : manual ? KLIEN_MANUAL : '', 'Pilih customer...') + '</select>') + '<div data-klien-manual style="' + (manual ? '' : 'display:none') + '">' + fieldHtml('Nama klien', '<input class="input" name="klien" maxlength="120" value="' + escapeHtml(manual ? inv.klien : '') + '">') + '</div>';
}

function barisInvoiceBaru() { return {jenis:'barang',itemId:'',qty:1,harga:''}; }

function barisJasaInvoiceBaru() { return {jenis:'jasa',itemId:'',nama:'',satuan:'Paket',qty:1,harga:''}; }

function htmlBarisInvoice(item, idx, terkait) {
  const jasa = item.jenis === 'jasa';
  const terkaitBarang = terkait && !jasa;
  const uraian = jasa
    ? fieldHtml('Uraian jasa', '<input class="input" type="text" data-inv-field="nama" maxlength="150" required placeholder="Contoh: Jasa instalasi mesin" value="' + escapeHtml(item.nama || '') + '">', 'doc-item-wide') +
      fieldHtml('Satuan', '<input class="input" type="text" data-inv-field="satuan" maxlength="20" required value="' + escapeHtml(item.satuan || '') + '">')
    : fieldHtml('Barang', terkaitBarang
      ? '<div class="output">' + escapeHtml(item.nama || item.itemId) + ' (' + escapeHtml(item.satuan || '-') + ')</div>'
      : '<select class="input" data-inv-field="itemId" required>' + opsiBarang(item.itemId) + '</select>', 'doc-item-wide');
  const hapus = terkaitBarang ? '' : htmlTombol('Hapus', 'inv-hapus-baris', { idx: idx }, 'tombol-kecil tombol-bahaya');
  return '<div class="baris-item doc-item inv-item" data-inv-baris="' + idx + '"><div class="doc-item-head"><strong>' + (jasa ? 'Jasa ' : 'Barang ') + (idx + 1) + '</strong>' + hapus + '</div>' +
    uraian +
    fieldHtml('Jumlah', '<input class="input" type="number" data-inv-field="qty" min="1" step="1" required value="' + escapeHtml(item.qty) + '"' + (terkaitBarang ? ' readonly' : '') + '>') +
    fieldHtml('Harga satuan (Rp)', '<input class="input" type="number" data-inv-field="harga" min="0" step="1" required value="' + escapeHtml(item.harga == null ? '' : item.harga) + '">') +
    '<div class="doc-item-total"><span>Total baris</span><strong data-inv-jumlah>-</strong></div></div>';
}

function renderBarisInvoice() {
  if (!modalState || modalState.jenis !== 'inv') return;
  isiElemen('editor-invoice', modalState.invItems.map((i, idx) => htmlBarisInvoice(i, idx, !!modalState.suratJalanId)).join(''));
  perbaruiTotalInvoice();
}

function perbaruiTotalInvoice() {
  if (!modalState || modalState.jenis !== 'inv') return;
  const form = document.querySelector('form[data-form="inv"]');
  if (!form) return;
  let lengkap = true;
  const items = modalState.invItems.map(function(i, idx) {
    const qty = Number(i.qty), harga = Number(i.harga);
    const punyaIsi = i.jenis === 'jasa' ? !!String(i.nama || '').trim() && !!String(i.satuan || '').trim() : !!i.itemId;
    const valid = punyaIsi && Number.isSafeInteger(qty) && qty > 0 && i.harga != null && String(i.harga).trim() !== '' && Number.isSafeInteger(harga) && harga >= 0 && Number.isSafeInteger(qty * harga);
    const node = form.querySelector('[data-inv-baris="' + idx + '"] [data-inv-jumlah]');
    if (node) node.textContent = valid ? formatRupiah(qty * harga) : '-';
    if (!valid) lengkap = false;
    return {qty:valid ? qty : 0, harga:valid ? harga : 0};
  });
  const ppn = form.elements.kenaPpn.checked;
  const total = hitungTotalInvoice(items, ppn);
  isiElemen('total-invoice', lengkap && Number.isSafeInteger(total.grandTotal) ? htmlTotalPenawaran(total, ppn, form.elements.tampilPpn.value) + htmlRingkasSkemaInvoice(form, total) : '<p class="info">Lengkapi barang atau jasa, jumlah dan harga yang valid untuk menghitung total.</p>');
}

const NAMA_FIELD_SKEMA_INV = ['skema', 'netHari', 'tanggal', 'dpPersen', 'refDpId', 'diskonAktif', 'diskonPersen', 'diskonHari'];

function labelSkemaSub(inv) {
  const skema = skemaInvoice(inv);
  return skema === 'penuh' ? '' : '<div class="sub">' + escapeHtml(LABEL_SKEMA_INV[skema]) + '</div>';
}

function htmlSkemaInvoice(inv) {
  const net = inv.netHari === undefined ? 30 : inv.netHari;
  const opsiNet = NET_PILIHAN_INV.map(function (n) {
    return { nilai: String(n), label: n === 0 ? 'Tunai (jatuh tempo sama dengan tanggal Invoice)' : 'NET ' + n + ' hari' };
  }).concat([{ nilai: 'manual', label: 'Pilih tanggal sendiri' }]);
  const opsiDp = getDpTersediaInvoice(inv.id).map(function (r) {
    return { nilai: r.id, label: r.noInvoice + ' - ' + r.klien + ' - ' + formatRupiah(r.grandTotal) };
  });
  const opsiSkema = SKEMA_INV.map(function (k) { return { nilai: k, label: LABEL_SKEMA_INV[k] }; });
  const diskonAktif = Number(inv.diskonPersen) > 0;
  return fieldHtml('Skema tagihan', '<select class="input" name="skema">' + opsiSelect(opsiSkema, skemaInvoice(inv)) + '</select>') +
    '<div data-skema="dp" hidden><div class="baris-form">' +
      fieldHtml('Persen DP (%)', '<input class="input" type="number" name="dpPersen" min="1" max="99" step="1" inputmode="numeric" value="' + escapeHtml(inv.dpPersen || 30) + '">') +
      fieldHtml('No. PO customer (opsional)', '<input class="input" type="text" name="refPo" value="' + escapeHtml(inv.refPo || '') + '">') +
    '</div><p class="info">DP dihitung dari total pesanan, termasuk PPN bila PPN dikenakan.</p></div>' +
    '<div data-skema="pelunasan" hidden>' + fieldHtml('Invoice DP yang dikurangkan', '<select class="input" name="refDpId">' + opsiSelect(opsiDp, inv.refDpId || '', 'Pilih Invoice DP...') + '</select>') + '</div>' +
    fieldHtml('Termin pembayaran', '<select class="input" name="netHari">' + opsiSelect(opsiNet, net === null ? 'manual' : String(net)) + '</select>') +
    '<div data-termin-manual hidden>' + fieldHtml('Jatuh tempo', '<input class="input" type="date" name="jatuhTempo" value="' + escapeHtml(inv.jatuhTempo || '') + '">') + '</div>' +
    '<p class="info" data-termin-net hidden>Jatuh tempo: <strong data-jt-otomatis></strong></p>' +
    '<div data-diskon hidden><label class="cek"><input type="checkbox" name="diskonAktif"' + (diskonAktif ? ' checked' : '') + '> Beri diskon bila dibayar lebih cepat</label>' +
    '<div data-diskon-isi class="baris-form" hidden>' +
      fieldHtml('Diskon (%)', '<input class="input" type="number" name="diskonPersen" min="0.01" max="50" step="0.01" inputmode="decimal" value="' + escapeHtml(inv.diskonPersen || 2) + '">') +
      fieldHtml('Jika dibayar dalam (hari)', '<input class="input" type="number" name="diskonHari" min="1" step="1" inputmode="numeric" value="' + escapeHtml(inv.diskonHari || 10) + '">') +
    '</div></div>';
}

function perbaruiSkemaInvoice() {
  const form = document.querySelector('form[data-form="inv"]');
  if (!form) return;
  const f = form.elements;
  const atur = function (el, tampil) {
    el.hidden = !tampil;
    el.querySelectorAll('input, select').forEach(function (kontrol) { kontrol.disabled = !tampil; });
  };
  const manual = f.netHari.value === 'manual';
  const net = Number(f.netHari.value);
  form.querySelectorAll('[data-skema]').forEach(function (el) { atur(el, el.dataset.skema === f.skema.value); });
  atur(form.querySelector('[data-termin-manual]'), manual);
  f.jatuhTempo.required = manual;
  const tampilNet = form.querySelector('[data-termin-net]');
  tampilNet.hidden = manual;
  if (!manual) {
    tampilNet.querySelector('[data-jt-otomatis]').textContent = tanggalInvoiceValid(f.tanggal.value) ? formatTanggalIndonesia(tambahHariIso(f.tanggal.value, net)) : '-';
  }
  const bolehDiskon = !manual && net > 1;
  if (!bolehDiskon) f.diskonAktif.checked = false;
  atur(form.querySelector('[data-diskon]'), bolehDiskon);
  atur(form.querySelector('[data-diskon-isi]'), bolehDiskon && f.diskonAktif.checked);
}

function htmlRingkasSkemaInvoice(form, total) {
  const f = form.elements;
  const baris = function (label, nilai, kelas) {
    return '<div class="total-baris' + (kelas ? ' ' + kelas : '') + '"><span>' + escapeHtml(label) + '</span><strong>' + nilai + '</strong></div>';
  };
  if (f.skema.value === 'dp') {
    const persen = Number(f.dpPersen.value);
    if (!Number.isInteger(persen) || persen < 1 || persen > 99) return '<p class="info">Isi persen DP antara 1 dan 99.</p>';
    return baris('Tagihan DP ' + persen + '%', formatRupiah(Math.round(total.grandTotal * persen / 100)), 'total-grand');
  }
  if (f.skema.value === 'pelunasan') {
    const dp = cariRecord('invoices', f.refDpId.value);
    if (!dp) return '<p class="info">Pilih Invoice DP yang akan dikurangkan.</p>';
    return baris('Dikurangi DP (' + dp.noInvoice + ')', '-' + formatRupiah(dp.grandTotal)) + baris('Sisa Tagihan', formatRupiah(total.grandTotal - dp.grandTotal), 'total-grand');
  }
  return '';
}

function htmlTotalInvoiceDetail(inv) {
  const skema = skemaInvoice(inv);
  const baris = function (label, nilai, kelas) {
    return '<div class="total-baris' + (kelas ? ' ' + kelas : '') + '"><span>' + escapeHtml(label) + '</span><strong>' + nilai + '</strong></div>';
  };
  const penuh = { subtotal: inv.subtotal, ppn11: inv.ppn11, grandTotal: inv.totalPenuh || inv.grandTotal };
  const tampil = penawaranTampilPpn(inv);
  if (skema === 'dp') return htmlTotalPenawaran(penuh, inv.kenaPpn !== false, tampil) + baris('Tagihan DP ' + inv.dpPersen + '%', formatRupiah(inv.grandTotal), 'total-grand');
  if (skema === 'pelunasan') {
    return htmlTotalPenawaran(penuh, inv.kenaPpn !== false, tampil) + baris('Dikurangi DP (' + inv.refDpNo + ')', '-' + formatRupiah(inv.potongan)) + baris('Sisa Tagihan', formatRupiah(inv.grandTotal), 'total-grand');
  }
  return htmlTotalPenawaran(inv, inv.kenaPpn !== false, tampil);
}

function infoDiskonInvoice(inv) {
  if (!(Number(inv.diskonPersen) > 0)) return '';
  const batas = formatTanggalIndonesia(tambahHariIso(inv.tanggal, inv.diskonHari));
  const nominal = formatRupiah(Math.round(Number(inv.grandTotal) * Number(inv.diskonPersen) / 100));
  return '<p class="info">Diskon bayar cepat ' + formatAngka(inv.diskonPersen) + '% (' + nominal + ') berlaku bila dibayar sampai ' + batas + '. Diterapkan otomatis menurut tanggal pembayaran.</p>';
}

function bukaFormInvoice(opsi) {
  const o = opsi || {};
  let inv = o.id ? cariRecord('invoices', o.id) : null;
  if (o.id && (!inv || inv.status !== 'Draft')) return laporkanGagal('Invoice Draft tidak ditemukan');
  if (!inv && o.suratJalanId) {
    const hasil = buatDraftInvoiceDariSuratJalan(o.suratJalanId);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
    inv = hasil.data;
  }
  if (!inv) {
    const c = o.customerId ? cariRecord('customers',o.customerId) : null;
    inv = {tanggal:tanggalHariIni(),jatuhTempo:'',skema:'penuh',netHari:30,kenaPpn:true,tampilPpn:'ringkas',customerId:c ? c.id : '',klien:c ? c.nama : '',alamat:c ? c.alamat : '',pic:c ? c.pic : '',npwp:c ? c.npwp || '' : '',nitku:c ? c.nitku || '' : '',items:[barisInvoiceBaru()]};
  }
  const terkait = !!inv.suratJalanId;
  const input = (label,nama,tipe,atribut) => fieldHtml(label, '<input class="input" type="' + tipe + '" name="' + nama + '" value="' + escapeHtml(inv[nama] || '') + '" ' + (atribut || '') + '>');
  const html = '<form data-form="inv" class="doc-form inv-form"><p class="doc-form-intro">Invoice tidak mengurangi stok. Nomor resmi diberikan saat diterbitkan.</p><h3 class="doc-form-section">1 · Informasi tagihan</h3>' + (terkait ? '<div class="detail-grid">' + itemDetail('Ref. Surat Jalan',escapeHtml(inv.refSj)) + itemDetail('Ref. Penawaran',escapeHtml(inv.refSph || '-')) + itemDetail('Customer',escapeHtml(inv.klien)) + '</div>' : fieldCustomerInvoice(inv)) + '<div class="baris-form">' + input('Tanggal Invoice','tanggal','date','required') + '</div>' + htmlSkemaInvoice(inv) + input('PIC klien','pic','text') + fieldHtml('Alamat klien','<textarea class="input" name="alamat" rows="2"' + (terkait ? ' readonly' : '') + '>' + escapeHtml(inv.alamat || '') + '</textarea>') + '<div class="baris-form">' + input('NPWP (16 digit)','npwp','text','inputmode="numeric" maxlength="24"') + input('NITKU (22 digit)','nitku','text','inputmode="numeric" maxlength="30"') + '</div>' + fieldPenandatangan('Penandatangan',idPenandatanganAman(inv.penandatangan)) + '<h3 class="doc-form-section">2 · Barang, jasa, dan harga</h3><div id="editor-invoice"></div><div class="aksi-grup">' + (terkait ? '' : htmlTombol('+ Tambah Barang','inv-tambah-baris')) + htmlTombol('+ Tambah Jasa','inv-tambah-jasa') + '</div><label class="cek"><input type="checkbox" name="kenaPpn"' + (inv.kenaPpn !== false ? ' checked' : '') + '> Kenakan PPN 11%</label>' + fieldHtml('Tampilan PPN di lembar','<select class="input" name="tampilPpn">' + opsiSelect([{nilai:'ringkas',label:'Ringkas: PPN 11%'},{nilai:'dpp',label:'Rincian: DPP Nilai Lain (11/12) dan PPN 12%'}],penawaranTampilPpn(inv)) + '</select>') + '<div id="total-invoice" class="total-panel"></div><h3 class="doc-form-section">3 · Informasi pembayaran</h3>' + input('Nama bank','bank','text') + input('Nomor rekening','nomorRekening','text','inputmode="numeric"') + input('Atas nama','atasNama','text') + fieldHtml('Catatan','<textarea class="input" name="catatan" rows="3">' + escapeHtml(inv.catatan || '') + '</textarea>') + kakiFormHtml('Simpan Draft') + '</form>';
  bukaModal(o.id ? 'Ubah Draft Invoice' : 'Buat Invoice', html, {jenis:'inv',id:o.id || '',suratJalanId:inv.suratJalanId || '',customerId:inv.customerId || '',klien:inv.klien || '',invItems:inv.items.map(i => Object.assign({jenis:'barang'},i))}, 'besar');
  renderBarisInvoice();
  perbaruiSkemaInvoice();
}

async function simpanFormInvoice(form) {
  const st = modalState;
  if (!st || st.jenis !== 'inv') return;
  const f = form.elements;
  const data = {id:st.id,suratJalanId:st.suratJalanId,customerId:st.suratJalanId ? st.customerId : f.customerId.value === KLIEN_MANUAL ? '' : f.customerId.value,klien:st.suratJalanId ? st.klien : ambilKlienForm(form),tanggal:f.tanggal.value,skema:f.skema.value,netHari:f.netHari.value === 'manual' ? '' : f.netHari.value,jatuhTempo:f.jatuhTempo.value,dpPersen:f.dpPersen.value,refPo:f.refPo.value,refDpId:f.refDpId.value,diskonPersen:f.diskonAktif.checked ? f.diskonPersen.value : '',diskonHari:f.diskonHari.value,pic:f.pic.value,alamat:f.alamat.value,penandatangan:f.penandatangan.value,kenaPpn:f.kenaPpn.checked,tampilPpn:f.tampilPpn.value,npwp:f.npwp.value,nitku:f.nitku.value,bank:f.bank.value,nomorRekening:f.nomorRekening.value,atasNama:f.atasNama.value,catatan:f.catatan.value,items:st.invItems.map(i => ({jenis:i.jenis || 'barang',itemId:i.itemId,nama:i.nama,satuan:i.satuan,qty:i.qty,harga:i.harga}))};
  const hasil = await simpanInvoice(data);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  if (modalState === st) tutupModal();
  tampilkanToast(hasil.pesan,'ok');
  bukaSubDokumen('invoice');
}

function bukaDetailInvoice(id) {
  const inv = cariRecord('invoices',id);
  if (!inv) return laporkanGagal('Invoice tidak ditemukan');
  const nilai = (label,v) => itemDetail(label,escapeHtml(v || '-'));
  const grid = '<div class="detail-grid">' + nilai('Nomor',inv.noInvoice || 'DRAFT') + itemDetail('Status',badgeInvoice(inv)) + nilai('Customer',inv.klien) + nilai('Tanggal',formatTanggalIndonesia(inv.tanggal)) + nilai('Skema',LABEL_SKEMA_INV[skemaInvoice(inv)]) + nilai('Jatuh tempo',formatTanggalIndonesia(inv.jatuhTempo)) + nilai('Syarat pembayaran',labelSyaratInvoice(inv)) + nilai('Tanggal bayar',inv.tanggalBayar ? formatTanggalIndonesia(inv.tanggalBayar) : '-') + (inv.statusPembayaran === 'Lunas' ? nilai('Dibayar',formatRupiah(Number(inv.grandTotal) - Number(inv.diskonDiberikan || 0)) + (inv.diskonDiberikan ? ' (diskon ' + formatRupiah(inv.diskonDiberikan) + ')' : '')) : '') + nilai('Ref. Surat Jalan',inv.refSj) + nilai('Ref. Penawaran',inv.refSph) + nilai('Alamat',inv.alamat) + nilai('NPWP',inv.npwp) + nilai('NITKU',inv.nitku) + nilai('PIC',inv.pic) + nilai('Bank',inv.bank) + nilai('Rekening',inv.nomorRekening) + nilai('Atas nama',inv.atasNama) + nilai('Penandatangan',namaPenandatangan(inv.penandatangan)) + nilai('Catatan',inv.catatan) + '</div>';
  const tabel = tabelHtml([{label:'Barang'},{label:'Jumlah'},{label:'Harga',kelas:'angka'},{label:'Total',kelas:'angka'}],(inv.items || []).map(i => [escapeHtml(i.nama),escapeHtml(formatAngka(i.qty) + ' ' + i.satuan),formatRupiah(i.harga),formatRupiah(i.total)]),'Tidak ada barang');
  bukaModal('Detail Invoice',grid + tabel + htmlTotalInvoiceDetail(inv) + aksiInvoiceHtml(inv),{jenis:'inv-detail',id:id},'besar');
}

async function aksiTerbitInvoice(id) {
  const inv = cariRecord('invoices',id);
  if (!inv || inv.status !== 'Draft') return laporkanGagal('Invoice Draft tidak ditemukan');
  if (!await konfirmasi('Terbitkan Invoice','Invoice untuk ' + inv.klien + ' sebesar ' + formatRupiah(inv.grandTotal) + ' akan menjadi Final dan tidak dapat diubah. Stok tidak berubah.','Terbitkan')) return;
  const hasil = await terbitkanInvoice(id);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan,'ok');
  segarkanTab();
  await bukaModalBagikan('inv',id);
}

function bukaFormLunasInvoice(id) {
  const inv = cariRecord('invoices',id);
  if (!inv || inv.status !== 'Final' || inv.statusPembayaran === 'Lunas') return laporkanGagal('Invoice belum lunas tidak ditemukan');
  const html = '<form data-form="inv-lunas"><p>' + escapeHtml(inv.noInvoice + ' - ' + inv.klien) + '</p><p>Total tagihan: <strong>' + formatRupiah(inv.grandTotal) + '</strong></p>' + infoDiskonInvoice(inv) + fieldHtml('Tanggal pembayaran','<input class="input" type="date" name="tanggalBayar" required min="' + escapeHtml(inv.tanggal) + '" max="' + escapeHtml(tanggalHariIni()) + '" value="' + escapeHtml(tanggalHariIni()) + '">') + '<p class="info">Pastikan seluruh pembayaran sudah diterima. Status lunas belum dapat dibatalkan.</p>' + kakiFormHtml('Tandai Lunas') + '</form>';
  bukaModal('Konfirmasi Pembayaran',html,{jenis:'inv-lunas',id:id});
}

async function simpanFormLunasInvoice(form) {
  const st = modalState;
  if (!st || st.jenis !== 'inv-lunas') return;
  const hasil = await tandaiInvoiceLunas(st.id,form.elements.tanggalBayar.value);
  if (!hasil.ok) return laporkanGagal(hasil.pesan);
  tampilkanToast(hasil.pesan,'ok');
  segarkanTab();
  if (modalState === st) bukaDetailInvoice(st.id);
}
