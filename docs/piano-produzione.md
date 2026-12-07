# Glacé · piano di produzione del nuovo sito

Fonte di verità del design: canvas **Glace · Redesign sito** → https://claude.ai/artifact/PAwxKYLmezgyz7ZdCnWCY5
(tavola **Design system** per token e componenti; Home, Prenota, Chi siamo, Admin per le schermate).
Ogni elemento del codice deve esistere nel design system: se manca, prima si aggiunge alla tavola, poi al codice.

## Decisioni prese (7 dicembre 2026)

| Tema | Decisione |
|---|---|
| Logo | Logo reale vettorializzato: `assets/img/logo-glace.svg` (cerchio) e `assets/img/logo-glace-scritta.svg` (solo scritta) |
| Colore | Verde del logo `#82BD41` per superfici e decori; `#477319` per pulsanti e link (contrasto 5,6:1 su bianco) |
| Font | Bricolage Grotesque (titoli) + DM Sans (testi), da Google Fonts |
| Prenotazione | Procedura in 3 passi (Cosa → Quando → Conferma) che apre WhatsApp con il messaggio pronto |
| Pagine | Home, Prenota, Chi siamo, Admin |
| Immagini | Foto stock gratuite con licenza libera (Wikimedia Commons) finché non arrivano quelle vere, con crediti in `assets/img/stock/CREDITI.md` |
| Backend | Supabase, piano gratuito (senza carta) |
| Repo | Cartella collegata a `anddab/Glace`; lavoro su branch `redesign` con pull request, il sito online cambia solo al merge |

## Regole del design system da rispettare nel codice

- **Cliccabile** = fondo o bordo, stato "scelto" pieno verde. **Informativo** = niente contorno (testo, pallino, etichetta ad angoli squadrati).
- Token in un solo file `assets/css/tokens.css` (colori, font, raggi 6/12/16/24/999, spaziature 4–96). Nessun colore scritto a mano fuori dai token.
- Componenti in `assets/css/componenti.css`, uno per voce della tavola: pulsante (primario, secondario, link, icona), chip di scelta, selettore a segmenti, contatore, campo, pillola giorno, pillola orario, stato negozio, etichetta, card, card giorno.
- Bersagli di tocco ≥ 44 px, contrasto testo ≥ 4,5:1, tutto usabile da tastiera.

## Fasi

### Fase 0 · Preparazione (Claude)
1. Collegare la cartella al repo GitHub, confrontarla con `main` e creare il branch `redesign`.
2. Aggiungere `.gitignore` (`.claude/`, `Claude outputs/`).
3. Controllare che il push verso GitHub funzioni (servono le credenziali GitHub sul Mac, vedi sotto).

### Fase 1 · Design system in codice (Claude)
1. `tokens.css` e `componenti.css` dalla tavola Design system.
2. Pagina interna `docs/componenti.html` che mostra tutti i componenti, per confrontarli con la tavola.
3. Favicon ricavata dal cerchio del logo.

### Fase 2 · Immagini (Claude)
1. Scelta di 12–15 foto stock a licenza libera (cornetti, torte, mignon, buffet, dolci abruzzesi, lievitati, caffè, laboratorio).
2. Ottimizzazione in WebP, due misure ciascuna, con `alt` descrittivo.
3. Crediti degli autori in `CREDITI.md`.

### Fase 3 · Pagine pubbliche (Claude)
1. **Home:** hero con logo, header che compare scorrendo, settimana compatta, mosaico servizi che si adatta alla larghezza, Instagram, Dove siamo con mappa caricata solo al clic.
2. **Prenota:** procedura in 3 passi. Gusti, impasti, orari, minimo pezzi e anticipo letti dalla configurazione, link `wa.me` col messaggio precompilato.
3. **Chi siamo.**
4. SEO: titoli, descrizioni, anteprime social, dati strutturati `Bakery` (indirizzo, orari, telefono).
5. Test automatici (Playwright) sul flusso di prenotazione: conteggi, giorni chiusi, testo del messaggio WhatsApp.

### Fase 4 · Backend Supabase (tu + Claude)
1. **Tu:** crei il progetto (regione UE) e mi passi URL e chiave pubblica.
2. **Claude:** tabelle `configurazione` (orari, chiusure, gusti, servizi), `foto`, `prenotazioni`, con regole di accesso:
   - pubblico: legge configurazione e foto;
   - pubblico: può solo **aggiungere** prenotazioni, mai leggerle;
   - admin (email autorizzate): legge e modifica tutto.
3. Archivio foto `galleria` (lettura pubblica, scrittura solo admin), con ridimensionamento prima del caricamento.
4. Il sito legge da Supabase e, se Supabase non risponde, usa `data/config.json`: il sito non resta mai vuoto.
5. Azione GitHub settimanale che tiene attivo il progetto gratuito (si mette in pausa dopo 7 giorni fermo).

### Fase 5 · Pannello admin (Claude)
Login con link via email, poi:
- **Prenotazioni:** domani, settimana, tutte;
- **Orari e chiusure:** orari settimanali e giorni speciali;
- **Foto:** caricamento, ordine, visibilità;
- **Gusti e servizi.**

Sostituisce il pannello attuale basato sul token GitHub.

### Fase 6 · Collaudo e rilascio (tu + Claude)
1. **Claude:** controlli su telefono e computer, accessibilità e Lighthouse; pull request con l'elenco delle modifiche.
2. **Tu:** provi il sito di anteprima e approvi la pull request; dopo il merge GitHub Pages pubblica.
3. Dominio `pasticceriaglace.it`: verifica DNS verso GitHub Pages.

## Cosa serve da te

- [ ] **Credenziali GitHub sul Mac**, per poter fare push sul repo (bastano `gh auth login` o la chiave SSH che usi già).
- [ ] **Supabase:** account gratuito, progetto in regione UE, poi mi passi *Project URL* e *anon public key*. Mai la `service_role`.
- [ ] **Email degli admin** che potranno accedere al pannello.
- [ ] **Servizi reali** di Glacé: quali tra torte, pasticcini, buffet, dolci abruzzesi, lievitati delle feste, caffetteria.
- [ ] **Testi Chi siamo** e nomi/ruoli delle persone (altrimenti restano segnaposto).
- [ ] **Instagram:** feed automatico (serve un account Business collegato a Meta, più complesso) oppure post scelti a mano dall'admin.
- [ ] **Dati legali per il footer e l'informativa privacy:** ragione sociale e P.IVA. Servono perché il registro prenotazioni salva nomi e ordini.
- [ ] **Dominio:** `pasticceriaglace.it` è già registrato e puntato su GitHub Pages?

## Ordine e stato

| Fase | Dipende da | Stato |
|---|---|---|
| 0 Preparazione | credenziali GitHub | fatto |
| 1 Design system in codice | 0 | fatto: `assets/css/tokens.css`, `assets/css/componenti.css`, favicon |
| 2 Immagini | — | fatto: 12 foto WebP in `assets/img/stock/` con crediti |
| 3 Pagine pubbliche | 1, 2 | fatto: Home, Prenota, Chi siamo (bozza), Privacy (bozza) |
| 4 Backend | progetto Supabase | fatto: migrazioni in `supabase/migrations/`, regole verificate |
| 5 Admin | 4 | fatto: da provare con il tuo primo accesso |
| 6 Collaudo e rilascio | tutte | pull request aperta, merge a cura tua |
