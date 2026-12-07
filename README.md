# Le Chalet Sciez — application de contrats

Application web installable sur iPhone (écran d'accueil) pour créer les contrats de location saisonnière des réservations directes.

- Statique, sans serveur : `index.html`, `app.js`, `contrat-pdf.js` (calculs et mise en page du PDF avec pdfmake).
- Les contrats, les coordonnées des locataires, celles du bailleur et la signature restent sur l'appareil (stockage local du navigateur). Rien n'est envoyé sur Internet et rien de personnel ne figure dans ce dépôt.
- Signature du bailleur : tracée au doigt dans les Réglages, ou tirée d'une photo dont l'app ne garde que le trait sur fond transparent (`signature.js`, traitement sur l'appareil).
- Les coordonnées du bailleur et la signature se chargent dans l'app depuis un fichier de réglages (Réglages → Importer), qui ne doit jamais être ajouté au dépôt.
- Fonctionne hors ligne après une première ouverture (`sw.js`).

Installation sur iPhone : ouvrir l'adresse du site dans Safari, bouton Partager, « Sur l'écran d'accueil ».

## Réservations directes : option, solde et messages (version 1.8)

- **Option.** Un contrat créé dans l'app garde les dates en option jusqu'à la date limite de retour du contrat (7 jours par défaut). Le hub reçoit cette date avec les dates du séjour, sans nom : passé ce jour, il ne bloque plus les dates. L'option devient une réservation ferme dès qu'un point de réception est coché dans le suivi (contrat signé, arrhes, ou un point suivant). Elle se prolonge depuis la fiche du contrat. Les contrats créés avant la version 1.8 restent fermes.
- **Solde.** Pour les nouveaux contrats, le solde est dû 21 jours avant l'arrivée (réglage « Solde dû »). Le nombre de jours est figé dans le contrat à sa création. Si cette date est déjà passée quand le contrat est établi, le solde reste dû le jour de l'arrivée.
- **Messages.** `messages.js` contient sept modèles en français et en anglais (envoi du contrat, dates non disponibles, relance, confirmation, rappel du solde, informations d'arrivée, après le séjour). L'app remplit le modèle avec les valeurs du contrat et l'ouvre dans la messagerie de l'appareil, avec le PDF joint pour l'envoi du contrat. Elle n'envoie rien elle-même. Les modèles et l'IBAN se règlent dans Réglages et restent sur l'appareil.

### Envoi du contrat avec Gmail (version 1.14)

- Gmail sur iPhone efface les retours à la ligne d'un texte reçu par la feuille de partage ; Mail les garde. Le message d'envoi propose donc un second bouton, « Envoyer avec Gmail (texte à coller) » : seul le PDF est partagé, le texte du message est copié, à coller dans Gmail où il garde sa mise en forme. L'adresse du destinataire reste à saisir dans Gmail.

### Phrase secrète tapée au clavier (version 1.13)

- **Le défaut.** Jusqu'à la version 1.12, la clé de réception des demandes (et les contrats chiffrés) pouvait être créée pendant la saisie de la phrase secrète, dès le huitième caractère : elle était alors chiffrée avec le début de la phrase, et plus aucun appareil ne pouvait l'ouvrir avec la phrase complète. Les demandes arrivaient chiffrées mais illisibles.
- **La correction.** La phrase n'est utilisée qu'une fois le champ quitté. Si la clé du hub s'ouvre avec un début de la phrase actuelle, l'app la republie d'elle-même, chiffrée avec la phrase entière : les demandes déjà reçues redeviennent lisibles sur tous les appareils. Un contrat du hub chiffré de la même façon est renvoyé par l'appareil qui en a la copie.

### Prénom et nom séparés, demande sans coordonnées (version 1.12)

- **Deux champs.** Le locataire a un champ Prénom et un champ Nom, comme le formulaire du site. Une demande du site remplit chacun d'eux. Un contrat plus ancien, qui n'a que le champ nom, reste lisible tel quel ; une demande ou un e-mail d'avant les deux champs est réparti quand il contient exactement deux mots.
- **Demande arrivée sans coordonnées.** Le site ne dépose le nom et les coordonnées que s'il trouve dans le hub la clé publiée par un téléphone qui a une phrase secrète. Sinon la demande n'a que ses dates. L'app le dit dans la liste et dans le contrat, et propose d'y coller l'e-mail de demande : prénom, nom, e-mail, téléphone, adresse et message se remplissent, la demande reste liée au contrat.
- **E-mail collé.** Les lignes « Prénom », « Adresse » et « Code postal et ville » de l'e-mail sont reprises elles aussi.

### Demandes du site reçues dans l'app (version 1.9)

- **Arrivée.** Une demande faite sur le site est déposée dans le hub par la fonction d'envoi du site, en plus de l'e-mail. Elle apparaît en tête de l'onglet Contrats, sous « Demandes reçues ». La toucher ouvre un contrat déjà rempli (dates, personnes, animaux, nom, e-mail, téléphone, adresse), avec la disponibilité vérifiée. Rien n'est enregistré tant que le contrat n'est pas créé.
- **Chiffrement.** Les dates et le nombre de personnes voyagent en clair. Le nom, les coordonnées et le message sont chiffrés par le site avec une clé publique que l'app publie dans le hub (`data.demandes.cle.pub`, ECDH P-256, puis HKDF-SHA-256 et AES-256-GCM). La clé privée correspondante est rangée dans le hub, chiffrée avec la phrase secrète des Réglages : tout appareil qui connaît la phrase lit les demandes, le hub ne le peut pas. La clé est créée par le premier appareil qui a une phrase secrète ; tant qu'elle n'existe pas, le site ne dépose que les dates. Une clé existante n'est jamais remplacée toute seule : si la phrase a changé partout, les Réglages proposent d'en créer une nouvelle.
- **Trois issues.** Créer le contrat (les dates passent en option), répondre « Dates non disponibles » (message prêt, sans contrat ni blocage de dates), ou écarter la demande. Dans les trois cas la demande est marquée traitée dans le hub (`{del: true}`) et disparaît de tous les appareils. C'est tout ce que l'app peut écrire sur une demande.
- **Rappel.** Une demande laissée sans suite plus de 24 heures déclenche le rappel par e-mail du hub.
- **Secours.** La zone « Demande reçue » (e-mail collé) reste disponible dans un nouveau contrat.

### Demande collée et vérification des dates

- **Demande collée.** Dans un nouveau contrat, la zone « Demande reçue » accepte l'e-mail envoyé par le formulaire du site : les dates, le nombre de personnes (adultes + enfants), les animaux, le nom, l'e-mail et le téléphone sont repris. Rien n'est envoyé ailleurs : le texte est lu sur l'appareil.
- **Disponibilité.** Dès que les deux dates sont saisies, l'app les compare à tous les calendriers du hub et l'annonce sous les dates : chalet libre (vert), dates déjà prises avec le canal concerné (rouge, et confirmation demandée avant de créer le contrat), ou vérification impossible si le hub ne répond pas.
