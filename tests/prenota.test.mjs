// Test della logica di prenotazione e degli orari: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { document: { documentElement: { dataset: {} }, getElementById: () => null }, fetch: () => Promise.reject() };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['assets/js/dati.js', 'assets/js/prenota.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx);
const G = ctx.Glace;
// gli array creati nel contesto vm hanno un altro prototipo: si normalizzano via JSON
const J = (x) => JSON.parse(JSON.stringify(x));
const P = { ...ctx.GlacePrenota, slotDisponibili: (...a) => J(ctx.GlacePrenota.slotDisponibili(...a)) };
const cfg = JSON.parse(readFileSync('data/config.json', 'utf8'));
const giorno = (s) => { const [a, m, g] = s.split('-').map(Number); return new Date(a, m - 1, g); };

test('lunedì è chiuso e non ha orari di ritiro', () => {
  assert.equal(G.infoGiorno(cfg, giorno('2026-12-14')).aperto, false);
  assert.deepEqual(P.slotDisponibili(cfg, giorno('2026-12-14'), giorno('2026-12-01')), []);
});

test('martedì: mattina e pomeriggio ogni 30 minuti, ultimo slot prima della chiusura', () => {
  const f = P.slotDisponibili(cfg, giorno('2026-12-15'), giorno('2026-12-01'));
  assert.deepEqual(f.map((x) => x.nome), ['Mattina', 'Pomeriggio']);
  assert.equal(f[0].ore[0], '06:00');
  assert.equal(f[0].ore.at(-1), '12:30');
  assert.deepEqual(f[1].ore, ['16:00', '16:30', '17:00', '17:30', '18:00', '18:30']);
});

test('domenica solo mattina dalle 07:00', () => {
  const f = P.slotDisponibili(cfg, giorno('2026-12-13'), giorno('2026-12-01'));
  assert.equal(f.length, 1);
  assert.equal(f[0].ore[0], '07:00');
});

test('servono 12 ore di anticipo', () => {
  const adesso = new Date(2026, 11, 14, 20, 0); // lunedì 20:00
  const f = P.slotDisponibili(cfg, giorno('2026-12-15'), adesso);
  assert.equal(f[0].ore[0], '08:00');
});

test('i giorni speciali chiusi bloccano la prenotazione', () => {
  const c = { ...cfg, giorniSpeciali: [{ dal: '2026-12-24', al: '2026-12-26', chiuso: true, nota: 'Ferie' }] };
  assert.deepEqual(P.slotDisponibili(c, giorno('2026-12-25'), giorno('2026-12-01')), []);
  assert.equal(G.infoGiorno(c, giorno('2026-12-24')).nota, 'Ferie');
  assert.ok(P.slotDisponibili(c, giorno('2026-12-27'), giorno('2026-12-01')).length);
});

test('stato: aperto, chiuso con riapertura oggi e domani', () => {
  assert.equal(G.statoAdesso(cfg, new Date(2026, 11, 15, 9, 0)).testo, 'Aperto · fino alle 13:00');
  assert.equal(G.statoAdesso(cfg, new Date(2026, 11, 15, 14, 0)).testo, 'Chiuso ora · riapre oggi alle 16:00');
  assert.equal(G.statoAdesso(cfg, new Date(2026, 11, 14, 10, 0)).testo, 'Chiuso ora · riapre domani alle 06:00');
});

test('messaggio WhatsApp con righe, totale, ritiro, nome e note', () => {
  const st = { qta: { 'Classico|Crema': 3, 'Vegano|Albicocca': 2, 'Classico|Miele': 0 }, ora: '08:30', nome: ' Maria ', note: '' };
  const m = P.messaggio(st, giorno('2026-12-15'), true);
  assert.equal(m, 'Ciao Glacé! Vorrei prenotare:\n• 3 × Crema (classico)\n• 2 × Albicocca (vegano)\nTotale: 5 cornetti\nRitiro: martedì 15 dicembre alle 08:30\nNome: Maria');
});

test('pescaAltro sceglie solo prodotti non già in vista', () => {
  const lista = [{ src: 'a' }, { src: 'b' }, { src: 'c' }];
  for (const r of [0, 0.5, 0.99]) assert.equal(G.pescaAltro(lista, ['a', 'c'], () => r), 1);
  assert.equal(G.pescaAltro(lista, ['a', 'b', 'c']), -1);
});

test("l'avviso si spegne da solo il giorno della data di fine", () => {
  const a = { attivo: true, testo: 'Panettoni disponibili', fine: '2026-12-27' };
  assert.equal(G.avvisoVisibile(a, giorno('2026-12-26')), true);
  assert.equal(G.avvisoVisibile(a, giorno('2026-12-27')), false);
  assert.equal(G.avvisoVisibile({ ...a, fine: '' }, giorno('2027-06-01')), true);
  assert.equal(G.avvisoVisibile({ ...a, attivo: false }, giorno('2026-12-01')), false);
  assert.equal(G.avvisoVisibile({ ...a, testo: '  ' }, giorno('2026-12-01')), false);
});
