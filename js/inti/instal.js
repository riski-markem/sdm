(function () {
  var tombol = document.getElementById('tombol-instal');
  var promptTertunda = null;

  function sudahTerpasang() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.navigator.standalone === true
    );
  }

  function perangkatIos() {
    var ua = window.navigator.userAgent;
    return (
      /iphone|ipad|ipod/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
    );
  }

  function tampilkan(ya) {
    if (tombol) tombol.hidden = !ya;
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  if (!tombol || sudahTerpasang()) return;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    promptTertunda = e;
    tampilkan(true);
  });

  window.addEventListener('appinstalled', function () {
    promptTertunda = null;
    tampilkan(false);
  });

  window.matchMedia('(display-mode: standalone)').addEventListener('change', function (e) {
    if (e.matches) tampilkan(false);
  });

  if (perangkatIos()) tampilkan(true);

  tombol.addEventListener('click', function () {
    if (promptTertunda) {
      var p = promptTertunda;
      promptTertunda = null;
      p.prompt();
      tampilkan(false);
      return;
    }
    if (perangkatIos()) {
      window.alert(
        'Untuk memasang di iPhone/iPad: buka menu Bagikan di Safari, lalu pilih "Tambah ' +
          'ke Layar Utama".'
      );
    }
  });
})();
