// Pemeriksaan lokal tanpa menjalankan aplikasi atau mengakses Firebase.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const baca = (nama) => readFileSync(join(root, nama), 'utf8');
const cache = baca('sw.js');
const selesai = new Set();
const jalur = new Set();

function telusuri(nama) {
  if (selesai.has(nama)) return;
  assert(!jalur.has(nama), 'Impor melingkar: ' + [...jalur, nama].join(' → '));
  jalur.add(nama);
  const kode = baca(nama);
  assert(cache.includes("'./" + nama + "'"), 'Belum ada di cache PWA: ' + nama);
  const pola = nama.endsWith('.css')
    ? /@import\s+['"]([^'"]+)['"]/g
    : /(?:from|import)\s+['"]([^'"]+\.js)['"]/g;
  for (const [, tujuan] of kode.matchAll(pola)) {
    const file = resolve(root, dirname(nama), tujuan);
    telusuri(relative(root, file).split(sep).join('/'));
  }
  jalur.delete(nama);
  selesai.add(nama);
}

const html = baca('index.html');
for (const [, file] of html.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)) {
  telusuri(file);
}
for (const folder of ['js', 'css']) {
  for (const nama of readdirSync(join(root, folder), { recursive: true })) {
    if (!/\.(js|css)$/.test(nama)) continue;
    const file = folder + '/' + nama.split(sep).join('/');
    assert(selesai.has(file), 'Modul tidak dimuat: ' + file);
  }
}
console.log(selesai.size + ' berkas JS dan CSS terhubung dan terdaftar di cache.');
