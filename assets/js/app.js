/* Glace · sito pasticceria — logica della home */
(function () {
  'use strict';

  var GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  var GIORNI_BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var MESI_AVANTI = 12; // quanti mesi futuri si possono consultare

  var cfg = null;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Utilità ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function minuti(hhmm) { var p = hhmm.split(':'); return (+p[0]) * 60 + (+p[1]); }
  function hhmm(min) { return pad(Math.floor(min / 60)) + ':' + pad(min % 60); }
  function oggi0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function dataLunga(d) { return GIORNI[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()] + ' ' + d.getFullYear(); }
  function fasce(orari) { return orari.map(function (o) { return o.apre + '–' + o.chiude; }).join(' · '); }

  /* Restituisce {aperto, orari[], nota} per una data */
  function infoGiorno(d) {
    var chiave = ymd(d);
    var speciale = (cfg.giorniSpeciali || []).find(function (g) {
      return g.dal <= chiave && chiave <= (g.al || g.dal);
    });
    var settimanali = (cfg.orari && cfg.orari[String(d.getDay())]) || [];
    if (speciale) {
      if (speciale.chiuso) return { aperto: false, orari: [], nota: speciale.nota || '', speciale: true };
      var o = speciale.orari && speciale.orari.length ? speciale.orari : settimanali;
      return { aperto: o.length > 0, orari: o, nota: speciale.nota || '', speciale: true };
    }
    return { aperto: settimanali.length > 0, orari: settimanali, nota: '', speciale: false };
  }

  /* ---------- Tema ---------- */
  function initTema() {
    var root = document.documentElement;
    $('btnTema').addEventListener('click', function () {
      var nuovo = root.dataset.tema === 'scuro' ? 'chiaro' : 'scuro';
      root.dataset.tema = nuovo;
      try { localStorage.setItem('tema', nuovo); } catch (e) {}
    });
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var segui = function (e) {
      var salvato = null;
      try { salvato = localStorage.getItem('tema'); } catch (err) {}
      if (!salvato) root.dataset.tema = e.matches ? 'scuro' : 'chiaro';
    };
    if (mq.addEventListener) mq.addEventListener('change', segui);
  }

  /* ---------- Menu mobile ---------- */
  function initMenu() {
    var btn = $('btnMenu'), menu = $('menu');
    btn.addEventListener('click', function () {
      var aperto = menu.classList.toggle('aperto');
      btn.setAttribute('aria-expanded', aperto);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { menu.classList.remove('aperto'); btn.setAttribute('aria-expanded', 'false'); }
    });
  }

  /* ---------- Contenuti generali ---------- */
  function applicaGenerali() {
    var s = cfg.sito || {};
    if (s.logo) { $('logo').src = s.logo; $('logoPiede').src = s.logo; }
    if (s.nome) {
      document.title = s.nome + (s.sottotitolo ? ' · ' + s.sottotitolo : '');
      $('logo').alt = s.nome; $('fNome').textContent = s.nome;
    }
    if (s.sottotitolo) $('introSotto').textContent = s.sottotitolo;
    if (s.titolo) $('introTitolo').textContent = s.titolo;
    $('introTesto').textContent = s.descrizione || '';
    var ind = $('fIndirizzo');
    if (s.mappa && s.indirizzo) ind.innerHTML = '<a href="' + esc(s.mappa) + '" target="_blank" rel="noopener">' + esc(s.indirizzo) + '</a>';
    else ind.textContent = s.indirizzo || '';
    var tel = $('fTelefono');
    if (s.telefono) { tel.textContent = s.telefono; tel.href = 'tel:' + s.telefono.replace(/[^\d+]/g, ''); } else tel.hidden = true;
    var em = $('fEmail');
    if (s.email) { em.textContent = s.email; em.href = 'mailto:' + s.email; } else em.hidden = true;
    $('anno').textContent = new Date().getFullYear();

    // orari settimanali nel piede (da lunedì)
    var dl = $('fOrari'), html = '', oggiG = new Date().getDay();
    [1, 2, 3, 4, 5, 6, 0].forEach(function (g) {
      var o = (cfg.orari && cfg.orari[g]) || [];
      var cls = g === oggiG ? ' class="oggi"' : '';
      html += '<dt' + cls + '>' + GIORNI_BREVI[g] + '</dt><dd' + cls + '>' + (o.length ? esc(fasce(o)) : 'Chiuso') + '</dd>';
    });
    dl.innerHTML = html;
  }

  function statoOggi() {
    var el = $('statoOggi');
    var ora = new Date(), adesso = ora.getHours() * 60 + ora.getMinutes();
    var info = infoGiorno(ora), testo = '', colore = 'var(--chiuso)';
    var fascia = info.orari.find(function (o) { return minuti(o.apre) <= adesso && adesso < minuti(o.chiude); });
    if (info.aperto && fascia) {
      testo = 'Aperto ora · chiude alle ' + fascia.chiude; colore = 'var(--aperto)';
    } else {
      var prossima = info.orari.find(function (o) { return minuti(o.apre) > adesso; });
      if (info.aperto && prossima) testo = 'Chiuso ora · riapre oggi alle ' + prossima.apre;
      else {
        for (var i = 1; i <= 30; i++) {
          var d = oggi0(); d.setDate(d.getDate() + i);
          var inf = infoGiorno(d);
          if (inf.aperto) {
            testo = 'Chiuso ora · riapre ' + (i === 1 ? 'domani' : GIORNI[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()]) + ' alle ' + inf.orari[0].apre;
            break;
          }
        }
        if (!testo) testo = 'Chiuso';
      }
    }
    el.innerHTML = '<i style="background:' + colore + '"></i>' + esc(testo);
  }

  /* ---------- Sezioni (ordine e visibilità decisi dall'amministratore) ---------- */
  function applicaSezioni() {
    var contenitore = $('sezioni');
    (cfg.sezioni || []).forEach(function (s) {
      var el = contenitore.querySelector('[data-sezione="' + s.id + '"]');
      if (!el) return;
      contenitore.appendChild(el); // riordina
      el.dataset.nascosta = s.visibile === false ? 'true' : 'false';
      var ids = s.id === 'calendario' ? ['calendario', 'prenota'] : s.id === 'mappa' ? ['dove'] : [s.id];
      ids.forEach(function (id) {
        var a = document.querySelector('.menu a[href="#' + id + '"]');
        if (a) a.parentElement.dataset.nascosta = el.dataset.nascosta;
      });
    });
  }

  /* ---------- Calendario ---------- */
  var cal = { anno: 0, mese: 0, selezionato: null };

  function initCalendario() {
    var t = new Date(); cal.anno = t.getFullYear(); cal.mese = t.getMonth();
    $('calPrec').addEventListener('click', function () { spostaMese(-1); });
    $('calSucc').addEventListener('click', function () { spostaMese(1); });
    // scorrimento con il dito sul calendario
    var x0 = null, griglia = $('calGriglia');
    griglia.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    griglia.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 60) spostaMese(dx < 0 ? 1 : -1);
    });
    disegnaCalendario();
    mostraGiorno(oggi0());
  }

  function indiceMese(a, m) { return a * 12 + m; }
  function spostaMese(delta) {
    var t = new Date(), min = indiceMese(t.getFullYear(), t.getMonth()), max = min + MESI_AVANTI;
    var nuovo = indiceMese(cal.anno, cal.mese) + delta;
    if (nuovo < min || nuovo > max) return;
    cal.anno = Math.floor(nuovo / 12); cal.mese = nuovo % 12;
    disegnaCalendario();
  }

  function disegnaCalendario() {
    var t = new Date(), min = indiceMese(t.getFullYear(), t.getMonth()), corrente = indiceMese(cal.anno, cal.mese);
    $('calPrec').disabled = corrente <= min;
    $('calSucc').disabled = corrente >= min + MESI_AVANTI;
    $('calMese').textContent = MESI[cal.mese] + ' ' + cal.anno;

    var primo = new Date(cal.anno, cal.mese, 1);
    var offset = (primo.getDay() + 6) % 7; // lunedì = 0
    var giorniMese = new Date(cal.anno, cal.mese + 1, 0).getDate();
    var oggi = oggi0(), html = '';
    for (var i = 0; i < offset; i++) html += '<span class="cal__vuota"></span>';
    for (var g = 1; g <= giorniMese; g++) {
      var d = new Date(cal.anno, cal.mese, g), info = infoGiorno(d), cls = ['cal__giorno'];
      if (!info.aperto) cls.push('chiuso');
      else if (info.speciale || info.nota) cls.push('evento');
      if (d < oggi) cls.push('passato');
      if (+d === +oggi) cls.push('oggi');
      var sel = cal.selezionato && +cal.selezionato === +d;
      var etichetta = dataLunga(d) + ': ' + (info.aperto ? 'aperto' : 'chiuso') + (info.nota ? ', ' + info.nota : '');
      html += '<button type="button" role="gridcell" class="' + cls.join(' ') + '" data-data="' + ymd(d) + '" aria-selected="' + !!sel + '" aria-label="' + esc(etichetta) + '">' + g + '</button>';
    }
    var griglia = $('calGriglia');
    griglia.innerHTML = html;
    griglia.onclick = function (e) {
      var b = e.target.closest('.cal__giorno');
      if (b) mostraGiorno(daYmd(b.dataset.data));
    };
  }

  function mostraGiorno(d) {
    cal.selezionato = d;
    if (d.getMonth() !== cal.mese || d.getFullYear() !== cal.anno) { cal.anno = d.getFullYear(); cal.mese = d.getMonth(); }
    disegnaCalendario();
    var info = infoGiorno(d), passato = d < oggi0();
    var html = '<h4>' + esc(dataLunga(d)) + '</h4>';
    html += info.aperto
      ? '<span class="etichetta aperto">Aperto</span><p>Orario: <strong>' + esc(fasce(info.orari)) + '</strong></p>'
      : '<span class="etichetta chiuso">Chiuso</span>';
    if (info.nota) html += '<div class="evento-box">' + esc(info.nota) + '</div>';
    if (info.aperto && !passato) html += '<a href="#prenota" class="link-prenota" data-prenota="' + ymd(d) + '">Prenota i cornetti per questo giorno →</a>';
    var box = $('giornoDettaglio');
    box.innerHTML = html;
    var link = box.querySelector('[data-prenota]');
    if (link) link.addEventListener('click', function () {
      $('pData').value = link.dataset.prenota; aggiornaOrari();
    });
  }

  /* ---------- Prenotazione cornetti ---------- */
  var ordine = []; // [{chiave, nome, tipo, qta}]
  var ALTRO = '__altro__';

  function regole() {
    var p = cfg.prenotazioni || {};
    return { min: +p.minimoPezzi || 5, ore: +p.anticipoOre || 12, passo: +p.intervalloMinuti || 15, tipi: p.tipi || [], gusti: p.gusti || [], wa: String(p.whatsapp || '').replace(/\D/g, '') };
  }

  function initPrenotazione() {
    var r = regole();
    $('regolaPrenotazione').textContent = 'Per ordini da ' + r.min + ' cornetti in su la prenotazione va inviata almeno ' + r.ore + ' ore prima del ritiro.';
    var lista = $('gustiLista'), html = '';
    r.gusti.forEach(function (g, i) {
      html += '<label class="chip"><input type="checkbox" value="' + esc(g) + '" data-i="' + i + '"><span>' + esc(g) + '</span></label>';
    });
    html += '<label class="chip"><input type="checkbox" value="' + ALTRO + '"><span>Altro…</span></label>';
    lista.innerHTML = html;
    lista.addEventListener('change', function (e) {
      var cb = e.target; if (cb.type !== 'checkbox') return;
      if (cb.value === ALTRO) { $('altroBox').hidden = !cb.checked; if (cb.checked) $('pAltro').focus(); }
      if (cb.checked) ordine.push({ chiave: cb.value, nome: cb.value === ALTRO ? '' : cb.value, tipo: r.tipi[0] || '', qta: 1 });
      else ordine = ordine.filter(function (o) { return o.chiave !== cb.value; });
      disegnaOrdine();
    });
    $('pAltro').addEventListener('input', function () {
      var o = ordine.find(function (x) { return x.chiave === ALTRO; });
      if (o) { o.nome = this.value.trim(); disegnaOrdine(true); }
    });

    var data = $('pData'), oggi = oggi0(), max = oggi0();
    max.setMonth(max.getMonth() + MESI_AVANTI);
    data.min = ymd(oggi); data.max = ymd(max);
    data.value = primoGiornoUtile();
    data.addEventListener('change', aggiornaOrari);
    aggiornaOrari();
    $('formPrenota').addEventListener('submit', invia);
  }

  function totale() { return ordine.reduce(function (s, o) { return s + o.qta; }, 0); }

  function disegnaOrdine(soloTesto) {
    var r = regole(), box = $('ordineRighe');
    if (!soloTesto) {
      var html = '';
      ordine.forEach(function (o, i) {
        var nome = o.chiave === ALTRO ? (o.nome || 'Altro (specifica sopra)') : o.nome;
        html += '<div class="riga-ordine" data-i="' + i + '"><span class="riga-ordine__nome">' + esc(nome) + '</span>';
        if (r.tipi.length) {
          html += '<select aria-label="Tipo di impasto per ' + esc(nome) + '" data-campo="tipo">' +
            r.tipi.map(function (t) { return '<option' + (t === o.tipo ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>';
        }
        html += '<span class="quantita"><button type="button" data-d="-1" aria-label="Meno">−</button><output>' + o.qta + '</output><button type="button" data-d="1" aria-label="Più">+</button></span></div>';
      });
      box.innerHTML = html;
      box.onclick = function (e) {
        var b = e.target.closest('button[data-d]'); if (!b) return;
        var o = ordine[+b.closest('.riga-ordine').dataset.i];
        o.qta = Math.max(1, Math.min(200, o.qta + (+b.dataset.d)));
        b.parentElement.querySelector('output').textContent = o.qta;
        aggiornaTotale();
      };
      box.onchange = function (e) {
        if (e.target.dataset.campo === 'tipo') ordine[+e.target.closest('.riga-ordine').dataset.i].tipo = e.target.value;
      };
    } else {
      var riga = box.querySelector('.riga-ordine[data-i="' + ordine.findIndex(function (o) { return o.chiave === ALTRO; }) + '"] .riga-ordine__nome');
      if (riga) riga.textContent = ordine.find(function (o) { return o.chiave === ALTRO; }).nome || 'Altro (specifica sopra)';
    }
    aggiornaTotale();
  }

  var ultimoSopraSoglia = null;
  function aggiornaTotale() {
    var t = totale(), r = regole();
    $('totalePezzi').textContent = t ? 'Totale: ' + t + (t === 1 ? ' cornetto' : ' cornetti') : '';
    var sopra = t >= r.min;
    if (sopra !== ultimoSopraSoglia) { ultimoSopraSoglia = sopra; aggiornaOrari(); }
  }

  function anticipoMinimo() {
    var r = regole(), adesso = new Date();
    return totale() >= r.min ? new Date(adesso.getTime() + r.ore * 3600 * 1000) : adesso;
  }

  function slotDisponibili(d) {
    var r = regole(), info = infoGiorno(d), limite = anticipoMinimo(), slot = [];
    if (!info.aperto) return slot;
    info.orari.forEach(function (o) {
      for (var m = minuti(o.apre); m < minuti(o.chiude); m += r.passo) {
        var t = new Date(d); t.setHours(0, m, 0, 0);
        if (t >= limite) slot.push(hhmm(m));
      }
    });
    return slot;
  }

  function primoGiornoUtile() {
    for (var i = 0; i < 60; i++) {
      var d = oggi0(); d.setDate(d.getDate() + i);
      if (slotDisponibili(d).length) return ymd(d);
    }
    return ymd(oggi0());
  }

  function aggiornaOrari() {
    var sel = $('pOra'), v = $('pData').value, prima = sel.value;
    if (!v) { sel.innerHTML = '<option value="">Scegli prima il giorno</option>'; return; }
    var d = daYmd(v), info = infoGiorno(d), slot = slotDisponibili(d);
    if (!info.aperto) sel.innerHTML = '<option value="">Chiusi in questo giorno</option>';
    else if (!slot.length) sel.innerHTML = '<option value="">Nessun orario disponibile</option>';
    else sel.innerHTML = slot.map(function (s) { return '<option' + (s === prima ? ' selected' : '') + '>' + s + '</option>'; }).join('');
  }

  function invia(e) {
    e.preventDefault();
    var r = regole(), err = $('erroreForm'), nome = $('pNome'), tel = $('pTel');
    var errore = function (msg, campo) {
      err.textContent = msg;
      if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
      return false;
    };
    [nome, tel, $('pAltro')].forEach(function (c) { c.removeAttribute('aria-invalid'); });
    err.textContent = '';

    if (nome.value.trim().length < 2) return errore('Inserisci nome e cognome.', nome);
    if (tel.value.replace(/\D/g, '').length < 6) return errore('Inserisci un numero di telefono valido.', tel);
    if (!ordine.length) return errore('Scegli almeno un gusto.');
    var altro = ordine.find(function (o) { return o.chiave === ALTRO; });
    if (altro && !altro.nome) return errore('Scrivi quale gusto desideri in "Altro".', $('pAltro'));
    if (!$('pData').value) return errore('Scegli il giorno di ritiro.', $('pData'));
    var ora = $('pOra').value;
    if (!ora) return errore('Scegli un orario di ritiro disponibile.', $('pOra'));
    var d = daYmd($('pData').value), m = minuti(ora), ritiro = new Date(d); ritiro.setHours(0, m, 0, 0);
    if (ritiro < anticipoMinimo()) {
      aggiornaOrari();
      return errore(totale() >= r.min
        ? 'Per ' + totale() + ' cornetti serve prenotare almeno ' + r.ore + ' ore prima: scegli un orario più avanti.'
        : 'Questo orario è già passato: scegline un altro.', $('pOra'));
    }
    if (!r.wa) return errore('Numero WhatsApp della pasticceria non ancora configurato.');

    var righe = ordine.map(function (o) {
      return '• ' + o.qta + ' × ' + o.nome + (o.tipo ? ' (' + o.tipo + ')' : '');
    });
    var note = $('pNote').value.trim();
    var msg = [
      '🥐 *Prenotazione cornetti*',
      '',
      '👤 *Nome:* ' + nome.value.trim(),
      '📞 *Telefono:* ' + tel.value.trim(),
      '',
      '📦 *Ordine:*',
      righe.join('\n'),
      '*Totale:* ' + totale() + (totale() === 1 ? ' cornetto' : ' cornetti'),
      '',
      '📅 *Ritiro:* ' + dataLunga(d) + ' alle ' + ora
    ];
    if (note) msg.push('📝 *Note:* ' + note);
    var url = 'https://wa.me/' + r.wa + '?text=' + encodeURIComponent(msg.join('\n'));
    var w = window.open(url, '_blank', 'noopener');
    if (!w) window.location.href = url;
  }

  /* ---------- Galleria (carosello con caricamento progressivo) ---------- */
  function initGalleria() {
    var immagini = (cfg.galleria || []).filter(function (i) { return i && i.src; });
    var sezione = $('galleria'), binario = $('caroselloBinario'), punti = $('caroselloPunti');
    if (!immagini.length) { $('carosello').hidden = true; $('galleriaVuota').hidden = false; return; }

    binario.innerHTML = immagini.map(function (img, i) {
      return '<figure class="carosello__slide" aria-roledescription="slide" aria-label="' + (i + 1) + ' di ' + immagini.length + '">' +
        '<img data-src="' + esc(img.src) + '" alt="' + esc(img.alt || '') + '" loading="lazy" decoding="async" width="800" height="1000">' +
        (img.didascalia ? '<figcaption>' + esc(img.didascalia) + '</figcaption>' : '') + '</figure>';
    }).join('');
    punti.innerHTML = immagini.map(function (_, i) {
      return '<button type="button" aria-label="Vai all\'immagine ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>';
    }).join('');

    var carica = function (img) {
      if (!img.dataset.src) return;
      img.onload = function () { img.classList.add('caricata'); };
      img.src = img.dataset.src; img.removeAttribute('data-src');
    };
    var imgs = binario.querySelectorAll('img');

    // Le immagini si caricano solo quando la galleria si avvicina allo schermo,
    // e poi una alla volta man mano che si scorre il carosello.
    if ('IntersectionObserver' in window) {
      var interno = new IntersectionObserver(function (voci) {
        voci.forEach(function (v) { if (v.isIntersecting) { carica(v.target); interno.unobserve(v.target); } });
      }, { root: binario, rootMargin: '0px 60% 0px 60%' });
      var esterno = new IntersectionObserver(function (voci) {
        if (voci[0].isIntersecting) { imgs.forEach(function (i) { interno.observe(i); }); esterno.disconnect(); }
      }, { rootMargin: '300px 0px' });
      esterno.observe(sezione);
    } else imgs.forEach(carica);

    var larghezza = function () { var s = binario.children[0]; return s ? s.getBoundingClientRect().width + 12 : 1; };
    var vai = function (i) { binario.scrollTo({ left: i * larghezza(), behavior: 'smooth' }); };
    var attuale = function () { return Math.round(binario.scrollLeft / larghezza()); };
    $('carPrec').addEventListener('click', function () { vai(Math.max(0, attuale() - 1)); });
    $('carSucc').addEventListener('click', function () {
      var fine = binario.scrollLeft + binario.clientWidth >= binario.scrollWidth - 5;
      vai(fine ? 0 : attuale() + 1);
    });
    punti.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (b) vai(Array.prototype.indexOf.call(punti.children, b));
    });
    var raf = null;
    binario.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = null;
        var fine = binario.scrollLeft + binario.clientWidth >= binario.scrollWidth - 5;
        var i = fine ? immagini.length - 1 : attuale();
        Array.prototype.forEach.call(punti.children, function (p, k) { p.setAttribute('aria-current', k === i); });
      });
    }, { passive: true });
    binario.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); vai(attuale() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); vai(Math.max(0, attuale() - 1)); }
    });
  }

  /* ---------- Instagram ---------- */
  function initInstagram() {
    var ig = cfg.instagram || {}, box = $('igContenuto'), link = $('igLink');
    var user = (ig.username || '').replace(/^@/, '').trim();
    if (user) { link.href = 'https://www.instagram.com/' + encodeURIComponent(user) + '/'; link.textContent = 'Seguici su Instagram · @' + user; }

    var quandoVisibile = function (fn) {
      if (!('IntersectionObserver' in window)) return fn();
      var io = new IntersectionObserver(function (v) { if (v[0].isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: '400px 0px' });
      io.observe($('instagram'));
    };

    if (ig.feedUrl) {
      // Feed automatico (es. Behold.so): restituisce JSON con gli ultimi post
      quandoVisibile(function () {
        fetch(ig.feedUrl).then(function (r) { return r.json(); }).then(function (dati) {
          var post = Array.isArray(dati) ? dati : (dati.posts || dati.data || []);
          box.innerHTML = post.slice(0, 12).map(function (p) {
            var video = /video/i.test(p.mediaType || p.media_type || '');
            var src = (p.sizes && p.sizes.medium && p.sizes.medium.mediaUrl) || p.thumbnailUrl || p.thumbnail_url || p.mediaUrl || p.media_url;
            var testo = (p.prunedCaption || p.caption || 'Post Instagram').slice(0, 120);
            return '<a class="ig__post" href="' + esc(p.permalink) + '" target="_blank" rel="noopener">' +
              '<img src="' + esc(src) + '" alt="' + esc(testo) + '" loading="lazy" decoding="async">' +
              (video ? '<svg class="tipo" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' : '') + '</a>';
          }).join('');
        }).catch(function () { box.innerHTML = ''; });
      });
    } else if (ig.post && ig.post.length) {
      // Post scelti a mano: incorporati con il widget ufficiale di Instagram
      box.classList.add('ig--embed');
      quandoVisibile(function () {
        box.innerHTML = ig.post.slice(0, 6).map(function (u) {
          return '<blockquote class="instagram-media" data-instgrm-permalink="' + esc(u) + '" data-instgrm-version="14"><a href="' + esc(u) + '">Vedi su Instagram</a></blockquote>';
        }).join('');
        var s = document.createElement('script'); s.async = true; s.src = 'https://www.instagram.com/embed.js';
        document.body.appendChild(s);
      });
    }
  }

  /* ---------- Mappa ---------- */
  function initMappa() {
    var s = cfg.sito || {}, indirizzo = s.indirizzo || '';
    var cornice = $('mappaCornice');
    if (!indirizzo) { $('dove').dataset.nascosta = 'true'; return; }
    var q = encodeURIComponent(s.mappaRicerca || ((s.nome ? 'Pasticceria ' + s.nome + ', ' : '') + indirizzo));
    var qInd = encodeURIComponent(indirizzo);
    $('mappaIndirizzo').textContent = indirizzo;
    $('mappaIndicazioni').href = 'https://www.google.com/maps/dir/?api=1&destination=' + qInd;
    var tel = $('mappaChiama');
    if (s.telefono) tel.href = 'tel:' + s.telefono.replace(/[^\d+]/g, ''); else tel.hidden = true;
    var oggi = infoGiorno(new Date());
    $('mappaOggi').textContent = 'Oggi: ' + (oggi.aperto ? fasce(oggi.orari) : 'chiuso');
    // La mappa (pesante) si carica solo quando ci si avvicina scorrendo
    var carica = function () {
      cornice.innerHTML = '<iframe title="Mappa: ' + esc(indirizzo) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen ' +
        'src="https://maps.google.com/maps?q=' + qInd + '&z=16&hl=it&output=embed"></iframe>';
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (v) { if (v[0].isIntersecting) { io.disconnect(); carica(); } }, { rootMargin: '400px 0px' });
      io.observe(cornice);
    } else carica();
  }

  /* ---------- Avvio ---------- */
  initTema();
  initMenu();
  fetch('data/config.json?v=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (c) {
      cfg = c;
      applicaGenerali();
      applicaSezioni();
      statoOggi();
      initCalendario();
      initPrenotazione();
      initGalleria();
      initInstagram();
      initMappa();
    })
    .catch(function (e) {
      console.error(e);
      $('statoOggi').textContent = 'Impossibile caricare le informazioni. Riprova tra poco.';
    });
})();
