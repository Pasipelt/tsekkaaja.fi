// Keikat-sivu: tilaaja luo ja peruu keikkoja, työntekijä näkee avoimet keikat.
// Tiedot tallennetaan Supabasen keikat-tauluun (supabase/keikat.sql), RLS rajaa näkyvyyden.
(function(){
  const $ = id => document.getElementById(id), sb = Tili.sb;
  const ST = {
    avoin: ['Avoin', 'var(--blue)'],
    varattu: ['Varattu', 'var(--amber)'],
    raportoitu: ['Raportoitu', 'var(--red)'],
    hyvaksytty: ['Hyväksytty', 'var(--green)']
  };
  const VALMIIT = ['Avainten sijainti','Tuulilasinpesunesteen määrä','Moottoriöljyn taso','Polttoaineen määrä',
    'Renkaiden kunto','Sisätilojen siisteys','Ovet ja ikkunat lukossa','Lämmitys päällä','Ei vesivuotoja'];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const aika = w => { if (!w) return 'Ajankohta sovitaan'; const d = new Date(w);
    return d.toLocaleString('fi-FI', {weekday:'short', day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'}); };
  const eur = n => Number(n || 0).toLocaleString('fi-FI', {maximumFractionDigits: 2}) + ' €';
  let tt; const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3000); };

  function virhe(err){
    const m = (err && (err.message || err.code)) || '';
    if (/keikat|PGRST205|42P01/.test(m) && /find|exist/i.test(m))
      return 'Keikkoja ei voi vielä tallentaa: tietokannasta puuttuu keikat-taulu (supabase/keikat.sql ajamatta).';
    if (/permission denied/i.test(m)) return 'Tietokanta esti toiminnon (permission denied). Tarkista, että supabase/keikat.sql on ajettu.';
    if (/row-level security/i.test(m)) return 'Vain tilaajana kirjautunut voi julkaista keikkoja.';
    return Tili.suomeksi(err);
  }

  const lista = k => `<ul>${(k.tarkistuslista || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const kortti = (k, ala) => {
    const [nimi, vari] = ST[k.tila] || [k.tila, 'var(--mute)'];
    return `<article class="k" style="--c:${vari}">
      <div class="top"><div><h3>${esc(k.otsikko)}</h3>
        <div class="meta"><span>${esc(k.tilaaja_nimi)}</span><span>${esc(k.osoite)}</span><span>${aika(k.ajankohta)}</span></div></div>
        <div><div class="fee">${eur(k.palkkio)}</div><span class="st${k.tila === 'varattu' ? ' amber' : ''}" style="--c:${vari}">${nimi}</span></div></div>
      ${lista(k)}${k.lisatiedot ? `<p class="note lisa">${esc(k.lisatiedot)}</p>` : ''}${ala || ''}</article>`;
  };

  // --- Tilaaja ---
  async function lataaOmat(uid){
    const el = $('omat'); el.innerHTML = '<p class="empty">Ladataan…</p>';
    const { data, error } = await sb.from('keikat').select('*').eq('tilaaja_id', uid).order('luotu', {ascending: false});
    if (error) { el.innerHTML = `<p class="err on">${esc(virhe(error))}</p>`; return; }
    el.innerHTML = data.length ? data.map(k => kortti(k, k.tila === 'avoin'
      ? `<div class="acts"><button type="button" data-peru="${esc(k.id)}">Peru keikka</button></div>` : '')).join('')
      : '<p class="empty">Et ole vielä julkaissut keikkoja. Täytä lomake, niin keikka näkyy työntekijöille.</p>';
    if (!$('yllapito').hidden) yllapitoNakyma();
  }

  function tilaajaNakyma(uid){
    const f = $('uusi');
    $('tilaaja').hidden = false;
    $('valmiit').innerHTML = VALMIIT.map(p => `<button type="button" data-v="${esc(p)}">+ ${esc(p)}</button>`).join('');
    $('valmiit').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const t = f.elements.lista; t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + b.dataset.v;
      t.removeAttribute('aria-invalid');
    });
    f.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
    f.addEventListener('submit', async e => {
      e.preventDefault(); $('e-palvelin').classList.remove('on');
      const v = n => f.elements[n].value.trim();
      const kohdat = v('lista').split('\n').map(s => s.trim().slice(0, 200)).filter(Boolean);
      const palkkio = Number(v('palkkio'));
      const aj = v('ajankohta') ? new Date(v('ajankohta')) : null;
      const ok = {
        otsikko: v('otsikko').length >= 3,
        osoite: v('osoite').length >= 3,
        ajankohta: !aj || (!isNaN(aj) && aj > new Date(Date.now() - 60e3)),
        palkkio: palkkio >= 1 && palkkio <= 10000,
        lista: kohdat.length >= 1 && kohdat.length <= 50
      };
      let eka = null;
      for (const n in ok) { f.elements[n].setAttribute('aria-invalid', !ok[n]); if (!ok[n] && !eka) eka = f.elements[n]; }
      if (eka) { eka.focus(); return; }
      const btn = $('julkaise'); btn.disabled = true;
      const { error } = await sb.from('keikat').insert({
        otsikko: v('otsikko'), osoite: v('osoite'), ajankohta: aj ? aj.toISOString() : null,
        palkkio, tarkistuslista: kohdat, lisatiedot: v('lisatiedot') || null
      });
      btn.disabled = false;
      if (error) { $('e-palvelin').textContent = virhe(error); $('e-palvelin').classList.add('on'); return; }
      f.reset(); f.elements.palkkio.value = '25';
      toast('Keikka julkaistu. Se näkyy nyt työntekijöille.');
      lataaOmat(uid);
    });
    $('omat').addEventListener('click', async e => {
      const b = e.target.closest('[data-peru]'); if (!b) return;
      if (b.dataset.varmista !== '1') { b.dataset.varmista = '1'; b.textContent = 'Vahvista peruminen'; b.classList.add('pri'); return; }
      b.disabled = true;
      const { error } = await sb.from('keikat').delete().eq('id', b.dataset.peru);
      if (error) { b.disabled = false; toast(virhe(error)); return; }
      toast('Keikka peruttu'); lataaOmat(uid);
    });
    lataaOmat(uid);
  }

  // --- Työntekijä ---
  async function tekijaNakyma(){
    $('tekija').hidden = false;
    const el = $('avoimet'); el.innerHTML = '<p class="empty">Ladataan…</p>';
    const { data, error } = await sb.from('keikat').select('*').eq('tila', 'avoin')
      .order('ajankohta', {ascending: true, nullsFirst: false});
    if (error) { el.innerHTML = `<p class="err on">${esc(virhe(error))}</p>`; return; }
    const nyt = Date.now() - 3600e3;
    const tulevat = data.filter(k => !k.ajankohta || new Date(k.ajankohta) > nyt);
    el.innerHTML = tulevat.length ? tulevat.map(k => kortti(k)).join('')
      : '<p class="empty">Avoimia keikkoja ei ole juuri nyt. Katso myöhemmin uudelleen.</p>';
  }

  // --- Ylläpitäjä ---
  async function yllapitoNakyma(){
    $('yllapito').hidden = false;
    const el = $('kaikki'); el.innerHTML = '<p class="empty">Ladataan…</p>';
    const { data, error } = await sb.from('keikat').select('*').order('luotu', {ascending: false});
    if (error) { el.innerHTML = `<p class="err on">${esc(virhe(error))}</p>`; return; }
    let valittu = 'kaikki';
    const piirra = () => {
      const maara = t => t === 'kaikki' ? data.length : data.filter(k => k.tila === t).length;
      $('suodin').innerHTML = ['kaikki', ...Object.keys(ST)].map(t =>
        `<button type="button" data-tila="${t}" aria-pressed="${t === valittu}">${t === 'kaikki' ? 'Kaikki' : ST[t][0]} (${maara(t)})</button>`).join('');
      const nakyvat = valittu === 'kaikki' ? data : data.filter(k => k.tila === valittu);
      el.innerHTML = nakyvat.length ? nakyvat.map(k => kortti(k,
        `<p class="note" style="margin:8px 0 0">Julkaistu ${new Date(k.luotu).toLocaleString('fi-FI', {day:'numeric', month:'numeric', year:'numeric', hour:'2-digit', minute:'2-digit'})}</p>`)).join('')
        : '<p class="empty">Ei keikkoja tässä tilassa.</p>';
    };
    $('suodin').onclick = e => { const b = e.target.closest('[data-tila]'); if (b) { valittu = b.dataset.tila; piirra(); } };
    piirra();
  }

  function ulkona(){
    $('alku').textContent = Tili.valmis ? '' : 'Keikat eivät ole vielä käytössä: palvelun tietokantaa ei ole kytketty.';
    $('ulkona').hidden = !Tili.valmis; $('tilaaja').hidden = true; $('tekija').hidden = true; $('yllapito').hidden = true;
  }

  async function alusta(){
    if (!sb) return ulkona();
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') ulkona(); });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return ulkona();
    const { data: p, error } = await sb.from('profiilit').select('rooli,nimi').eq('id', session.user.id).maybeSingle();
    if (error || !p) { $('alku').textContent = error ? Tili.suomeksi(error) : 'Profiilia ei löytynyt. Ota yhteyttä ylläpitoon.'; return; }
    if (p.rooli === 'tilaaja') {
      $('otsikko').textContent = 'Omat keikat';
      $('alku').textContent = 'Julkaise keikka: kerro mitä tarkistetaan, missä ja millä palkkiolla. Työntekijät näkevät sen heti.';
      tilaajaNakyma(session.user.id);
    } else {
      $('otsikko').textContent = 'Avoimet keikat';
      $('alku').textContent = 'Tässä ovat tilaajien julkaisemat keikat, joita ei ole vielä varattu.';
      tekijaNakyma();
    }
    // Ylläpitäjä tunnistetaan tietokannassa; jos yllapito.sql:ää ei ole ajettu, kutsu vain epäonnistuu hiljaa.
    const { data: admin } = await sb.rpc('on_yllapitaja');
    if (admin === true) yllapitoNakyma();
  }
  alusta();
})();
