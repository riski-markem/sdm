import { idPenandatanganAman } from '../config/penandatangan.js';
import { bersihkanDigitPajak, validasiIdentitasPajak } from '../customer/operasi.js';
import { buatId, cariRecord } from '../data/penyimpanan.js';
import { TAMPIL_PPN, penawaranTampilPpn } from '../dokumen/pajak.js';
import {
  NET_PILIHAN_INV,
  SKEMA_INV,
  daftarInvoiceLokal,
  hitungTotalInvoice,
  invoiceKlienSama,
  invoiceUntukSuratJalan,
  skemaInvoice,
  tambahHariIso,
  tanggalInvoiceValid,
} from './aturan.js';

function siapkanRecordInvoice(data, lama) {
  if (!tanggalInvoiceValid(data.tanggal))
    return { ok: false, pesan: 'Tanggal Invoice tidak valid' };
  const skema = data.skema === undefined ? skemaInvoice(lama) : data.skema;
  if (!SKEMA_INV.includes(skema)) return { ok: false, pesan: 'Skema tagihan tidak dikenal' };
  const netMentah = data.netHari;
  const manual =
    netMentah === undefined ||
    netMentah === null ||
    netMentah === '' ||
    netMentah === 'manual';
  let netHari = null;
  let jatuhTempo = data.jatuhTempo;
  if (manual) {
    if (!tanggalInvoiceValid(jatuhTempo) || jatuhTempo < data.tanggal)
      return {
        ok: false,
        pesan: 'Jatuh tempo wajib diisi dan tidak boleh sebelum tanggal Invoice',
      };
  } else {
    netHari = Number(netMentah);
    if (!NET_PILIHAN_INV.includes(netHari))
      return { ok: false, pesan: 'Termin pembayaran tidak valid' };
    jatuhTempo = tambahHariIso(data.tanggal, netHari);
  }
  let diskonPersen = 0;
  let diskonHari = 0;
  const diskonMentah =
    data.diskonPersen === undefined || data.diskonPersen === null
      ? ''
      : String(data.diskonPersen).trim();
  if (diskonMentah !== '' && Number(diskonMentah) !== 0) {
    diskonPersen = Number(diskonMentah);
    diskonHari = Number(data.diskonHari);
    if (netHari === null || netHari <= 1)
      return {
        ok: false,
        pesan: 'Diskon bayar cepat hanya untuk termin NET lebih dari 1 hari',
      };
    if (
      !/^\d{1,2}(\.\d{1,2})?$/.test(diskonMentah) ||
      !(diskonPersen > 0 && diskonPersen <= 50)
    )
      return {
        ok: false,
        pesan: 'Persen diskon harus lebih dari 0 sampai 50 (maksimal dua desimal)',
      };
    if (!Number.isInteger(diskonHari) || diskonHari < 1 || diskonHari >= netHari)
      return {
        ok: false,
        pesan: 'Batas hari diskon harus bilangan bulat antara 1 dan NET dikurangi 1',
      };
  }
  const sjId = String(data.suratJalanId || '');
  const sj = sjId ? cariRecord('deliveryOrders', sjId) : null;
  if (sjId && (!sj || sj.status !== 'Final' || !sj.noSj))
    return { ok: false, pesan: 'Referensi Surat Jalan harus berstatus Final' };
  if (sjId && invoiceUntukSuratJalan(sjId, lama && lama.id))
    return { ok: false, pesan: 'Surat Jalan sudah memiliki Invoice' };
  const klien = String(sj ? sj.klien : data.klien || '').trim();
  if (!klien) return { ok: false, pesan: 'Nama klien wajib diisi' };
  if (!Array.isArray(data.items) || !data.items.length)
    return { ok: false, pesan: 'Minimal satu baris barang atau jasa wajib ditambahkan' };
  const jumlahSj = sj ? (sj.items || []).length : 0;
  if (sj && data.items.length < jumlahSj)
    return { ok: false, pesan: 'Daftar barang harus sesuai Surat Jalan' };
  const daftarItem = [];
  for (let i = 0; i < data.items.length; i++) {
    const input = data.items[i];
    const jasa = input.jenis === 'jasa';
    const qty = Number(input.qty);
    const harga = Number(input.harga);
    const awalan = 'Baris ' + (i + 1) + ': ';
    if (sj && i < jumlahSj && jasa)
      return { ok: false, pesan: awalan + 'baris dari Surat Jalan tidak boleh diganti Jasa' };
    if (sj && i >= jumlahSj && !jasa)
      return {
        ok: false,
        pesan: awalan + 'baris tambahan di luar Surat Jalan harus berjenis Jasa',
      };
    if (!Number.isSafeInteger(qty) || qty <= 0)
      return { ok: false, pesan: awalan + 'jumlah harus bilangan bulat lebih dari 0' };
    if (
      input.harga == null ||
      String(input.harga).trim() === '' ||
      !Number.isSafeInteger(harga) ||
      harga < 0 ||
      !Number.isSafeInteger(qty * harga)
    )
      return {
        ok: false,
        pesan: awalan + 'harga satuan wajib diisi dengan rupiah yang valid',
      };
    if (jasa) {
      const namaJasa = String(input.nama || '').trim();
      const satuanJasa = String(input.satuan || '').trim();
      if (!namaJasa || namaJasa.length > 150)
        return {
          ok: false,
          pesan: awalan + 'uraian jasa wajib diisi (maksimal 150 karakter)',
        };
      if (!satuanJasa || satuanJasa.length > 20)
        return {
          ok: false,
          pesan: awalan + 'satuan jasa wajib diisi (maksimal 20 karakter)',
        };
      daftarItem.push({
        jenis: 'jasa',
        itemId: '',
        kode: '',
        nama: namaJasa,
        satuan: satuanJasa,
        qty: qty,
        harga: harga,
        total: qty * harga,
      });
      continue;
    }
    const sumber = sj
      ? sj.items[i]
      : cariRecord('masterItems', input.itemId) ||
        (lama &&
          (lama.items || []).find(function (r) {
            return r.itemId === input.itemId;
          }));
    if (!sumber) return { ok: false, pesan: awalan + 'barang tidak ditemukan' };
    if (sj && (input.itemId !== sumber.itemId || qty !== Number(sumber.qty)))
      return { ok: false, pesan: awalan + 'barang dan jumlah harus sesuai Surat Jalan' };
    const nama = sumber.seri ? sumber.nama + ' ' + sumber.seri : sumber.nama;
    daftarItem.push({
      jenis: 'barang',
      itemId: input.itemId,
      kode: sumber.kode || '',
      nama: nama,
      satuan: sumber.satuan || '',
      qty: qty,
      harga: harga,
      total: qty * harga,
    });
  }
  const items = daftarItem
    .filter(function (r) {
      return r.jenis !== 'jasa';
    })
    .concat(
      daftarItem.filter(function (r) {
        return r.jenis === 'jasa';
      })
    );
  const kenaPpn =
    data.kenaPpn === undefined
      ? lama
        ? lama.kenaPpn !== false
        : true
      : data.kenaPpn !== false;
  const tampilPpn = TAMPIL_PPN.includes(data.tampilPpn)
    ? data.tampilPpn
    : penawaranTampilPpn(lama);
  const npwp = bersihkanDigitPajak(
    data.npwp === undefined ? (lama ? lama.npwp : '') : data.npwp
  );
  const nitku = bersihkanDigitPajak(
    data.nitku === undefined ? (lama ? lama.nitku : '') : data.nitku
  );
  const pesanPajak = validasiIdentitasPajak(npwp, nitku);
  if (pesanPajak) return { ok: false, pesan: pesanPajak };
  const total = hitungTotalInvoice(items, kenaPpn);
  if (!Number.isSafeInteger(total.grandTotal) || total.grandTotal <= 0)
    return {
      ok: false,
      pesan: 'Total Invoice harus lebih dari 0 dan dalam batas rupiah yang valid',
    };
  let tagihan = total.grandTotal;
  let dpPersen = 0;
  let refPo = '';
  let refDpId = '';
  let refDpNo = '';
  let potongan = 0;
  if (skema === 'dp') {
    dpPersen = Number(data.dpPersen);
    if (!Number.isInteger(dpPersen) || dpPersen < 1 || dpPersen > 99)
      return { ok: false, pesan: 'Persen DP harus bilangan bulat 1 sampai 99' };
    tagihan = Math.round((total.grandTotal * dpPersen) / 100);
    refPo = String(data.refPo || '').trim();
  } else if (skema === 'pelunasan') {
    const dp = cariRecord('invoices', String(data.refDpId || ''));
    if (!dp || dp.status !== 'Final' || skemaInvoice(dp) !== 'dp')
      return { ok: false, pesan: 'Pilih Invoice DP yang sudah terbit' };
    if (!invoiceKlienSama(dp, klien, sj ? sj.customerId : data.customerId))
      return { ok: false, pesan: 'Invoice DP harus untuk customer yang sama' };
    const dipakai = daftarInvoiceLokal().find(function (r) {
      return r.refDpId === dp.id && r.id !== (lama && lama.id);
    });
    if (dipakai)
      return { ok: false, pesan: 'Invoice DP ini sudah dipakai pada Invoice pelunasan lain' };
    refDpId = dp.id;
    refDpNo = dp.noInvoice;
    potongan = Number(dp.grandTotal);
    tagihan = total.grandTotal - potongan;
    if (tagihan <= 0)
      return { ok: false, pesan: 'Total Invoice harus lebih besar dari DP yang dikurangkan' };
  }
  if (!Number.isSafeInteger(tagihan) || tagihan <= 0)
    return { ok: false, pesan: 'Nominal tagihan tidak valid' };
  const bank = String(data.bank || '').trim();
  const nomorRekening = String(data.nomorRekening || '').trim();
  const atasNama = String(data.atasNama || '').trim();
  if ((bank || nomorRekening || atasNama) && !(bank && nomorRekening && atasNama))
    return {
      ok: false,
      pesan: 'Nama bank, nomor rekening dan atas nama harus diisi lengkap',
    };
  return {
    ok: true,
    pesan: '',
    data: {
      id: lama ? lama.id : buatId('invoices'),
      noInvoice: '',
      suratJalanId: sjId,
      refSj: sj ? sj.noSj : '',
      refSph: sj ? sj.refSph || '' : '',
      customerId: sj ? sj.customerId || data.customerId || '' : data.customerId || '',
      klien: klien,
      alamat: String(sj ? sj.alamat || '' : data.alamat || '').trim(),
      pic: String(data.pic || '').trim(),
      tanggal: data.tanggal,
      jatuhTempo: jatuhTempo,
      netHari: netHari,
      items: items,
      kenaPpn: kenaPpn,
      tampilPpn: tampilPpn,
      npwp: npwp,
      nitku: nitku,
      skema: skema,
      dpPersen: dpPersen,
      refPo: refPo,
      refDpId: refDpId,
      refDpNo: refDpNo,
      potongan: potongan,
      diskonPersen: diskonPersen,
      diskonHari: diskonHari,
      diskonDiberikan: 0,
      subtotal: total.subtotal,
      ppn11: total.ppn11,
      totalPenuh: total.grandTotal,
      grandTotal: tagihan,
      penandatangan: idPenandatanganAman(data.penandatangan || (lama && lama.penandatangan)),
      bank: bank,
      nomorRekening: nomorRekening,
      atasNama: atasNama,
      catatan: String(data.catatan || '').trim(),
      status: 'Draft',
      statusPembayaran: 'Belum Lunas',
      tanggalBayar: '',
    },
  };
}

export { siapkanRecordInvoice };
