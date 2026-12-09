/* Glacé · pagina Prodotti: tutte le foto, caricate a blocchi mentre si scorre. */
(function () {
  'use strict';
  var G = window.Glace, ul = document.getElementById('tutti'), fondo = document.getElementById('altri');
  var BLOCCO = 8, FORME = ['l2 a2', '', '', 'a2', 'l2', '', 'a2', ''];

  G.caricaProdotti().then(function (lista) {
    var n = 0;
    function altri() {
      ul.insertAdjacentHTML('beforeend', lista.slice(n, n + BLOCCO).map(function (p, k) {
        var forma = FORME[(n + k) % FORME.length], grande = forma.indexOf('l2') >= 0;
        return '<li' + (forma ? ' class="' + forma + '"' : '') + '><figure><img src="' + G.esc(p.src) + '"' +
          (p.srcset ? ' srcset="' + G.esc(p.srcset) + '" sizes="(max-width: 900px) ' + (grande ? '100vw' : '50vw') + ', ' + (grande ? '40vw' : '20vw') + '"' : '') +
          ' alt="' + G.esc(p.alt) + '" loading="lazy" decoding="async">' +
          (p.nome ? '<figcaption>' + G.esc(p.nome) + '</figcaption>' : '') + '</figure></li>';
      }).join(''));
      n += BLOCCO;
      if (n >= lista.length && io) io.disconnect();
    }
    var io = 'IntersectionObserver' in window && new IntersectionObserver(function (v) {
      // se il fondo resta in vista dopo un blocco, riosservarlo fa ripartire il controllo
      if (v[0].isIntersecting) { altri(); if (n < lista.length) { io.unobserve(fondo); io.observe(fondo); } }
    }, { rootMargin: '600px 0px' });
    altri();
    if (io) { if (n < lista.length) io.observe(fondo); }
    else while (n < lista.length) altri();
  });
})();
