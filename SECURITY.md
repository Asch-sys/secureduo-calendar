# Securite SecureDuo Calendar

## Modele de protection

Le serveur ne lit pas les titres, descriptions, lieux, notes ni recurrence si elle est activee. Ces champs sont chiffres dans le navigateur avec AES-GCM 256 bits avant envoi.

Chaque evenement utilise un IV unique et une AAD basee sur `eventId + calendarId + version`. Si le ciphertext ou l'AAD change, le dechiffrement echoue.

La cle du calendrier n'est jamais envoyee au serveur en clair :

- le createur genere `calendarKey` cote client ;
- sa propre copie est enveloppee avec sa public key ;
- une invitation enveloppe `calendarKey` avec un secret contenu dans le fragment URL `#secret=...` ;
- le serveur stocke le token d'invitation hashe et la cle enveloppee, pas le secret.

## Metadonnees visibles

Les horaires restent visibles par le serveur dans ce MVP. Cela permet l'affichage, le tri et la synchronisation simple, mais revele des metadonnees. Une version haute securite devrait envisager de chiffrer aussi les dates, avec compromis fonctionnels.

Le serveur voit aussi :

- les membres ;
- les adresses email ;
- les dates de creation/modification ;
- la frequence de synchronisation ;
- les tailles approximatives des blobs.

## Sessions

Les sessions utilisent un cookie `httpOnly`, `secure` en production et `sameSite=lax`. Aucun JWT n'est stocke dans `localStorage`.

Les mutations API demandent un jeton CSRF transmis par header `x-csrf-token`.

## Invitations

Les invitations sont gratuites et sans email transactionnel obligatoire. Limites :

- toute personne ayant le lien complet peut rejoindre avant expiration ;
- le lien est a usage unique ;
- une expiration est obligatoire ;
- une invitation peut etre revoquee ;
- le fragment URL n'est pas envoye au serveur par le navigateur, mais peut etre expose par capture d'ecran, historique de messagerie ou appareil compromis.

## Stockage local

IndexedDB stocke :

- la private key utilisateur seulement chiffree avec une cle derivee du mot de passe ;
- les blobs d'evenements chiffres ;
- la file d'attente hors ligne chiffree.

Le serveur stocke aussi une copie de la private key utilisateur chiffree cote client. Cette copie permet de se reconnecter depuis un autre navigateur ou un autre appareil sans exposer la private key en clair au serveur. Le mot de passe utilisateur reste necessaire dans le navigateur pour la dechiffrer.

Les evenements ne sont pas stockes durablement en clair par l'application. Les donnees dechiffrees vivent en memoire React pendant l'utilisation.

## Limites du MVP

- Si l'appareil est compromis ou deverrouille, les donnees peuvent etre exposees.
- Si l'utilisateur perd son mot de passe, la private key chiffree cote serveur ne peut pas etre dechiffree.
- Les comptes crees avant l'ajout de la copie serveur chiffree peuvent necessiter une reconnexion depuis l'ancien navigateur pour sauvegarder cette copie.
- Le MVP n'est pas audite cryptographiquement.
- Ne pas utiliser pour donnees medicales, juridiques ou hautement sensibles sans audit.
- Le rate limiting en memoire est adapte au MVP serverless, pas a une defense distribuee avancee.
- La resolution de conflit est volontairement simple : version + dernier ecrivain, avec copie de conflit cote client quand un 409 est detecte.

## En-tetes web

`next.config.ts` ajoute CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP` et `CORP`.

Le code n'utilise pas `dangerouslySetInnerHTML`.
