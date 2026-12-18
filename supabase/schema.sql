-- Tsekkaajan tietokanta. Aja tämä kerran Supabasen SQL Editorissa.
-- Rekisteröityessä Supabase luo käyttäjän (auth.users) ja tämä triggeri
-- kopioi lomakkeen tiedot profiilit-tauluun.

create table if not exists public.profiilit (
  id uuid primary key references auth.users(id) on delete cascade,
  rooli text not null check (rooli in ('tilaaja','tekija')),
  nimi text not null,
  email text not null,
  puhelin text,
  -- tilaaja
  yritys text,
  ytunnus text,
  kohteet text,
  -- työntekijä
  paikkakunta text,
  sade text,
  ajokortti boolean default false,
  auto boolean default false,
  ytunnus_tekija boolean default false,
  esittely text,
  luotu timestamptz not null default now(),
  paivitetty timestamptz not null default now()
);

alter table public.profiilit enable row level security;

-- Jokainen näkee ja muokkaa vain omaa profiiliaan. Ylläpitäjä näkee kaikki Supabasen Table Editorissa.
drop policy if exists "oma profiili luku" on public.profiilit;
create policy "oma profiili luku" on public.profiilit
  for select to authenticated using (auth.uid() = id);

drop policy if exists "oma profiili muokkaus" on public.profiilit;
create policy "oma profiili muokkaus" on public.profiilit
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Oikeudet. Uusissa Supabase-projekteissa tauluille ei anneta oikeuksia automaattisesti,
-- joten ne annetaan tässä. RLS rajaa silti näkyvyyden omaan riviin.
grant usage on schema public to authenticated;
revoke all on public.profiilit from anon, authenticated;
grant select on public.profiilit to authenticated;
-- Roolia, sähköpostia ja luontiaikaa ei voi muuttaa selaimesta.
grant update (nimi, puhelin, yritys, ytunnus, kohteet, paikkakunta, sade,
  ajokortti, auto, ytunnus_tekija, esittely, paivitetty) on public.profiilit to authenticated;

create or replace function public.luo_profiili()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiilit (id, rooli, nimi, email, puhelin, yritys, ytunnus, kohteet,
    paikkakunta, sade, ajokortti, auto, ytunnus_tekija, esittely)
  values (
    new.id,
    case when m->>'rooli' = 'tekija' then 'tekija' else 'tilaaja' end,
    left(coalesce(nullif(m->>'nimi',''), new.email), 200),
    new.email,
    left(m->>'puhelin', 40),
    left(m->>'yritys', 200),
    left(m->>'ytunnus', 20),
    left(m->>'kohteet', 100),
    left(m->>'paikkakunta', 100),
    left(m->>'sade', 20),
    coalesce((m->>'ajokortti')::boolean, false),
    coalesce((m->>'auto')::boolean, false),
    coalesce((m->>'ytunnus_tekija')::boolean, false),
    left(m->>'esittely', 2000)
  );
  return new;
end $$;

drop trigger if exists kun_kayttaja_luotu on auth.users;
create trigger kun_kayttaja_luotu
  after insert on auth.users
  for each row execute function public.luo_profiili();
