import { cariRecord, refData } from '../data/penyimpanan.js';
import { simpanRecord } from '../data/transaksi.js';
import { segarkanTab } from '../inti/halaman.js';
import { laporkanGagal, tampilkanToast, tutupModal } from '../inti/modal.js';
import { bulatkan3 } from '../produksi/perhitungan.js';
import { setStokAwalItem, ubahStokManual } from './operasi.js';

async function simpanFormBarangBaru(form) {
  const f = form.elements;
  const kode = f.kode.value.trim().toUpperCase();
  const nama = f.nama.value.trim();
  const seri = f.seri.value.trim();
  const satuan = f.satuan.value;
  const stok = Number(f.stok.value || 0);
  const minStok = Number(f.minStok.value || 0);
  if (!kode || !nama) return laporkanGagal('Kode dan nama barang wajib diisi');
  if (/[\s.$#\[\]\/]/.test(kode))
    return laporkanGagal('Kode tidak boleh mengandung spasi atau karakter . $ # [ ] /');
  if (cariRecord('masterItems', kode))
    return laporkanGagal('Kode ' + kode + ' sudah dipakai barang lain');
  if (!isFinite(stok) || stok < 0) return laporkanGagal('Stok awal tidak valid');
  if (!isFinite(minStok) || minStok < 0) return laporkanGagal('Stok minimum tidak valid');
  if (satuan !== 'Kg' && (!Number.isInteger(stok) || !Number.isInteger(minStok))) {
    return laporkanGagal('Stok untuk satuan ' + satuan + ' harus bilangan bulat');
  }
  await simpanRecord('masterItems', {
    id: kode,
    kode: kode,
    nama: nama,
    seri: seri,
    kategori: f.kategori.value,
    satuan: satuan,
    stok: bulatkan3(stok),
    minStok: bulatkan3(minStok),
  });
  tutupModal();
  tampilkanToast('Barang ' + kode + ' ditambahkan', 'ok');
  segarkanTab();
}

async function simpanFormBarang(form) {
  const id = form.dataset.id;
  const item = cariRecord('masterItems', id);
  if (!item) return;
  const f = form.elements;
  const jumlahTeks = f.jumlah.value.trim();

  if (jumlahTeks !== '') {
    const jumlah = Number(jumlahTeks);
    if (!isFinite(jumlah) || jumlah < 0) return laporkanGagal('Jumlah tidak valid');
    if (item.satuan !== 'Kg' && !Number.isInteger(jumlah))
      return laporkanGagal('Jumlah untuk satuan ' + item.satuan + ' harus bilangan bulat');
    if (f.mode.value !== 'set' && jumlah === 0)
      return laporkanGagal('Jumlah harus lebih dari 0');
    let hasil;
    if (f.mode.value === 'set') hasil = await setStokAwalItem(id, jumlah);
    else hasil = await ubahStokManual(id, f.mode.value === 'tambah' ? jumlah : -jumlah);
    if (!hasil.ok) return laporkanGagal(hasil.pesan);
  }

  const minStok = Number(f.minStok.value || 0);
  const nama = f.nama.value.trim();
  const seri = f.seri.value.trim();
  if (!nama) return laporkanGagal('Nama barang wajib diisi');
  if (!isFinite(minStok) || minStok < 0) return laporkanGagal('Stok minimum tidak valid');

  await refData('masterItems/' + id).update({ nama: nama, seri: seri, minStok: minStok });
  const terbaru = cariRecord('masterItems', id);
  if (terbaru) {
    terbaru.nama = nama;
    terbaru.seri = seri;
    terbaru.minStok = minStok;
  }
  tutupModal();
  tampilkanToast('Data barang diperbarui', 'ok');
  segarkanTab();
}

export { simpanFormBarang, simpanFormBarangBaru };
