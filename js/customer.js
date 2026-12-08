const INTERVAL_ORDER_DEFAULT = 30;
const PERIODE_TREN_HARI = 90;
const AMBANG_TREN_TURUN = -30;
const KATEGORI_CAIRAN = 'Barang Jadi (Cairan)';

const STATUS_CUSTOMER = {
  PERLU_FOLLOW_UP: 'Perlu Follow Up',
  DITUNDA: 'Ditunda',
  BELUM_ORDER: 'Belum Ada Order',
  NORMAL: 'Normal',
  NONAKTIF: 'Nonaktif'
};

const URUTAN_STATUS_CUSTOMER = [
  STATUS_CUSTOMER.PERLU_FOLLOW_UP,
  STATUS_CUSTOMER.DITUNDA,
  STATUS_CUSTOMER.BELUM_ORDER,
  STATUS_CUSTOMER.NORMAL,
  STATUS_CUSTOMER.NONAKTIF
];

const OPSI_PANTAU = [
  { nilai: 'cairan', label: 'Cairan (solvent, cleaner, make up)' },
  { nilai: 'semua', label: 'Semua barang' }
];

const ALASAN_FOLLOW_UP = [
  'Stok customer masih ada',
  'Produksi customer menurun',
  'Pindah ke pemasok lain',
  'Masalah harga',
  'Keluhan kualitas atau mesin',
  'Tutup atau libur sementara',
  'Belum dihubungi',
  'Lainnya'
];

function normalisasiNama(teks) {
  return String(teks || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseIsoUtc(iso) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!cocok) return null;
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]) - 1;
  const hari = Number(cocok[3]);
  const waktu = Date.UTC(tahun, bulan, hari);
  const d = new Date(waktu);
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan || d.getUTCDate() !== hari) return null;
  return waktu;
}

function selisihHariIso(dari, ke) {
  const a = parseIsoUtc(dari);
  const b = parseIsoUtc(ke);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86400000);
}

function geserHariIso(iso, jumlahHari) {
  const waktu = parseIsoUtc(iso);
  if (waktu === null) return '';
  return new Date(waktu + jumlahHari * 86400000).toISOString().slice(0, 10);
}

function intervalCustomer(customer) {
  const nilai = Number(customer.intervalOrderHari);
  return Number.isInteger(nilai) && nilai > 0 ? nilai : INTERVAL_ORDER_DEFAULT;
}

function kunciNamaCustomer(customer) {
  const kunci = [normalisasiNama(customer.nama)];
  String(customer.alias || '').split(/[,;\n]/).forEach(function (a) {
    kunci.push(normalisasiNama(a));
  });
  return kunci.filter(Boolean);
}

function cocokKlien(customer, dokumen) {
  if (dokumen.customerId && dokumen.customerId === customer.id) return true;
  const kunci = normalisasiNama(dokumen.klien);
  return kunci !== '' && kunciNamaCustomer(customer).indexOf(kunci) >= 0;
}

function urutTanggalMenurun(a, b) {
  if (a.tanggal === b.tanggal) return a.id < b.id ? 1 : -1;
  return a.tanggal < b.tanggal ? 1 : -1;
}

function getSuratJalanFinalCustomer(customer) {
  return dataApp.deliveryOrders
    .filter(function (sj) { return sj.status === 'Final' && cocokKlien(customer, sj); })
    .sort(urutTanggalMenurun);
}

function qtyCairanSuratJalan(sj) {
  return (sj.items || []).reduce(function (total, item) {
    const master = cariRecord('masterItems', item.itemId);
    if (master && master.kategori === KATEGORI_CAIRAN) return total + (Number(item.qty) || 0);
    return total;
  }, 0);
}

function getRiwayatFollowUp(customerId) {
  return dataApp.followUps
    .filter(function (f) { return f.customerId === customerId; })
    .sort(urutTanggalMenurun);
}

function getRiwayatOrderCustomer(customerId, batas) {
  const customer = cariRecord('customers', customerId);
  if (!customer) return [];
  const daftar = getSuratJalanFinalCustomer(customer);
  return batas ? daftar.slice(0, batas) : daftar;
}

function getRiwayatServisCustomer(customerId) {
  const customer = cariRecord('customers', customerId);
  if (!customer) return [];
  return dataApp.serviceReports
    .filter(function (r) { return cocokKlien(customer, r); })
    .sort(urutTanggalMenurun);
}

function cocokInvoiceCustomer(customer, invoice) {
  if (invoice.customerId) return invoice.customerId === customer.id;
  return cocokKlien(customer, invoice);
}

function getRiwayatInvoiceCustomer(customerId, batas) {
  const customer = cariRecord('customers', customerId);
  if (!customer) return [];
  const daftar = (dataApp.invoices || [])
    .filter(function (inv) { return cocokInvoiceCustomer(customer, inv); })
    .sort(urutTanggalMenurun);
  return batas ? daftar.slice(0, batas) : daftar;
}

function hitungRingkasanTagihanCustomer(customer, hariIni) {
  const hari = hariIni || tanggalHariIni();
  const hasil = {
    jumlahDraft: 0,
    jumlahFinal: 0,
    jumlahBelumLunas: 0,
    jumlahLunas: 0,
    jumlahJatuhTempo: 0,
    totalTagihan: 0,
    totalBelumLunas: 0,
    totalLunas: 0,
    totalJatuhTempo: 0
  };
  (dataApp.invoices || []).forEach(function (inv) {
    if (!cocokInvoiceCustomer(customer, inv)) return;
    if (inv.status === 'Draft') {
      hasil.jumlahDraft += 1;
      return;
    }
    if (inv.status !== 'Final') return;
    const nilai = Number(inv.grandTotal);
    const total = Number.isSafeInteger(nilai) && nilai >= 0 ? nilai : 0;
    hasil.jumlahFinal += 1;
    hasil.totalTagihan += total;
    if (inv.statusPembayaran === 'Lunas') {
      hasil.jumlahLunas += 1;
      hasil.totalLunas += total;
      return;
    }
    hasil.jumlahBelumLunas += 1;
    hasil.totalBelumLunas += total;
    if (parseIsoUtc(inv.jatuhTempo) !== null && inv.jatuhTempo < hari) {
      hasil.jumlahJatuhTempo += 1;
      hasil.totalJatuhTempo += total;
    }
  });
  return hasil;
}

function hitungTrenCustomer(customer, hariIni) {
  const sj = getSuratJalanFinalCustomer(customer);
  let sekarang = 0;
  let sebelumnya = 0;
  sj.forEach(function (d) {
    const umur = selisihHariIso(d.tanggal, hariIni);
    if (umur === null || umur < 0) return;
    if (umur < PERIODE_TREN_HARI) sekarang += qtyCairanSuratJalan(d);
    else if (umur < PERIODE_TREN_HARI * 2) sebelumnya += qtyCairanSuratJalan(d);
  });
  const persen = sebelumnya > 0 ? Math.round(((sekarang - sebelumnya) / sebelumnya) * 100) : null;
  return {
    sekarang: sekarang,
    sebelumnya: sebelumnya,
    persen: persen,
    menurun: persen !== null && persen <= AMBANG_TREN_TURUN
  };
}

function hitungRingkasanCustomer(customer, hariIni) {
  const hari = hariIni || tanggalHariIni();
  const interval = intervalCustomer(customer);
  const semua = getSuratJalanFinalCustomer(customer);
  const cairan = semua.filter(function (sj) { return qtyCairanSuratJalan(sj) > 0; });
  const basis = customer.pantau === 'semua' ? semua : cairan;
  const terakhirOrder = basis.length ? basis[0].tanggal : '';
  const hariSejak = terakhirOrder ? selisihHariIso(terakhirOrder, hari) : null;
  const followUpTerakhir = getRiwayatFollowUp(customer.id)[0] || null;

  let status;
  if (customer.aktif === false) {
    status = STATUS_CUSTOMER.NONAKTIF;
  } else if (!terakhirOrder) {
    status = STATUS_CUSTOMER.BELUM_ORDER;
  } else if (hariSejak <= interval) {
    status = STATUS_CUSTOMER.NORMAL;
  } else if (
    followUpTerakhir &&
    followUpTerakhir.tanggal >= terakhirOrder &&
    followUpTerakhir.tanggalFollowUpBerikut &&
    followUpTerakhir.tanggalFollowUpBerikut >= hari
  ) {
    status = STATUS_CUSTOMER.DITUNDA;
  } else {
    status = STATUS_CUSTOMER.PERLU_FOLLOW_UP;
  }

  return {
    status: status,
    interval: interval,
    terakhirOrder: terakhirOrder,
    hariSejak: hariSejak,
    hariTerlambat: hariSejak !== null && hariSejak > interval ? hariSejak - interval : 0,
    jadwalOrderBerikut: terakhirOrder ? geserHariIso(terakhirOrder, interval) : '',
    jumlahOrder: basis.length,
    followUpTerakhir: followUpTerakhir,
    tren: hitungTrenCustomer(customer, hari),
    tagihan: hitungRingkasanTagihanCustomer(customer, hari)
  };
}

function getDaftarCustomer(filter) {
  const f = filter || {};
  const kata = String(f.cari || '').trim().toLowerCase();
  const hari = tanggalHariIni();
  return dataApp.customers
    .filter(function (c) {
      if (!kata) return true;
      return (c.nama + ' ' + (c.alias || '') + ' ' + (c.pic || '')).toLowerCase().indexOf(kata) >= 0;
    })
    .map(function (c) { return { customer: c, ringkasan: hitungRingkasanCustomer(c, hari) }; })
    .filter(function (r) { return !f.status || r.ringkasan.status === f.status; })
    .sort(function (a, b) {
      const sa = URUTAN_STATUS_CUSTOMER.indexOf(a.ringkasan.status);
      const sb = URUTAN_STATUS_CUSTOMER.indexOf(b.ringkasan.status);
      if (sa !== sb) return sa - sb;
      if (a.ringkasan.hariTerlambat !== b.ringkasan.hariTerlambat) return b.ringkasan.hariTerlambat - a.ringkasan.hariTerlambat;
      return a.customer.nama.toLowerCase() < b.customer.nama.toLowerCase() ? -1 : 1;
    });
}

function getCustomerPerluFollowUp() {
  return getDaftarCustomer({ status: STATUS_CUSTOMER.PERLU_FOLLOW_UP });
}

function getRingkasanMonitoring() {
  const hasil = { total: 0, menurun: 0 };
  URUTAN_STATUS_CUSTOMER.forEach(function (s) { hasil[s] = 0; });
  getDaftarCustomer().forEach(function (r) {
    hasil.total += 1;
    hasil[r.ringkasan.status] += 1;
    if (r.ringkasan.status !== STATUS_CUSTOMER.NONAKTIF && r.ringkasan.tren.menurun) hasil.menurun += 1;
  });
  return hasil;
}

function customerPunyaRiwayat(customer) {
  return dataApp.deliveryOrders.some(function (d) { return cocokKlien(customer, d); }) ||
    dataApp.quotations.some(function (q) { return cocokKlien(customer, q); }) ||
    dataApp.serviceReports.some(function (r) { return cocokKlien(customer, r); }) ||
    (dataApp.invoices || []).some(function (inv) { return cocokInvoiceCustomer(customer, inv); });
}

function bersihkanDigitPajak(nilai) {
  return String(nilai === undefined || nilai === null ? '' : nilai).replace(/[\s.\-]/g, '');
}

function validasiIdentitasPajak(npwp, nitku) {
  if (npwp && !/^\d{16}$/.test(npwp)) return 'NPWP harus 16 digit angka';
  if (nitku && !/^\d{22}$/.test(nitku)) return 'NITKU harus 22 digit angka (NPWP 16 digit ditambah 6 digit)';
  if (nitku && !npwp) return 'Isi NPWP 16 digit sebelum mengisi NITKU';
  if (nitku && nitku.slice(0, 16) !== npwp) return '16 digit pertama NITKU harus sama dengan NPWP';
  return '';
}

async function simpanCustomer(data) {
  const nama = String(data.nama || '').trim().replace(/\s+/g, ' ');
  if (!nama) return { ok: false, pesan: 'Nama customer wajib diisi' };

  const mentah = data.intervalOrderHari === undefined || data.intervalOrderHari === '' ? INTERVAL_ORDER_DEFAULT : data.intervalOrderHari;
  const interval = Number(mentah);
  if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
    return { ok: false, pesan: 'Batas hari tanpa order harus bilangan bulat antara 1 dan 365' };
  }

  const pantau = data.pantau || 'cairan';
  if (!OPSI_PANTAU.some(function (o) { return o.nilai === pantau; })) {
    return { ok: false, pesan: 'Jenis pantauan tidak valid' };
  }

  const lama = data.id ? cariRecord('customers', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Customer tidak ditemukan' };

  const npwp = bersihkanDigitPajak(data.npwp === undefined ? (lama ? lama.npwp : '') : data.npwp);
  const nitku = bersihkanDigitPajak(data.nitku === undefined ? (lama ? lama.nitku : '') : data.nitku);
  const pesanPajak = validasiIdentitasPajak(npwp, nitku);
  if (pesanPajak) return { ok: false, pesan: pesanPajak };

  const kunci = normalisasiNama(nama);
  const kembar = dataApp.customers.some(function (c) {
    return (!lama || c.id !== lama.id) && normalisasiNama(c.nama) === kunci;
  });
  if (kembar) return { ok: false, pesan: 'Customer dengan nama tersebut sudah ada' };

  let alias = String(data.alias === undefined ? (lama ? lama.alias : '') : data.alias).trim();
  if (lama && lama.nama !== nama) {
    const daftarAlias = alias ? alias.split(/[,;\n]/).map(function (a) { return a.trim(); }) : [];
    if (daftarAlias.indexOf(lama.nama) < 0) daftarAlias.push(lama.nama);
    alias = daftarAlias.filter(Boolean).join(', ');
  }

  const record = Object.assign({}, lama || {}, {
    id: lama ? lama.id : buatId('customers'),
    nama: nama,
    alias: alias,
    alamat: String(data.alamat === undefined ? (lama ? lama.alamat : '') : data.alamat).trim(),
    pic: String(data.pic === undefined ? (lama ? lama.pic : '') : data.pic).trim(),
    telepon: String(data.telepon === undefined ? (lama ? lama.telepon : '') : data.telepon).trim(),
    npwp: npwp,
    nitku: nitku,
    catatan: String(data.catatan === undefined ? (lama ? lama.catatan : '') : data.catatan).trim(),
    intervalOrderHari: interval,
    pantau: pantau,
    aktif: data.aktif === undefined ? (lama ? lama.aktif !== false : true) : data.aktif !== false,
    dibuatPada: lama && lama.dibuatPada ? lama.dibuatPada : tanggalHariIni()
  });

  try {
    const tersimpan = await simpanRecord('customers', record);
    return { ok: true, pesan: 'Customer tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan customer: ' + err.message };
  }
}

async function ubahStatusAktifCustomer(id, aktif) {
  const customer = cariRecord('customers', id);
  if (!customer) return { ok: false, pesan: 'Customer tidak ditemukan' };
  try {
    const tersimpan = await simpanRecord('customers', Object.assign({}, customer, { aktif: aktif !== false }));
    return { ok: true, pesan: aktif !== false ? 'Customer diaktifkan' : 'Customer dinonaktifkan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal mengubah status customer: ' + err.message };
  }
}

async function hapusCustomer(id) {
  const customer = cariRecord('customers', id);
  if (!customer) return { ok: false, pesan: 'Customer tidak ditemukan' };
  if (customerPunyaRiwayat(customer)) {
    return { ok: false, pesan: 'Customer sudah punya riwayat dokumen. Nonaktifkan saja agar riwayat tetap tersimpan.' };
  }
  const tulisan = {};
  tulisan['customers/' + id] = null;
  getRiwayatFollowUp(id).forEach(function (f) { tulisan['followUps/' + f.id] = null; });
  try {
    await refData().update(tulisan);
    Object.keys(tulisan).forEach(function (path) { sinkronLokalDariPath(path, null); });
    return { ok: true, pesan: 'Customer dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus customer: ' + err.message };
  }
}

async function simpanFollowUp(data) {
  const customer = cariRecord('customers', data.customerId);
  if (!customer) return { ok: false, pesan: 'Customer tidak ditemukan' };

  const tanggal = data.tanggal || tanggalHariIni();
  if (parseIsoUtc(tanggal) === null) return { ok: false, pesan: 'Tanggal follow up tidak valid' };

  const alasan = String(data.alasan || '').trim();
  if (!alasan) return { ok: false, pesan: 'Alasan wajib dipilih' };

  const berikut = String(data.tanggalFollowUpBerikut || '').trim();
  if (berikut) {
    if (parseIsoUtc(berikut) === null) return { ok: false, pesan: 'Tanggal follow up berikutnya tidak valid' };
    if (berikut < tanggal) return { ok: false, pesan: 'Tanggal follow up berikutnya tidak boleh sebelum tanggal follow up' };
  }

  const lama = data.id ? cariRecord('followUps', data.id) : null;
  if (data.id && !lama) return { ok: false, pesan: 'Catatan follow up tidak ditemukan' };

  const record = {
    id: lama ? lama.id : buatId('followUps'),
    customerId: customer.id,
    tanggal: tanggal,
    petugas: String(data.petugas || '').trim(),
    alasan: alasan,
    hasil: String(data.hasil || '').trim(),
    tanggalFollowUpBerikut: berikut
  };

  try {
    const tersimpan = await simpanRecord('followUps', record);
    return { ok: true, pesan: 'Catatan follow up tersimpan', data: tersimpan };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menyimpan follow up: ' + err.message };
  }
}

async function hapusFollowUp(id) {
  const follow = cariRecord('followUps', id);
  if (!follow) return { ok: false, pesan: 'Catatan follow up tidak ditemukan' };
  try {
    await hapusRecord('followUps', id);
    return { ok: true, pesan: 'Catatan follow up dihapus' };
  } catch (err) {
    return { ok: false, pesan: 'Gagal menghapus follow up: ' + err.message };
  }
}