/* Glacé · prenotazione cornetti in 3 passi. Il risultato è un messaggio WhatsApp precompilato. */
(function () {
  'use strict';
  var G = window.Glace;
  var GIORNI_AVANTI = 14;

  function regole(cfg) {
    var p = cfg.prenotazioni || {};
    return {
      min: +p.minimoPezzi || 5, ore: +p.anticipoOre || 12, passo: +p.intervalloMinuti || 30,
      tipi: p.tipi && p.tipi.length ? p.tipi : ['Classico'], gusti: p.gusti || [],
      wa: String(p.whatsapp || '').replace(/\D/g, '')
    };
  }

  /* Orari di ritiro di un giorno, divisi in mattina/pomeriggio, almeno `ore` ore dopo `adesso`. */
  function slotDisponibili(cfg, giorno, adesso) {
    var r = regole(cfg), info = G.infoGiorno(cfg, giorno), limite = adesso.getTime() + r.ore * 3600000, out = [];
    if (!info.aperto) return out;
    info.orari.forEach(function (o) {
      var ore = [];
      for (var m = G.minuti(o.apre); m < G.minuti(o.chiude); m += r.passo) {
        var t = new Date(giorno); t.setHours(0, m, 0, 0);
        if (t.getTime() >= limite) ore.push(G.hhmm(m));
      }
      if (ore.length) out.push({ nome: G.minuti(o.apre) < 720 ? 'Mattina' : 'Pomeriggio', ore: ore });
    });
    return out;
  }

  function righe(qta) {
    return Object.keys(qta).filter(function (k) { return qta[k] > 0; }).map(function (k) {
      var p = k.split('|'); return { impasto: p[0], gusto: p[1], n: qta[k] };
    });
  }

  function dataBreve(d) { return G.GIORNI[d.getDay()] + ' ' + d.getDate() + ' ' + G.MESI[d.getMonth()]; }

  function messaggio(st, giorno, multiImpasto) {
    var rr = righe(st.qta), tot = rr.reduce(function (a, r) { return a + r.n; }, 0);
    var l = ['Ciao Glacé! Vorrei prenotare:'];
    rr.forEach(function (r) { l.push('• ' + r.n + ' × ' + r.gusto + (multiImpasto ? ' (' + r.impasto.toLowerCase() + ')' : '')); });
    l.push('Totale: ' + tot + ' cornetti');
    if (giorno) l.push('Ritiro: ' + dataBreve(giorno) + (st.ora ? ' alle ' + st.ora : ''));
    if (st.nome.trim()) l.push('Nome: ' + st.nome.trim());
    if (st.note.trim()) l.push('Note: ' + st.note.trim());
    return l.join('\n');
  }

  window.GlacePrenota = { regole: regole, slotDisponibili: slotDisponibili, righe: righe, messaggio: messaggio };
  if (!document.getElementById('wizard')) return; // caricato dai test

  var $ = function (id) { return document.getElementById(id); };
  var cfg, r, st = { passo: 1, impasto: '', qta: {}, giorno: '', ora: '', nome: '', note: '' };
  var TITOLI = ['Cosa ti prepariamo?', 'Quando passi?', 'Controlla e invia'];

  function totale() { return righe(st.qta).reduce(function (a, x) { return a + x.n; }, 0); }
  function giornoScelto() { if (!st.giorno) return null; var p = st.giorno.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function piuImpasti() { return r.tipi.length > 1; }

  function disegnaGusti() {
    $('impasti').hidden = r.tipi.length < 2;
    $('impasti').innerHTML = r.tipi.map(function (t) {
      return '<button type="button" aria-pressed="' + (t === st.impasto) + '" data-impasto="' + G.esc(t) + '">' + G.esc(t) + '</button>';
    }).join('');
    $('gusti').innerHTML = r.gusti.map(function (g) {
      var k = st.impasto + '|' + g, n = st.qta[k] || 0;
      var altri = r.tipi.filter(function (t) { return t !== st.impasto && st.qta[t + '|' + g]; })
        .map(function (t) { return st.qta[t + '|' + g] + ' ' + t.toLowerCase(); }).join(', ');
      return '<li class="gusto" data-scelto="' + (n > 0) + '"><span>' + G.esc(g) + (altri ? '<small>già scelti: ' + G.esc(altri) + '</small>' : '') + '</span>' +
        '<span class="contatore"><button type="button" data-k="' + G.esc(k) + '" data-d="-1" aria-label="Togli un cornetto ' + G.esc(g) + '"' + (n ? '' : ' disabled') + '>−</button>' +
        '<output aria-live="polite" aria-label="Cornetti ' + G.esc(g) + '">' + n + '</output>' +
        '<button type="button" data-k="' + G.esc(k) + '" data-d="1" aria-label="Aggiungi un cornetto ' + G.esc(g) + '">+</button></span></li>';
    }).join('');
  }

  function disegnaGiorni() {
    var adesso = new Date(), html = '', oggi = G.oggi0();
    for (var i = 0; i < GIORNI_AVANTI; i++) {
      var d = G.piuGiorni(oggi, i), chiave = G.ymd(d), info = G.infoGiorno(cfg, d);
      var libero = slotDisponibili(cfg, d, adesso).length > 0;
      if (!st.giorno && libero) st.giorno = chiave;
      html += '<button type="button" class="giorno-btn" data-giorno="' + chiave + '" aria-pressed="' + (st.giorno === chiave) + '"' + (libero ? '' : ' disabled') +
        ' aria-label="' + G.esc(dataBreve(d)) + (info.aperto ? (libero ? '' : ', non più prenotabile') : ', chiuso') + '"><span>' + G.GIORNI_BREVI[d.getDay()] + '</span><span>' + d.getDate() + '</span></button>';
    }
    $('giorni').innerHTML = html;
    var chiusi = [1, 2, 3, 4, 5, 6, 0].filter(function (g) { return !((cfg.orari || {})[g] || []).length; })
      .map(function (g) { return G.GIORNI[g]; });
    $('notaGiorni').textContent = 'Ritiro almeno ' + r.ore + ' ore dopo la prenotazione.' + (chiusi.length ? ' Chiuso di ' + chiusi.join(', ') + '.' : '');
    disegnaOre();
  }

  function disegnaOre() {
    var d = giornoScelto(), f = d ? slotDisponibili(cfg, d, new Date()) : [];
    if (st.ora && !f.some(function (x) { return x.ore.indexOf(st.ora) >= 0; })) st.ora = '';
    $('fasce').innerHTML = f.map(function (x) {
      return '<div class="fascia"><h2>' + x.nome + '</h2><div class="orari">' + x.ore.map(function (o) {
        return '<button type="button" class="ora-btn" data-ora="' + o + '" aria-pressed="' + (o === st.ora) + '">' + o + '</button>';
      }).join('') + '</div></div>';
    }).join('') || '<p class="avviso">Scegli un giorno disponibile.</p>';
  }

  function disegnaRiepilogo() {
    var d = giornoScelto(), rr = righe(st.qta);
    $('riepilogo').innerHTML = '<span>Ritiro ' + G.esc(dataBreve(d)) + ' alle ' + G.esc(st.ora) + '</span>' +
      rr.map(function (x) { return '<div><span>' + G.esc(x.gusto) + (piuImpasti() ? ' · ' + G.esc(x.impasto.toLowerCase()) : '') + '</span><strong>× ' + x.n + '</strong></div>'; }).join('') +
      '<div class="totale"><span>Totale</span><span>' + totale() + ' cornetti</span></div>';
    $('anteprima').textContent = messaggio(st, d, piuImpasti());
  }

  function aggiorna() {
    var t = totale(), ok = st.passo === 1 ? t >= r.min : st.passo === 2 ? !!st.ora : !!r.wa;
    $('passoN').textContent = 'Passo ' + st.passo + ' di 3';
    $('titoloPasso').textContent = TITOLI[st.passo - 1];
    document.querySelectorAll('.barre i').forEach(function (b, i) { b.className = i < st.passo ? 'fatto' : ''; });
    [1, 2, 3].forEach(function (n) { $('passo' + n).hidden = n !== st.passo; });
    $('chiudi').hidden = st.passo > 1; $('indietro').hidden = st.passo === 1;
    $('totale').textContent = t + (t === 1 ? ' cornetto' : ' cornetti');
    var sotto = t < r.min;
    $('soglia').textContent = sotto ? 'minimo ' + r.min : 'ritiro tra ' + r.ore + ' ore o più';
    $('soglia').dataset.errore = String(sotto && t > 0);
    var b = $('avanti');
    b.disabled = !ok;
    b.textContent = st.passo === 3 ? 'Invia su WhatsApp' : 'Avanti';
    b.classList.toggle('btn--whatsapp', st.passo === 3);
    if (st.passo === 3) disegnaRiepilogo();
  }

  function vai(n) {
    st.passo = n;
    if (n === 2) disegnaGiorni();
    aggiorna();
    window.scrollTo(0, 0);
    $('titoloPasso').focus();
  }

  function invia() {
    var d = giornoScelto(), p = st.ora.split(':'), ritiro = new Date(d); ritiro.setHours(+p[0], +p[1], 0, 0);
    if (!slotDisponibili(cfg, d, new Date()).some(function (f) { return f.ore.indexOf(st.ora) >= 0; })) {
      alert('Questo orario non è più prenotabile: scegline un altro.'); vai(2); return;
    }
    G.registraPrenotazione({
      ritiro: ritiro.toISOString(), nome: st.nome.trim().slice(0, 80), note: st.note.trim().slice(0, 500), totale: totale(),
      righe: righe(st.qta).map(function (x) { return { impasto: x.impasto, gusto: x.gusto, n: x.n }; })
    });
    window.location.href = 'https://wa.me/' + r.wa + '?text=' + encodeURIComponent(messaggio(st, d, piuImpasti()));
  }

  function avvia(c) {
    cfg = c; r = regole(cfg); st.impasto = r.tipi[0];
    disegnaGusti(); aggiorna();
    $('impasti').addEventListener('click', function (e) {
      var b = e.target.closest('[data-impasto]'); if (!b) return;
      st.impasto = b.dataset.impasto; disegnaGusti();
    });
    $('gusti').addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'); if (!b) return;
      var k = b.dataset.k; st.qta[k] = Math.max(0, Math.min(200, (st.qta[k] || 0) + (+b.dataset.d)));
      disegnaGusti(); aggiorna();
      var stesso = $('gusti').querySelector('[data-k="' + CSS.escape(k) + '"][data-d="' + b.dataset.d + '"]');
      if (stesso && !stesso.disabled) stesso.focus();
    });
    $('giorni').addEventListener('click', function (e) {
      var b = e.target.closest('[data-giorno]'); if (!b || b.disabled) return;
      st.giorno = b.dataset.giorno; disegnaGiorni(); aggiorna();
    });
    $('fasce').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ora]'); if (!b) return;
      st.ora = b.dataset.ora; disegnaOre(); aggiorna();
    });
    $('nome').addEventListener('input', function () { st.nome = this.value; disegnaRiepilogo(); });
    $('note').addEventListener('input', function () { st.note = this.value; disegnaRiepilogo(); });
    $('indietro').addEventListener('click', function () { vai(st.passo - 1); });
    $('avanti').addEventListener('click', function () { if (st.passo < 3) vai(st.passo + 1); else invia(); });
  }

  G.caricaConfig().then(avvia).catch(function () {
    $('gusti').innerHTML = '<li class="avviso">Impossibile caricare il modulo. Riprova tra poco o scrivici su WhatsApp.</li>';
  });
})();
