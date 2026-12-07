/* Glace · pannello di amministrazione
   Legge e salva data/config.json e le immagini direttamente nel repository GitHub
   tramite le API di GitHub. Nessun server necessario. */
(function () {
  'use strict';

  // Repository predefinito (modificabile anche da "Impostazioni repository" nella schermata di accesso)
  var REPO_PREDEFINITO = { owner: 'anddab', repo: 'Glace', branch: 'main' };
  var PERCORSO_CONFIG = 'data/config.json';
  var GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  var NOMI_SEZIONI = { calendario: 'Calendario e prenotazione cornetti', galleria: 'Galleria (carosello)', instagram: 'Instagram', mappa: 'Mappa (dove siamo)' };

  var $ = function (id) { return document.getElementById(id); };
  var conn = null;          // {owner, repo, branch, token}
  var cfg = null;           // configurazione corrente
  var shaConfig = null;
  var anteprime = {};       // percorso -> objectURL per le immagini appena caricate
  var daEliminare = [];     // immagini da cancellare al salvataggio
  var modificato = false;

  /* ---------- Tema ---------- */
  $('btnTema').addEventListener('click', function () {
    var r = document.documentElement, n = r.dataset.tema === 'scuro' ? 'chiaro' : 'scuro';
    r.dataset.tema = n; try { localStorage.setItem('tema', n); } catch (e) {}
  });

  /* ---------- Utilità ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function b64DaTesto(t) { return btoa(unescape(encodeURIComponent(t))); }
  function testoDaB64(b) { return decodeURIComponent(escape(atob(b.replace(/\s/g, '')))); }
  function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto'; }
  function get(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj); }
  function set(obj, path, v) {
    var k = path.split('.'), o = obj;
    for (var i = 0; i < k.length - 1; i++) { if (o[k[i]] == null) o[k[i]] = {}; o = o[k[i]]; }
    o[k[k.length - 1]] = v;
  }
  function segnaModificato() { modificato = true; stato('Modifiche non salvate', ''); }
  function stato(msg, tipo) { var s = $('statoSalva'); s.textContent = msg; s.className = tipo || ''; }
  function anteprimaDi(src) { return anteprime[src] || ('../' + src + '?v=' + Date.now()); }

  /* ---------- API GitHub ---------- */
  function api(metodo, percorso, corpo) {
    var url = 'https://api.github.com/repos/' + conn.owner + '/' + conn.repo + percorso;
    return fetch(url, {
      method: metodo,
      headers: { Authorization: 'Bearer ' + conn.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      if (r.status === 204) return null;
      return r.json().then(function (j) {
        if (!r.ok) { var e = new Error(j.message || ('Errore ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function leggiFile(p) { return api('GET', '/contents/' + encodeURI(p) + '?ref=' + encodeURIComponent(conn.branch)); }
  function scriviFile(p, b64, sha, messaggio) {
    var corpo = { message: messaggio, content: b64, branch: conn.branch };
    if (sha) corpo.sha = sha;
    return api('PUT', '/contents/' + encodeURI(p), corpo);
  }
  function eliminaFile(p, messaggio) {
    return leggiFile(p).then(function (f) {
      return api('DELETE', '/contents/' + encodeURI(p), { message: messaggio, sha: f.sha, branch: conn.branch });
    }).catch(function () { /* già eliminato */ });
  }

  /* ---------- Accesso ---------- */
  function caricaConnessione() {
    try { return JSON.parse(localStorage.getItem('glaceAdmin') || 'null'); } catch (e) { return null; }
  }
  function initAccesso() {
    var salvata = caricaConnessione() || {};
    $('aOwner').value = salvata.owner || REPO_PREDEFINITO.owner;
    $('aRepo').value = salvata.repo || REPO_PREDEFINITO.repo;
    $('aBranch').value = salvata.branch || REPO_PREDEFINITO.branch;
    if (!$('aOwner').value || !$('aRepo').value) document.querySelector('.a-avanzate').open = true;

    $('formAccesso').addEventListener('submit', function (e) {
      e.preventDefault();
      conn = { owner: $('aOwner').value.trim(), repo: $('aRepo').value.trim(), branch: $('aBranch').value.trim() || 'main', token: $('aToken').value.trim() };
      entra(true);
    });
    $('btnEsci').addEventListener('click', function () {
      if (modificato && !confirm('Ci sono modifiche non salvate. Uscire comunque?')) return;
      localStorage.removeItem('glaceAdmin'); location.reload();
    });
    if (salvata.token) { conn = salvata; entra(false); }
  }

  function entra(salva) {
    var err = $('erroreAccesso'); err.textContent = '';
    if (!conn.owner || !conn.repo || !conn.token) { err.textContent = 'Compila tutti i campi.'; return; }
    leggiFile(PERCORSO_CONFIG).then(function (f) {
      shaConfig = f.sha;
      cfg = JSON.parse(testoDaB64(f.content));
      if (salva) localStorage.setItem('glaceAdmin', JSON.stringify(conn));
      $('accesso').hidden = true; $('pannello').hidden = false; $('btnEsci').hidden = false;
      disegnaTutto();
    }).catch(function (e) {
      $('accesso').hidden = false;
      err.textContent = e.status === 401 ? 'Codice di accesso non valido o scaduto.'
        : e.status === 404 ? 'Repository o file di configurazione non trovato (o il codice non ha accesso al repository).'
        : 'Errore: ' + e.message;
    });
  }

  /* ---------- Schede ---------- */
  $('schede').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (!b) return;
    document.querySelectorAll('[data-tab]').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
    document.querySelectorAll('[data-pannello]').forEach(function (p) { p.hidden = p.dataset.pannello !== b.dataset.tab; });
  });

  /* ---------- Rendering ---------- */
  function disegnaTutto() {
    // campi semplici
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var v = get(cfg, el.dataset.k);
      el.value = el.hasAttribute('data-lista') ? (v || []).join('\n') : (v == null ? '' : v);
    });
    $('anteprimaLogo').src = anteprimaDi(cfg.sito.logo || 'assets/img/logo.svg');
    disegnaOrari();
    disegnaSpeciali();
    disegnaGalleria();
    disegnaSezioni();
  }

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset && el.dataset.k) {
      var v = el.value;
      if (el.hasAttribute('data-lista')) v = v.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      else if (el.type === 'number' || el.tagName === 'SELECT') v = Number(v);
      set(cfg, el.dataset.k, v);
      segnaModificato();
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.dataset && e.target.dataset.k && e.target.tagName === 'SELECT') {
      set(cfg, e.target.dataset.k, Number(e.target.value)); segnaModificato();
    }
  });

  function htmlFasce(orari, prefisso) {
    var html = '';
    for (var i = 0; i < 2; i++) {
      var o = orari[i] || { apre: '', chiude: '' };
      html += '<div class="a-fascia">' + (i === 0 ? 'Fascia 1' : 'Fascia 2') +
        ' <input type="time" data-' + prefisso + '="' + i + '-apre" value="' + esc(o.apre) + '" aria-label="Apertura fascia ' + (i + 1) + '">' +
        ' – <input type="time" data-' + prefisso + '="' + i + '-chiude" value="' + esc(o.chiude) + '" aria-label="Chiusura fascia ' + (i + 1) + '"></div>';
    }
    return html;
  }
  function leggiFasce(contenitore, prefisso) {
    var out = [];
    for (var i = 0; i < 2; i++) {
      var a = contenitore.querySelector('[data-' + prefisso + '="' + i + '-apre"]').value;
      var c = contenitore.querySelector('[data-' + prefisso + '="' + i + '-chiude"]').value;
      if (a && c) out.push({ apre: a, chiude: c });
    }
    return out;
  }

  // Orari settimanali
  function disegnaOrari() {
    var box = $('orariSettimana'), html = '';
    [1, 2, 3, 4, 5, 6, 0].forEach(function (g) {
      var o = cfg.orari[g] || [], chiuso = !o.length;
      html += '<div class="a-giorno" data-g="' + g + '"><strong>' + GIORNI[g] + '</strong><div class="a-fasce">' +
        '<label class="a-check"><input type="checkbox" data-chiuso' + (chiuso ? ' checked' : '') + '> Chiuso</label>' +
        '<div data-fasce' + (chiuso ? ' hidden' : '') + '>' + htmlFasce(o, 'f') + '</div></div></div>';
    });
    box.innerHTML = html;
    box.oninput = box.onchange = function (e) {
      var riga = e.target.closest('.a-giorno'); if (!riga) return;
      var g = riga.dataset.g, chiuso = riga.querySelector('[data-chiuso]').checked;
      riga.querySelector('[data-fasce]').hidden = chiuso;
      if (chiuso) cfg.orari[g] = [];
      else {
        var f = leggiFasce(riga, 'f');
        if (!f.length && e.target.hasAttribute('data-chiuso')) {
          f = [{ apre: '08:00', chiude: '13:00' }];
          riga.querySelector('[data-f="0-apre"]').value = '08:00'; riga.querySelector('[data-f="0-chiude"]').value = '13:00';
        }
        cfg.orari[g] = f;
      }
      segnaModificato();
    };
  }

  // Giorni speciali
  function disegnaSpeciali() {
    var box = $('listaSpeciali');
    cfg.giorniSpeciali = cfg.giorniSpeciali || [];
    box.innerHTML = cfg.giorniSpeciali.map(function (s, i) {
      return '<div class="a-voce" data-i="' + i + '">' +
        '<div class="a-voce__testa"><label class="a-check"><input type="checkbox" data-c="chiuso"' + (s.chiuso ? ' checked' : '') + '> Chiuso</label>' +
        '<button type="button" class="btn btn--pericolo" data-rimuovi>Rimuovi</button></div>' +
        '<div class="campo-riga"><div class="campo"><label>Dal</label><input type="date" data-c="dal" value="' + esc(s.dal) + '"></div>' +
        '<div class="campo"><label>Al</label><input type="date" data-c="al" value="' + esc(s.al || s.dal) + '"></div></div>' +
        '<div data-fasce' + (s.chiuso ? ' hidden' : '') + '><p class="nota">Orari speciali (facoltativi)</p>' + htmlFasce(s.orari || [], 's') + '</div>' +
        '<div class="campo" style="margin-top:10px"><label>Nota o evento (visibile cliccando sul giorno)</label><input data-c="nota" value="' + esc(s.nota) + '" placeholder="es. Ferie, Degustazione panettoni…"></div>' +
        '</div>';
    }).join('') || '<p class="nota">Nessun giorno speciale.</p>';
    box.oninput = box.onchange = function (e) {
      var v = e.target.closest('.a-voce'); if (!v) return;
      var s = cfg.giorniSpeciali[+v.dataset.i];
      s.chiuso = v.querySelector('[data-c="chiuso"]').checked;
      s.dal = v.querySelector('[data-c="dal"]').value;
      s.al = v.querySelector('[data-c="al"]').value || s.dal;
      if (e.target.dataset.c === 'dal' && (!s.al || s.al < s.dal)) { s.al = s.dal; v.querySelector('[data-c="al"]').value = s.dal; }
      s.nota = v.querySelector('[data-c="nota"]').value;
      s.orari = s.chiuso ? [] : leggiFasce(v, 's');
      v.querySelector('[data-fasce]').hidden = s.chiuso;
      segnaModificato();
    };
    box.onclick = function (e) {
      if (!e.target.hasAttribute('data-rimuovi')) return;
      cfg.giorniSpeciali.splice(+e.target.closest('.a-voce').dataset.i, 1);
      disegnaSpeciali(); segnaModificato();
    };
  }
  $('aggiungiSpeciale').addEventListener('click', function () {
    var oggi = new Date(), d = oggi.getFullYear() + '-' + String(oggi.getMonth() + 1).padStart(2, '0') + '-' + String(oggi.getDate()).padStart(2, '0');
    cfg.giorniSpeciali.unshift({ dal: d, al: d, chiuso: true, orari: [], nota: '' });
    disegnaSpeciali(); segnaModificato();
  });

  // Sezioni
  function disegnaSezioni() {
    var box = $('listaSezioni');
    var presenti = (cfg.sezioni || []).map(function (s) { return s.id; });
    Object.keys(NOMI_SEZIONI).forEach(function (id) { if (presenti.indexOf(id) < 0) cfg.sezioni.push({ id: id, visibile: true }); });
    box.innerHTML = cfg.sezioni.map(function (s, i) {
      return '<div class="a-sezione" data-i="' + i + '"><strong>' + esc(NOMI_SEZIONI[s.id] || s.id) + '</strong>' +
        '<label class="a-check"><input type="checkbox" data-vis' + (s.visibile !== false ? ' checked' : '') + '> Visibile</label>' +
        '<button type="button" class="icona-btn" data-sposta="-1" aria-label="Sposta su"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="icona-btn" data-sposta="1" aria-label="Sposta giù"' + (i === cfg.sezioni.length - 1 ? ' disabled' : '') + '>↓</button></div>';
    }).join('');
    box.onclick = function (e) {
      var b = e.target.closest('[data-sposta]'); if (!b) return;
      var i = +b.closest('.a-sezione').dataset.i, j = i + (+b.dataset.sposta);
      var t = cfg.sezioni[i]; cfg.sezioni[i] = cfg.sezioni[j]; cfg.sezioni[j] = t;
      disegnaSezioni(); segnaModificato();
    };
    box.onchange = function (e) {
      if (!e.target.hasAttribute('data-vis')) return;
      cfg.sezioni[+e.target.closest('.a-sezione').dataset.i].visibile = e.target.checked; segnaModificato();
    };
  }

  /* ---------- Immagini ---------- */
  function ridimensiona(file, lato) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, lato / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (b && b.type === 'image/webp') return ok({ blob: b, ext: 'webp' });
          c.toBlob(function (j) { ok({ blob: j, ext: 'jpg' }); }, 'image/jpeg', 0.82);
        }, 'image/webp', 0.82);
      };
      img.onerror = function () { ko(new Error('Immagine non leggibile: ' + file.name)); };
      img.src = url;
    });
  }
  function blobB64(blob) {
    return new Promise(function (ok) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); };
      r.readAsDataURL(blob);
    });
  }

  $('fileGalleria').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files); this.value = '';
    if (!files.length) return;
    var st = $('statoUpload'), n = 0;
    cfg.galleria = cfg.galleria || [];
    var catena = Promise.resolve();
    files.forEach(function (f) {
      catena = catena.then(function () {
        st.textContent = 'Caricamento ' + (++n) + ' di ' + files.length + '…';
        return ridimensiona(f, 1600).then(function (r) {
          var percorso = 'images/galleria/' + Date.now() + '-' + slug(f.name.replace(/\.[^.]+$/, '')) + '.' + r.ext;
          return blobB64(r.blob).then(function (b64) {
            return scriviFile(percorso, b64, null, 'Aggiunta foto galleria');
          }).then(function () {
            anteprime[percorso] = URL.createObjectURL(r.blob);
            cfg.galleria.push({ src: percorso, alt: '', didascalia: '' });
            disegnaGalleria();
          });
        });
      });
    });
    catena.then(function () {
      st.textContent = 'Foto caricate. Ricorda di premere "Salva e pubblica".'; segnaModificato();
    }).catch(function (e) { st.textContent = 'Errore: ' + e.message; disegnaGalleria(); segnaModificato(); });
  });

  function disegnaGalleria() {
    var box = $('listaGalleria'), g = cfg.galleria || [];
    box.innerHTML = g.map(function (f, i) {
      return '<div class="a-foto" data-i="' + i + '"><img src="' + esc(anteprimaDi(f.src)) + '" alt="" loading="lazy">' +
        '<div class="a-foto__campi">' +
        '<input data-c="alt" value="' + esc(f.alt) + '" placeholder="Descrizione (per accessibilità)">' +
        '<input data-c="didascalia" value="' + esc(f.didascalia) + '" placeholder="Didascalia (facoltativa)">' +
        '<div class="a-foto__azioni"><span>' +
        '<button type="button" class="icona-btn" data-sposta="-1" aria-label="Sposta prima"' + (i === 0 ? ' disabled' : '') + '>←</button> ' +
        '<button type="button" class="icona-btn" data-sposta="1" aria-label="Sposta dopo"' + (i === g.length - 1 ? ' disabled' : '') + '>→</button></span>' +
        '<button type="button" class="btn btn--pericolo" data-rimuovi>Elimina</button></div></div></div>';
    }).join('') || '<p class="nota">Nessuna foto nella galleria.</p>';
    box.oninput = function (e) {
      var c = e.target.dataset.c; if (!c) return;
      g[+e.target.closest('.a-foto').dataset.i][c] = e.target.value; segnaModificato();
    };
    box.onclick = function (e) {
      var card = e.target.closest('.a-foto'); if (!card) return;
      var i = +card.dataset.i;
      if (e.target.hasAttribute('data-rimuovi')) {
        if (!confirm('Eliminare questa foto?')) return;
        daEliminare.push(g[i].src); g.splice(i, 1); disegnaGalleria(); segnaModificato();
      }
      var b = e.target.closest('[data-sposta]');
      if (b) { var j = i + (+b.dataset.sposta); var t = g[i]; g[i] = g[j]; g[j] = t; disegnaGalleria(); segnaModificato(); }
    };
  }

  $('fileLogo').addEventListener('change', function () {
    var f = this.files[0]; this.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) { alert('Il logo deve essere più piccolo di 1 MB.'); return; }
    var ext = (f.name.match(/\.(svg|png|webp)$/i) || [, 'png'])[1].toLowerCase();
    var percorso = 'assets/img/logo-' + Date.now() + '.' + ext;
    stato('Caricamento logo…');
    blobB64(f).then(function (b64) { return scriviFile(percorso, b64, null, 'Nuovo logo'); }).then(function () {
      anteprime[percorso] = URL.createObjectURL(f);
      cfg.sito.logo = percorso;
      $('anteprimaLogo').src = anteprime[percorso];
      segnaModificato();
    }).catch(function (e) { stato('Errore logo: ' + e.message, 'ko'); });
  });

  /* ---------- Salvataggio ---------- */
  function pulisci() {
    (cfg.giorniSpeciali || []).forEach(function (s) { if (!s.al || s.al < s.dal) s.al = s.dal; });
    cfg.giorniSpeciali = (cfg.giorniSpeciali || []).filter(function (s) { return s.dal; })
      .sort(function (a, b) { return a.dal < b.dal ? -1 : 1; });
    cfg.prenotazioni.whatsapp = String(cfg.prenotazioni.whatsapp || '').replace(/\D/g, '');
  }

  $('btnSalva').addEventListener('click', function () {
    var btn = this; btn.disabled = true; stato('Salvataggio in corso…');
    pulisci();
    var contenuto = b64DaTesto(JSON.stringify(cfg, null, 2) + '\n');
    var salva = function (riprova) {
      return scriviFile(PERCORSO_CONFIG, contenuto, shaConfig, 'Aggiornamento contenuti dal pannello').catch(function (e) {
        if (riprova && (e.status === 409 || e.status === 422)) {
          return leggiFile(PERCORSO_CONFIG).then(function (f) { shaConfig = f.sha; return salva(false); });
        }
        throw e;
      });
    };
    salva(true).then(function (r) {
      shaConfig = r.content.sha;
      var lista = daEliminare.splice(0);
      return lista.reduce(function (p, src) { return p.then(function () { return eliminaFile(src, 'Rimossa foto galleria'); }); }, Promise.resolve());
    }).then(function () {
      modificato = false;
      disegnaSpeciali();
      stato('Salvato! Il sito si aggiornerà entro 1–2 minuti.', 'ok');
    }).catch(function (e) {
      stato('Errore nel salvataggio: ' + e.message, 'ko');
    }).then(function () { btn.disabled = false; });
  });

  window.addEventListener('beforeunload', function (e) { if (modificato) { e.preventDefault(); e.returnValue = ''; } });

  initAccesso();
})();
