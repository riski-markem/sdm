const KATEGORI_BARANG = [
  'Bahan Baku (Bulk)',
  'Kemasan Kosong',
  'Barang Jadi (Cairan)',
  'Barang Jadi (Tinta)',
  'Consumables & Chip',
  'Sparepart & Aksesoris',
  'Unit Mesin',
  'Unit Mesin & Aksesoris'
];

const PPN_RATE = 0.11;
const MASA_BERLAKU_HARI = 14;
const BERAT_DRIGEN_KG = 25;

function buatItemMaster(kode, nama, kategori, satuan) {
  return {
    id: kode,
    kode: kode,
    nama: nama,
    kategori: kategori,
    satuan: satuan,
    seri: '',
    stok: 0,
    minStok: 0,
    hargaDefault: 0
  };
}

const MASTER_ITEMS_AWAL = [
  buatItemMaster('BB-001', 'Drigen Bahan Baku (25 kg)', 'Bahan Baku (Bulk)', 'Kg'),
  buatItemMaster('ITM-01', 'TIJ X-Jet BP Series', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-02', 'Chip BP Series', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-03', 'Tinta CIJ Linx', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-04', 'Cleaner (1 Liter)', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-05', 'Botol Cleaner', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-06', 'Solvent CIJ Linx (500ml)', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-07', 'CIJ Aricode', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-08', 'Botol Solvent Aricode', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-09', 'Solvent Aricode (700ml)', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-10', 'Tinta Aricode', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-11', 'Conveyor Belt', 'Unit Mesin & Aksesoris', 'Unit'),
  buatItemMaster('ITM-12', 'Cartridge 2590', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-13', 'Botol Solvent CIJ Linx', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-14', 'Cartridge 1 Inch Waterbase', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-15', 'Cartridge X-02', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-16', 'Tinta Kuning Aricode', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-17', 'Tinta 2 Warna Aricode', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-18', 'Tinta CIJ Linx 8900 x 1014', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-19', 'Tinta CIJ Linx 8900 x 1240', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-20', 'Botol Solvent CIJ Linx 8900', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-21', 'Cartridge X-02 Plus', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-22', 'Sticker Cleaner', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-23', 'Cartridge 1 Inch', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-24', 'Sticker Solvent Linx', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-25', 'Sticker X-01', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-26', 'Sticker X-02', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-27', 'Sticker X-03', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-28', 'Cartridge 1/2 Inch X-01', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-29', 'Cartridge 1/2 Inch X-02', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-30', 'Cartridge 1 Inch X-03', 'Barang Jadi (Tinta)', 'Cartridge')
];

const BOM_RECIPES_AWAL = [
  {
    id: 'BOM-01',
    jenis: 'cairan',
    produkJadiId: 'ITM-06',
    bulkId: 'BB-001',
    takaranKg: 0.45,
    botolId: 'ITM-13',
    qtyBotol: 1,
    stickerId: 'ITM-24',
    qtySticker: 1
  },
  {
    id: 'BOM-02',
    jenis: 'cairan',
    produkJadiId: 'ITM-09',
    bulkId: 'BB-001',
    takaranKg: 0.63,
    botolId: 'ITM-08',
    qtyBotol: 1,
    stickerId: null,
    qtySticker: 0
  },
  {
    id: 'BOM-03',
    jenis: 'cairan',
    produkJadiId: 'ITM-04',
    bulkId: 'BB-001',
    takaranKg: 0.9,
    botolId: 'ITM-05',
    qtyBotol: 1,
    stickerId: 'ITM-22',
    qtySticker: 1
  },
  {
    id: 'BOM-04',
    jenis: 'perakitan',
    produkJadiId: 'ITM-28',
    komponen: [
      { itemId: 'ITM-02', qty: 1 },
      { itemId: 'ITM-12', qty: 1 },
      { itemId: 'ITM-25', qty: 1 }
    ]
  },
  {
    id: 'BOM-05',
    jenis: 'perakitan',
    produkJadiId: 'ITM-29',
    komponen: [
      { itemId: 'ITM-02', qty: 1 },
      { itemId: 'ITM-15', qty: 1 },
      { itemId: 'ITM-26', qty: 1 }
    ]
  },
  {
    id: 'BOM-06',
    jenis: 'perakitan',
    produkJadiId: 'ITM-30',
    komponen: [
      { itemId: 'ITM-02', qty: 1 },
      { itemId: 'ITM-23', qty: 1 },
      { itemId: 'ITM-27', qty: 1 }
    ]
  }
];

function getMasterItemsAwal() {
  return JSON.parse(JSON.stringify(MASTER_ITEMS_AWAL));
}

function getBomRecipesAwal() {
  return JSON.parse(JSON.stringify(BOM_RECIPES_AWAL));
}

const SIFAT_BIAYA = ['tetap', 'variabel', 'insidentil'];

const KATEGORI_BIAYA_AWAL = [
  { id: 'BY-01', nama: 'Gaji Karyawan COODING 1', jenis: 'biaya', kelompok: 'operasional', sifat: 'tetap', nominalTetap: 15000000, perluPersetujuan: false, aktif: true },
  { id: 'BY-02', nama: 'Gaji Karyawan', jenis: 'biaya', kelompok: 'operasional', sifat: 'tetap', nominalTetap: 2000000, perluPersetujuan: false, aktif: true },
  { id: 'BY-03', nama: 'Sewa Kendaraan', jenis: 'biaya', kelompok: 'operasional', sifat: 'tetap', nominalTetap: 3900000, perluPersetujuan: false, aktif: true },
  { id: 'BY-04', nama: 'Beban Tunjangan Kesehatan', jenis: 'biaya', kelompok: 'operasional', sifat: 'tetap', nominalTetap: -285000, perluPersetujuan: false, aktif: true },
  { id: 'BY-05', nama: 'Komisi Sales COODING', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-06', nama: 'Biaya Perjalanan Dinas COODING', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-07', nama: 'Biaya Ekspedisi COODING', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-08', nama: 'Biaya Peralatan COODING', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-09', nama: 'Biaya Direksi COODING', jenis: 'biaya', kelompok: 'operasional', sifat: 'insidentil', nominalTetap: null, perluPersetujuan: true, aktif: true },
  { id: 'BY-10', nama: 'Biaya Administrasi Bank', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-11', nama: 'Biaya Bensin / Tol / Parkir', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-12', nama: 'Biaya Lain-lain', jenis: 'biaya', kelompok: 'lain', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-13', nama: 'Gaji Karyawan COODING 2', jenis: 'biaya', kelompok: 'operasional', sifat: 'tetap', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-14', nama: 'Biaya Makan / Minum COODING', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'BY-15', nama: 'Biaya Perbaikan Peralatan Kantor', jenis: 'biaya', kelompok: 'operasional', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true },
  { id: 'PD-01', nama: 'Pendapatan Lain-lain', jenis: 'pendapatan', kelompok: 'lain', sifat: 'variabel', nominalTetap: null, perluPersetujuan: false, aktif: true }
];

function getKategoriBiayaAwal() {
  return JSON.parse(JSON.stringify(KATEGORI_BIAYA_AWAL));
}
