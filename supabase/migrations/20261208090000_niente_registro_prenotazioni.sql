-- Il sito non salva più le prenotazioni: il pubblico non può più scrivere nella tabella.
-- La tabella resta (vuota) per non cancellare nulla; si può eliminare a mano in futuro.
drop policy if exists "inserimento pubblico" on public.prenotazioni;
revoke insert on public.prenotazioni from anon, authenticated;
