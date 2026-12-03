# Le Chalet Sciez — application de contrats

Application web installable sur iPhone (écran d'accueil) pour créer les contrats de location saisonnière des réservations directes.

- Statique, sans serveur : `index.html`, `app.js`, `contrat-pdf.js` (calculs et mise en page du PDF avec pdfmake).
- Les contrats, les coordonnées des locataires, celles du bailleur et la signature restent sur l'appareil (stockage local du navigateur). Rien n'est envoyé sur Internet et rien de personnel ne figure dans ce dépôt.
- Les coordonnées du bailleur et la signature se chargent dans l'app depuis un fichier de réglages (Réglages → Importer), qui ne doit jamais être ajouté au dépôt.
- Fonctionne hors ligne après une première ouverture (`sw.js`).

Installation sur iPhone : ouvrir l'adresse du site dans Safari, bouton Partager, « Sur l'écran d'accueil ».

## Réservations directes : option, solde et messages (version 1.8)

- **Option.** Un contrat créé dans l'app garde les dates en option jusqu'à la date limite de retour du contrat (7 jours par défaut). Le hub reçoit cette date avec les dates du séjour, sans nom : passé ce jour, il ne bloque plus les dates. L'option devient une réservation ferme dès qu'un point de réception est coché dans le suivi (contrat signé, arrhes, ou un point suivant). Elle se prolonge depuis la fiche du contrat. Les contrats créés avant la version 1.8 restent fermes.
- **Solde.** Pour les nouveaux contrats, le solde est dû 21 jours avant l'arrivée (réglage « Solde dû »). Le nombre de jours est figé dans le contrat à sa création. Si cette date est déjà passée quand le contrat est établi, le solde reste dû le jour de l'arrivée.
- **Messages.** `messages.js` contient sept modèles en français et en anglais (envoi du contrat, dates non disponibles, relance, confirmation, rappel du solde, informations d'arrivée, après le séjour). L'app remplit le modèle avec les valeurs du contrat et l'ouvre dans la messagerie de l'appareil, avec le PDF joint pour l'envoi du contrat. Elle n'envoie rien elle-même. Les modèles et l'IBAN se règlent dans Réglages et restent sur l'appareil.

### Demande reçue et vérification des dates

- **Demande collée.** Dans un nouveau contrat, la zone « Demande reçue » accepte l'e-mail envoyé par le formulaire du site : les dates, le nombre de personnes (adultes + enfants), les animaux, le nom, l'e-mail et le téléphone sont repris. Rien n'est envoyé ailleurs : le texte est lu sur l'appareil.
- **Disponibilité.** Dès que les deux dates sont saisies, l'app les compare à tous les calendriers du hub et l'annonce sous les dates : chalet libre (vert), dates déjà prises avec le canal concerné (rouge, et confirmation demandée avant de créer le contrat), ou vérification impossible si le hub ne répond pas.
