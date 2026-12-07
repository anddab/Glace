/* Glacé · pannello di amministrazione su Supabase.
   Accesso con link via email; il database lascia passare solo le email in `amministratori`. */
(function () {
  'use strict';
  var G = window.Glace, $ = function (id) { return document.getElementById(id); };
  var sb = window.supabase.createClient(G.SUPABASE_URL, G.SUPABASE_KEY);
  var GIORNI = G.GIORNI, ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
  var cfg = null, modificato = false, filtro = 'domani', avviato = false;

  function get(o, p) { return p.split('.').reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }
  function set(o, p, v) { var k = p.split('.'), x = o; for (var i = 0; i < k.length - 1; i++) { if (x[k[i]] == null) x[k[i]] = {}; x = x[k[i]]; } x[k[k.length - 1]] = v; }
  function msg(id, testo, ko) { var el = $(id); el.textContent = testo; el.dataset.ko = String(!!ko); }
  function segnaModificato() { modificato = true; $('barraSalva').hidden = false; $('statoSalva').textContent = 'Modifiche non salvate'; }

  /* ---------- Accesso ---------- */
  $('formAccesso').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = $('btnLink'); b.disabled = true; msg('msgAccesso', 'Invio in corso…');
    sb.auth.signInWithOtp({ email: $('email').value.trim().toLowerCase(), options: { emailRedirectTo: location.origin + location.pathname } })
      .then(function (r) {
        if (r.error) throw r.error;
        msg('msgAccesso', 'Fatto! Apri l\'email che ti abbiamo mandato e tocca il link. Puoi chiudere questa pagina.');
      })
      .catch(function (err) {
        msg('msgAccesso', /rate|seconds/i.test(err.message) ? 'Hai già chiesto un link da poco: aspetta un minuto e riprova.' : 'Invio non riuscito: ' + err.message, true);
      })
      .then(function () { b.disabled = false; });
  });
  $('btnEsci').addEventListener('click', function () {
    if (modificato && !confirm('Ci sono modifiche non salvate. Uscire comunque?')) return;
    sb.auth.signOut().then(function () { location.reload(); });
  });

  function mostraAccesso(testo) {
    $('pannello').hidden = true; $('accesso').hidden = false;
    if (testo) msg('msgAccesso', testo, true);
  }

  sb.auth.onAuthStateChange(function (_evento, sessione) {
    if (!sessione) return mostraAccesso();
    if (avviato) return;
    // setTimeout: le chiamate al database dentro questo callback vanno rimandate (raccomandazione di supabase-js)
    setTimeout(function () {
      sb.rpc('is_admin').then(function (r) {
        if (r.error || r.data !== true) {
          sb.auth.signOut();
          return mostraAccesso('Questo indirizzo email non è abilitato al pannello.');
        }
        avviato = true;
        $('accesso').hidden = true; $('pannello').hidden = false;
        if (location.hash) history.replaceState(null, '', location.pathname);
        caricaTutto();
      });
    }, 0);
  });

  /* ---------- Schede ---------- */
  $('schede').addEventListener('click', function (e) {
    var b = e.target.closest('[data-scheda]'); if (!b) return;
    document.querySelectorAll('[data-scheda]').forEach(function (x) { x.setAttribute('aria-current', x === b ? 'page' : 'false'); });
    document.querySelectorAll('[data-pannello]').forEach(function (p) { p.hidden = p.dataset.pannello !== b.dataset.scheda; });
    $('barraSalva').hidden = !modificato;
  });

  function caricaTutto() {
    sb.from('configurazione').select('dati').eq('id', 1).single().then(function (r) {
      if (r.error) return alert('Impossibile leggere la configurazione: ' + r.error.message);
      cfg = r.data.dati;
      cfg.orari = cfg.orari || {}; cfg.giorniSpeciali = cfg.giorniSpeciali || []; cfg.prenotazioni = cfg.prenotazioni || {};
      disegnaCampi(); disegnaOrari(); disegnaSpeciali();
    });
    caricaOrdini();
    caricaFoto();
  }

  /* ---------- Prenotazioni ---------- */
  $('filtro').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]'); if (!b) return;
    filtro = b.dataset.f;
    this.querySelectorAll('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    caricaOrdini();
  });

  function caricaOrdini() {
    var oggi = G.oggi0(), da = filtro === 'domani' ? G.piuGiorni(oggi, 1) : oggi;
    var q = sb.from('prenotazioni').select('*').gte('ritiro', da.toISOString()).order('ritiro');
    if (filtro === 'domani') q = q.lt('ritiro', G.piuGiorni(oggi, 2).toISOString());
    if (filtro === 'settimana') q = q.lt('ritiro', G.piuGiorni(oggi, 7).toISOString());
    q.limit(500).then(function (r) {
      if (r.error) { $('righeOrdini').innerHTML = '<tr><td colspan="5">Errore: ' + G.esc(r.error.message) + '</td></tr>'; return; }
      var attive = r.data.filter(function (o) { return o.stato !== 'annullata'; });
      var pezzi = 0, perGusto = {};
      attive.forEach(function (o) {
        pezzi += o.totale;
        (o.righe || []).forEach(function (x) { perGusto[x.gusto] = (perGusto[x.gusto] || 0) + x.n; });
      });
      var top = Object.keys(perGusto).sort(function (a, b) { return perGusto[b] - perGusto[a]; })[0];
      $('sPren').textContent = attive.length; $('sPezzi').textContent = pezzi; $('sGusto').textContent = top || '–';
      $('nOrdini').textContent = filtro === 'domani' ? attive.length || '' : '';
      $('righeOrdini').innerHTML = r.data.map(function (o) {
        var d = new Date(o.ritiro), quando = (filtro === 'domani' ? '' : G.GIORNI_BREVI[d.getDay()] + ' ' + d.getDate() + ' · ') + G.pad(d.getHours()) + ':' + G.pad(d.getMinutes());
        var det = (o.righe || []).map(function (x) { return x.n + ' ' + x.gusto.toLowerCase() + ' (' + String(x.impasto).toLowerCase() + ')'; }).join(' · ');
        return '<tr data-id="' + o.id + '" data-stato="' + o.stato + '"><td class="forte">' + quando + '</td><td>' + G.esc(o.nome || '—') + '</td>' +
          '<td>' + G.esc(det) + (o.note ? '<div class="testo-2">Note: ' + G.esc(o.note) + '</div>' : '') + '</td><td class="dx forte">' + o.totale + '</td>' +
          '<td><select data-stato aria-label="Stato della prenotazione">' + ['nuova', 'pronta', 'ritirata', 'annullata'].map(function (s) {
            return '<option' + (s === o.stato ? ' selected' : '') + '>' + s + '</option>';
          }).join('') + '</select></td></tr>';
      }).join('') || '<tr><td colspan="5" class="testo-2">Nessuna prenotazione in questo periodo.</td></tr>';
    });
  }
  $('righeOrdini').addEventListener('change', function (e) {
    if (!e.target.hasAttribute('data-stato')) return;
    var tr = e.target.closest('tr'), sel = e.target;
    sb.from('prenotazioni').update({ stato: sel.value }).eq('id', +tr.dataset.id).then(function (r) {
      if (r.error) { alert('Stato non aggiornato: ' + r.error.message); sel.value = tr.dataset.stato; return; }
      caricaOrdini();
    });
  });

  /* ---------- Campi semplici (Gusti e regole) ---------- */
  function disegnaCampi() {
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var v = get(cfg, el.dataset.k);
      el.value = el.hasAttribute('data-lista') ? (v || []).join('\n') : (v == null ? '' : v);
    });
  }
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el.dataset || !el.dataset.k || !cfg) return;
    var v = el.value;
    if (el.hasAttribute('data-lista')) v = v.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    else if (el.type === 'number' || el.tagName === 'SELECT') v = Number(v);
    set(cfg, el.dataset.k, v); segnaModificato();
  });
  document.addEventListener('change', function (e) {
    var el = e.target; if (el.tagName === 'SELECT' && el.dataset.k && cfg) { set(cfg, el.dataset.k, Number(el.value)); segnaModificato(); }
  });

  /* ---------- Orari ---------- */
  function htmlFasce(orari, attr) {
    var h = '';
    for (var i = 0; i < 2; i++) {
      var o = orari[i] || { apre: '', chiude: '' };
      h += '<span class="a-fascia"><input type="time" ' + attr + '="' + i + '-apre" value="' + G.esc(o.apre) + '" aria-label="Apre, fascia ' + (i + 1) + '">' +
        '–<input type="time" ' + attr + '="' + i + '-chiude" value="' + G.esc(o.chiude) + '" aria-label="Chiude, fascia ' + (i + 1) + '"></span>';
    }
    return h;
  }
  function leggiFasce(box, attr) {
    var out = [];
    for (var i = 0; i < 2; i++) {
      var a = box.querySelector('[' + attr + '="' + i + '-apre"]').value, c = box.querySelector('[' + attr + '="' + i + '-chiude"]').value;
      if (a && c && a < c) out.push({ apre: a, chiude: c });
    }
    return out;
  }
  function disegnaOrari() {
    $('orariSettimana').innerHTML = ORDINE_GIORNI.map(function (g) {
      var o = cfg.orari[g] || [], aperto = o.length > 0;
      return '<div class="a-giorno" data-g="' + g + '"><strong>' + GIORNI[g] + '</strong>' +
        '<input type="checkbox" class="interruttore" data-aperto aria-label="' + GIORNI[g] + ' aperto"' + (aperto ? ' checked' : '') + '>' +
        '<span class="a-fasce"' + (aperto ? '' : ' hidden') + '>' + htmlFasce(o, 'data-f') + '</span>' +
        '<span class="testo-2"' + (aperto ? ' hidden' : '') + '>Chiuso</span></div>';
    }).join('');
  }
  $('orariSettimana').addEventListener('change', function (e) {
    var riga = e.target.closest('.a-giorno'); if (!riga) return;
    var g = riga.dataset.g, aperto = riga.querySelector('[data-aperto]').checked;
    if (aperto && e.target.hasAttribute('data-aperto') && !leggiFasce(riga, 'data-f').length) {
      riga.querySelector('[data-f="0-apre"]').value = '06:00'; riga.querySelector('[data-f="0-chiude"]').value = '13:00';
    }
    cfg.orari[g] = aperto ? leggiFasce(riga, 'data-f') : [];
    riga.querySelector('.a-fasce').hidden = !aperto; riga.querySelector('.testo-2').hidden = aperto;
    segnaModificato();
  });

  function disegnaSpeciali() {
    $('listaSpeciali').innerHTML = cfg.giorniSpeciali.map(function (s, i) {
      return '<div class="a-speciale" data-i="' + i + '">' +
        '<label class="campo">Dal<input type="date" data-c="dal" value="' + G.esc(s.dal) + '"></label>' +
        '<label class="campo">Al<input type="date" data-c="al" value="' + G.esc(s.al || s.dal) + '"></label>' +
        '<label class="a-riga"><input type="checkbox" class="interruttore" data-c="chiuso"' + (s.chiuso ? ' checked' : '') + '> Chiuso</label>' +
        '<span class="a-fasce"' + (s.chiuso ? ' hidden' : '') + '>' + htmlFasce(s.orari || [], 'data-s') + '</span>' +
        '<label class="campo a-nota">Nota<input data-c="nota" maxlength="60" value="' + G.esc(s.nota) + '" placeholder="Es. Ferie, Vigilia"></label>' +
        '<button type="button" class="btn btn--pericolo" data-rimuovi>Rimuovi</button></div>';
    }).join('') || '<p class="testo-2">Nessun giorno speciale.</p>';
  }
  $('listaSpeciali').addEventListener('input', aggiornaSpeciale);
  $('listaSpeciali').addEventListener('change', aggiornaSpeciale);
  function aggiornaSpeciale(e) {
    var v = e.target.closest('.a-speciale'); if (!v || e.target.hasAttribute('data-rimuovi')) return;
    var s = cfg.giorniSpeciali[+v.dataset.i], q = function (c) { return v.querySelector('[data-c="' + c + '"]'); };
    s.dal = q('dal').value;
    if (!q('al').value || q('al').value < s.dal) q('al').value = s.dal;
    s.al = q('al').value; s.chiuso = q('chiuso').checked; s.nota = q('nota').value.trim();
    s.orari = s.chiuso ? [] : leggiFasce(v, 'data-s');
    v.querySelector('.a-fasce').hidden = s.chiuso;
    segnaModificato();
  }
  $('listaSpeciali').addEventListener('click', function (e) {
    if (!e.target.hasAttribute('data-rimuovi')) return;
    cfg.giorniSpeciali.splice(+e.target.closest('.a-speciale').dataset.i, 1);
    disegnaSpeciali(); segnaModificato();
  });
  $('aggiungiSpeciale').addEventListener('click', function () {
    var d = G.ymd(new Date());
    cfg.giorniSpeciali.unshift({ dal: d, al: d, chiuso: true, orari: [], nota: '' });
    disegnaSpeciali(); segnaModificato();
  });

  /* ---------- Salvataggio configurazione ---------- */
  function valida() {
    var p = cfg.prenotazioni;
    p.whatsapp = String(p.whatsapp || '').replace(/\D/g, '');
    if (p.whatsapp.length < 10) return 'Il numero WhatsApp deve avere il prefisso (es. 39) e almeno 10 cifre.';
    if (!(p.tipi || []).length) return 'Serve almeno un impasto.';
    if (!(p.gusti || []).length) return 'Serve almeno un gusto.';
    if (!(p.minimoPezzi >= 1)) return 'Il minimo di cornetti deve essere almeno 1.';
    cfg.giorniSpeciali = cfg.giorniSpeciali.filter(function (s) { return s.dal; }).sort(function (a, b) { return a.dal < b.dal ? -1 : 1; });
    return '';
  }
  $('btnSalva').addEventListener('click', function () {
    var errore = valida(); if (errore) { $('statoSalva').textContent = errore; return; }
    var b = this; b.disabled = true; $('statoSalva').textContent = 'Salvataggio…';
    sb.from('configurazione').update({ dati: cfg, aggiornato_il: new Date().toISOString() }).eq('id', 1).select('id').then(function (r) {
      b.disabled = false;
      if (r.error || !r.data || !r.data.length) { $('statoSalva').textContent = 'Non salvato: ' + (r.error ? r.error.message : 'permesso negato'); return; }
      modificato = false; disegnaSpeciali();
      $('statoSalva').textContent = 'Salvato. Il sito è già aggiornato.';
      setTimeout(function () { if (!modificato) $('barraSalva').hidden = true; }, 2500);
    });
  });
  window.addEventListener('beforeunload', function (e) { if (modificato) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Foto ---------- */
  function urlFoto(p) { return G.SUPABASE_URL + '/storage/v1/object/public/galleria/' + encodeURI(p); }
  function caricaFoto() {
    sb.from('foto').select('*').order('ordine').order('creato_il', { ascending: false }).then(function (r) {
      if (r.error) return msg('msgFoto', 'Errore: ' + r.error.message, true);
      $('nFoto').textContent = r.data.length || '';
      $('listaFoto').innerHTML = r.data.map(function (f) {
        return '<div class="a-foto__voce" data-id="' + f.id + '" data-percorso="' + G.esc(f.percorso) + '">' +
          '<img src="' + G.esc(urlFoto(f.percorso)) + '" alt="" loading="lazy">' +
          '<label class="campo">Descrizione<input data-alt maxlength="200" value="' + G.esc(f.alt) + '" placeholder="Es. Cornetti al pistacchio"></label>' +
          '<div class="a-riga"><label class="a-riga"><input type="checkbox" class="interruttore" data-vis' + (f.visibile ? ' checked' : '') + '> Visibile</label>' +
          '<button type="button" class="btn btn--pericolo" data-elimina>Elimina</button></div></div>';
      }).join('') || '<p class="testo-2">Nessuna foto caricata: sul sito si vedono quelle di esempio.</p>';
    });
  }
  function ridimensiona(file, lato) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, lato / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (b && b.type === 'image/webp') return ok({ blob: b, ext: 'webp', tipo: 'image/webp' });
          c.toBlob(function (j) { ok({ blob: j, ext: 'jpg', tipo: 'image/jpeg' }); }, 'image/jpeg', 0.82);
        }, 'image/webp', 0.8);
      };
      img.onerror = function () { ko(new Error('immagine non leggibile: ' + file.name)); };
      img.src = url;
    });
  }
  $('fileFoto').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files), n = 0; this.value = '';
    files.reduce(function (p, f) {
      return p.then(function () {
        msg('msgFoto', 'Caricamento ' + (++n) + ' di ' + files.length + '…');
        return ridimensiona(f, 1600).then(function (r) {
          var percorso = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + r.ext;
          return sb.storage.from('galleria').upload(percorso, r.blob, { contentType: r.tipo, cacheControl: '31536000' }).then(function (u) {
            if (u.error) throw u.error;
            return sb.from('foto').insert({ percorso: percorso, alt: '' }).then(function (i) { if (i.error) throw i.error; });
          });
        });
      });
    }, Promise.resolve()).then(function () {
      msg('msgFoto', files.length ? 'Foto caricate. Aggiungi una breve descrizione a ciascuna.' : '');
      caricaFoto();
    }).catch(function (e) { msg('msgFoto', 'Errore: ' + e.message, true); caricaFoto(); });
  });
  $('listaFoto').addEventListener('change', function (e) {
    var v = e.target.closest('[data-id]'); if (!v) return;
    var campo = e.target.hasAttribute('data-alt') ? { alt: e.target.value.trim() } : e.target.hasAttribute('data-vis') ? { visibile: e.target.checked } : null;
    if (!campo) return;
    sb.from('foto').update(campo).eq('id', +v.dataset.id).then(function (r) {
      msg('msgFoto', r.error ? 'Non salvato: ' + r.error.message : 'Salvato.', !!r.error);
    });
  });
  $('listaFoto').addEventListener('click', function (e) {
    if (!e.target.hasAttribute('data-elimina')) return;
    var v = e.target.closest('[data-id]');
    if (!confirm('Eliminare questa foto dal sito? Non si può annullare.')) return;
    sb.from('foto').delete().eq('id', +v.dataset.id).then(function (r) {
      if (r.error) return msg('msgFoto', 'Errore: ' + r.error.message, true);
      return sb.storage.from('galleria').remove([v.dataset.percorso]);
    }).then(caricaFoto);
  });
})();
