function cocokkanCustomer(klien) {
  if (!klien) return null;
  return dataApp.customers.find(function (c) { return cocokKlien(c, { klien: klien }); }) || null;
}

function opsiCustomer(terpilihId) {
  return dataApp.customers.filter(function (c) {
    return c.aktif !== false || c.id === terpilihId;
  }).sort(function (a, b) {
    return a.nama.toLowerCase() < b.nama.toLowerCase() ? -1 : 1;
  }).map(function (c) { return { nilai: c.id, label: c.nama + (c.aktif === false ? ' (nonaktif)' : '') }; });
}

function fieldCustomerHtml(klien, customerId, izinManual) {
  const cocok = customerId ? cariRecord('customers', customerId) : cocokkanCustomer(klien);
  const manual = !cocok && !!klien && izinManual;
  const daftar = opsiCustomer(cocok ? cocok.id : '');
  if (izinManual) daftar.push({ nilai: KLIEN_MANUAL, label: 'Tulis nama manual (di luar master)' });
  let html = fieldHtml('Customer',
    '<select class="input" name="customerId" required data-pilih-customer>' +
    opsiSelect(daftar, manual ? KLIEN_MANUAL : (cocok ? cocok.id : ''), 'Pilih customer...') +
    '</select>');
  if (izinManual) {
    html += '<div data-klien-manual style="' + (manual ? '' : 'display:none') + '">' +
      fieldHtml('Nama klien', '<input class="input" type="text" name="klien" maxlength="120" value="' + escapeHtml(manual ? klien : '') + '">') +
      '</div>';
  }
  return html;
}

function ambilKlienForm(form) {
  const f = form.elements;
  const pilih = f.customerId.value;
  if (pilih === KLIEN_MANUAL) return f.klien ? f.klien.value.trim() : '';
  const customer = cariRecord('customers', pilih);
  return customer ? customer.nama : '';
}

function tampilkanKlienManual(form) {
  const blok = form.querySelector('[data-klien-manual]');
  if (blok) blok.style.display = form.elements.customerId.value === KLIEN_MANUAL ? '' : 'none';
}

function aturCustomerForm(form, klien) {
  const select = form.elements.customerId;
  if (!select) return;
  if (select.docOptions) { select.replaceChildren(...select.docOptions.map(o=>new Option(o.label,o.value))); const search=form.querySelector('[data-doc-picker=customer]'); if(search){search.value='';filterDocPicker(search);} }
  const cocok = cocokkanCustomer(klien);
  let target = cocok ? cocok.id : KLIEN_MANUAL;
  const ada = Array.prototype.some.call(select.options, function (o) { return o.value === target; });
  if (!ada) target = KLIEN_MANUAL;
  select.value = target;
  if (target === KLIEN_MANUAL && form.elements.klien) form.elements.klien.value = klien;
  tampilkanKlienManual(form);
}

function tanganiPilihCustomer(select) {
  const form = select.form;
  if (!form) return;
  tampilkanKlienManual(form);
  const customer = cariRecord('customers', select.value);
  if (!customer) return;
  const f = form.elements;
  if (f.alamat) f.alamat.value = customer.alamat || '';
  if (f.pic) f.pic.value = customer.pic || '';
  if (f.picPelanggan) f.picPelanggan.value = customer.pic || '';
  if (f.npwp) f.npwp.value = customer.npwp || '';
  if (f.nitku) f.nitku.value = customer.nitku || '';
}

function barisBaru(jenis) {
  if (jenis === 'sph') return { itemId: '', qty: 1, harga: '' };
  if (jenis === 'lks') return { itemId: '', qty: 1 };
  return { itemId: '', qty: 1, sn: '' };
}

function docPickerSearch(label, type) {
  return '<input type="search" class="input doc-picker-search" aria-label="'+escapeHtml(label)+'" placeholder="'+escapeHtml(label)+'" data-doc-picker="'+type+'">';
}
function filterDocPicker(input) {
  const form = input.form;
  let select;
  if (input.dataset.docPicker==='barang') select=input.closest('[data-baris]').querySelector('[data-field="itemId"]');
  else if (input.dataset.docPicker==='customer') select=form.elements.customerId;
  else select=form.querySelector('[data-tarik-sph]');
  if (!select) return;
  if (!select.docOptions) select.docOptions=Array.from(select.options).map(o=>({value:o.value,label:o.textContent}));
  const current=select.value, q=input.value.trim().toLowerCase();
  select.replaceChildren(...select.docOptions.filter(o=>!o.value||o.value===KLIEN_MANUAL||o.value===current||o.label.toLowerCase().includes(q)).map(o=>new Option(o.label,o.value,false,o.value===current)));
  select.value=current;
  const n=select.docOptions.filter(o=>o.value&&o.value!==KLIEN_MANUAL&&o.label.toLowerCase().includes(q)).length;
  input.nextElementSibling.textContent=n+' pilihan sesuai pencarian';
}
function docSearchBlock(label,type) {
  return '<div class="doc-search-block">'+docPickerSearch(label,type)+'<small class="doc-picker-count" aria-live="polite">Ketik untuk menyaring pilihan di bawah.</small></div>';
}
function docItemInfo(item) {
  const m=cariRecord('masterItems',item.itemId);
  return m?'Stok saat ini: '+formatAngka(m.stok)+' '+(m.satuan||''):'Pilih barang untuk melihat stok.';
}
function htmlDocItem(jenis,item,idx) {
  const sph=jenis==='sph';
  return '<div class="baris-item doc-item" data-baris="'+idx+'"><div class="doc-item-head"><strong>Barang '
    +(idx+1)+'</strong>'+htmlTombol('Hapus','hapus-baris',{idx:idx},'tombol-kecil tombol-bahaya')+'</div>'
    +docSearchBlock('Cari kode atau nama barang','barang')+fieldHtml('Barang','<select class="input" data-field="itemId">'
      +opsiBarang(item.itemId)+'</select>','doc-item-wide')+'<small class="doc-item-stock" data-doc-stock>'
    +escapeHtml(docItemInfo(item))+'</small>'+fieldHtml('Jumlah','<input class="input" type="number" min="1" step="1" data-field="qty" value="'
      +escapeHtml(item.qty)+'">')+(sph?fieldHtml('Harga satuan (Rp)','<input class="input" type="number" min="0" step="1" data-field="harga" value="'
        +escapeHtml(item.harga)+'">')+'<div class="doc-item-total"><span>Total baris</span><strong data-jumlah>'
      +formatRupiah(Number(item.qty)*Number(item.harga))+'</strong></div>':fieldHtml('Serial number / catatan',
        '<textarea class="input" rows="2" data-field="sn">'+escapeHtml(item.sn)+'</textarea>','doc-item-wide'))
    +'</div>';
}
function docCustomerSearch(klien) {
  return docSearchBlock('Cari nama customer','customer')+fieldCustomerHtml(klien,'',true);
}

function htmlBarisItem(jenis, item, idx) {
  if (jenis==='sph'||jenis==='sj') return htmlDocItem(jenis,item,idx);
  if(jenis==='lks') return '<div class="baris-item doc-item lks-item" data-baris="'+idx+'"><div class="doc-item-head"><strong>Sparepart '
    +(idx+1)+'</strong>'+htmlTombol('Hapus','hapus-baris',{idx:idx},'tombol-kecil tombol-bahaya')+'</div>'
    +docSearchBlock('Cari kode atau nama sparepart','barang')+fieldHtml('Barang','<select class="input" data-field="itemId">'
      +opsiBarang(item.itemId)+'</select>','doc-item-wide')+'<small class="doc-item-stock" data-doc-stock>'
    +escapeHtml(docItemInfo(item))+'</small>'+fieldHtml('Jumlah','<input class="input" type="number" min="1" step="1" data-field="qty" value="'
      +escapeHtml(item.qty)+'">','doc-item-wide')+'</div>';
  let html = '<div class="baris-item' + (jenis === 'lks' ? ' baris-item-ringkas' : '') + '" data-baris="' + idx + '">' +
    '<select class="input" data-field="itemId" aria-label="Barang">' + opsiBarang(item.itemId) + '</select>' +
    '<input class="input" type="number" min="1" step="1" data-field="qty" aria-label="Jumlah" placeholder="Qty" value="' + escapeHtml(item.qty) + '">';
  if (jenis === 'sph') {
    html += '<input class="input" type="number" min="0" step="1" data-field="harga" aria-label="Harga satuan" placeholder="Harga satuan" value="' + escapeHtml(item.harga) + '">' +
      '<span class="jumlah-baris" data-jumlah>' + formatRupiah(Math.round(Number(item.qty) * Number(item.harga)) || 0) + '</span>';
  } else if (jenis === 'sj') {
    html += '<textarea class="input" rows="1" data-field="sn" aria-label="Serial number / catatan" placeholder="Serial number / catatan">' + escapeHtml(item.sn) + '</textarea>';
  }
  html += '<button type="button" class="tombol tombol-kecil tombol-bahaya" data-aksi="hapus-baris" data-idx="' + idx + '">Hapus</button></div>';
  return html;
}

function renderBarisEditor() {
  if (!modalState || !modalState.items) return;
  isiElemen('editor-baris', modalState.items.map(function (item, idx) {
    return htmlBarisItem(modalState.jenis, item, idx);
  }).join(''));
}

function htmlTotalPenawaran(total, kenaPpn, tampilPpn) {
  if (kenaPpn === false) {
    return '<div class="total-baris total-grand"><span>Total (tanpa PPN)</span><strong>' + formatRupiah(total.grandTotal) + '</strong></div>';
  }
  const baris = function (label, nilai) {
    return '<div class="total-baris"><span>' + label + '</span><strong>' + formatRupiah(nilai) + '</strong></div>';
  };
  const rincian = tampilPpn === 'dpp'
    ? baris('DPP Nilai Lain (11/12 \u00d7 Subtotal)', hitungPpnDppNilaiLain(total.subtotal).dpp) + baris('PPN 12% \u00d7 DPP Nilai Lain', total.ppn11)
    : baris('PPN 11%', total.ppn11);
  return baris('Subtotal', total.subtotal) + rincian +
    '<div class="total-baris total-grand"><span>Grand Total</span><strong>' + formatRupiah(total.grandTotal) + '</strong></div>';
}

function htmlPeringatanStokSj(kekurangan) {
  if (!kekurangan.length) return '';
  return '<div class="peringatan"><strong>Stok saat ini belum mencukupi.</strong> Draft tetap bisa disimpan, tetapi penerbitan akan ditolak.<ul>' +
    kekurangan.map(function (k) {
      return '<li>' + escapeHtml(k.nama) + ': tersedia ' + formatAngka(k.tersedia) + ' ' + escapeHtml(k.satuan || '') + ', dibutuhkan ' + formatAngka(k.dibutuhkan) + '</li>';
    }).join('') + '</ul></div>';
}

function perbaruiRingkasanForm() {
  if (!modalState || !modalState.items) return;
  if (modalState.jenis === 'sph') {
    const baris = document.querySelectorAll('#editor-baris [data-baris]');
    const valid = [];
    modalState.items.forEach(function (item, i) {
      const jumlah = Math.round(Number(item.qty) * Number(item.harga)) || 0;
      const node = baris[i] ? baris[i].querySelector('[data-jumlah]') : null;
      if (node) node.textContent = formatRupiah(jumlah);
      if (item.itemId) valid.push({ qty: Number(item.qty) || 0, harga: Number(item.harga) || 0 });
    });
    const formSph = document.querySelector('form[data-form="sph"]');
    const kenaPpn = !formSph || !formSph.elements.kenaPpn || formSph.elements.kenaPpn.checked;
    const tampilPpn = formSph && formSph.elements.tampilPpn ? formSph.elements.tampilPpn.value : 'ringkas';
    isiElemen('total-sph', htmlTotalPenawaran(hitungTotalPenawaran(valid, kenaPpn), kenaPpn, tampilPpn));
    const form = formSph;
    const tanggal = form ? form.elements.tanggal.value : '';
    const keluaran = elById('berlaku-sph');
    if (keluaran) keluaran.textContent = tanggal ? formatTanggalIndonesia(hitungTanggalBerlaku(tanggal)) : '-';
  } else if (modalState.jenis === 'sj') {
    const valid = modalState.items.filter(function (item) {
      return item.itemId && Number.isInteger(Number(item.qty)) && Number(item.qty) > 0;
    }).map(function (item) {
      return { itemId: item.itemId, qty: Number(item.qty) };
    });
    const kurang=periksaStokSuratJalan(valid);
    isiElemen('peringatan-stok-sj', htmlPeringatanStokSj(kurang));
    isiElemen('doc-sj-summary','<strong>'+valid.length+' baris barang</strong><span>'+(valid.length?(kurang.length?'Stok belum cukup':'Stok saat ini mencukupi'):'Pilih barang dan jumlah valid')+'</span>');
  } else if (modalState.jenis === 'lks') {
    const terpakai = {};
    const valid = [];
    modalState.items.forEach(function (item) {
      if (!item.itemId) return;
      terpakai[item.itemId] = (terpakai[item.itemId] || 0) + 1;
      if (Number.isInteger(Number(item.qty)) && Number(item.qty) > 0) valid.push({ itemId: item.itemId, qty: Number(item.qty) });
    });
    const ganda = Object.keys(terpakai).filter(function (k) { return terpakai[k] > 1; });
    let html = '';
    if (ganda.length) {
      html += '<div class="peringatan">Barang yang sama muncul lebih dari satu baris: ' +
        ganda.map(function (k) { return escapeHtml(namaItem(k)); }).join(', ') + '. Gabungkan jumlahnya sebelum menyimpan.</div>';
    }
    const kurang=periksaStokServis(valid);
    html += htmlPeringatanStokSj(kurang);
    isiElemen('peringatan-stok-lks', html);
    const invalid=modalState.items.some(i=>i.itemId&&(!Number.isInteger(Number(i.qty))||Number(i.qty)<=0));
    isiElemen('lks-part-summary','<strong>'+valid.length+' baris sparepart</strong><span>'+(ganda.length?'Gabungkan barang ganda':invalid?'Periksa jumlah':kurang.length?'Stok belum cukup':valid.length?'Stok saat ini mencukupi':'Tanpa sparepart')+'</span>');
    const f=document.querySelector('form[data-form="lks"]');
    if(f){const e=f.elements;const data=Object.fromEntries(new FormData(f));data.partDipakai=kumpulkanItemForm();const pesan=validasiLaporanServis(data)
        ||validasiKelengkapanFinal(data)||(kurang.length?'Stok sparepart belum mencukupi':'');isiElemen('lks-readiness',
          '<div class="prod-result '+(pesan?'':'prod-ready')+'"><strong>'+(pesan?'Persiapan penerbitan':'Siap untuk disimpan dan diterbitkan')
          +'</strong><p>'+escapeHtml(pesan||'Data saat ini lengkap. Simpan draft sebelum menerbitkan.')+'</p></div>');}
  }
}

function kumpulkanItemForm() {
  return modalState.items.filter(function (item) {
    return item.itemId;
  }).map(function (item) {
    const hasil = { itemId: item.itemId, qty: Number(item.qty) };
    if (modalState.jenis === 'sph') hasil.harga = Number(item.harga) || 0;
    else if (modalState.jenis === 'sj') hasil.sn = item.sn || '';
    return hasil;
  });
}

function tanganiInputBaris(target) {
  if (!modalState || !modalState.items) return;
  const baris = target.closest('[data-baris]');
  const field = target.dataset.field;
  if (!baris || !field) return;
  const item = modalState.items[Number(baris.dataset.baris)];
  if (!item) return;
  item[field] = target.value;
  const stock = baris.querySelector('[data-doc-stock]');
  if (stock) stock.textContent=docItemInfo(item);
  perbaruiRingkasanForm();
}