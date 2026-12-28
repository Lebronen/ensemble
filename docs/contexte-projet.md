# Ensemble : contexte du projet

Document de référence : ce qu'est le projet, ce qui existe, comment on travaille et ce qui reste à faire.
À tenir à jour quand une décision importante est prise. Dernière mise à jour : 28 décembre 2026.

> Ce document ne décrit pas le détail de l'algorithme de classement (critères précis, poids) : c'est une
> décision du projet, à respecter aussi dans le README et le reste de la documentation.

---

## 1. Vision

**Ensemble** (nom provisoire) met en relation les musiciens, les groupes et les lieux, à la manière d'un site de
rencontre, mais pour faire de la musique :

- un groupe de rock cherche un batteur ;
- une violoniste veut faire de la musique de chambre et cherche un pianiste ;
- un guitariste cherche un groupe ;
- un bar ou un café cherche un artiste.

À long terme, l'objectif est de **centraliser tout ce qui se fait en musique** : conservatoires, magasins
d'instruments, concerts et événements, liens avec les plateformes d'écoute.

L'interface doit être **moderne et ergonomique**, avec beaucoup d'options toujours à portée de main où que l'on soit,
à l'image de Spotify ou Netflix.

### Cadre

- **Cible :** la France d'abord, avec l'ambition d'un usage mondial (site en 10 langues, villes du monde
  entier).
- **Ordre des supports :** site web d'abord, puis logiciel PC, puis application mobile.
- **Statut :** projet familial pour l'instant, à vocation à devenir une entreprise. Le site est édité par la
  micro-entreprise de Ronen Shay (entrepreneur individuel, créée en décembre 2026) ; une société (SAS) pourra
  le reprendre plus tard, il faudra alors mettre à jour `apps/web/app/lib/legal-info.ts` et le registre.

---

## 2. Principes et décisions

| Sujet                           | Décision                                                                                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mise en relation                | **Tout passe par les annonces.** La recherche de profils façon appli de rencontre (découverte, likes, matchs) a été abandonnée : ce n'était qu'un cas particulier des annonces.                      |
| Contact                         | On répond à une annonce par un court message ; l'auteur accepte ou décline. Une réponse acceptée ouvre une conversation. Pas de message possible sans ce contact.                                    |
| Classement                      | Toutes les annonces sont classées par pertinence pour chacun, quelle que soit leur catégorie, et présentées dans un fil continu. Les réponses reçues sur une annonce sont classées de la même façon. |
| Confidentialité de l'algorithme | Le détail du classement n'est jamais décrit dans la documentation.                                                                                                                                   |
| Vie privée                      | Seul le prénom est affiché publiquement ; le nom est stocké à part, lisible par son seul propriétaire. Seule la position centrale de la ville est enregistrée.                                       |
| Âge                             | Inscription réservée aux 18 ans et plus.                                                                                                                                                             |
| Sécurité                        | Les moyens les plus modernes et les plus sûrs (voir section 4).                                                                                                                                      |
| Langues                         | Site en 10 langues (fr, en, es, de, it, pt, hu, ja, zh, ar), français de référence ; textes légaux traduits, seule la version française fait foi. Documentation et code en français.                 |
| Monde                           | Villes du monde entier (GeoNames) en plus des communes françaises ; prix en euros.                                                                                                                   |

---

## 3. Ce qui existe

### Comptes

- Inscription : prénom, nom, e-mail, mot de passe, ville (en France ou ailleurs), instruments avec un **niveau pour chaque instrument**,
  ce que l'on recherche, appartenance à un groupe, bio, styles, objectifs, répertoire (reprises / compositions),
  disponibilités. Déclaration de majorité et acceptation des conditions obligatoires.
- Confirmation de l'adresse e-mail, connexion, mot de passe oublié, déconnexion.
- « Mon profil » : modification de tout le profil, rayon de recherche par défaut, photos (6), vocaux (3, avec
  enregistrement direct au micro) et vidéos (2, 20 Mo), réglages des notifications, personnes bloquées, export de
  ses données, suppression du compte.
- Page de bienvenue après la confirmation, pour ajouter ses médias, puis l'accueil.

### Annonces

- **Catégories :** musiciens et groupes, matériel, cours, concerts et prestations, salles et studios, autre.
- **Sens :** propose ou recherche (les annonces « musiciens et groupes » sont des recherches).
- **Contenu :** titre, texte, instruments ou ce qui est recherché, styles, ville, prix (obligatoire pour une
  vente, avec une unité pour les cours et les salles), état du matériel, jusqu'à 6 photos.
- Publication en son nom ou au nom d'un groupe que l'on administre ; en ligne 60 jours, puis republiable ;
  modification (sauf le groupe ; les réponses restent, mention « modifiée le », date de fin inchangée),
  fermeture et suppression ; signalement d'une annonce par les autres membres.
- **Fil d'annonces** : défilement continu, photos et texte complets, réponse directement depuis le fil, badge
  « Pour vous » sur les plus pertinentes, filtres (tri, catégorie, instrument, style, rayon).
- **Lieu de recherche** du fil, au choix : la ville du profil, la position actuelle (géolocalisation) ou une autre
  ville ; le rayon en km s'applique dans les trois cas. La position n'est pas enregistrée : elle est remplacée par la
  ville la plus proche (`/api/ville-proche`).
- Page d'une annonce : détail ; pour l'auteur, les réponses classées avec les raisons, acceptation ou refus.
- Page « Mes annonces et réponses ».

### Groupes

- Page publique : présentation, styles, ville, membres, postes à pourvoir, médias, annonces du groupe.
- Création (le créateur devient administrateur), gestion par les administrateurs : informations, médias,
  invitation de contacts inscrits, membres sans compte (simple nom), rôles, suppression.
- Le groupe garde toujours un administrateur ; il disparaît avec son dernier membre inscrit.

### Messagerie

- Conversations ouvertes par une réponse acceptée, avec l'annonce et la réponse d'origine en tête.
- Messages non lus, rafraîchissement automatique.
- Sécurité : mettre fin au contact, bloquer, signaler (avec motif et copie du message signalé).

### Notifications par e-mail

- Message non lu depuis 15 minutes (une fois par conversation tant qu'elle n'est pas lue), réponse reçue à une
  annonce, réponse acceptée.
- Groupes : invitation, nommé administrateur, plus administrateur, retiré du groupe, groupe supprimé (rien pour
  ce que l'on fait soi-même). Le nom du groupe est noté avec l'événement.
- Tout est activé par défaut et réglable dans « Mon profil » ; lien de désabonnement sans connexion dans chaque
  e-mail (et en-tête List-Unsubscribe).

### Pastilles rouges

- Barre latérale : **Messages** (non lus), **Annonces** (réponses reçues et réponses acceptées depuis la dernière
  visite de « Mes annonces et réponses »), **Groupes** (invitations en attente et changements depuis la dernière
  visite de « Groupes »). Pastille aussi sur le bouton « Mes annonces ».
- Les nouveautés sont signalées sur ces pages (« nouvelle(s) », « Nouveau », section « Nouveautés » des groupes).
- Compteurs calculés par la base (`my_badges`, `my_band_events`) ; dates de dernière visite dans
  `private_profiles` (incluses dans l'export RGPD).

### Modération

- Signalement d'un profil, d'un message ou d'une annonce ; chaque signalement envoie un e-mail aux modérateurs
  (adresses de la variable `MODERATEURS`).
- Page « Modération » (`/moderation`, visible des seuls modérateurs) : signalements à traiter ou tous, détail avec
  le contenu signalé et le nombre de signalements visant la personne. Actions : classer (traité ou sans suite,
  avec une note), supprimer le contenu, avertir par e-mail, suspendre 1, 7 ou 30 jours ou définitivement, lever
  la suspension. Chaque action est notée dans le journal du signalement.
- Suspension : profil et annonces masqués, conversations fermées, connexion refusée (page « Compte suspendu ») ;
  tout réapparaît à la fin d'une suspension temporaire.

### RGPD et pages légales

- Mentions légales, CGU, politique de confidentialité ; version des conditions (`TERMS_VERSION`) : les membres
  les acceptent de nouveau quand elle change.
- Export des données (JSON), suppression immédiate du compte et de ses fichiers.
- Maintenance automatique (au plus toutes les 6 heures) : avertissement après 23 mois sans visite connectée,
  suppression du compte 30 jours plus tard, suppression des comptes jamais confirmés après 30 jours et des
  signalements 1 an après leur traitement.
- Limite d'inscriptions (3 par e-mail, 10 par IP et par heure), désactivable pour les tests
  (`SIGNUP_RATE_LIMIT=off`).
- Registre des traitements : `docs/rgpd/registre-des-traitements.md`.

### Accueil

- Page d'accueil avec une phrase d'accroche et une courte description du site. Visiteurs : boutons
  d'inscription et de connexion. Membres : accès direct au fil d'annonces, à la publication, à « Mes annonces
  et réponses », aux messages, aux groupes et au profil.
- **Tutoriel de première connexion** : de petits encadrés présentent chaque fonctionnalité en mettant en avant
  l'élément concerné ; étape suivante, précédente, ou tout passer (bouton ou Échap). Proposé une seule fois
  (`private_profiles.tutorial_done_at`, inclus dans l'export RGPD).

### Langues

- 10 langues : français, anglais, espagnol, allemand, italien, portugais, hongrois, japonais, chinois, arabe
  (affichage de droite à gauche). Langue du navigateur par défaut, puis celle choisie (barre latérale, Ctrl+K,
  « Mon profil »), gardée dans un cookie et dans le compte (`private_profiles.locale`, incluse dans l'export
  RGPD) ; les e-mails partent dans la langue du destinataire. Heures dans le fuseau horaire du navigateur.
- Textes dans `apps/web/app/i18n/` (une partie du site par fichier, clés vérifiées à la compilation) ; textes
  légaux dans `apps/web/app/legal/` (voir le README). Traductions à faire relire par des locuteurs natifs.

### Navigation

- Barre latérale et **palette de commandes (Ctrl+K)** alimentées par une même liste (`app/lib/navigation.ts`).
- Pages « Concerts et événements » et « Conservatoires et magasins » : présentes mais encore vides.

---

## 4. Architecture technique

| Domaine                 | Choix                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Langage                 | TypeScript partout                                                                                                               |
| Site                    | React Router v7 (rendu serveur), Vite, Tailwind CSS v4, lucide-react, cmdk                                                       |
| Règles partagées        | `packages/shared` : validation Zod, listes (instruments, styles, niveaux, catégories…), classement, notifications ; tests Vitest |
| Base, comptes, fichiers | Supabase : PostgreSQL avec PostGIS, authentification, stockage ; règles d'accès RLS et fonctions sécurisées                      |
| Monorepo                | pnpm (`apps/web`, `packages/shared`), Biome pour le lint et le format                                                            |
| Plus tard               | Tauri pour le logiciel PC ; mobile à choisir                                                                                     |

### Sécurité

- Sessions uniquement côté serveur, cookies httpOnly, SameSite=Lax, Secure en production ; session revérifiée
  auprès de Supabase à chaque requête.
- Contrôle de l'origine des formulaires (CSRF), limitation des tentatives, validation serveur.
- Mots de passe : 10 caractères avec majuscule, chiffre et caractère spécial ; refus des mots de passe fuités
  (Have I Been Pwned, k-anonymity).
- Accès aux données vérifié par la base elle-même (RLS) ; les fonctions sensibles sont réservées au serveur.
- Photos réencodées (métadonnées et position GPS retirées), formats vérifiés par signature, fichiers servis par
  le site uniquement aux membres connectés.

### Points notables

- **Villes :** deux listes intégrées au projet, les communes françaises (`apps/web/app/data/communes.tsv`,
  `scripts/generer-communes.mjs`, données officielles) et les villes du reste du monde
  (`apps/web/app/data/villes.tsv`, `scripts/generer-villes.mjs`, GeoNames) ; aucun appel à une API extérieure.
  Mise à jour une fois par an (voir le README).
- **Traductions :** maison, sans bibliothèque (`packages/shared/src/i18n.ts`, `apps/web/app/lib/i18n.tsx`) ;
  le catalogue de la langue est envoyé par le loader racine.
- **E-mails :** Gmail (SMTP) pour l'instant, pour l'authentification (via Supabase) et les notifications (via le
  serveur du site, nodemailer).
- **Notifications :** la base met les événements en file d'attente ; le serveur les envoie. En ligne, une tâche
  planifiée appelle `/api/cron/notifications` toutes les 5 minutes.
- **Migrations :** dans `supabase/migrations`, écrites pour que l'ancien code continue de fonctionner pendant le
  déploiement, et testées dans une transaction annulée avant d'être appliquées.

---

## 5. Environnements

|               | Où                                          | Notes                                                                                                                               |
| ------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Développement | PC, `Documents\reseau-musiciens`            | Supabase local dans Docker (`pnpm db:start`), site sur http://localhost:5173. `Documents\ensemble` est une ancienne copie.          |
| Test en ligne | https://ensemble-capj.onrender.com          | Render (offre gratuite, Francfort) + Supabase en ligne (Europe) + cron-job.org toutes les 5 minutes. Guide : `docs/deploiement.md`. |
| Dépôt         | GitHub `Lebronen/ensemble` (privé souhaité) | Branches `main` et `dev`.                                                                                                           |

---

## 6. Façon de travailler

- **Branches :** toute modification se fait sur `dev`, puis passe par une merge request `dev → main`.
- **Revue automatique :** à chaque push sur `dev`, une boucle GitHub Actions fait travailler deux agents Claude
  (auteur et relecteur, consignes dans `.github/agents`) jusqu'à approbation complète (5 tours maximum), puis
  fusionne dans `main`. Elle tourne avec l'abonnement Claude (jeton `CLAUDE_CODE_OAUTH_TOKEN`). Le build fait
  partie des vérifications.
- **Tickets :** les nouvelles fonctionnalités se demandent par des tickets GitHub (modèle « Fonctionnalité »).
  L'étiquette `à-faire` déclenche l'agent développeur (consignes dans `.github/agents/developpeur.md`) : un
  commit par ticket sur `dev` (« Closes #N »), puis la revue automatique et la fusion dans `main` ; il reste à
  faire `git pull`. S'il lui manque une précision, l'agent pose sa question sur le ticket (étiquette
  `question`) : on répond en commentaire et on remet `à-faire`. Étiquettes suivantes : `en-cours`, `en-revue`.
  Seuls les tickets et commentaires du propriétaire et des collaborateurs sont pris en compte (dépôt public).
  Les deux workflows partagent une même file d'attente : chaque exécution, même déclenchée par un simple push
  sur `dev`, traite d'abord les tickets `à-faire` puis lance la revue, pour qu'aucun ticket ne soit oublié.
- **Données à retirer du dépôt :** on réécrit l'historique (fixups) pour qu'elles disparaissent aussi des anciens
  commits, puis on pousse avec `--force-with-lease`.
- **Commits :** un commit par changement de sens, message en français, compilable et testé seul.
- **Mise à jour du site en ligne :** appliquer d'abord les nouvelles migrations (`supabase db push`), puis pousser
  le code ; Render redéploie automatiquement.

---

## 7. Reste à faire

### Avant d'ouvrir au public

- [x] Créer la structure éditrice et remplir `apps/web/app/lib/legal-info.ts` et le registre des traitements.
- [ ] Remplacer Gmail par un service d'envoi européen (ex. Brevo) depuis un nom de domaine, avec un accord de
  traitement des données.
- [ ] Accepter les accords de traitement (DPA) de Supabase et de l'hébergeur.
- [x] Supprimer automatiquement les comptes inactifs depuis 2 ans (avec un e-mail un mois avant) et les
  signalements 1 an après leur traitement, comme promis dans la politique de confidentialité.
- [x] Interface de modération pour traiter les signalements, et alerte de l'équipe à chaque signalement.
- [ ] Renseigner `MODERATEURS` sur Render.
- [ ] Faire relire les textes légaux (juriste ou modèles de la CNIL).
- [ ] Faire relire les traductions par des locuteurs natifs (Ronen peut relire le hongrois), en priorité les
  textes légaux.
- [x] Rétablir la limite d'inscriptions par heure, retirée pendant les tests (désactivable par réglage).
- [ ] Acheter un nom de domaine.

### Qualité

- [ ] Tests de navigateur des parcours clés (inscription, connexion, publier une annonce, répondre, accepter,
  écrire, bloquer). Le seul test existant (`apps/web/e2e/accueil.spec.ts`) vise encore l'ancienne page
  « Trouver des musiciens » et doit être réécrit.
- [x] Pouvoir modifier une annonce.

---

## 8. Idées pour la suite

### Idées exprimées pour le projet

- **Concerts et événements :** recherche de concerts et d'événements musicaux (page déjà prévue, vide).
- **Conservatoires et magasins :** les centraliser dans un annuaire (page déjà prévue, vide).
- **Lieux :** un bar, un café ou une salle cherche un artiste (aujourd'hui possible via les annonces « concerts et
  prestations ») ; à terme, des profils de lieux.
- **Spotify :** lier son compte pour montrer ce que l'on écoute ou ce que l'on joue.
- **Logiciel PC** (Tauri), puis **application mobile**, avec des notifications sur le téléphone.
- **Ergonomie :** beaucoup d'options toujours à portée de main, à la manière de Spotify ou Netflix.

### Pistes proposées, à valider

- Profils de lieux et d'écoles (conservatoires, magasins, salles), qui publient leurs propres annonces.
- Agenda des événements alimenté par les groupes et les lieux du site.
- Recherche en texte libre dans les annonces.
- Alertes : être prévenu quand une nouvelle annonce très pertinente est publiée.
- Avis ou recommandations entre musiciens après avoir joué ensemble.
- Modèle économique (annonces mises en avant, offre pour les écoles et les lieux) : à réfléchir une fois les
  premiers utilisateurs arrivés.

---

## 9. Historique des grandes étapes

| Date            | Étape                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| Nov. 2026       | Création du projet, comptes et sécurité                                                                     |
| 10–12 déc. 2026 | Découverte de profils (likes, matchs), messagerie, sécurité, RGPD, médias                                   |
| 14 déc. 2026    | Profil musical (styles, niveau par instrument, objectifs, répertoire, disponibilités)                       |
| 15 déc. 2026    | Groupes, annonces en catégories, notifications par e-mail, préparation de l'hébergement                     |
| 15 déc. 2026    | Abandon de la découverte de profils : tout passe par les annonces, en fil classé                            |
| 16 déc. 2026    | Site de test en ligne sur Render ; branche `dev` et boucle de revue automatique                             |
| 17 déc. 2026    | Liste des communes intégrée au projet ; limite d'inscriptions levée pour les tests                          |
| 18 déc. 2026    | Vraie page d'accueil et tutoriel de première connexion                                                      |
| 18 déc. 2026    | Modération, conservation automatique des données, modification des annonces, limite d'inscriptions rétablie |
| 22 déc. 2026    | E-mails des changements dans les groupes, pastilles rouges ; build de production réparé                     |
| 27 déc. 2026    | Informations légales complétées : site édité par la micro-entreprise de Ronen Shay                          |
| 27 déc. 2026    | Site en 10 langues, textes légaux traduits, villes du monde entier                                          |
| 28 déc. 2026    | Tickets GitHub implémentés par un agent développeur ; build ajouté à la revue                               |
| 28 déc. 2026    | Annonces : recherche autour de sa ville, de sa position ou d'une autre ville, avec un rayon en km           |
