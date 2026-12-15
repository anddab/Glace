/* Glacé · dati condivisi: configurazione da Supabase (con ripiego su data/config.json) e utilità su orari. */
(function () {
  'use strict';

  // Chiave "publishable": è pubblica per definizione, le regole RLS del database decidono cosa si può fare.
  var SUPABASE_URL = 'https://pdtgxotnnbpzsfgimnem.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_Aiiz-EA3xCiXPTsRXTSvGQ_rqKvDFXR';
  var BASE = document.documentElement.dataset.base || '';

  var GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  var GIORNI_BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function minuti(s) { var p = s.split(':'); return (+p[0]) * 60 + (+p[1]); }
  function hhmm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function oggi0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function piuGiorni(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function fasce(orari) { return orari.map(function (o) { return o.apre + '–' + o.chiude; }).join('\n'); }

  /* {aperto, orari[], nota} per una data, tenendo conto dei giorni speciali */
  function infoGiorno(cfg, d) {
    var chiave = ymd(d);
    var speciale = (cfg.giorniSpeciali || []).find(function (g) { return g.dal <= chiave && chiave <= (g.al || g.dal); });
    var settimanali = (cfg.orari && cfg.orari[String(d.getDay())]) || [];
    if (speciale) {
      if (speciale.chiuso) return { aperto: false, orari: [], nota: speciale.nota || '' };
      var o = speciale.orari && speciale.orari.length ? speciale.orari : settimanali;
      return { aperto: o.length > 0, orari: o, nota: speciale.nota || '' };
    }
    return { aperto: settimanali.length > 0, orari: settimanali, nota: '' };
  }

  /* Testo dello stato attuale: "Aperto · fino alle 13:00" / "Chiuso ora · riapre domani alle 06:00" */
  function statoAdesso(cfg, ora) {
    ora = ora || new Date();
    var adesso = ora.getHours() * 60 + ora.getMinutes(), info = infoGiorno(cfg, ora);
    var fascia = info.orari.find(function (o) { return minuti(o.apre) <= adesso && adesso < minuti(o.chiude); });
    if (fascia) return { aperto: true, testo: 'Aperto · fino alle ' + fascia.chiude };
    var prossima = info.orari.find(function (o) { return minuti(o.apre) > adesso; });
    if (prossima) return { aperto: false, testo: 'Chiuso ora · riapre oggi alle ' + prossima.apre };
    var base = new Date(ora); base.setHours(0, 0, 0, 0);
    for (var i = 1; i <= 60; i++) {
      var d = piuGiorni(base, i), inf = infoGiorno(cfg, d);
      if (inf.aperto) {
        var quando = i === 1 ? 'domani' : GIORNI[d.getDay()] + (i > 6 ? ' ' + d.getDate() + ' ' + MESI[d.getMonth()] : '');
        return { aperto: false, testo: 'Chiuso ora · riapre ' + quando + ' alle ' + inf.orari[0].apre };
      }
    }
    return { aperto: false, testo: 'Chiuso' };
  }

  function rest(percorso, opzioni) {
    opzioni = opzioni || {};
    opzioni.headers = Object.assign({ apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, opzioni.headers || {});
    return fetch(SUPABASE_URL + '/rest/v1/' + percorso, opzioni).then(function (r) {
      if (!r.ok) throw new Error('Supabase ' + r.status);
      return r.status === 201 || r.status === 204 ? null : r.json();
    });
  }
  function conLimite(p, ms) {
    return Promise.race([p, new Promise(function (_, ko) { setTimeout(function () { ko(new Error('timeout')); }, ms); })]);
  }

  /* La configurazione arriva dal database; se non risponde in 4 s si usa la copia nel sito. */
  function caricaConfig() {
    return conLimite(rest('configurazione?select=dati&id=eq.1'), 4000)
      .then(function (r) { if (!r || !r[0]) throw new Error('vuota'); return r[0].dati; })
      .catch(function () {
        return fetch(BASE + 'data/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); });
      });
  }

  function caricaFoto(n) {
    return conLimite(rest('foto?select=percorso,alt&order=ordine.asc,creato_il.desc&limit=' + n), 4000)
      .then(function (r) {
        return (r || []).map(function (f) {
          return { src: SUPABASE_URL + '/storage/v1/object/public/galleria/' + encodeURI(f.percorso), alt: f.alt };
        });
      })
      .catch(function () { return []; });
  }

  /* Prodotti mostrati nel mosaico della home e nella pagina Prodotti: prima le foto stock, poi quelle caricate dal pannello. */
  var STOCK = [
    ['torta', 'Torte su ordinazione', 'Torta a strati decorata con rose di panna'],
    ['cornetti', 'Cornetti', 'Cornetti appena sfornati spolverati di zucchero a velo'],
    ['cappuccino', 'Caffetteria', 'Cappuccino con latte art'],
    ['panettone', 'Lievitati delle feste', 'Panettone tagliato con uvetta e canditi'],
    ['pasticcini', 'Pasticceria mignon', 'Vassoio di pasticcini mignon decorati'],
    ['colomba', 'Colomba di Pasqua', 'Colomba pasquale con glassa e mandorle'],
    ['torta-mousse', 'Monoporzioni', 'Pasticcino alla mousse di limone con mora'],
    ['cornetto', 'Cornetti salati', 'Cornetto salato su un piattino'],
    ['espresso', 'Espresso', 'Espresso che scende dalla macchina'],
    ['vetrina', 'La vetrina', 'Vetrina con torte e pasticcini'],
    ['panettone-fetta', 'Panettone artigianale', 'Panettone artigianale aperto']
  ].map(function (x) {
    var b = BASE + 'assets/img/stock/' + x[0];
    return { src: b + '-800.webp', srcset: b + '-800.webp 800w, ' + b + '-1600.webp 1600w', nome: x[1], alt: x[2] };
  });
  function caricaProdotti() {
    return caricaFoto(200).then(function (caricate) {
      return STOCK.concat(caricate.map(function (f) { return { src: f.src, srcset: '', nome: '', alt: f.alt || 'Foto della pasticceria' }; }));
    });
  }

  /* L'avviso si vede se è acceso, ha un testo e, se c'è una data di fine, quel giorno non è ancora arrivato. */
  function avvisoVisibile(a, oggi) {
    a = a || {};
    if (!a.attivo || !String(a.testo || '').trim()) return false;
    return !a.fine || ymd(oggi || new Date()) < a.fine;
  }

  /* Indice di un prodotto non già in vista (confronto per src), -1 se non ce ne sono. */
  function pescaAltro(lista, inVista, rnd) {
    var liberi = [];
    lista.forEach(function (p, i) { if (inVista.indexOf(p.src) < 0) liberi.push(i); });
    return liberi.length ? liberi[Math.floor((rnd || Math.random)() * liberi.length)] : -1;
  }

  window.Glace = {
    SUPABASE_URL: SUPABASE_URL, SUPABASE_KEY: SUPABASE_KEY,
    GIORNI: GIORNI, GIORNI_BREVI: GIORNI_BREVI, MESI: MESI,
    esc: esc, pad: pad, ymd: ymd, minuti: minuti, hhmm: hhmm, oggi0: oggi0, piuGiorni: piuGiorni, fasce: fasce,
    infoGiorno: infoGiorno, statoAdesso: statoAdesso,
    caricaConfig: caricaConfig, caricaFoto: caricaFoto, caricaProdotti: caricaProdotti, pescaAltro: pescaAltro, avvisoVisibile: avvisoVisibile
  };
})();
