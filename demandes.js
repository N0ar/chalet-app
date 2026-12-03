/* Demandes de réservation déposées par le site dans le hub.
   Dates et personnes arrivent en clair. Nom, e-mail, téléphone, adresse et message sont chiffrés par le site avec une clé
   publique que cette app publie ; la clé privée correspondante est gardée dans le hub, chiffrée avec la phrase secrète.
   Le hub ne peut donc rien lire, et tout appareil qui connaît la phrase secrète peut ouvrir les demandes. */
(function () {
  const INFO = 'le-chalet-sciez/demandes/v1', ECDH = { name: 'ECDH', namedCurve: 'P-256' };
  const subtle = window.crypto && window.crypto.subtle;
  const bytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const dem = () => { const d = window.Hub.data(); if (!d.demandes || typeof d.demandes !== 'object') d.demandes = {}; if (!d.demandes.items || typeof d.demandes.items !== 'object') d.demandes.items = {}; return d.demandes; };
  const stamp = () => new Date().toISOString();
  let state = 'attente', making = false, priv = { src: null, key: null };
  const cache = {}; // coordonnées déjà déchiffrées, en mémoire seulement

  // Clé privée de réception : lue dans le hub et ouverte avec la phrase secrète.
  async function privateKey() {
    const cle = dem().cle;
    if (!cle || !cle.priv || !window.Coffre.ready()) return null;
    const src = cle.priv.ct + '|' + window.Coffre.pass.get();
    if (priv.src !== src) priv = { src, key: window.Coffre.dec(cle.priv).then((jwk) => subtle.importKey('jwk', jwk, ECDH, false, ['deriveBits'])).catch(() => null) };
    return priv.key;
  }
  // Publie une clé de réception si le hub n'en a pas encore. Une clé existante n'est jamais remplacée :
  // un autre appareil sait peut-être la lire, et des demandes déjà reçues en dépendent.
  async function ensureKey() {
    if (!subtle || !window.Coffre.ready() || !window.Hub.ready) { state = 'sansphrase'; return; }
    if (!window.Hub.synced) return; // tant que le hub n'a pas répondu, on ignore s'il a déjà une clé
    if (dem().cle) { state = (await privateKey()) ? 'ok' : 'illisible'; return; }
    if (making || window.Hub.busy) return;
    await create(null);
  }
  async function create(old) {
    making = true;
    try {
      const pair = await subtle.generateKey(ECDH, true, ['deriveBits']);
      const pub = await subtle.exportKey('jwk', pair.publicKey), sec = await window.Coffre.enc(await subtle.exportKey('jwk', pair.privateKey));
      if (old || !dem().cle) { window.Hub.change(() => { dem().cle = Object.assign({ pub: { kty: 'EC', crv: 'P-256', x: pub.x, y: pub.y }, priv: sec, maj: stamp() }, old ? { remplace: old } : {}); }); state = 'ok'; }
    } catch (e) { state = 'illisible'; }
    making = false;
  }
  // Même dérivation que la fonction du site : ECDH P-256, HKDF-SHA-256, AES-256-GCM.
  async function open(id) {
    if (cache[id]) return cache[id];
    const it = dem().items[id], s = it && it.secret, key = s && await privateKey();
    if (!key) return null;
    try {
      const epk = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: s.epk.x, y: s.epk.y }, ECDH, false, []);
      const shared = await subtle.deriveBits({ name: 'ECDH', public: epk }, key, 256);
      const hk = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
      const aes = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(INFO) }, hk, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const o = JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: bytes(s.iv) }, aes, bytes(s.ct))));
      return (cache[id] = o && typeof o === 'object' ? o : null);
    } catch (e) { return null; }
  }
  // Phrase secrète changée ou perdue : nouvelle clé. Les coordonnées des demandes déjà reçues restent illisibles (elles sont aussi dans l'e-mail).
  async function renew() { const c = dem().cle; if (c && window.Coffre.ready() && !making) await create(c.maj || ''); }
  const list = () => { const m = dem().items; return Object.keys(m).filter((k) => m[k] && !m[k].del).map((k) => Object.assign({ id: k }, m[k])).sort((a, b) => String(b.recu || '').localeCompare(String(a.recu || ''))); };
  // Une demande traitée (contrat créé, refus envoyé ou demande écartée) disparaît de tous les appareils.
  function done(id) { if (dem().items[id] && !dem().items[id].del) window.Hub.change(() => { dem().items[id] = { del: true, maj: stamp(), recu: dem().items[id].recu }; }); delete cache[id]; }
  window.Demandes = { list, open, done, ensureKey, renew, get state() { return state; } };
})();
