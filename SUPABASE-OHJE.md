# Rekisteröitymisen ja kirjautumisen käyttöönotto (Supabase)

Sivu on staattinen (GitHub Pages), joten käyttäjätilit ja rekisteröitymistiedot tallennetaan
Supabaseen. Ilmainen taso riittää alkuun. Käyttöönotto vie noin 10 minuuttia.

## 1. Luo Supabase-projekti
1. Mene osoitteeseen https://supabase.com ja kirjaudu (esim. GitHub-tunnuksella).
2. **New project**. Nimi esim. `tsekkaaja`, valitse vahva tietokantasalasana ja
   alueeksi EU (esim. *Stockholm* tai *Frankfurt*), jotta tiedot pysyvät EU:ssa.

## 2. Luo taulu
1. Vasemmalta **SQL Editor** > **New query**.
2. Liitä tiedoston [`supabase/schema.sql`](supabase/schema.sql) koko sisältö ja paina **Run**.
3. Tee sama tiedostolle [`supabase/keikat.sql`](supabase/keikat.sql) (keikat-taulu, sen RLS-säännöt ja oikeudet).
4. Tee sama tiedostolle [`supabase/yllapito.sql`](supabase/yllapito.sql) ja lisää itsesi ylläpitäjäksi
   tiedoston alussa olevalla `insert`-komennolla (vaihda oma sähköpostiosoitteesi). Ylläpitäjä näkee
   Keikat-sivulla kaikki keikat.

## 3. Kirjautumisen asetukset
**Authentication** > **URL Configuration**:
- *Site URL*: `https://tsekkaaja.fi`
- *Redirect URLs*: lisää `https://tsekkaaja.fi/**`

**Authentication** > **Sign In / Providers** > **Email**:
- Pidä *Confirm email* päällä (käyttäjä vahvistaa osoitteensa linkillä).
- Aseta *Minimum password length* arvoon 8.

Huom: Supabasen oma sähköpostipalvelu lähettää vain muutaman viestin tunnissa. Kun
rekisteröityjiä alkaa tulla, kytke oma SMTP (**Authentication** > **Emails** > **SMTP Settings**).
Samassa paikassa voit suomentaa vahvistus- ja salasanaviestien tekstit.

## 4. Kytke sivu Supabaseen
**Project Settings** > **API** (tai **API Keys**): kopioi *Project URL* ja *anon / publishable* -avain
tiedostoon [`js/config.js`](js/config.js). Anon-avain on tarkoitettu julkiseksi; tiedot suojaa
tietokannan RLS-sääntö (kukin käyttäjä näkee vain oman profiilinsa). **Älä koskaan laita
`service_role`/`secret`-avainta tähän tiedostoon.**

## Rekisteröityneiden katselu
Supabasessa **Table Editor** > `profiilit` (tai **Authentication** > **Users**).
Sieltä voit myös viedä listan CSV-tiedostona.

## Sivut
- `rekisteroidy.html`: rekisteröityminen tilaajaksi tai työntekijäksi, salasanan kanssa.
- `kirjaudu.html`: kirjautuminen ja "Unohditko salasanan?".
- `oma-tili.html`: omien tietojen katselu ja muokkaus, uloskirjautuminen, salasanan vaihto.
- `keikat.html`: tilaaja julkaisee keikkoja ja näkee omansa (voi perua avoimen keikan);
  työntekijä näkee kaikki avoimet keikat. Julkaistut keikat näkyvät Table Editorissa taulussa `keikat`.
