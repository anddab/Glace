/* Glacé · menu mobile: un tondo nella testata apre un pannello a tutto schermo con le voci del menu. */
(function () {
  'use strict';
  var barra = document.querySelector('.testata__barra'), nav = barra && barra.querySelector('.nav');
  if (!nav) return;
  var ICONA_APRI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  var ICONA_CHIUDI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'tondo testata__menu'; btn.innerHTML = ICONA_APRI;
  btn.setAttribute('aria-controls', 'menuMobile'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Apri il menu');

  // il pannello sta nel body: la testata ha backdrop-filter, che intrappolerebbe un elemento fixed al suo interno
  var pannello = document.createElement('div');
  pannello.id = 'menuMobile'; pannello.className = 'menu-mobile'; pannello.hidden = true;
  var voci = document.createElement('nav'); voci.setAttribute('aria-label', 'Menu');
  nav.querySelectorAll('a').forEach(function (a) { voci.appendChild(a.cloneNode(true)); });
  pannello.appendChild(voci);
  pannello.insertAdjacentHTML('beforeend', '<p class="menu-mobile__info">Via G. Garibaldi 105, Torre de\' Passeri (PE)<br><a href="tel:+393456850525">+39 345 685 0525</a></p>');

  barra.appendChild(btn);
  document.body.appendChild(pannello);

  function apri(si, daTastiera) {
    pannello.hidden = !si;
    document.documentElement.classList.toggle('menu-aperto', si);
    btn.setAttribute('aria-expanded', String(si));
    btn.setAttribute('aria-label', si ? 'Chiudi il menu' : 'Apri il menu');
    btn.innerHTML = si ? ICONA_CHIUDI : ICONA_APRI;
    if (si && daTastiera) voci.querySelector('a').focus();
  }
  // detail 0 = attivato da tastiera: solo allora il focus va sulla prima voce
  btn.addEventListener('click', function (e) { apri(pannello.hidden, e.detail === 0); });
  voci.addEventListener('click', function (e) { if (e.target.closest('a')) apri(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !pannello.hidden) { apri(false); btn.focus(); }
  });
  window.matchMedia('(min-width: 861px)').addEventListener('change', function (m) { if (m.matches) apri(false); });
})();
