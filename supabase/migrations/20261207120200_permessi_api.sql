-- Il progetto non concede accesso automatico alle API: permessi espliciti e minimi.
-- Le policy RLS restano il filtro vero (chi vede/modifica quali righe).
grant select on public.configurazione to anon, authenticated;
grant update (dati, aggiornato_il) on public.configurazione to authenticated;
grant select on public.foto to anon, authenticated;
grant insert (percorso, alt, visibile, ordine), update (alt, visibile, ordine), delete on public.foto to authenticated;
grant insert (ritiro, nome, righe, totale, note) on public.prenotazioni to anon, authenticated;
grant select, update (stato) on public.prenotazioni to authenticated;
