// Ikon garis untuk navigasi dan daftar operasional.
const GARIS = {
  dashboard: 'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
  stok: 'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M8 4.3l9 5',
  produksi: 'M3 21V4h4l1 9 6-4v4l7-4v12ZM7 17h1m4 0h1m4 0h1',
  dokumen: 'M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6m-6 4h5',
  customer:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 ' +
    '0ZM16 3.5a4 4 0 0 1 0 7.5m2 3a5 5 0 0 1 4 5v2',
  keuangan: 'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v13q0 2 2 2h15V8M21 12h-5v5h5Z',
  'surat-jalan':
    'M5 18H2V5h12v13H9m5-9h4l4 5v4h-2m-4 0h-2M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm11 ' +
    '0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  'laporan-servis': 'M21 6a6 6 0 0 1-8 8l-7 7a2.8 2.8 0 0 1-4-4l7-7a6 6 0 0 1 8-8l-4 4 4 4Z',
  invoice: 'M5 22V2l3 2 4-2 4 2 3-2v20l-3-2-4 2-4-2ZM9 9h6m-6 4h6',
  cari: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  bawah: 'M6 9l6 6 6-6',
  kalender: 'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18M8 15h2',
};
function ikonGaris(nama) {
  return (
    '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" ' +
    'stroke-linecap="round"><path d="' +
    (GARIS[nama] || GARIS.dokumen) +
    '"/></svg>'
  );
}

export { ikonGaris };
