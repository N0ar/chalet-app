/* Modèles des messages aux voyageurs (réservations directes), en français et en anglais.
   Rien n'est envoyé par l'app : elle prépare le texte, les hôtes relisent et envoient depuis leur messagerie.
   Les mots entre accolades sont remplacés par les valeurs du contrat. Les modèles se modifient dans les Réglages. */
(function (root) {
  const SIGN = { fr: 'Anne-Laure et Arnaud', en: 'Anne-Laure and Arnaud' };
  const TYPES = [
    ['contrat', 'Envoi du contrat'], ['indispo', 'Dates non disponibles'], ['relance', 'Relance avant la fin de l’option'],
    ['confirmation', 'Confirmation de réservation'], ['solde', 'Rappel du solde'], ['arrivee', 'Informations d’arrivée'], ['merci', 'Après le séjour']];
  // Pièce à joindre à la main dans la messagerie, quand l'app ne peut pas la joindre elle-même.
  const JOINDRE = { contrat: 'le contrat PDF', arrivee: 'le livret d’accueil' };

  const DEF = {
    contrat: {
      fr: ['Votre séjour au chalet de Sciez du {date_arrivée} au {date_départ}',
        'Bonjour {prénom},\n\nMerci pour votre demande. Bonne nouvelle : le chalet est libre du {date_arrivée} au {date_départ}, soit {nuits} pour {personnes}.\n\nVous trouverez le contrat de location en pièce jointe. Le montant total du séjour est de {total}, ménage et linge compris.\n\nPour confirmer votre réservation, il suffit de nous renvoyer d’ici le {date_limite_retour} :\n\n- le contrat signé, par e-mail (une photo ou un scan convient) ;\n- les arrhes de {arrhes}, par virement sur le compte {IBAN}.\n\nNous gardons ces dates pour vous jusqu’au {date_limite_retour}. Le solde de {solde} sera à régler au plus tard le {date_solde}.\n\nNous restons à votre disposition pour toute question.\n\nBien cordialement,\n{signature}'],
      en: ['Your stay at the chalet in Sciez, {date_arrivée} to {date_départ}',
        'Hello {prénom},\n\nThank you for your request. Good news: the chalet is available from {date_arrivée} to {date_départ}, that is {nuits} for {personnes}.\n\nPlease find the rental agreement attached. The total for your stay is {total}, cleaning and linen included.\n\nTo confirm your booking, please send us by {date_limite_retour}:\n\n- the signed agreement, by email (a photo or a scan is fine);\n- the deposit of {arrhes}, by bank transfer to {IBAN}.\n\nWe are holding these dates for you until {date_limite_retour}. The balance of {solde} will be due by {date_solde}.\n\nPlease let us know if you have any questions.\n\nKind regards,\n{signature}'] },
    indispo: {
      fr: ['Votre demande pour le chalet de Sciez',
        'Bonjour {prénom},\n\nMerci pour votre demande. Malheureusement, le chalet est déjà réservé du {date_arrivée} au {date_départ}.\n\nSi vos dates sont souples, le calendrier du site est à jour et vous montre les périodes encore libres : {site}\n\nNous serions heureux de vous accueillir à une autre occasion.\n\nBien cordialement,\n{signature}'],
      en: ['Your request for the chalet in Sciez',
        'Hello {prénom},\n\nThank you for your request. Unfortunately, the chalet is already booked from {date_arrivée} to {date_départ}.\n\nIf your dates are flexible, the calendar on our website is up to date and shows the periods still available: {site}\n\nWe would be delighted to welcome you another time.\n\nKind regards,\n{signature}'] },
    relance: {
      fr: ['Votre option sur le chalet de Sciez prend fin le {date_limite_retour}',
        'Bonjour {prénom},\n\nNous vous avons envoyé le contrat pour votre séjour du {date_arrivée} au {date_départ}. Sauf erreur de notre part, nous n’avons pas encore reçu le contrat signé ni les arrhes.\n\nNous gardons les dates pour vous jusqu’au {date_limite_retour}. Passé ce jour, elles seront de nouveau proposées à la location.\n\nSi vous avez besoin d’un peu plus de temps, ou si vos projets ont changé, dites-le-nous simplement.\n\nBien cordialement,\n{signature}'],
      en: ['Your hold on the chalet in Sciez ends on {date_limite_retour}',
        'Hello {prénom},\n\nWe sent you the rental agreement for your stay from {date_arrivée} to {date_départ}. Unless we are mistaken, we have not yet received the signed agreement or the deposit.\n\nWe are holding the dates for you until {date_limite_retour}. After that day, they will be open for booking again.\n\nIf you need a little more time, or if your plans have changed, just let us know.\n\nKind regards,\n{signature}'] },
    confirmation: {
      fr: ['Votre réservation au chalet de Sciez est confirmée',
        'Bonjour {prénom},\n\nNous avons bien reçu votre contrat signé et vos arrhes de {arrhes}. Votre séjour du {date_arrivée} au {date_départ} est confirmé.\n\nLa suite est simple :\n\n- le solde de {solde} est à régler par virement au plus tard le {date_solde} ;\n- une semaine avant votre arrivée, nous vous enverrons toutes les informations pratiques.\n\nD’ici là, n’hésitez pas à nous écrire si vous avez une question.\n\nÀ bientôt au bord du Léman,\n{signature}'],
      en: ['Your booking at the chalet in Sciez is confirmed',
        'Hello {prénom},\n\nWe have received your signed agreement and your deposit of {arrhes}. Your stay from {date_arrivée} to {date_départ} is confirmed.\n\nWhat happens next:\n\n- the balance of {solde} is due by bank transfer by {date_solde};\n- one week before your arrival, we will send you all the practical details.\n\nIn the meantime, feel free to write to us with any question.\n\nSee you soon by Lake Geneva,\n{signature}'] },
    solde: {
      fr: ['Solde de votre séjour au chalet de Sciez',
        'Bonjour {prénom},\n\nVotre séjour au chalet approche. Comme prévu au contrat, le solde de {solde} est à régler au plus tard le {date_solde}, par virement sur le compte {IBAN}.\n\nSi le virement est déjà parti, ne tenez pas compte de ce message. Nous vous confirmerons sa réception.\n\nBien cordialement,\n{signature}'],
      en: ['Balance for your stay at the chalet in Sciez',
        'Hello {prénom},\n\nYour stay at the chalet is getting closer. As set out in the agreement, the balance of {solde} is due by {date_solde}, by bank transfer to {IBAN}.\n\nIf you have already sent the transfer, please disregard this message. We will confirm once we have received it.\n\nKind regards,\n{signature}'] },
    arrivee: {
      fr: ['Votre arrivée au chalet de Sciez le {date_arrivée}',
        'Bonjour {prénom},\n\nNous vous attendons au chalet le {date_arrivée}. Voici ce qu’il faut savoir.\n\n- Adresse : {adresse}.\n- Arrivée : à partir de {heure_arrivée}. Merci de nous indiquer votre heure d’arrivée approximative.\n- Départ : le {date_départ}, avant {heure_départ}.\n- Caution : {caution}, par chèque ou en espèces à votre arrivée. Elle vous est rendue dans les 7 jours qui suivent votre départ.\n\nVous trouverez en pièce jointe notre livret d’accueil, avec toutes les informations pratiques sur le chalet : accès, clés, stationnement, wifi.\n\nLe jour même, vous pouvez nous joindre au {téléphone}.\n\nBonne route et à très bientôt,\n{signature}'],
      en: ['Your arrival at the chalet in Sciez on {date_arrivée}',
        'Hello {prénom},\n\nWe look forward to welcoming you at the chalet on {date_arrivée}. Here is what you need to know.\n\n- Address: {adresse}, France.\n- Check-in: from {heure_arrivée}. Please let us know your approximate arrival time.\n- Check-out: on {date_départ}, before {heure_départ}.\n- Security deposit: {caution}, by cheque or in cash on arrival. It is returned within 7 days after your departure.\n\nPlease find our welcome booklet attached, with all the practical details about the chalet: access, keys, parking, wifi.\n\nOn the day, you can reach us on {téléphone}.\n\nSafe travels and see you very soon,\n{signature}'] },
    merci: {
      fr: ['Merci pour votre séjour au chalet de Sciez',
        'Bonjour {prénom},\n\nMerci d’avoir choisi notre chalet et d’en avoir pris soin. Nous espérons que vous avez passé un beau séjour au bord du Léman.\n\nVotre caution de {caution} vous a été restituée ce jour.\n\nSi vous avez un moment, votre avis nous aiderait beaucoup : quelques lignes en réponse à ce message suffisent. Avec votre accord, nous pourrons les publier sur notre site, avec votre prénom seulement.\n\nAu plaisir de vous accueillir à nouveau,\n{signature}'],
      en: ['Thank you for your stay at the chalet in Sciez',
        'Hello {prénom},\n\nThank you for choosing our chalet and for taking good care of it. We hope you had a lovely stay by Lake Geneva.\n\nYour security deposit of {caution} was returned today.\n\nIf you have a moment, your feedback would help us a great deal: a few lines in reply to this message are enough. With your permission, we may publish them on our website, with your first name only.\n\nWe would be delighted to welcome you again,\n{signature}'] }
  };

  const clean = (s) => s.replace(/[  ]/g, ' ');
  const D = (iso) => { const [y, m, j] = iso.split('-').map(Number); return new Date(y, m - 1, j, 12); };
  const jour = (x, lang) => (x ? clean(new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(x)).replace(',', '') : '');
  const argent = (n, lang) => (lang === 'en' ? '€' + new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(n) : clean(new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)) + ' €');
  // « DUPONT Camille » donne « Camille » : le prénom est ce qui n'est pas écrit tout en capitales. À défaut, le nom entier.
  const prenom = (nom) => { const t = String(nom || '').trim().split(/\s+/).filter(Boolean), p = t.filter((w) => w !== w.toUpperCase()); return (p.length && p.length < t.length ? p : t).join(' '); };
  // « 15 h » se dit « 3 pm » en anglais.
  const heure = (h, lang) => { if (lang !== 'en') return h; const m = /^(\d{1,2})\s*h\s*(\d{2})?$/.exec(String(h).trim()); if (!m) return h; const n = Number(m[1]); return (n % 12 || 12) + (m[2] && m[2] !== '00' ? ':' + m[2] : '') + (n < 12 ? ' am' : ' pm'); };

  // Valeurs d'un contrat, prêtes à être glissées dans un modèle.
  function vars(c, S, lang, optionFin) {
    const k = root.Contrat.compute(c), e = root.Contrat.echeances(c, S), en = lang === 'en', b = S.bailleur || {};
    const manque = (v, quoi) => v || (en ? '[' + quoi + ' : to be filled in]' : '[' + quoi + ' : à compléter]');
    return {
      'prénom': (c.loc && String(c.loc.prenom || '').trim()) || prenom(c.loc && c.loc.nom), 'date_arrivée': c.arrivee ? jour(D(c.arrivee), lang) : '', 'date_départ': c.depart ? jour(D(c.depart), lang) : '',
      nuits: k.nuits + (en ? ' night' : ' nuit') + (k.nuits > 1 ? 's' : ''), personnes: k.pers + (en ? (k.pers > 1 ? ' guests' : ' guest') : (k.pers > 1 ? ' personnes' : ' personne')),
      total: argent(k.total, lang), arrhes: argent(k.arrhes, lang), solde: argent(k.solde, lang), caution: argent(root.Contrat.num(c.depot), lang),
      date_limite_retour: optionFin ? jour(D(optionFin), lang) : jour(e.limRetour, lang), date_solde: jour(e.limSolde, lang),
      IBAN: manque(String(S.iban || '').trim(), 'IBAN'), 'téléphone': manque(String(b.tel || '').trim(), en ? 'phone' : 'téléphone'),
      adresse: [b.adresse1, String(b.adresse2 || '').replace(/,\s*France\s*$/i, '')].filter(Boolean).join(', ') || manque('', en ? 'address' : 'adresse'),
      'heure_arrivée': heure(S.heureArrivee, lang), 'heure_départ': heure(S.heureDepart, lang),
      site: 'https://' + String(S.site || '').replace(/^https?:\/\//, ''), signature: SIGN[en ? 'en' : 'fr']
    };
  }
  const fill = (t, v) => String(t).replace(/\{([^{}]+)\}/g, (m, k) => (k in v ? v[k] : m));
  // Modèle en vigueur : celui des Réglages s'il a été modifié, sinon celui d'origine.
  function modele(S, type, lang) {
    lang = lang === 'en' ? 'en' : 'fr';
    const d = DEF[type][lang], p = (S.messages || {})[type + '.' + lang];
    return { objet: p && p.objet ? p.objet : d[0], texte: p && p.texte ? p.texte : d[1], modifie: !!p };
  }
  function preparer(c, S, type, optionFin) {
    const lang = c.langue === 'en' ? 'en' : 'fr', m = modele(S, type, lang), v = vars(c, S, lang, optionFin);
    return { objet: fill(m.objet, v), texte: fill(m.texte, v), joindre: JOINDRE[type] || '' };
  }
  root.Messages = { TYPES, modele, preparer, prenom, fill, vars };
})(typeof window !== 'undefined' ? window : globalThis);
