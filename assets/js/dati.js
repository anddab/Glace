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

  /* Prodotti mostrati nel mosaico della home e nella pagina Prodotti: prima le foto di Instagram, poi quelle caricate dal pannello. */
  /* Foto vere della pasticceria, prese dal profilo Instagram. Quadrate, in due misure. */
  var STOCK = [
    ["CDVTY3AAXXQ", "Cornetto all'italiana", "Cornetto all'italiana aperto a metà per mostrare la sfogliatura"],
    ["CAhf8sggOso", "Pasticceria mignon", "Vetrina di pasticcini mignon e monoporzioni"],
    ["CXTEazToPZM", "Panettone classico", "Fetta di panettone con uvetta e arancia semicandita"],
    ["CQyt9QStvfR", "Semifreddo ciliegia e cioccolato", "Semifreddo glassato al cioccolato con ciliegie"],
    ["C8gmRu7oe4r", "Torte su ordinazione", "Torta rosa con colatura, macaron e meringhe"],
    ["DVDZa37CMdk", "Saccottino al cioccolato", "Saccottino con gocce di cioccolato tra cornetti appena sfornati"],
    ["CDRjA_ngtmH", "Semifreddo fragole e vaniglia", "Semifreddo ad anello con fragole e ciuffi di crema"],
    ["COSxqCjhdS_", "Lievitati del mattino", "Teglia di girelle, cornetti e brioche appena sfornati"],
    ["C7CLxWOIInr", "Torta unicorno", "Torta decorata con un unicorno dalla criniera arcobaleno"],
    ["CIdHlWZAJeH", "Tronchetto mirtillo e pistacchio", "Tronchetto natalizio al cioccolato decorato con mirtilli e foglie"],
    ["CASCxCKASCS", "Vassoi di pasticcini", "Vassoio di pasticcini mignon assortiti"],
    ["CtV-PjQIGoU", "Gelati stecco", "Gelati su stecco ricoperti di cioccolato e granella"],
    ["CLKKrMTgmTy", "Torta alla frutta", "Torta con fragole, kiwi e frutti di bosco"],
    ["C3ShCs8oNN-", "Cuori di San Valentino", "Monoporzioni a forma di cuore glassate in rosa, rosso e verde"],
    ["CRrH1O-NLbT", "Semifreddo dulce de leche e mirtillo", "Semifreddo al cioccolato con mirtilli e decorazioni"],
    ["CySY4S6IVc_", "Colazione salata", "Cornetti e panini salati farciti"],
    ["CztrdEZofEB", "Panettoni a raffreddare", "Panettoni appesi a testa in giù a raffreddare"],
    ["C6jVK1AoBhD", "Torta di laurea", "Torta bianca decorata con tocco e pergamena di laurea"],
    ["CBqUV0olZdL", "Monoporzioni semifreddo", "Monoporzioni semifreddo a cupola, verdi, bianche e rosa"],
    ["Cyp_v9UIIpt", "Mignon", "Pasticcini mignon colorati su fondo bianco"],
    ["CIdF_-lAdIj", "Tronchetto lampone e vaniglia", "Tronchetto natalizio decorato con Babbo Natale e funghetti"],
    ["DGDCbPLoqYY", "Torta di San Valentino", "Torta a forma di cuore decorata con fiori"],
    ["Corcv_TotD1", "Cupcake", "Cupcake con crema rosa e azzurra"],
    ["CQyp50RtHkt", "Semifreddo lampone e nocciola", "Semifreddo glassato bianco con decorazioni rosse"],
    ["CHuf4e5AlCD", "Panettone in lavorazione", "Mani che lavorano l'impasto del panettone in laboratorio"],
    ["C4PnnVbowFh", "Dolci per la Festa della donna", "Quattro tortine mimosa decorate con frutta e crema"],
    ["ChoZRd7ovjr", "Torte di compleanno", "Torta ricoperta di scaglie di cioccolato con scritta di auguri"],
    ["DC_VkYjoi1R", "Novità al banco", "Dolce al cioccolato spezzato a metà"],
    ["CEypbN8Atc5", "Torte personalizzate", "Torta rettangolare decorata con perline e scritta di auguri"],
    ["CJiZ8ZegY5x", "Torte per bambini", "Torta bianca con corno dorato e ciglia di unicorno"],
    ["ChoZAYdI8W_", "Torta per il battesimo", "Torta rosa decorata con scarpette e scritta"],
    ["CMFyrhIAgNv", "Semifreddi", "Monoporzioni semifreddo ricoperte di briciole di pan di spagna"],
    ["DMxK1Sqo3lR", "Cupcake con cuori", "Cupcake con crema rosa e cuoricini"],
    ["DFudbnKIYuI", "Torte su misura", "Torta rettangolare con griglia di cioccolato bianco"],
    ["DHEQcgVIwb2", "Torte decorate", "Torta bianca decorata con perle e fiori rossi"]
  ].map(function (x) {
    var b = BASE + 'assets/img/prodotti/' + x[0];
    return { src: b + '-600.jpg', srcset: b + '-600.jpg 600w, ' + b + '-1080.jpg 1080w', nome: x[1], alt: x[2] };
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
