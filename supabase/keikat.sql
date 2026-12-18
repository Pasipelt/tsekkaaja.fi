-- Tsekkaajan keikat. Aja tämä kerran Supabasen SQL Editorissa schema.sql:n jälkeen.
-- Voi ajaa uudelleenkin: kaikki komennot ovat toistettavia.
--
-- Säännöt:
--  * Vain tilaaja voi luoda keikan, ja keikka kirjataan aina hänen nimiinsä.
--  * Tilaaja näkee kaikki omat keikkansa ja voi perua (poistaa) avoimen keikan.
--  * Työntekijä näkee kaikkien tilaajien avoimet keikat.

create table if not exists public.keikat (
  id uuid primary key default gen_random_uuid(),
  tilaaja_id uuid not null references public.profiilit(id) on delete cascade,
  tilaaja_nimi text not null,
  otsikko text not null check (char_length(otsikko) between 3 and 200),
  osoite text not null check (char_length(osoite) between 3 and 300),
  ajankohta timestamptz,
  palkkio numeric(8,2) not null check (palkkio > 0 and palkkio <= 10000),
  tarkistuslista jsonb not null check (
    jsonb_typeof(tarkistuslista) = 'array'
    and jsonb_array_length(tarkistuslista) between 1 and 50
  ),
  lisatiedot text check (char_length(lisatiedot) <= 2000),
  tila text not null default 'avoin'
    check (tila in ('avoin','varattu','raportoitu','hyvaksytty')),
  luotu timestamptz not null default now()
);

create index if not exists keikat_tilaaja on public.keikat (tilaaja_id);
create index if not exists keikat_tila on public.keikat (tila);

-- Kirjautuneen käyttäjän rooli. security definer, jotta funktio voi lukea profiilin
-- RLS:n ohi; se palauttaa vain kutsujan oman roolin.
create or replace function public.oma_rooli()
returns text language sql stable security definer set search_path = '' as $$
  select rooli from public.profiilit where id = auth.uid()
$$;
revoke all on function public.oma_rooli() from public, anon;
grant execute on function public.oma_rooli() to authenticated;

-- Uuden keikan omistaja, tila ja tilaajan nimi asetetaan palvelimella,
-- joten niitä ei voi väärentää selaimesta.
create or replace function public.uusi_keikka()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.tilaaja_id := auth.uid();
  new.tila := 'avoin';
  new.luotu := now();
  select coalesce(nullif(p.yritys, ''), p.nimi) into new.tilaaja_nimi
    from public.profiilit p where p.id = auth.uid();
  return new;
end $$;

drop trigger if exists ennen_keikan_luontia on public.keikat;
create trigger ennen_keikan_luontia
  before insert on public.keikat
  for each row execute function public.uusi_keikka();

alter table public.keikat enable row level security;

drop policy if exists "keikat luku" on public.keikat;
create policy "keikat luku" on public.keikat
  for select to authenticated
  using (tilaaja_id = auth.uid() or (tila = 'avoin' and public.oma_rooli() = 'tekija'));

drop policy if exists "keikat luonti" on public.keikat;
create policy "keikat luonti" on public.keikat
  for insert to authenticated
  with check (tilaaja_id = auth.uid() and public.oma_rooli() = 'tilaaja');

drop policy if exists "keikat peruminen" on public.keikat;
create policy "keikat peruminen" on public.keikat
  for delete to authenticated
  using (tilaaja_id = auth.uid() and tila = 'avoin');

-- Oikeudet. Uusissa Supabase-projekteissa näitä ei anneta automaattisesti
-- (muuten tulee "permission denied for table keikat"). RLS rajaa rivit yllä.
grant usage on schema public to authenticated;
revoke all on public.keikat from anon, authenticated;
grant select, delete on public.keikat to authenticated;
grant insert (otsikko, osoite, ajankohta, palkkio, tarkistuslista, lisatiedot)
  on public.keikat to authenticated;
