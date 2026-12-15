/* Glacé · home: testata che compare scorrendo, stato, settimana, orari, mappa, foto dal pannello. */
(function () {
  'use strict';
  var G = window.Glace, $ = function (id) { return document.getElementById(id); };

  // La testata compare quando il logo grande della hero esce dallo schermo
  var testata = $('testata'), logo = document.querySelector('.hero h1');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (v) { testata.dataset.visibile = String(!v[0].isIntersecting); }).observe(logo);
  } else testata.dataset.visibile = 'true';

  document.querySelectorAll('[data-anno]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  function stato(cfg) {
    var s = G.statoAdesso(cfg), el = $('stato');
    el.textContent = s.testo; el.dataset.aperto = String(s.aperto);
  }

  function settimana(cfg) {
    var oggi = G.oggi0(), html = '';
    for (var i = 0; i < 7; i++) {
      var d = G.piuGiorni(oggi, i), info = G.infoGiorno(cfg, d);
      var nome = G.GIORNI_BREVI[d.getDay()] + (i === 0 ? ' · oggi' : '');
      html += '<div class="giorno" role="listitem" data-oggi="' + (i === 0) + '" aria-label="' + G.esc(G.GIORNI[d.getDay()] + ' ' + d.getDate() + ': ' + (info.aperto ? G.fasce(info.orari).replace('\n', ' e ') : 'chiuso')) + '">' +
        '<b aria-hidden="true">' + nome + '</b><strong aria-hidden="true">' + d.getDate() + '</strong>' +
        '<span aria-hidden="true">' + (info.aperto ? G.fasce(info.orari) : 'Chiuso') + '</span>' +
        (info.nota ? '<em aria-hidden="true">' + G.esc(info.nota) + '</em>' : '') + '</div>';
    }
    $('settimana').innerHTML = html;
  }

  /* Fascia in cima alla home, accesa e spenta dal pannello (es. "Panettoni disponibili") */
  // Chiusa con la X resta nascosta solo in questa scheda (sessionStorage); un testo nuovo ricompare comunque.
  function avviso(cfg) {
    var a = cfg.avviso || {}, testo = String(a.testo || '').trim(), CHIAVE = 'glace-avviso-chiuso';
    if (!G.avvisoVisibile(a)) return;
    try { if (sessionStorage.getItem(CHIAVE) === testo) return; } catch (e) { /* storage bloccato: l'avviso si mostra */ }
    $('avvisoTesto').textContent = testo; $('avviso').hidden = false;
    $('chiudiAvviso').addEventListener('click', function () {
      $('avviso').hidden = true;
      try { sessionStorage.setItem(CHIAVE, testo); } catch (e) {}
    });
  }

  /* "Mar–Sab 06:00–13:00 · 16:00–19:00" raggruppando i giorni con gli stessi orari */
  function orariTesto(cfg) {
    var ordine = [2, 3, 4, 5, 6, 0, 1], gruppi = [];
    ordine.forEach(function (g) {
      var f = ((cfg.orari || {})[g] || []).map(function (o) { return o.apre + '–' + o.chiude; }).join(' · ') || 'chiuso';
      var ult = gruppi[gruppi.length - 1];
      if (ult && ult.f === f) ult.a = g; else gruppi.push({ da: g, a: g, f: f });
    });
    $('orariTesto').innerHTML = gruppi.map(function (x) {
      var n = G.GIORNI_BREVI[x.da] + (x.a !== x.da ? '–' + G.GIORNI_BREVI[x.a] : '');
      return G.esc(n + ' ' + x.f);
    }).join('<br>');
  }

  /* La mappa di Google si carica solo se il visitatore la chiede: prima nessun dato va a Google. */
  function mappa() {
    var b = $('mostraMappa'); if (!b) return;
    b.addEventListener('click', function () {
      $('mappa').innerHTML = '<iframe title="Mappa: Pasticceria Glacé, Via G. Garibaldi 105, Torre de\' Passeri" referrerpolicy="no-referrer-when-downgrade" ' +
        'src="https://maps.google.com/maps?q=' + encodeURIComponent("Via G. Garibaldi 105, 65029 Torre De' Passeri PE") + '&z=16&hl=it&output=embed"></iframe>';
      $('mappa').querySelector('iframe').focus();
    });
  }


  /* Le foto caricate dal pannello prendono il posto di quelle predefinite nella griglia Instagram */
  function foto() {
    G.caricaFoto(6).then(function (lista) {
      if (!lista.length) return;
      var link = $('ig').querySelectorAll('a');
      lista.forEach(function (f, i) {
        var img = link[i] && link[i].querySelector('img'); if (!img) return;
        img.removeAttribute('srcset'); img.src = f.src; img.alt = f.alt || 'Foto della pasticceria';
      });
    });
  }

  /* Mosaico "Cosa facciamo": ogni 6 secondi una foto a caso lascia il posto a un altro prodotto. */
  function mosaico() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    G.caricaProdotti().then(function (lista) {
      setInterval(function () {
        if (document.hidden) return;
        var celle = Array.prototype.filter.call(document.querySelectorAll('.mosaico li'), function (li) { return li.offsetParent; });
        var inVista = celle.map(function (li) { return li.querySelector('img').getAttribute('src'); });
        var i = G.pescaAltro(lista, inVista); if (i < 0 || !celle.length) return;
        var p = lista[i], li = celle[Math.floor(Math.random() * celle.length)], img = li.querySelector('img'), cap = li.querySelector('figcaption');
        var pronta = new Image(); pronta.src = p.src;
        pronta.onload = function () {
          li.classList.add('cambia');
          setTimeout(function () {
            if (p.srcset) img.srcset = p.srcset; else img.removeAttribute('srcset');
            img.src = p.src; img.alt = p.alt;
            cap.textContent = p.nome; cap.hidden = !p.nome;
            li.classList.remove('cambia');
          }, 400);
        };
      }, 6000);
    });
  }

  mappa();
  foto();
  mosaico();
  G.caricaConfig().then(function (cfg) {
    stato(cfg); settimana(cfg); orariTesto(cfg); avviso(cfg);
    setInterval(function () { stato(cfg); }, 60000);
  }).catch(function () { $('stato').textContent = ''; });
})();
