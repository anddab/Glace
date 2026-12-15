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
        return '<li' + (forma ? ' class="' + forma + '"' : '') + '><figure><button class="apri" type="button" data-i="' + (n + k) + '" aria-label="Ingrandisci: ' + G.esc(p.nome || p.alt) + '"><img src="' + G.esc(p.src) + '"' +
          (p.srcset ? ' srcset="' + G.esc(p.srcset) + '" sizes="(max-width: 900px) ' + (grande ? '100vw' : '50vw') + ', ' + (grande ? '40vw' : '20vw') + '"' : '') +
          ' alt="' + G.esc(p.alt) + '" loading="lazy" decoding="async"></button>' +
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
    visore(lista);
    if (io) { if (n < lista.length) io.observe(fondo); }
    else while (n < lista.length) altri();
  });

  /* Foto a tutto schermo: frecce (anche da tastiera e scorrendo col dito), X o Esc per chiudere. */
  function visore(lista) {
    var d = document.createElement('dialog'), i = 0, x0 = null;
    if (!d.showModal) return;
    d.className = 'visore'; d.setAttribute('aria-label', 'Foto dei prodotti');
    var icona = function (p) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + p + '"/></svg>'; };
    d.innerHTML =
      '<button class="tondo visore__chiudi" type="button" aria-label="Chiudi">' + icona('M6 6l12 12M18 6L6 18') + '</button>' +
      '<button class="tondo visore__prec" type="button" aria-label="Foto precedente">' + icona('M15 5l-7 7 7 7') + '</button>' +
      '<figure><img alt=""><figcaption><span></span><small></small></figcaption></figure>' +
      '<button class="tondo visore__succ" type="button" aria-label="Foto successiva">' + icona('M9 5l7 7-7 7') + '</button>';
    document.body.appendChild(d);
    var img = d.querySelector('img'), nome = d.querySelector('figcaption span'), conta = d.querySelector('figcaption small');
    function mostra(k) {
      i = (k + lista.length) % lista.length;
      var p = lista[i], grande = p.srcset ? p.srcset.split(', ').pop().split(' ')[0] : p.src;
      img.removeAttribute('src'); img.src = grande; img.alt = p.alt;
      nome.textContent = p.nome || ''; conta.textContent = (i + 1) + ' / ' + lista.length;
    }
    ul.addEventListener('click', function (e) {
      var b = e.target.closest('.apri'); if (!b) return;
      mostra(+b.dataset.i); d.showModal();
    });
    d.querySelector('.visore__chiudi').addEventListener('click', function () { d.close(); });
    d.querySelector('.visore__prec').addEventListener('click', function () { mostra(i - 1); });
    d.querySelector('.visore__succ').addEventListener('click', function () { mostra(i + 1); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') mostra(i - 1);
      else if (e.key === 'ArrowRight') mostra(i + 1);
    });
    d.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    d.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) mostra(dx < 0 ? i + 1 : i - 1);
    });
  }
})();
