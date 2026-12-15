# Pasticceria Glacé — sito web

Sito statico pubblicato con GitHub Pages su https://anddab.github.io/Glace/. Dati e foto su Supabase (piano gratuito).

- `index.html` — home: orari della settimana, cosa facciamo, Instagram, dove siamo
- `prodotti.html` — tutte le foto dei prodotti, caricate a blocchi mentre si scorre (foto vere da Instagram + foto caricate dal pannello); la home ne mostra alcune che cambiano ogni 6 secondi
- `404.html`, `500.html` — pagine di errore
- `prenota.html` — prenotazione cornetti in 3 passi, apre WhatsApp con il messaggio pronto (il sito non salva nulla)
- `chi-siamo.html`, `privacy.html`, `termini.html` — testi in bozza da rivedere
- `admin/` — pannello: orari e chiusure, foto, gusti e regole
- `assets/css/tokens.css`, `assets/css/componenti.css` — design system (fonte: canvas Claude Design, vedi `docs/piano-produzione.md`)
- `data/config.json` — copia di riserva della configurazione, usata solo se Supabase non risponde
- `supabase/migrations/` — schema del database e regole di accesso
- `tests/` — test della logica di prenotazione: `node --test tests/`

## Accesso al pannello
Apri `/admin/`, scrivi la tua email e tocca il link che ricevi. Entra solo chi è nella tabella `amministratori` del database: per aggiungere qualcuno serve una riga SQL dal pannello di Supabase.

## Costi
Nessuno: GitHub Pages, GitHub Actions e Supabase sono sul piano gratuito. Supabase mette in pausa i progetti fermi da 7 giorni; l'azione `Supabase sveglia` lo interroga due volte a settimana per evitarlo.
