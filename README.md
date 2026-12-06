# Pasticceria Glace — sito web

Sito statico pubblicato con GitHub Pages su https://pasticceriaglace.it

- `index.html`, `assets/` — la home (calendario, prenotazione cornetti via WhatsApp, galleria, Instagram)
- `data/config.json` — tutti i contenuti modificabili (orari, chiusure, gusti, foto…)
- `admin/` — pannello di amministrazione: https://pasticceriaglace.it/admin/

## Accesso al pannello
Il pannello salva le modifiche in questo repository usando un token GitHub personale:

1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token
2. Repository access: **Only select repositories** → `Glace`
3. Permissions → Repository permissions → **Contents: Read and write**
4. Copia il token e incollalo nel pannello (resta salvato solo su quel dispositivo).
