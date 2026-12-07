/* Le Chalet Sciez — application de contrats. Tout est stocké sur l'appareil (localStorage). */
(function () {
  const VERSION = '1.14';
  const $ = (q) => document.querySelector(q), $$ = (q) => Array.from(document.querySelectorAll(q));
  const { compute, check, echeances, build, fileName, eur, dmy, num } = window.Contrat;

  // ---------- stockage ----------
  const DEF = {
    bailleur: { nom: '', adresse1: '', adresse2: '', tel: '', email1: '', email2: '', initiales: '' }, signature: '',
    prixNuit: 230, basePers: 6, suppPers: 10, capacite: 8, menage: 100, menageCourt: 70, menageSeuil: 5, animalTarif: 20, arrhesPct: 30, depot: 1500,
    heureArrivee: '15 h', heureDepart: '11 h', annulJours: 21, delaiRetour: 7, soldeJours: 21, optionProlonge: 7, iban: '', messages: {}, tabac: 150, kwh: 0.2, site: 'www.lechaletsciez.fr', hubUrl: ''
  };
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return k in mem ? mem[k] : d; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible : on garde en mémoire */ } }
  };
  const merge = (a, b) => { const o = Object.assign({}, a, b || {}); o.bailleur = Object.assign({}, a.bailleur, (b || {}).bailleur || {}); o.messages = Object.assign({}, a.messages, (b || {}).messages || {}); return o; };
  let S = merge(DEF, store.get('chalet.settings', {}));
  let contracts = store.get('chalet.contracts', []);
  let cur = null, blob = null, msg = null, back = 'list', autoPrix = false, autoMenage = false, autoAnimaux = false;

  // Points de suivi d'un séjour direct. La valeur enregistrée est la date à laquelle le point a été coché.
  const STEPS = [['envoye', 'Contrat envoyé'], ['signe', 'Contrat signé reçu'], ['arrhes', 'Arrhes reçues'], ['assurance', 'Attestation d’assurance reçue'],
    ['solde', 'Solde reçu'], ['depot', 'Dépôt de garantie reçu'], ['edlEntree', 'État des lieux d’entrée'], ['edlSortie', 'État des lieux de sortie'], ['depotRendu', 'Dépôt restitué']];
  const prog = (c) => STEPS.filter((s) => (c.suivi || {})[s[0]]).length;
  const progTxt = (c) => (prog(c) === STEPS.length ? 'Suivi complet' : 'Suivi ' + prog(c) + '/' + STEPS.length);

  // ---------- option ----------
  // Un contrat créé depuis la version 1.8 garde les dates en option jusqu'à « optionFin » (date limite de retour du contrat).
  // Il devient ferme dès qu'un point de réception est coché. Les contrats plus anciens (sans « opt ») sont fermes.
  const FERME = ['signe', 'arrhes', 'solde', 'depot', 'edlEntree', 'edlSortie', 'depotRendu'];
  const plus = (iso, n) => { const [y, m, j] = iso.split('-').map(Number); const t = new Date(y, m - 1, j + n, 12); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const ferme = (c) => !c.opt || FERME.some((k) => (c.suivi || {})[k]);
  const optionFin = (c) => c.optionFin || (c.etabliLe ? plus(c.etabliLe, Math.round(num(S.delaiRetour))) : '');
  const etat = (c) => (ferme(c) ? 'ferme' : optionFin(c) && optionFin(c) < today() ? 'expiree' : 'option');
  const etatTxt = (c) => { const e = etat(c); return e === 'ferme' ? '' : e === 'expiree' ? 'Option expirée' : 'Option jusqu’au ' + dmy(optionFin(c)).slice(0, 5); };

  const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const blank = () => ({ id: 'c' + Date.now(), etabliLe: today(), arrivee: '', depart: '', personnes: '', bebes: 0, animaux: 0, suppAnimaux: 0,
    prixNuit: S.prixNuit, basePers: S.basePers, suppPers: S.suppPers, menage: S.menage, remiseMontant: '', remiseLibelle: '', arrhesPct: S.arrhesPct, depot: S.depot, soldeJours: S.soldeJours, langue: 'fr', opt: true, suivi: {},
    loc: { prenom: '', nom: '', adresse: '', cpVille: '', pays: 'France', tel: '', email: '' } });
  const isoOf = (t) => t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  const nomLoc = (l) => [l && l.prenom, l && l.nom].map((x) => String(x || '').trim()).filter(Boolean).join(' '); // « Camille Dupont » ; les anciens contrats n'ont que le champ nom
  const getP = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  const setP = (o, p, v) => { const ks = p.split('.'); const l = ks.pop(); ks.reduce((x, k) => x[k], o)[l] = v; };
  const toast = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); };

  // ---------- navigation ----------
  function show(tab) {
    $$('.view').forEach((v) => v.classList.toggle('on', v.id === 'v-' + tab));
    $$('nav.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === (tab === 'form' ? 'list' : tab)));
    if (tab !== 'set') back = tab;
    $('#topBtn').hidden = tab !== 'set'; $('#setBtn').hidden = tab === 'set';
    $('#title').textContent = tab === 'list' ? 'Contrats' : tab === 'set' ? 'Réglages' : tab === 'cal' ? 'Agenda' : tab === 'tar' ? 'Tarifs' : (contracts.some((c) => c.id === cur.id) ? 'Modifier le contrat' : 'Nouveau contrat');
    window.scrollTo(0, 0);
    if (tab === 'list') renderList();
    if (tab === 'set') renderSettings();
    if (tab === 'cal') window.Agenda.open(S.hubUrl, () => show('set'), stayLink, (D) => window.Tarifs.nightText(D), stays);
    if (tab === 'tar') window.Tarifs.open(S.prixNuit);
  }
  // Depuis l'agenda : un séjour direct ouvre son contrat (mêmes dates), ou en propose la création.
  function stayLink(e) {
    if (e.source !== 'google' && e.source !== 'app') return null;
    const c = contracts.find((x) => x.arrivee === e.start && x.depart === e.end);
    if (c) return { txt: 'Contrat : ' + (nomLoc(c.loc) || 'sans nom') + ' · ' + (etatTxt(c) || progTxt(c)).toLowerCase(), go: () => openForm(JSON.parse(JSON.stringify(c))) };
    const sh = window.Hub.data().suivi[e.start + '_' + e.end];
    if (sh) return { txt: progTxt({ suivi: sh.pts }) + ' · créer le contrat sur cet appareil', go: () => openForm(Object.assign(blank(), { arrivee: e.start, depart: e.end, suivi: Object.assign({}, sh.pts) })) };
    return { txt: 'Créer le contrat', go: () => openForm(Object.assign(blank(), { arrivee: e.start, depart: e.end })) };
  }
  $$('nav.tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  $('#setBtn').addEventListener('click', () => show('set'));
  $('#topBtn').addEventListener('click', () => show(back));
  $('#newBtn').addEventListener('click', () => openForm(blank()));

  // ---------- liste ----------
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  // ---------- demandes reçues du site (déposées dans le hub) ----------
  // Prénom et nom d'une demande. Le site les envoie séparément ; une demande plus ancienne n'a qu'un champ « nom »,
  // coupé en deux quand il contient exactement deux mots, gardé entier comme nom sinon.
  const identite = (o) => { const t = (v) => String(v || '').trim().replace(/\s+/g, ' '); let p = t(o && o.prenom), n = t(o && o.nom);
    if (!p && o && o.prenom === undefined) { const m = n.split(' '); if (m.length === 2) { p = m[0]; n = m[1]; } }
    return { prenom: p, nom: n }; };
  const gens = (q) => [[q.adultes, 'adulte'], [q.enfants, 'enfant'], [q.animaux, 'animal', 'animaux']].filter((x) => x[0] > 0).map((x) => x[0] + ' ' + (x[0] > 1 ? x[2] || x[1] + 's' : x[1])).join(', ');
  let demN = 0;
  async function renderDem() {
    const box = $('#demBox'), el = $('#demList'), L = window.Demandes.list(), n = ++demN;
    box.hidden = !L.length; if (!L.length) { el.textContent = ''; return; }
    const noms = await Promise.all(L.map((q) => window.Demandes.open(q.id).then((o) => (o ? nomLoc(identite(o)) : ''))));
    if (n !== demN) return;
    el.textContent = '';
    L.forEach((q, i) => {
      const a = document.createElement('a'); a.href = '#'; a.className = 'dem';
      const [, m, j] = (q.start || '--').split('-');
      const d = document.createElement('div'); d.className = 'd'; d.append(String(Number(j) || '?'));
      const sm = document.createElement('small'); sm.textContent = MOIS[Number(m) - 1] || 'dates'; d.append(sm);
      const t = document.createElement('div'); t.className = 'n';
      const b = document.createElement('b'); b.textContent = noms[i] || 'Demande du site';
      const sp = document.createElement('span'); sp.textContent = (q.start && q.end ? 'du ' + dmy(q.start).slice(0, 5) + ' au ' + dmy(q.end).slice(0, 5) : 'dates à préciser') + ' · ' + gens(q);
      t.append(b, sp);
      const p = document.createElement('div'); p.className = 'p'; p.textContent = q.total == null ? '' : eur(q.total);
      const r = document.createElement('small'); r.textContent = q.recu ? 'reçue le ' + dmy(String(q.recu).slice(0, 10)).slice(0, 5) : ''; p.append(r);
      a.append(d, t, p); a.addEventListener('click', (e) => { e.preventDefault(); openDem(q); }); el.append(a);
    });
    // Dire pourquoi un nom manque : c'est ce qui décide si le contrat se remplira tout seul.
    const st = window.Demandes.state, illisible = L.some((q, i) => q.secret && !noms[i]), nues = L.some((q) => !q.secret);
    const txt = st === 'sansphrase' ? 'Phrase secrète absente des Réglages : les demandes du site arrivent sans nom ni coordonnées. Saisissez-la une fois, la même sur chaque téléphone : les demandes suivantes rempliront le contrat en entier. Pour celles-ci, collez l’e-mail de demande dans le contrat.'
      : illisible ? 'Les coordonnées ne peuvent pas être lues sur cet appareil : la phrase secrète n’est pas la bonne. Elles sont aussi dans l’e-mail de demande, à coller dans le contrat.'
      : nues ? 'Une demande reçue avant la saisie de la phrase secrète n’a que ses dates : ouvrez-la et collez l’e-mail de demande pour remplir le reste.' : '';
    $('#demNote').hidden = !txt; $('#demNote').textContent = txt;
  }
  // Une demande touchée ouvre un contrat déjà rempli ; rien n'est enregistré tant que le contrat n'est pas créé.
  async function openDem(q) {
    const o = (await window.Demandes.open(q.id)) || {}, c = blank();
    Object.assign(c, { arrivee: q.start || '', depart: q.end || '', personnes: (q.adultes || 0) + (q.enfants || 0) || '', animaux: q.animaux || 0, demande: q.id, demMsg: String(o.message || '') });
    Object.assign(c.loc, identite(o), { email: o.email || '', tel: o.tel || '', adresse: o.adresse || '', cpVille: o.cpVille || '' });
    // Sans coordonnées lisibles, la demande garde ses dates et l'e-mail collé apporte le reste.
    if (!o.email) c.demVide = q.secret ? 'Les coordonnées de cette demande ne peuvent pas être lues sur cet appareil (phrase secrète différente).'
      : window.Demandes.state === 'sansphrase' ? 'Cette demande est arrivée sans nom ni coordonnées : la phrase secrète n’est pas saisie dans les Réglages.'
      : 'Cette demande est arrivée sans nom ni coordonnées : aucun téléphone n’avait encore de phrase secrète quand elle a été envoyée.';
    openForm(c);
    if (!o.email) toast('Demande sans coordonnées : collez l’e-mail');
  }
  function closeDem(c) { delete c.demVide; if (!c.demande) return; window.Demandes.done(c.demande); delete c.demande; delete c.demMsg; }
  $('#demNon').addEventListener('click', () => { if (!cur.loc.email) { toast('Adresse e-mail du voyageur manquante'); return; } openMsg('indispo', false); });
  $('#demDel').addEventListener('click', () => { if (!window.confirm('Écarter cette demande sans répondre ? Elle disparaît de la liste sur tous les appareils.')) return; closeDem(cur); toast('Demande écartée'); show('list'); });

  function renderList() {
    renderDem();
    const el = $('#list'); el.textContent = '';
    if (!contracts.length) {
      const d = document.createElement('div'); d.className = 'empty';
      const i = document.createElement('img'); i.src = window.ASSETS.logo; i.alt = '';
      d.append(i, 'Aucun contrat pour le moment.', document.createElement('br'), 'Créez le premier avec le bouton ci-dessous.'); el.append(d); return;
    }
    contracts.slice().sort((a, b) => (b.arrivee || '').localeCompare(a.arrivee || '')).forEach((c) => {
      const k = compute(c), a = document.createElement('a'); a.href = '#';
      const [y, m, j] = (c.arrivee || '--').split('-');
      const d = document.createElement('div'); d.className = 'd'; d.append(String(Number(j) || '–'));
      const sm = document.createElement('small'); sm.textContent = MOIS[Number(m) - 1] || ''; d.append(sm);
      const n = document.createElement('div'); n.className = 'n';
      const b = document.createElement('b'); b.textContent = nomLoc(c.loc) || 'Sans nom';
      const sp = document.createElement('span'); sp.textContent = (y || '') + ' · ' + k.nuits + ' nuit' + (k.nuits > 1 ? 's' : '') + ' · ' + k.pers + ' pers.';
      n.append(b, sp);
      const p = document.createElement('div'); p.className = 'p'; p.textContent = eur(k.total);
      const pg = document.createElement('small'); pg.textContent = etatTxt(c) || progTxt(c); if (etat(c) === 'expiree') pg.className = 'bad'; else if (prog(c) === STEPS.length) pg.className = 'ok'; p.append(pg);
      a.append(d, n, p); a.addEventListener('click', (e) => { e.preventDefault(); openForm(JSON.parse(JSON.stringify(c))); }); el.append(a);
    });
  }

  // ---------- formulaire ----------
  function openForm(c) {
    cur = c; blob = null; if (!cur.langue) cur.langue = 'fr'; autoPrix = autoMenage = autoAnimaux = !contracts.some((x) => x.id === c.id);
    $$('#form [data-k]').forEach((i) => { const v = getP(cur, i.dataset.k); i.value = v == null ? '' : v; });
    $('#delBtn').hidden = !contracts.some((x) => x.id === cur.id);
    $('#err').hidden = true;
    $('#pasteBox').hidden = (!!cur.demande && !cur.demVide) || contracts.some((x) => x.id === cur.id); $('#pasteTxt').value = '';
    $('#pasteNote').hidden = !cur.demVide; $('#pasteNote').textContent = cur.demVide ? cur.demVide + ' Collez ci-dessous l’e-mail de demande reçu du site : le nom, l’adresse, le téléphone et l’e-mail se remplissent.' : '';
    $('#demNote2').textContent = cur.demVide ? 'Les dates viennent de la demande. Si elles ne conviennent pas, répondez sans créer de contrat.' : 'Le contrat est rempli avec la demande. Si les dates ne conviennent pas, répondez sans créer de contrat.';
    $('#demForm').hidden = !cur.demande; $('#demMsg').hidden = !cur.demMsg; $('#demMsg').textContent = cur.demMsg ? 'Message du voyageur : ' + cur.demMsg : '';
    applyPrix(); applyAuto(); refresh(); showRule(); showDispo(); renderSuivi(); renderResa(); show('form');
  }
  // ---------- demande reçue du site : l'e-mail collé remplit le contrat ----------
  function parseDemande(t) {
    const g = (re) => { const m = re.exec(t); return m ? m[1].trim() : ''; }, n = (re) => Math.max(0, parseInt(g(re), 10) || 0);
    const d = /S[ée]jour\s*:\s*du\s+(\d{4}-\d\d-\d\d)\s+au\s+(\d{4}-\d\d-\d\d)/i.exec(t);
    const nom = g(/^\s*Nom\s*:\s*(.+)$/im), email = g(/^\s*E-?mail\s*:\s*(\S+@\S+)\s*$/im), tel = g(/^\s*T[ée]l[ée]phone\s*:\s*(.+)$/im);
    if (!d && !nom && !email) return null;
    const vide = (v) => (/^non renseign/i.test(v) ? '' : v), pr = /^\s*Pr[ée]nom\s*:/im.test(t) ? { prenom: vide(g(/^\s*Pr[ée]nom\s*:\s*(.+)$/im)) } : {}; // un e-mail d'avant les deux champs n'a pas de ligne « Prénom »
    const msg = /^\s*Message\s*:\s*\n([\s\S]*)$/im.exec(t), message = msg && msg[1].trim() !== '(aucun)' ? msg[1].trim() : '';
    return { arrivee: d ? d[1] : '', depart: d ? d[2] : '', personnes: n(/^\s*Adultes\s*:\s*(\d+)/im) + n(/^\s*Enfants\s*:\s*(\d+)/im) || '', animaux: n(/^\s*Animaux\s*:\s*(\d+)/im),
      message, loc: Object.assign(identite(Object.assign({ nom }, pr)), { email, tel: vide(tel), adresse: vide(g(/^\s*Adresse\s*:\s*(.+)$/im)), cpVille: vide(g(/^\s*Code postal et ville\s*:\s*(.+)$/im)) }) };
  }
  $('#pasteBtn').addEventListener('click', () => {
    const d = parseDemande($('#pasteTxt').value);
    if (!d) { toast('Je ne reconnais pas cette demande'); return; }
    const c = blank(); c.id = cur.id; Object.assign(c, { arrivee: d.arrivee, depart: d.depart, personnes: d.personnes, animaux: d.animaux }); Object.assign(c.loc, d.loc);
    // Demande du site arrivée sans coordonnées : elle reste liée au contrat, et ses dates font foi si l'e-mail n'en donne pas.
    if (cur.demande) Object.assign(c, { demande: cur.demande, demMsg: d.message || cur.demMsg || '', arrivee: d.arrivee || cur.arrivee, depart: d.depart || cur.depart, personnes: d.personnes || cur.personnes, animaux: d.arrivee ? d.animaux : cur.animaux });
    openForm(c); toast(c.loc.adresse ? 'Contrat rempli : vérifiez avant de créer' : 'Contrat rempli : vérifiez, puis complétez l’adresse');
  });
  // ---------- disponibilité : les dates du contrat sont comparées à tous les calendriers du hub ----------
  let dispoN = 0, dispoPris = false;
  async function showDispo() {
    const box = $('#dispo'), a = cur.arrivee, d = cur.depart, n = ++dispoN; dispoPris = false;
    if (!a || !d || d <= a) { box.hidden = true; return; }
    box.hidden = false; box.className = 'na'; box.textContent = 'Vérification des dates…';
    let r = null; try { r = await window.Agenda.events(S.hubUrl); } catch (e) { /* pas de hub : signalé plus bas */ }
    if (n !== dispoN) return;
    const moi = (contracts.find((x) => x.id === cur.id) || {}), mien = (e) => e.source === 'app' && e.start === moi.arrivee && e.end === moi.depart;
    const vus = {}, pris = (r ? r.events : []).concat(stays()).filter((e) => e.start < d && e.end > a && !mien(e)).filter((e) => { const k = e.start + e.end; if (vus[k]) return false; vus[k] = 1; return true; });
    if (pris.length) { dispoPris = true; box.className = 'ko'; box.textContent = 'Dates déjà prises : ' + pris.map((e) => 'du ' + dmy(e.start) + ' au ' + dmy(e.end) + ' (' + window.Agenda.nom(e.source) + ')').join(', ') + '.'; }
    else if (!r) { box.className = 'na'; box.textContent = 'Disponibilité non vérifiée : le hub ne répond pas. Regardez l’agenda avant d’envoyer le contrat.'; }
    else { box.className = r.frais ? 'ok' : 'na'; box.textContent = r.frais ? 'Chalet libre du ' + dmy(a) + ' au ' + dmy(d) + '.' : 'Chalet libre du ' + dmy(a) + ' au ' + dmy(d) + ' d’après les dernières données connues (hub injoignable).'; }
  }
  // Le suivi est partagé via le hub sous la seule clé des dates du séjour : ni nom ni coordonnées.
  const skey = (c) => (c.arrivee && c.depart ? c.arrivee + '_' + c.depart : '');
  // pt = le point que l'on vient de cocher ou de décocher : sa date de geste permet la fusion point par point (sync.js).
  function shareSuivi(c, pt) {
    const k = skey(c); if (!k) return;
    window.Hub.change((d) => {
      const now = new Date().toISOString(), t = Object.assign({}, (d.suivi[k] || {}).t); if (pt) t[pt] = now;
      d.suivi[k] = Object.assign({ pts: Object.assign({}, c.suivi), maj: now }, Object.keys(t).length ? { t } : {});
    });
  }
  // Dates des contrats publiées dans le hub (sans nom) : elles bloquent le calendrier et s'affichent dans l'agenda de chaque appareil.
  const stays = () => { const m = window.Hub.data().sejours; return Object.keys(m).map((k) => m[k]).filter((s) => s && !s.del && s.start && s.end > s.start && !(s.option && s.option < today())).map((s) => ({ start: s.start, end: s.end, source: 'app' })); };
  // Tant que le séjour est en option, le hub reçoit aussi sa date limite : passé ce jour, il ne bloque plus les dates.
  function shareStays() {
    const m = window.Hub.data().sejours, up = [];
    contracts.forEach((c) => {
      if (!c.arrivee || !c.depart || c.depart <= c.arrivee) return;
      const s = m[c.id], opt = ferme(c) ? '' : optionFin(c);
      if (s && s.del && String(s.maj || '') > (c.maj || '')) return; // supprimé ailleurs depuis : ne pas le faire réapparaître
      if (!s || s.del || s.start !== c.arrivee || s.end !== c.depart || (s.option || '') !== opt) up.push([c, opt]);
    });
    if (up.length) window.Hub.change((d) => up.forEach(([c, opt]) => { d.sejours[c.id] = Object.assign({ start: c.arrivee, end: c.depart, maj: new Date().toISOString() }, opt ? { option: opt } : {}); }));
  }
  function reconcile() {
    shareStays();
    const sh = window.Hub.data().suivi, up = []; let ch = false;
    contracts.forEach((c) => {
      const k = skey(c), r = k && sh[k]; if (!k) return;
      if (r) { if (JSON.stringify(r.pts || {}) !== JSON.stringify(c.suivi || {})) { c.suivi = Object.assign({}, r.pts); ch = true; } }
      else if (c.suivi && Object.keys(c.suivi).length) up.push(c);
    });
    if (ch) { store.set('chalet.contracts', contracts); shareStays(); } // un point coché ailleurs peut rendre le séjour ferme
    if (up.length) window.Hub.change((d) => up.forEach((c) => { d.suivi[skey(c)] = { pts: Object.assign({}, c.suivi), maj: new Date().toISOString() }; }));
    return ch;
  }
  // ---------- contrats partagés, chiffrés avec la phrase secrète ----------
  let cBusy = false, cAgain = false, cState = 'local'; const cVu = {};
  const stamp = () => new Date().toISOString();
  function noteC() {
    $('#cNote').textContent = cState === 'ok' ? 'Contrats partagés via le hub, chiffrés avec votre phrase secrète.'
      : cState === 'bad' ? 'Des contrats du hub ne peuvent pas être lus : la phrase secrète n’est pas la même sur tous les appareils. Corrigez-la dans les Réglages.'
      : 'Contrats enregistrés sur cet appareil seulement. Pour les partager, indiquez une phrase secrète dans les Réglages.';
    $('#cNote').style.color = cState === 'bad' ? 'var(--bad)' : '';
  }
  async function syncContracts() {
    if (!window.Coffre.ready()) { cState = 'local'; noteC(); return; }
    if (cBusy) { cAgain = true; return; }
    cBusy = true; let changed = false; const up = {};
    try {
      const items = window.Hub.data().contrats.items;
      for (const id of Object.keys(items)) { // du hub vers l'appareil : la version la plus récente l'emporte
        const it = items[id], i = contracts.findIndex((x) => x.id === id), loc = i >= 0 ? contracts[i] : null;
        if (!it || (loc && (loc.maj || '') >= String(it.maj || ''))) continue;
        if (it.del) { if (loc) { contracts.splice(i, 1); changed = true; } continue; }
        const c = await window.Coffre.dec(it); if (!c || !c.loc) continue;
        c.id = id; c.maj = it.maj; c.suivi = loc ? loc.suivi : {};
        if (loc) contracts[i] = c; else contracts.push(c); changed = true;
      }
      for (const c of contracts) { // de l'appareil vers le hub
        const it = items[c.id];
        // Même version des deux côtés : vérifier une fois que le bloc du hub s'ouvre avec la phrase actuelle. Jusqu'à la 1.12,
        // il pouvait avoir été chiffré pendant la saisie de la phrase ; il est alors renvoyé, chiffré avec la phrase entière.
        if (it && !it.del && it.ct && String(it.maj || '') === (c.maj || '') && !cVu[it.ct]) { cVu[it.ct] = 1; try { await window.Coffre.dec(it); } catch (e) { up[c.id] = Object.assign({ maj: c.maj }, await window.Coffre.enc(Object.assign({}, c, { suivi: undefined }))); continue; } }
        if (it && String(it.maj || '') >= (c.maj || '')) continue;
        if (!c.maj) { c.maj = stamp(); changed = true; }
        const plain = Object.assign({}, c); delete plain.suivi;
        up[c.id] = Object.assign({ maj: c.maj }, await window.Coffre.enc(plain));
      }
      cState = 'ok';
    } catch (e) { cState = 'bad'; }
    if (changed) { store.set('chalet.contracts', contracts); reconcile(); }
    cBusy = false; noteC();
    if (cState === 'ok' && Object.keys(up).length) window.Hub.change((d) => Object.assign(d.contrats.items, up));
    if (changed && $('#v-list').classList.contains('on')) renderList();
    if (cAgain) { cAgain = false; syncContracts(); }
  }
  // Prix par nuit proposé d'après la grille de tarifs (moyenne des nuits du séjour), tant qu'il n'a pas été saisi à la main.
  function applyPrix() {
    if (!autoPrix) return; const v = window.Tarifs.avg(cur.arrivee, cur.depart); if (v == null) return;
    cur.prixNuit = v; $('#prixNuit').value = String(v).replace('.', ',');
  }
  // Ménage (court séjour ou semaine) et supplément animaux proposés d'après les réglages, tant qu'ils n'ont pas été saisis à la main.
  function applyAuto() {
    const k = compute(cur);
    if (autoMenage && k.nuits > 0) { cur.menage = k.nuits >= num(S.menageSeuil) ? S.menage : S.menageCourt; $('#menage').value = String(cur.menage).replace('.', ','); }
    if (autoAnimaux) { cur.suppAnimaux = Math.max(0, Math.round(num(cur.animaux))) * num(S.animalTarif); $('#suppAnimaux').value = String(cur.suppAnimaux).replace('.', ','); }
  }
  // Rappel des règles de durée (nuits minimum, samedi au samedi). Il n'empêche pas de créer le contrat : les hôtes peuvent valider une exception.
  function showRule() {
    const m = window.Tarifs.rules(cur.arrivee, cur.depart), box = $('#rule');
    box.textContent = ''; box.hidden = !m.length;
    m.forEach((t) => { const p = document.createElement('div'); p.textContent = t; box.append(p); });
  }
  function renderSuivi() {
    const saved = contracts.find((x) => x.id === cur.id), box = $('#suivi');
    $('#suiviBox').hidden = !saved; box.textContent = ''; if (!saved) return;
    cur.suivi = cur.suivi || {};
    $('#suiviPct').textContent = prog(cur) + '/' + STEPS.length;
    STEPS.forEach(([k, txt]) => {
      const l = document.createElement('label'); l.className = 'chk' + (cur.suivi[k] ? ' done' : '');
      const i = document.createElement('input'); i.type = 'checkbox'; i.checked = !!cur.suivi[k];
      const s = document.createElement('span'); s.textContent = txt; l.append(i, s);
      if (cur.suivi[k]) { const d = document.createElement('small'); d.textContent = dmy(cur.suivi[k]); l.append(d); }
      i.addEventListener('change', () => {
        if (i.checked) cur.suivi[k] = today(); else delete cur.suivi[k];
        // Le suivi s'enregistre tout de suite, sans toucher aux autres champs du contrat enregistré.
        const st = contracts.find((x) => x.id === cur.id); if (st) { st.suivi = Object.assign({}, cur.suivi); store.set('chalet.contracts', contracts); shareSuivi(st, k); shareStays(); }
        renderSuivi(); renderResa();
      });
      box.append(l);
    });
  }
  // État de la réservation (option ou ferme) et messages prêts à envoyer, pour un contrat enregistré.
  function renderResa() {
    const saved = contracts.find((x) => x.id === cur.id), box = $('#resaBox');
    box.hidden = !saved; if (!saved) return;
    $('#msgType').value = suggest(cur);
    const e = etat(cur), t = $('#resaTxt');
    t.className = 'resa ' + e;
    t.textContent = e === 'ferme' ? 'Réservation ferme : les dates sont bloquées.'
      : e === 'option' ? 'Option jusqu’au ' + dmy(optionFin(cur)) + ' inclus : les dates sont bloquées jusque-là. Cochez « Contrat signé reçu » ou « Arrhes reçues » pour confirmer.'
        : 'Option expirée depuis le ' + dmy(optionFin(cur)) + ' : les dates sont de nouveau libres sur les plateformes.';
    $('#optBtn').hidden = e === 'ferme';
    $('#optBtn').textContent = (e === 'expiree' ? 'Reprendre une option de ' : 'Prolonger l’option de ') + Math.round(num(S.optionProlonge)) + ' jours';
  }
  $('#optBtn').addEventListener('click', () => {
    const st = contracts.find((x) => x.id === cur.id); if (!st) return;
    const from = etat(st) === 'expiree' ? today() : optionFin(st);
    st.optionFin = cur.optionFin = plus(from, Math.round(num(S.optionProlonge))); st.optionProl = cur.optionProl = true; st.maj = cur.maj = stamp();
    store.set('chalet.contracts', contracts); shareStays(); renderResa(); syncContracts(); toast('Option jusqu’au ' + dmy(st.optionFin));
  });
  const sel = $('#msgType'); window.Messages.TYPES.forEach(([k, t]) => { const o = document.createElement('option'); o.value = k; o.textContent = t; sel.append(o); });
  // Message proposé d'après l'avancement du séjour.
  function suggest(c) {
    const s = c.suivi || {}, e = etat(c);
    if (s.depotRendu || (c.depart && c.depart <= today())) return 'merci';
    if (e === 'ferme' && s.solde) return 'arrivee';
    if (e === 'ferme' && (s.signe || s.arrhes)) { const E = echeances(c, S); return E.soldeAvant && isoOf(E.limSolde) <= plus(today(), 10) ? 'solde' : 'confirmation'; }
    if (e !== 'ferme' && s.envoye) return 'relance';
    return 'contrat';
  }
  function openMsg(type, withPdf) {
    const st = contracts.find((x) => x.id === cur.id) || cur, m = window.Messages.preparer(st, S, type, ferme(st) ? '' : optionFin(st));
    msg = { type, pdf: withPdf && blob ? blob : null };
    $('#msgTitle').textContent = window.Messages.TYPES.find((x) => x[0] === type)[1];
    $('#msgTo').textContent = st.loc.email ? 'Pour : ' + st.loc.email + ' (toucher pour copier)' : 'Adresse e-mail du locataire non renseignée';
    $('#msgObj').value = m.objet; $('#msgTxt').value = m.texte;
    $('#msgNote').textContent = msg.pdf ? 'Le contrat PDF est joint. Dans la feuille de partage, choisissez Mail, puis collez l’adresse du destinataire. Avec Gmail, utilisez le second bouton : Gmail efface les retours à la ligne d’un texte partagé. Envoyez depuis l’adresse du chalet, ou mettez-la en copie : le contrat sera rangé dans Google Drive.'
      : m.joindre ? 'Pensez à joindre ' + m.joindre + ' dans votre messagerie avant d’envoyer.' : 'Le message s’ouvre dans votre messagerie : vous relisez, puis vous envoyez.';
    $('#msgGmail').hidden = !(msg.pdf && navigator.canShare && navigator.clipboard); $('#sheet').classList.remove('on'); $('#msgSheet').classList.add('on');
  }
  const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { toast('La copie n’a pas fonctionné'); } };
  $('#msgBtn').addEventListener('click', () => openMsg($('#msgType').value, false));
  $('#mailBtn').addEventListener('click', () => openMsg('contrat', true));
  $('#msgTo').addEventListener('click', () => { const st = contracts.find((x) => x.id === cur.id) || cur; if (st.loc.email) copy(st.loc.email, 'Adresse copiée'); });
  $('#msgCopy').addEventListener('click', () => copy($('#msgObj').value + '\n\n' + $('#msgTxt').value, 'Message copié'));
  $('#msgClose').addEventListener('click', () => $('#msgSheet').classList.remove('on'));
  function sent() { // le message d'envoi du contrat coche « Contrat envoyé »
    if (msg.type === 'indispo' && cur.demande) { closeDem(cur); $('#msgSheet').classList.remove('on'); toast('Demande classée'); show('list'); return; } // refus en un geste : la demande est traitée, aucune date n'est bloquée
    const st = contracts.find((x) => x.id === cur.id); if (!st || msg.type !== 'contrat' || (st.suivi || {}).envoye) return;
    st.suivi = Object.assign({}, st.suivi, { envoye: today() }); cur.suivi = Object.assign({}, st.suivi);
    store.set('chalet.contracts', contracts); shareSuivi(st, 'envoye'); renderSuivi(); renderResa();
  }
  // Gmail sur iPhone efface les retours à la ligne d'un texte reçu par la feuille de partage. Pour lui, seul le PDF est
  // partagé ; le texte du message est copié, à coller dans Gmail, où il garde sa mise en forme.
  $('#msgGmail').addEventListener('click', async () => {
    const st = contracts.find((x) => x.id === cur.id) || cur, objet = $('#msgObj').value, texte = $('#msgTxt').value;
    if (!msg.pdf) return;
    const file = new File([msg.pdf], fileName(st), { type: 'application/pdf' });
    try { await navigator.clipboard.writeText(texte); } catch (e) { toast('Copie impossible : copiez le texte à la main'); return; }
    toast('Texte copié : collez-le dans Gmail');
    try { await navigator.share({ files: [file], title: objet }); sent(); $('#msgSheet').classList.remove('on'); } catch (e) { if (e.name !== 'AbortError') toast('Le partage n’a pas fonctionné'); }
  });
  $('#msgSend').addEventListener('click', async () => {
    const st = contracts.find((x) => x.id === cur.id) || cur, objet = $('#msgObj').value, texte = $('#msgTxt').value;
    if (msg.pdf) {
      const file = new File([msg.pdf], fileName(st), { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        if (st.loc.email) { try { await navigator.clipboard.writeText(st.loc.email); } catch (e) { /* la copie est un confort */ } }
        try { await navigator.share({ files: [file], title: objet, text: texte }); sent(); $('#msgSheet').classList.remove('on'); } catch (e) { if (e.name !== 'AbortError') toast('Le partage n’a pas fonctionné'); }
        return;
      }
      download(msg.pdf, fileName(st)); // pas de partage de fichier sur cet appareil : le PDF est téléchargé, à joindre à la main
    }
    location.href = 'mailto:' + encodeURIComponent(st.loc.email || '') + '?subject=' + encodeURIComponent(objet) + '&body=' + encodeURIComponent(texte.replace(/\n/g, '\r\n'));
    sent();
  });

  function refresh() {
    const k = compute(cur);
    $('#baseLbl').textContent = 'jusqu’à ' + k.base + ' personnes';
    $('#rowAnimaux').style.display = k.animaux > 0 ? '' : 'none';
    const rows = [[k.nuits + ' nuit' + (k.nuits > 1 ? 's' : '') + ' × ' + eur(num(cur.prixNuit)), eur(k.heb)]];
    if (k.extra > 0) rows.push([k.extra + ' pers. en plus', eur(k.supp)]);
    if (k.suppAnimaux > 0) rows.push(['Animaux', eur(k.suppAnimaux)]);
    rows.push(['Ménage et linge', eur(k.menage)]);
    if (k.remise > 0) rows.push(['Remise', '− ' + eur(k.remise)]);
    const el = $('#sum'); el.textContent = '';
    const add = (a, b, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; const x = document.createElement('span'); x.textContent = a; const y = document.createElement('span'); y.textContent = b; d.append(x, y); el.append(d); };
    rows.forEach((r) => add(r[0], r[1]));
    add('Total du séjour', eur(k.total), 'tot');
    add('Arrhes (' + num(cur.arrhesPct) + ' %)', eur(k.arrhes), 'pay');
    const E = echeances(cur, S); add(E.soldeAvant ? 'Solde avant le ' + dmy(isoOf(E.limSolde)) : 'Solde à l’arrivée', eur(k.solde), 'pay');
  }
  $('#form').addEventListener('input', (e) => {
    const i = e.target; if (!i.dataset.k) return;
    setP(cur, i.dataset.k, i.value);
    if (i.dataset.k === 'prixNuit') autoPrix = false;
    if (i.dataset.k === 'menage') autoMenage = false;
    if (i.dataset.k === 'suppAnimaux') autoAnimaux = false;
    $('#err').hidden = true;
    // Proposer un départ 7 nuits après l'arrivée tant que le départ est vide.
    if (i.dataset.k === 'arrivee' && i.value && !cur.depart) { const [y, m, j] = i.value.split('-').map(Number); const t = new Date(y, m - 1, j + 7, 12); cur.depart = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); $('#depart').value = cur.depart; }
    if (i.dataset.k === 'arrivee' || i.dataset.k === 'depart') { applyPrix(); showRule(); showDispo(); }
    if (i.dataset.k === 'arrivee' || i.dataset.k === 'depart' || i.dataset.k === 'animaux') applyAuto();
    refresh();
  });
  function save() {
    const i = contracts.findIndex((x) => x.id === cur.id);
    cur.maj = stamp(); closeDem(cur); $('#demForm').hidden = true; // le contrat créé, la demande est traitée
    if (cur.opt && !cur.optionProl && cur.etabliLe) cur.optionFin = plus(cur.etabliLe, Math.round(num(S.delaiRetour))); // même date que dans le contrat
    const copy = JSON.parse(JSON.stringify(cur));
    if (i >= 0) contracts[i] = copy; else contracts.push(copy);
    store.set('chalet.contracts', contracts); $('#delBtn').hidden = false; $('#pasteBox').hidden = true; if (copy.suivi && Object.keys(copy.suivi).length) shareSuivi(copy); shareStays(); renderSuivi(); renderResa(); syncContracts();
  }
  $('#genBtn').addEventListener('click', () => {
    const errs = check(cur, S), box = $('#err');
    box.textContent = ''; box.hidden = !errs.length;
    if (errs.length) { errs.forEach((t) => { const p = document.createElement('p'); p.textContent = t; box.append(p); }); box.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (dispoPris && !window.confirm('Ces dates sont déjà prises d’après l’agenda. Créer le contrat quand même ?')) return;
    const btn = $('#genBtn'); btn.disabled = true; btn.textContent = 'Création en cours…';
    save();
    const done = () => { btn.disabled = false; btn.textContent = 'Créer le contrat PDF'; };
    try {
      window.pdfMake.createPdf(build(cur, S, window.ASSETS)).getBlob((b) => {
        blob = b; done(); $('#sheetName').textContent = fileName(cur); $('#sheet').classList.add('on');
      });
    } catch (e) { done(); box.hidden = false; box.textContent = 'Le PDF n’a pas pu être créé : ' + e.message; }
  });
  $('#delBtn').addEventListener('click', () => {
    if (!window.confirm('Supprimer définitivement ce contrat de l’appareil ?')) return;
    const gone = cur.id; contracts = contracts.filter((x) => x.id !== gone); store.set('chalet.contracts', contracts);
    if (window.Hub.data().contrats.items[gone] || window.Coffre.ready()) window.Hub.change((d) => { d.contrats.items[gone] = { maj: stamp(), del: true }; });
    if (window.Hub.data().sejours[gone]) window.Hub.change((d) => { d.sejours[gone] = { maj: stamp(), del: true }; }); toast('Contrat supprimé'); show('list');
  });

  // ---------- partage du PDF ----------
  function download(b, name) {
    const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  $('#shareBtn').addEventListener('click', async () => {
    const name = fileName(cur), file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Contrat de location — Le Chalet Sciez' }); } catch (e) { if (e.name !== 'AbortError') download(blob, name); }
    } else download(blob, name);
  });
  $('#openBtn').addEventListener('click', () => { const u = URL.createObjectURL(blob); if (!window.open(u, '_blank')) location.href = u; });
  $('#closeBtn').addEventListener('click', () => { $('#sheet').classList.remove('on'); show('list'); });

  // ---------- réglages ----------
  function renderSettings() {
    $$('#v-set [data-s]').forEach((i) => { const v = getP(S, i.dataset.s); i.value = v == null ? '' : String(v).replace('.', i.inputMode === 'decimal' ? ',' : '.'); });
    $('#seuilLbl').textContent = String(num(S.menageSeuil)); renderTpl();
    $('#tok').value = window.Agenda.token.get(); $('#pass').value = window.Coffre.pass.get();
    const has = !!S.signature; $('#sigImg').hidden = !has; if (has) $('#sigImg').src = S.signature;
    $('#sigTxt').textContent = has ? '' : 'Aucune signature'; $('#sigTxt').hidden = has;
    $('#ver').textContent = 'Version ' + VERSION + ' · ' + contracts.length + ' contrat' + (contracts.length > 1 ? 's' : '') + ' sur cet appareil';
  }
  // Modèles de messages : seul ce qui a été modifié est enregistré ; le reste suit le modèle d'origine.
  const tSel = $('#tplType'); window.Messages.TYPES.forEach(([k, t]) => { const o = document.createElement('option'); o.value = k; o.textContent = t; tSel.append(o); });
  const tKey = () => $('#tplType').value + '.' + $('#tplLang').value;
  function renderTpl() { const m = window.Messages.modele(S, $('#tplType').value, $('#tplLang').value); $('#tplObj').value = m.objet; $('#tplTxt').value = m.texte; $('#tplReset').hidden = !m.modifie; }
  $('#tplType').addEventListener('change', renderTpl); $('#tplLang').addEventListener('change', renderTpl);
  const saveTpl = () => { S.messages = Object.assign({}, S.messages); S.messages[tKey()] = { objet: $('#tplObj').value, texte: $('#tplTxt').value }; store.set('chalet.settings', S); $('#tplReset').hidden = false; };
  $('#tplObj').addEventListener('input', saveTpl); $('#tplTxt').addEventListener('input', saveTpl);
  $('#tplReset').addEventListener('click', () => { S.messages = Object.assign({}, S.messages); delete S.messages[tKey()]; store.set('chalet.settings', S); renderTpl(); toast('Modèle d’origine rétabli'); });
  $('#v-set').addEventListener('input', (e) => { const i = e.target; if (!i.dataset.s) return; setP(S, i.dataset.s, i.value); store.set('chalet.settings', S); if (i.dataset.s === 'hubUrl') { window.Agenda.reset(); window.Hub.init(S.hubUrl); } });
  $('#tok').addEventListener('input', (e) => { window.Agenda.token.set(e.target.value.trim()); window.Agenda.reset(); });
  // La phrase secrète n'est utilisée (clé de réception, contrats chiffrés) qu'une fois sa saisie terminée, champ quitté.
  const saisie = () => document.activeElement === $('#pass');
  const passFini = () => { syncContracts(); window.Demandes.ensureKey(true).then(() => { renderDem(); noteD(); }); };
  $('#pass').addEventListener('input', (e) => { window.Coffre.pass.set(e.target.value); });
  $('#pass').addEventListener('blur', () => setTimeout(passFini, 0));
  $('#topBtn').addEventListener('click', () => { if (window.Hub.ready) window.Hub.sync(); else syncContracts(); });
  // Signature : seul le trait est gardé, sur fond transparent (signature.js). sigNet = 1 quand c'est fait.
  const poseSig = (png, msg) => { if (!png) { toast('Signature introuvable dans cette image'); return; } S.signature = png; S.sigNet = 1; store.set('chalet.settings', S); renderSettings(); if (msg) toast(msg); };
  // Une signature enregistrée par une version précédente, ou reçue par import, est nettoyée une fois.
  function soigneSig() { if (S.signature && S.sigNet !== 1) window.Signature.depuisUrl(S.signature).then((png) => { if (png) poseSig(png); else { S.sigNet = 1; store.set('chalet.settings', S); } }); }
  $('#sigBtn').addEventListener('click', () => $('#sigFile').click());
  $('#sigFile').addEventListener('change', (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const u = URL.createObjectURL(f); window.Signature.depuisUrl(u).then((png) => { URL.revokeObjectURL(u); poseSig(png, 'Signature enregistrée, fond retiré'); });
  });
  const pad = window.Signature.bloc($('#sigPad'));
  $('#sigDraw').addEventListener('click', () => { $('#sigSheet').classList.add('on'); pad.taille(); });
  $('#sigClear').addEventListener('click', () => pad.effacer());
  $('#sigCancel').addEventListener('click', () => $('#sigSheet').classList.remove('on'));
  $('#sigSave').addEventListener('click', () => { if (pad.vide()) { toast('Signez dans le cadre'); return; } poseSig(pad.image(), 'Signature enregistrée'); $('#sigSheet').classList.remove('on'); });
  soigneSig();
  $('#expBtn').addEventListener('click', () => {
    const b = new Blob([JSON.stringify({ type: 'chalet-sauvegarde', date: today(), settings: S, contracts }, null, 1)], { type: 'application/json' });
    const name = 'chalet-sauvegarde-' + today() + '.json', file = new File([b], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(() => {}); else download(b, name);
  });
  $('#impBtn').addEventListener('click', () => $('#impFile').click());
  $('#impFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || typeof j !== 'object' || !j.settings) throw new Error('format');
      S = merge(merge(DEF, S), j.settings); if (j.settings.signature) S.sigNet = j.settings.sigNet === 1 ? 1 : 0; store.set('chalet.settings', S); soigneSig();
      let n = 0;
      if (Array.isArray(j.contracts)) j.contracts.forEach((c) => { if (c && c.id && c.loc && !contracts.some((x) => x.id === c.id)) { contracts.push(c); n++; } });
      store.set('chalet.contracts', contracts); renderSettings(); window.Hub.init(S.hubUrl); syncContracts();
      toast(n ? 'Réglages et ' + n + ' contrat' + (n > 1 ? 's' : '') + ' importés' : 'Réglages importés');
    } catch (err) { toast('Ce fichier n’est pas une sauvegarde valide'); }
  });

  // ---------- démarrage ----------
  $('#logo').src = window.ASSETS.logo;
  window.Hub.init(S.hubUrl);
  window.Hub.on(() => { if (reconcile() && $('#v-list').classList.contains('on')) renderList(); if (!window.Hub.busy && !saisie()) { syncContracts(); window.Demandes.ensureKey(true).then(() => { renderDem(); noteD(); }); } });
  noteC();
  const noteD = () => { $('#demCle').hidden = window.Demandes.state !== 'illisible'; };
  $('#demCleBtn').addEventListener('click', async () => { if (!window.confirm('Créer une nouvelle clé de réception ? Les coordonnées des demandes déjà reçues ne seront plus lisibles dans l’app (elles restent dans les e-mails).')) return; await window.Demandes.renew(); noteD(); toast('Nouvelle clé de réception'); });
  cur = blank(); show('list');
  if (window.Hub.ready) window.Hub.sync();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && window.Hub.ready) window.Hub.sync(); });
  if (!S.bailleur.nom) toast('Commencez par les Réglages');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
