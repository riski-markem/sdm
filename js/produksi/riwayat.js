import { escapeHtml, formatTanggalIndonesia } from '../dokumen/format.js';
import { fieldHtml, isiElemen, namaItem, opsiSelect, tabelHtml } from '../inti/elemen.js';
import { bukaModal } from '../inti/modal.js';
import { uiState } from '../inti/state.js';
import { getRiwayatProduksi } from './log.js';
import { formatAngka, tanggalHariIni } from './perhitungan.js';

function ringkasLogProduksi(log) {
  if (Array.isArray(log.baris)) {
    return {
      masukan: formatAngka(log.totalKgTerpakai || 0) + ' Kg',
      hasil: formatAngka(log.qtyProduksi || 0),
      sisa: '-',
    };
  }
  const drigen = Number(log.qtyDrigen || 0);
  const unit = Number(log.qtyUnit || 0);
  let masukan = '-';
  if (drigen > 0) masukan = formatAngka(drigen) + ' drigen';
  else if (unit > 0) masukan = formatAngka(unit) + ' unit';
  const sisa = drigen > 0 ? formatAngka(log.sisaKg || 0) + ' Kg' : '-';
  return { masukan: masukan, hasil: formatAngka(log.qtyProduksi || 0), sisa: sisa };
}

function namaProdukLog(log) {
  if (Array.isArray(log.baris)) {
    return log.baris
      .map(function (b) {
        return namaItem(b.produkJadiId) + ' (' + formatAngka(b.qtyProduksi) + ')';
      })
      .join(', ');
  }
  return namaItem(log.produkJadiId);
}

function isiRiwayatProduksi() {
  const filter = uiState.produksiRiwayat;
  const hari = tanggalHariIni();
  const query = filter.cari.trim().toLowerCase();
  const semua = getRiwayatProduksi().filter(function (l) {
    const t = String(l.tanggal || '');
    if (filter.periode === 'hari' && t !== hari) return false;
    if (filter.periode === 'bulan' && t.slice(0, 7) !== hari.slice(0, 7)) return false;
    return (
      !query ||
      [namaProdukLog(l), l.pic, t, formatTanggalIndonesia(t)]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  });
  const logs = semua.slice(0, 50);
  const rows = logs.map(function (l) {
    const r = ringkasLogProduksi(l);
    return [
      formatTanggalIndonesia(l.tanggal),
      escapeHtml(namaProdukLog(l)),
      escapeHtml(r.masukan),
      escapeHtml(r.hasil),
      escapeHtml(r.sisa),
      escapeHtml(l.pic || '-'),
    ];
  });
  const cards = logs
    .map(function (l) {
      const r = ringkasLogProduksi(l);
      return (
        '<article class="prod-log"><div><span>' +
        formatTanggalIndonesia(l.tanggal) +
        '</span><strong>' +
        escapeHtml(namaProdukLog(l)) +
        '</strong><small>PIC: ' +
        escapeHtml(l.pic || '-') +
        '</small></div><div><strong>' +
        escapeHtml(r.hasil) +
        ' unit</strong><small>' +
        escapeHtml(r.masukan) +
        (r.sisa !== '-' ? ', sisa ' + escapeHtml(r.sisa) : '') +
        '</small></div></article>'
      );
    })
    .join('');
  const tabel = logs.length
    ? '<div class="prod-history-desktop">' +
      tabelHtml(
        [
          { label: 'Tanggal' },
          { label: 'Produk' },
          { label: 'Masukan', kelas: 'angka' },
          { label: 'Hasil', kelas: 'angka' },
          { label: 'Sisa terbuang', kelas: 'angka' },
          { label: 'PIC' },
        ],
        rows,
        ''
      ) +
      '</div><div class="prod-history-mobile">' +
      cards +
      '</div>'
    : '<div class="kosong">Tidak ada transaksi sesuai filter.</div>';
  isiElemen(
    'isi-riwayat-produksi',
    '<p class="prod-count">Menampilkan ' +
      logs.length +
      ' dari ' +
      semua.length +
      ' transaksi (maks. 50 terbaru)</p>' +
      tabel
  );
}

function bukaRiwayatProduksi() {
  const riwayat = uiState.produksiRiwayat;
  const html =
    '<div class="prod-history-controls"><label class="field">' +
    '<span class="field-label">Cari riwayat</span>' +
    ('<input type="search" class="input" data-filter="prod-cari" ' +
      'placeholder="Produk, PIC, tanggal…" value="') +
    escapeHtml(riwayat.cari) +
    '"></label>' +
    fieldHtml(
      'Periode',
      '<select class="input" data-filter="prod-periode">' +
        opsiSelect(
          [
            { nilai: 'hari', label: 'Hari ini' },
            { nilai: 'bulan', label: 'Bulan ini' },
          ],
          riwayat.periode,
          'Semua tanggal'
        ) +
        '</select>'
    ) +
    '</div><div id="isi-riwayat-produksi"></div>';
  bukaModal('Riwayat produksi', html, { jenis: 'riwayat-produksi' });
  isiRiwayatProduksi();
}

export { bukaRiwayatProduksi, isiRiwayatProduksi };
