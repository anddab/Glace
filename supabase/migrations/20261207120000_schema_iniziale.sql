-- Schema iniziale del sito Glace.
-- Pubblico: legge configurazione e foto visibili, può solo INSERIRE prenotazioni.
-- Admin: chi ha l'email nella tabella `amministratori` (riempita solo dal database, mai dal repo).

create table public.amministratori (
  email text primary key check (email = lower(email))
);
alter table public.amministratori enable row level security;
-- nessuna policy: la tabella non è leggibile né scrivibile dalle API

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.amministratori a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Configurazione: una sola riga con lo stesso formato di data/config.json
create table public.configurazione (
  id smallint primary key default 1 check (id = 1),
  dati jsonb not null,
  aggiornato_il timestamptz not null default now()
);
alter table public.configurazione enable row level security;
create policy "lettura pubblica" on public.configurazione for select using (true);
create policy "modifica admin" on public.configurazione for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Foto della galleria (file nel bucket `galleria`)
create table public.foto (
  id bigint generated always as identity primary key,
  percorso text not null unique check (length(percorso) between 1 and 300),
  alt text not null default '' check (length(alt) <= 200),
  visibile boolean not null default true,
  ordine int not null default 0,
  creato_il timestamptz not null default now()
);
alter table public.foto enable row level security;
create policy "lettura pubblica visibili" on public.foto for select using (visibile or public.is_admin());
create policy "inserimento admin" on public.foto for insert to authenticated with check (public.is_admin());
create policy "modifica admin" on public.foto for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "eliminazione admin" on public.foto for delete to authenticated using (public.is_admin());

-- Registro prenotazioni: copia di ogni messaggio WhatsApp generato dal sito
create table public.prenotazioni (
  id bigint generated always as identity primary key,
  creato_il timestamptz not null default now(),
  ritiro timestamptz not null check (ritiro > now() - interval '1 hour' and ritiro < now() + interval '90 days'),
  nome text not null default '' check (length(nome) <= 80),
  righe jsonb not null check (jsonb_typeof(righe) = 'array' and jsonb_array_length(righe) between 1 and 40 and length(righe::text) <= 4000),
  totale int not null check (totale between 1 and 500),
  note text not null default '' check (length(note) <= 500),
  stato text not null default 'nuova' check (stato in ('nuova', 'pronta', 'ritirata', 'annullata'))
);
alter table public.prenotazioni enable row level security;
create policy "inserimento pubblico" on public.prenotazioni for insert to anon, authenticated with check (stato = 'nuova');
create policy "lettura admin" on public.prenotazioni for select to authenticated using (public.is_admin());
create policy "modifica admin" on public.prenotazioni for update to authenticated using (public.is_admin()) with check (public.is_admin());
create index prenotazioni_ritiro on public.prenotazioni (ritiro);

-- Bucket pubblico per le foto; solo gli admin caricano e cancellano
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('galleria', 'galleria', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "galleria lettura" on storage.objects for select using (bucket_id = 'galleria');
create policy "galleria caricamento admin" on storage.objects for insert to authenticated with check (bucket_id = 'galleria' and public.is_admin());
create policy "galleria modifica admin" on storage.objects for update to authenticated using (bucket_id = 'galleria' and public.is_admin());
create policy "galleria eliminazione admin" on storage.objects for delete to authenticated using (bucket_id = 'galleria' and public.is_admin());
