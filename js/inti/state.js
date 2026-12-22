const TAB_APLIKASI = [
  { id: 'dashboard', label: 'Beranda' },
  { id: 'stok', label: 'Stok' },
  { id: 'produksi', label: 'Produksi' },
  { id: 'dokumen', label: 'Dokumen' },
  { id: 'customer', label: 'Customer' },
  { id: 'keuangan', label: 'Keuangan' },
];

const SUB_DOKUMEN = [
  { id: 'penawaran', label: 'Penawaran' },
  { id: 'surat-jalan', label: 'Surat Jalan' },
  { id: 'laporan-servis', label: 'Laporan Servis' },
  { id: 'invoice', label: 'Invoice' },
];

const KLIEN_MANUAL = '__manual';

const SATUAN_BARANG = ['Pcs', 'Unit', 'Botol', 'Cartridge', 'Set', 'Kg'];

const uiState = {
  tab: 'dashboard',
  stok: { cari: '', kategori: '', status: '', urut: 'kode' },
  invoice: { pembayaran: '', jatuhTempo: false },
  laporanServis: { follow: '' },
  customer: { cari: '', status: '', tren: '', urut: 'prioritas' },
  dokumen: { sub: '', cari: '', draft: false },
  petugas: '',
  produksiProdukId: '',
  produksiRiwayat: { cari: '', periode: '' },
  online: null,
  keuangan: { sub: 'laporan', bulan: '', tahun: 0 },
  siap: false,
};

export { KLIEN_MANUAL, SATUAN_BARANG, SUB_DOKUMEN, TAB_APLIKASI, uiState };
