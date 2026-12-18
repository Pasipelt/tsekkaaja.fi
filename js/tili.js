// Yhteinen apukirjasto: Supabase-asiakas ja kirjautumistilan näyttäminen navigaatiossa.
(function(){
  const c = window.TSEKKAAJA_CONFIG || {};
  const valmis = !!(c.SUPABASE_URL && c.SUPABASE_ANON_KEY && window.supabase);
  const sb = valmis ? window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY) : null;

  const virheet = {
    'Invalid login credentials': 'Sähköposti tai salasana on väärin.',
    'Email not confirmed': 'Vahvista ensin sähköpostiosoitteesi viestistä, jonka lähetimme.',
    'User already registered': 'Tällä sähköpostilla on jo tili. Kirjaudu sisään tai vaihda salasana.',
    'Password should be at least 6 characters': 'Salasanan pitää olla vähintään 8 merkkiä.',
    'For security purposes, you can only request this after': 'Odota hetki ennen kuin yrität uudelleen.',
    'Email rate limit exceeded': 'Liian monta yritystä. Odota hetki ja yritä uudelleen.'
  };
  function suomeksi(err){
    const m = (err && err.message) || String(err || '');
    for (const k in virheet) if (m.indexOf(k) === 0) return virheet[k];
    if (/fetch|network/i.test(m)) return 'Yhteys palvelimeen ei onnistunut. Tarkista nettiyhteys ja yritä uudelleen.';
    return 'Jokin meni vikaan: ' + m;
  }

  // Vaihtaa navigaation "Kirjaudu"-linkin "Oma tili"-linkiksi, kun käyttäjä on kirjautunut.
  async function paivitaNav(){
    if (!sb) return;
    const { data } = await sb.auth.getSession();
    document.querySelectorAll('a[data-tili]').forEach(a => {
      if (data.session) { a.textContent = 'Oma tili'; a.href = 'oma-tili.html'; }
    });
    document.querySelectorAll('[data-kirjautunut]').forEach(el => { el.hidden = !data.session; });
  }
  document.addEventListener('DOMContentLoaded', paivitaNav);

  window.Tili = { sb, valmis, suomeksi, paivitaNav };
})();
