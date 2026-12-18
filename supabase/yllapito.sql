-- Ylläpitäjät. Aja tämä kerran Supabasen SQL Editorissa keikat.sql:n jälkeen.
-- Voi ajaa uudelleenkin.
--
-- Ylläpitäjä näkee kaikki keikat (kaikissa tiloissa) ja kaikki profiilit.
-- Ylläpitäjäksi lisätään vain täältä SQL Editorista, ei koskaan selaimesta:
--
--   insert into public.yllapitajat (id)
--   select id from auth.users where email = 'oma@osoite.fi'
--   on conflict do nothing;

create table if not exists public.yllapitajat (
  id uuid primary key references auth.users(id) on delete cascade,
  lisatty timestamptz not null default now()
);
alter table public.yllapitajat enable row level security;
-- Ei oikeuksia selaimesta: taulua luetaan vain alla olevan funktion kautta.
revoke all on public.yllapitajat from anon, authenticated;

create or replace function public.on_yllapitaja()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.yllapitajat where id = auth.uid())
$$;
revoke all on function public.on_yllapitaja() from public, anon;
grant execute on function public.on_yllapitaja() to authenticated;

drop policy if exists "yllapito keikat luku" on public.keikat;
create policy "yllapito keikat luku" on public.keikat
  for select to authenticated using (public.on_yllapitaja());

drop policy if exists "yllapito profiilit luku" on public.profiilit;
create policy "yllapito profiilit luku" on public.profiilit
  for select to authenticated using (public.on_yllapitaja());
