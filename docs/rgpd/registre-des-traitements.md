# Registre des activités de traitement

Document interne exigé par l'article 30 du RGPD. Il doit être tenu à jour et présenté à la CNIL sur demande.
- **Responsable du traitement :** Ronen Shay, entrepreneur individuel (EI), SIREN 134 553 155,
  8 rue de Douaumont, 78700 Conflans-Sainte-Honorine
- **Contact RGPD :** ronenshay78@gmail.com (boîte Gmail : Google, aux États-Unis, reçoit les demandes d'exercice des
  droits ; Data Privacy Framework)
- **Dernière mise à jour :** 28 décembre 2026

## 1. Gestion des comptes membres

| Rubrique             | Contenu                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Finalité             | Création et gestion des comptes, authentification, réinitialisation du mot de passe                                                                                                                                                  |
| Base légale          | Exécution du contrat (CGU), art. 6.1.b                                                                                                                                                                                               |
| Personnes concernées | Membres majeurs (18 ans et plus)                                                                                                                                                                                                     |
| Données              | E-mail, empreinte du mot de passe (bcrypt), prénom, nom, déclaration de majorité, version et date d'acceptation des CGU, date de dernière visite connectée (une fois par jour au plus), langue d'affichage (aussi celle des e-mails) |
| Destinataires        | Équipe de l'éditeur ; sous-traitants : Supabase (base, authentification et fichiers, région Europe), Render (hébergement du site, région Francfort), Google (envoi des e-mails)                                                      |
| Transferts hors UE   | Google LLC (États-Unis), Data Privacy Framework                                                                                                                                                                                      |
| Durée                | Durée du compte ; suppression automatique (compte et fichiers) après 2 ans sans visite connectée, avec avertissement par e-mail un mois avant ; comptes jamais confirmés : 30 jours après l'inscription                              |
| Cookies              | Session (httpOnly) ; langue choisie et fuseau horaire (1 an) : tous strictement nécessaires, sans consentement (art. 82 loi Informatique et Libertés)                                                                                |
| Sécurité             | HTTPS, cookies de session httpOnly, empreinte bcrypt, refus des mots de passe fuités, limitation des tentatives, RLS                                                                                                                 |

## 2. Profils

| Rubrique      | Contenu                                                                                                                                                                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Présenter les membres (sur leurs annonces, leurs réponses, leurs groupes et dans la messagerie)                                                                                                                                                                         |
| Base légale   | Exécution du contrat, art. 6.1.b                                                                                                                                                                                                                                        |
| Données       | Instruments, recherche, groupe, bio, ville (commune française ou ville GeoNames, centre géographique uniquement), rayon de recherche, photos (réencodées, métadonnées retirées), vocaux et vidéos, styles, niveau par instrument, objectifs, répertoire, disponibilités |
| Destinataires | Autres membres connectés (prénom, commune, instruments, recherche, groupe, bio, profil musical, médias)                                                                                                                                                                 |
| Profilage     | Le profil sert au classement des annonces et des réponses (voir 2 bis). Aucun effet juridique ni significatif au sens de l'art. 22                                                                                                                                      |
| Durée         | Durée du compte                                                                                                                                                                                                                                                         |

## 2 bis. Groupes et annonces

| Rubrique          | Contenu                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité          | Pages de groupe (membres, médias, postes recherchés), publication d'annonces, réponses aux annonces et suggestion des annonces pertinentes                                                                                                                                                                                                                                                                                                               |
| Base légale       | Exécution du contrat, art. 6.1.b                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Données           | Groupe : nom, présentation, styles, commune, membres (prénom des inscrits, nom saisi pour les membres sans compte), rôle, médias. Annonce : catégorie (musiciens et groupes, matériel, cours, concerts et prestations, salles et studios, autre), sens (propose / recherche), titre, texte, instruments, styles, prix, état du matériel, photos (réencodées, métadonnées retirées), commune, dates. Réponse : message, statut, personne qui l'a acceptée |
| Destinataires     | Autres membres connectés (groupes, membres actifs, annonces ouvertes) ; auteur et administrateurs du groupe pour les réponses reçues                                                                                                                                                                                                                                                                                                                     |
| Profilage         | Classement automatique des annonces (catégorie, instruments et niveau, distance, styles) et des réponses reçues (instrument recherché, niveau, styles, distance). Aucun effet juridique ni significatif au sens de l'art. 22                                                                                                                                                                                                                             |
| Durée             | Annonces : en ligne 60 jours, conservées jusqu'à leur suppression ou celle du compte. Titre d'une annonce supprimée : gardé avec les réponses acceptées, au plus tard jusqu'à la suppression du compte de son auteur, du répondant ou de la personne qui a accepté ; non gardé si la modération retire l'annonce. Groupe : supprimé avec son dernier membre inscrit. Nom d'un membre sans compte : jusqu'à son retrait par un administrateur             |
| Point d'attention | Le nom d'un membre sans compte est saisi par un tiers : à mentionner dans la politique de confidentialité (droit d'opposition auprès de l'éditeur)                                                                                                                                                                                                                                                                                                       |

Lieu de recherche des annonces : une ville choisie, ou celle la plus proche de la position du membre (géolocalisation à
sa demande et avec l'autorisation du navigateur, position arrondie à environ 1 km, utilisée puis non conservée). La
ville de recherche figure dans l'adresse de la page, donc dans les journaux techniques (voir 5).

## 3. Messagerie

| Rubrique      | Contenu                                                                     |
| ------------- | --------------------------------------------------------------------------- |
| Finalité      | Échanges entre membres dont la réponse à une annonce a été acceptée         |
| Base légale   | Exécution du contrat, art. 6.1.b                                            |
| Données       | Contenu des messages, dates d'envoi et de lecture                           |
| Destinataires | Destinataire du message ; équipe de modération pour un message signalé      |
| Durée         | Durée du compte de l'expéditeur et du destinataire (suppression en cascade) |

## 3 bis. Notifications par e-mail

| Rubrique           | Contenu                                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité           | Prévenir un membre d'un message non lu, d'une réponse à ses annonces (reçue ou acceptée) ou d'une invitation dans un groupe                                            |
| Base légale        | Exécution du contrat, art. 6.1.b (notifications liées au service, activées par défaut, désactivables à tout moment)                                                    |
| Données            | Adresse e-mail, prénom, prénom de l'autre membre, titre de l'annonce ou nom du groupe, choix de notification, jeton de désabonnement, file d'attente des notifications |
| Destinataires      | Le membre concerné ; sous-traitant d'envoi : Google (Gmail)                                                                                                            |
| Transferts hors UE | Google LLC (États-Unis), Data Privacy Framework                                                                                                                        |
| Durée              | File d'attente : 30 jours après envoi ou annulation. Choix : durée du compte                                                                                           |
| Droits             | Désabonnement en un clic dans chaque e-mail (en-tête List-Unsubscribe), réglages dans « Mon profil »                                                                   |

## 4. Modération et sécurité

| Rubrique      | Contenu                                                                                                                                                                                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finalité      | Blocages, signalements (profils, messages, annonces), traitement par l'équipe de modération (classement, suppression du contenu, avertissement, suspension), prévention des abus et de la fraude                                                                                                      |
| Base légale   | Intérêt légitime (protection des membres et du service), art. 6.1.f                                                                                                                                                                                                                                   |
| Données       | Blocages ; signalements (motif, précisions, copie du message ou titre de l'annonce signalés, auteur, décision, note et nom du modérateur) ; durée et motif d'une suspension ; e-mail de la personne signalée (visible des modérateurs pour l'avertir) ; adresses IP pour la limitation des tentatives |
| Destinataires | Équipe de modération (adresses listées dans la configuration du serveur, alertée par e-mail à chaque signalement) ; autorités sur réquisition                                                                                                                                                         |
| Durée         | Blocages : durée du compte. Signalements : supprimés automatiquement 1 an après traitement. Suspension : jusqu'à son terme (définitive : durée du compte). Compteurs de tentatives : 1 heure en mémoire                                                                                               |

## 5. Données de connexion

| Rubrique    | Contenu                                                          |
| ----------- | ---------------------------------------------------------------- |
| Finalité    | Respect des obligations de conservation des données de connexion |
| Base légale | Obligation légale, art. 6.1.c                                    |
| Données     | Journaux techniques (IP, date, requête)                          |
| Durée       | 1 an                                                             |
