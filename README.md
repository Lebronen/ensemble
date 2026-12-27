# Ensemble

Site de mise en relation entre musiciens, groupes et lieux. Le nom du projet est provisoire.

## Prérequis

- [Node.js LTS](https://nodejs.org) (22.12 ou plus)
- [Git](https://git-scm.com)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), pour la base de données locale

## Installation

```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1
pnpm dev
```

Le site s'ouvre sur http://localhost:5173.

## Base de données locale

1. Lancez Docker Desktop, puis `pnpm db:start`.
2. Copiez « API URL » et « Publishable key » (ou « anon key ») dans `apps/web/.env`.
3. Relancez `pnpm dev`.

Le site a besoin de la base pour fonctionner : sans elle, chaque page affiche une erreur.

Les e-mails (confirmation d'inscription, mot de passe oublié) sont réellement envoyés via Gmail. Avant `pnpm db:start` :

1. Activez la validation en deux étapes sur votre compte Google.
2. Créez un mot de passe d'application sur https://myaccount.google.com/apppasswords.
3. Renseignez `SMTP_USER` (votre adresse Gmail) et `SMTP_PASS` (le mot de passe d'application) dans le fichier `.env` à la racine du projet.

Après toute modification de ce fichier ou de `supabase/config.toml`, relancez la base : `pnpm db:stop` puis `pnpm db:start`.

Les migrations sont dans `supabase/migrations`, et `pnpm db:reset` les rejoue depuis une base vide.

## Mise en ligne

Pour faire tester le site sans nom de domaine (Render et Supabase gratuits) : voir [docs/deploiement.md](docs/deploiement.md).

## Comptes et sécurité

- **Mots de passe :** 10 caractères minimum avec au moins une majuscule, un chiffre et un caractère spécial, et refus des mots de passe présents dans des fuites connues (Have I Been Pwned, méthode k-anonymity).
- **Sessions :** gérées uniquement côté serveur, dans des cookies httpOnly, SameSite=Lax et Secure en production. La session est revérifiée auprès de Supabase à chaque requête.
- **Formulaires :** validation serveur avec Zod, contrôle de l'origine des requêtes (CSRF) et limitation des tentatives, en plus des limites de Supabase.
- **Inscriptions :** 3 par adresse e-mail et 10 par adresse IP et par heure. Pour des tests, `SIGNUP_RATE_LIMIT=off` désactive cette limite (hors production, `SIGNUP_LIMIT_PER_EMAIL` et `SIGNUP_LIMIT_PER_IP` l'ajustent).
- **Comptes :** l'adresse e-mail doit être confirmée. Les messages ne révèlent jamais si une adresse est inscrite.
- **Données :** le nom de famille est stocké à part et n'est lisible que par son propriétaire. Les profils ne sont visibles que par les membres connectés.
- **En production :** définir `APP_ORIGIN`, et `TRUST_PROXY=true` derrière un proxy de confiance. Il faut aussi reporter dans le tableau de bord Supabase les réglages de `supabase/config.toml` et les modèles de `supabase/templates`.

## Modération

Les membres peuvent signaler un profil, un message ou une annonce. Chaque signalement envoie un e-mail aux modérateurs, listés dans la variable `MODERATEURS` (adresses séparées par des virgules, dans `apps/web/.env` et sur Render). Une fois connectés avec l'une de ces adresses, ils voient le lien « Modération » (`/moderation`) : ils peuvent classer un signalement (traité ou sans suite, avec une note), supprimer le contenu signalé, avertir la personne par e-mail, et suspendre son compte 1, 7 ou 30 jours ou définitivement (profil et annonces masqués, conversations fermées, connexion refusée). Ces actions utilisent `SUPABASE_SECRET_KEY`.

## Conservation des données

Une tâche de maintenance (au plus toutes les 6 heures, lancée par la tâche planifiée et par le serveur local) applique les durées promises dans la politique de confidentialité : e-mail d'avertissement après 23 mois sans visite connectée, suppression du compte et de ses fichiers 30 jours plus tard s'il n'y a pas eu de nouvelle visite, suppression des comptes jamais confirmés après 30 jours, suppression des signalements 1 an après leur traitement.

## Annonces et mise en relation

Toute la mise en relation passe par les annonces : musiciens et groupes, matériel, cours, concerts et prestations, salles et studios. Le fil des annonces se parcourt en continu, les plus pertinentes pour chacun en premier. On répond à une annonce par un court message ; si l'auteur l'accepte, une conversation s'ouvre. L'auteur peut modifier son annonce (sauf le groupe au nom duquel elle est publiée) : les réponses reçues sont conservées, l'annonce indique la date de modification et sa date de fin ne change pas.

La ville est cherchée dans deux listes intégrées au projet : les communes françaises (`apps/web/app/data/communes.tsv`, code INSEE) et les villes de 1 000 habitants ou plus du reste du monde (`apps/web/app/data/villes.tsv`, code `gn:<identifiant GeoNames>`). Seule la position centrale de la ville est stockée.

La liste des communes est construite à partir de la liste officielle des communes (paquet `@etalab/decoupage-administratif`, celle de geo.api.gouv.fr) et des coordonnées du jeu « Communes et villes de France » de data.gouv.fr (Licence Ouverte 2.0). Pour la mettre à jour (une fois par an) : télécharger l'édition de l'année du jeu data.gouv.fr au format csv.gz, la placer à la racine du projet, mettre à jour `ETALAB_VERSION` dans `scripts/generer-communes.mjs`, lancer `pnpm communes:generer communes-france-AAAA.csv.gz` et committer le fichier généré.

La liste des villes du monde vient de GeoNames (licence CC BY 4.0, créditée dans les mentions légales). Pour la mettre à jour : télécharger `cities1000.zip` et `admin1CodesASCII.txt` sur https://download.geonames.org/export/dump/, placer `cities1000.txt` (décompressé) et `admin1CodesASCII.txt` à la racine du projet (ils sont ignorés par git), lancer `pnpm villes:generer` et committer le fichier généré.

## Langues

Le site existe en français, anglais, espagnol, allemand, italien, portugais, hongrois, japonais, chinois et arabe (de droite à gauche). La langue est celle du navigateur, jusqu'à ce que la personne en choisisse une (barre latérale, palette Ctrl+K ou « Mon profil ») : le choix est gardé dans un cookie et dans le compte (`private_profiles.locale`), et sert aussi pour les e-mails qu'elle reçoit. Les heures s'affichent dans le fuseau horaire du navigateur.

- Les textes sont dans `apps/web/app/i18n/<partie>.ts`, une partie du site par fichier : le français est la référence, l'anglais est obligatoire (c'est la langue de repli), une autre langue à qui il manque un texte affiche l'anglais. `t("partie.clé")` est vérifié à la compilation. Les pages de modération sont en français et en anglais seulement.
- Les erreurs renvoyées par les actions et par la base sont des clés traduites à l'affichage.
- Les textes légaux sont dans `apps/web/app/legal/<page>.<langue>.md` ; seule la version française fait foi, ce que rappelle chaque traduction. Une modification se fait d'abord en français, puis dans toutes les langues.
- Les e-mails de confirmation et de mot de passe (`supabase/templates`) choisissent leur langue d'après `locale`, enregistrée dans les métadonnées du compte.
- Les prix restent en euros.

## Commandes

| Commande                     | Rôle                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`                   | Site en développement                                                                      |
| `pnpm build` / `pnpm start`  | Build et serveur de production                                                             |
| `pnpm typecheck`             | Vérification des types                                                                     |
| `pnpm test`                  | Tests unitaires                                                                            |
| `pnpm e2e`                   | Tests de navigateur (une fois : `pnpm --filter @app/web exec playwright install chromium`) |
| `pnpm check` / `pnpm format` | Lint et formatage                                                                          |

Pour ajouter un composant : `cd apps/web`, puis `pnpm dlx shadcn@latest add button`.

## Structure

- `apps/web` : le site (React Router, Tailwind). La navigation se définit dans `app/lib/navigation.ts`.
- `packages/shared` : règles de validation communes (inscription, mots de passe, liste des instruments).
- `supabase` : configuration, migrations et modèles d'e-mails.
