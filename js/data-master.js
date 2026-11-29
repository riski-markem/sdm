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
    stok: 0,
    minStok: 0,
    hargaDefault: 0
  };
}

const MASTER_ITEMS_AWAL = [
  buatItemMaster('BB-001', 'Drigen Bahan Baku (25 kg)', 'Bahan Baku (Bulk)', 'Kg'),
  buatItemMaster('ITM-01', 'Anti Collision Braket', 'Sparepart & Aksesoris', 'Pcs'),
  buatItemMaster('ITM-02', 'Botol Make Up Aricode', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-03', 'Botol Solvent CIJ Linx 8900', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-04', 'Botol Tinta Aricode', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-05', 'Chip 1014', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-06', 'Chip BP Series', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-07', 'Chip LBX Series', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-08', 'Chip Solvent 1505', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-09', 'CIJ Aricode', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-10', 'Cleaner (1 Liter)', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-11', 'Cleaner V901', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-12', 'Conveyor Belt', 'Unit Mesin & Aksesoris', 'Unit'),
  buatItemMaster('ITM-13', 'Encorder 2500 Pulse', 'Sparepart & Aksesoris', 'Pcs'),
  buatItemMaster('ITM-14', 'Filter 3 Way', 'Sparepart & Aksesoris', 'Pcs'),
  buatItemMaster('ITM-15', 'Ink Deep Tube', 'Sparepart & Aksesoris', 'Pcs'),
  buatItemMaster('ITM-16', 'Inkjet Printer BP1', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-17', 'Jerigen 1 Liter', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-18', 'Linx Dumper Filter', 'Sparepart & Aksesoris', 'Pcs'),
  buatItemMaster('ITM-19', 'Make Up Aricode', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-20', 'Mesin Laser CO2 30W', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-21', 'Mesin TIJ Anser X1', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-22', 'Mini Printer', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-23', 'Print Head', 'Sparepart & Aksesoris', 'Pcs'),
  buatItemMaster('ITM-24', 'Solvent CIJ Linx (500ml)', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-25', 'Solvent CIJ Linx 8900', 'Barang Jadi (Cairan)', 'Botol'),
  buatItemMaster('ITM-26', 'Sticker Cleaner', 'Kemasan Kosong', 'Pcs'),
  buatItemMaster('ITM-27', 'TIJ Anser U2', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-28', 'TIJ LBX Pro 2Head', 'Unit Mesin', 'Unit'),
  buatItemMaster('ITM-29', 'Tinta 1 Inch', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-30', 'Tinta 1 Inch Waterbase', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-31', 'Tinta 2 Warna Aricode', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-32', 'Tinta Aricode', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-33', 'Tinta CIJ Linx', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-34', 'Tinta CIJ Linx 8900*1014', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-35', 'Tinta CIJ Linx 8900*1240', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-36', 'Tinta Kuning Aricode', 'Barang Jadi (Tinta)', 'Botol'),
  buatItemMaster('ITM-37', 'Tinta TIJ 2590', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-38', 'Tinta TIJ IQ 880', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-39', 'Tinta TIJ X-02', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-40', 'Tinta TIJ X-02 Plus', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-41', 'Tinta Video Jet V410-D', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-42', 'Tinta Video Jet V411-D', 'Barang Jadi (Tinta)', 'Cartridge'),
  buatItemMaster('ITM-43', 'Vacum Laser CO2', 'Unit Mesin & Aksesoris', 'Unit'),
  buatItemMaster('ITM-44', 'Video Jet Chip 410', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-45', 'Video Jet Chip 705', 'Consumables & Chip', 'Pcs'),
  buatItemMaster('ITM-46', 'Video Jet Chip 706', 'Consumables & Chip', 'Pcs')
];

const BOM_RECIPES_AWAL = [
  {
    id: 'BOM-01',
    produkJadiId: 'ITM-24',
    bulkId: 'BB-001',
    takaranKg: 0.45,
    botolId: 'ITM-03',
    qtyBotol: 1,
    stickerId: null,
    qtySticker: 0
  },
  {
    id: 'BOM-02',
    produkJadiId: 'ITM-19',
    bulkId: 'BB-001',
    takaranKg: 0.63,
    botolId: 'ITM-02',
    qtyBotol: 1,
    stickerId: null,
    qtySticker: 0
  },
  {
    id: 'BOM-03',
    produkJadiId: 'ITM-10',
    bulkId: 'BB-001',
    takaranKg: 0.9,
    botolId: 'ITM-17',
    qtyBotol: 1,
    stickerId: 'ITM-26',
    qtySticker: 1
  }
];

function getMasterItemsAwal() {
  return JSON.parse(JSON.stringify(MASTER_ITEMS_AWAL));
}

function getBomRecipesAwal() {
  return JSON.parse(JSON.stringify(BOM_RECIPES_AWAL));
}

function hitungEstimasiPerDrigen(takaranKg) {
  if (!takaranKg || takaranKg <= 0) return 0;
  return Math.floor(BERAT_DRIGEN_KG / takaranKg);
}