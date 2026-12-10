(function () {
  const asli = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const baca = function (el) { return asli.get.call(el); };
  const tulis = function (el, teks) { asli.set.call(el, teks); };
  const kelompok = function (digit) { return digit.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const bolehMinus = function (el) { const min = el.getAttribute('min'); return min === null || Number(min) < 0; };
  const bolehDesimal = function (el) {
    const step = el.getAttribute('step');
    return step === 'any' || (step !== null && !Number.isInteger(Number(step)));
  };

  function kanonikAngka(teks) {
    const hasil = String(teks).replace(/\./g, '').replace(',', '.').replace(/\.$/, '');
    return hasil === '-' ? '' : hasil;
  }

  function rapikan(teks, minus) {
    const negatif = minus && /^\s*(Rp\s*)?-/i.test(teks);
    const bersih = String(teks).replace(/[^\d,]/g, '');
    const koma = bersih.indexOf(',');
    let bulat = koma < 0 ? bersih : bersih.slice(0, koma);
    const pecahan = koma < 0 ? null : bersih.slice(koma + 1).replace(/,/g, '');
    bulat = bulat.replace(/^0+(?=\d)/, '');
    if (pecahan !== null && !bulat) bulat = '0';
    return (negatif ? '-' : '') + kelompok(bulat) + (pecahan === null ? '' : ',' + pecahan);
  }

  function tampilAngka(nilai) {
    if (nilai === null || nilai === undefined || nilai === '') return '';
    let teks = String(nilai).trim();
    if (!/^-?\d+(\.\d+)?$/.test(teks)) {
      const angka = Number(teks);
      if (!isFinite(angka)) return '';
      teks = String(angka);
    }
    return rapikan(teks.replace('.', ','), true);
  }

  function periksa(el) {
    const teks = kanonikAngka(baca(el));
    let pesan = '';
    if (teks !== '') {
      const angka = Number(teks);
      const min = el.getAttribute('min');
      const max = el.getAttribute('max');
      const step = el.getAttribute('step');
      const desimal = (teks.split('.')[1] || '').length;
      const batas = step === 'any' ? Infinity : (String(step || 1).split('.')[1] || '').length;
      if (min !== null && angka < Number(min)) pesan = 'Nilai minimal ' + tampilAngka(min);
      else if (max !== null && angka > Number(max)) pesan = 'Nilai maksimal ' + tampilAngka(max);
      else if (desimal > batas) pesan = batas ? 'Maksimal ' + batas + ' angka desimal' : 'Harus bilangan bulat';
    }
    el.setCustomValidity(pesan);
  }

  function jumlahInti(teks) {
    return teks.replace(/[^\d,\-]/g, '').length;
  }

  function posisiInti(teks, jumlah) {
    let posisi = 0;
    let hitung = 0;
    while (posisi < teks.length && hitung < jumlah) {
      if (teks[posisi] !== '.') hitung++;
      posisi++;
    }
    return posisi;
  }

  function saatKetik(event) {
    const el = event.target;
    if (!el || !el.dataset || el.dataset.angka !== 'aktif') return;
    let teks = baca(el);
    let kursor = el.selectionStart === null ? teks.length : el.selectionStart;
    const jenis = event.inputType || '';
    const lama = el.dataset.angkaLama || '';

    if (jenis === 'insertText' && event.data === '.' && bolehDesimal(el) && teks.indexOf(',') < 0) {
      teks = teks.slice(0, kursor - 1) + ',' + teks.slice(kursor);
    } else if (jenis === 'insertFromPaste' || jenis === 'insertReplacementText') {
      if (/^\s*-?\d+\.\d{1,2}\s*$/.test(teks)) teks = teks.replace('.', ',');
    } else if (teks.length === lama.length - 1 && lama[kursor] === '.' && teks === lama.slice(0, kursor) + lama.slice(kursor + 1)) {
      if (jenis === 'deleteContentBackward' && kursor > 0) {
        teks = teks.slice(0, kursor - 1) + teks.slice(kursor);
        kursor--;
      } else if (jenis === 'deleteContentForward') {
        teks = teks.slice(0, kursor) + teks.slice(kursor + 1);
      }
    }

    const hasil = rapikan(teks, bolehMinus(el));
    const inti = jumlahInti(teks.slice(0, kursor));
    tulis(el, hasil);
    el.dataset.angkaLama = hasil;
    if (el.ownerDocument.activeElement === el) {
      const posisi = posisiInti(hasil, inti);
      el.setSelectionRange(posisi, posisi);
    }
    periksa(el);
  }

  function aktifkan(el) {
    if (el.dataset.angka) return;
    const awal = baca(el);
    const mode = el.getAttribute('inputmode') || (bolehDesimal(el) ? 'decimal' : 'numeric');
    el.dataset.angka = 'aktif';
    el.type = 'text';
    el.setAttribute('inputmode', mode);
    el.setAttribute('autocomplete', 'off');
    const teks = tampilAngka(awal);
    el.setAttribute('value', teks);
    tulis(el, teks);
    el.dataset.angkaLama = teks;
    Object.defineProperty(el, 'value', {
      configurable: true,
      get: function () { return kanonikAngka(baca(el)); },
      set: function (nilai) {
        const baru = tampilAngka(nilai);
        tulis(el, baru);
        el.dataset.angkaLama = baru;
        periksa(el);
      }
    });
    periksa(el);
  }

  function siapkanInputAngka(akar) {
    const area = akar || document;
    if (area.matches && area.matches('input[type="number"]')) aktifkan(area);
    if (area.querySelectorAll) area.querySelectorAll('input[type="number"]').forEach(aktifkan);
  }

  document.addEventListener('input', saatKetik, true);

  new MutationObserver(function (daftar) {
    daftar.forEach(function (ubah) {
      ubah.addedNodes.forEach(function (node) {
        if (node.nodeType === 1) siapkanInputAngka(node);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  siapkanInputAngka(document);

  window.siapkanInputAngka = siapkanInputAngka;
  window.tampilAngka = tampilAngka;
  window.kanonikAngka = kanonikAngka;
})();