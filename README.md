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

Les e-mails envoyés en local (confirmation d'inscription, mot de passe oublié) n'arrivent pas dans une vraie boîte : ils sont visibles sur http://127.0.0.1:54324.

Les migrations sont dans `supabase/migrations`, et `pnpm db:reset` les rejoue depuis une base vide.

## Comptes et sécurité

- **Mots de passe :** 10 caractères minimum avec au moins une majuscule, un chiffre et un caractère spécial, et refus des mots de passe présents dans des fuites connues (Have I Been Pwned, méthode k-anonymity).
- **Sessions :** gérées uniquement côté serveur, dans des cookies httpOnly, SameSite=Lax et Secure en production. La session est revérifiée auprès de Supabase à chaque requête.
- **Formulaires :** validation serveur avec Zod, contrôle de l'origine des requêtes (CSRF) et limitation des tentatives, en plus des limites de Supabase.
- **Comptes :** l'adresse e-mail doit être confirmée. Les messages ne révèlent jamais si une adresse est inscrite.
- **Données :** le nom de famille est stocké à part et n'est lisible que par son propriétaire. Les profils ne sont visibles que par les membres connectés.
- **En production :** définir `APP_ORIGIN`, et `TRUST_PROXY=true` derrière un proxy de confiance. Il faut aussi reporter dans le tableau de bord Supabase les réglages de `supabase/config.toml` et les modèles de `supabase/templates`.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` | Site en développement |
| `pnpm build` / `pnpm start` | Build et serveur de production |
| `pnpm typecheck` | Vérification des types |
| `pnpm test` | Tests unitaires |
| `pnpm e2e` | Tests de navigateur (une fois : `pnpm --filter @app/web exec playwright install chromium`) |
| `pnpm check` / `pnpm format` | Lint et formatage |

Pour ajouter un composant : `cd apps/web`, puis `pnpm dlx shadcn@latest add button`.

## Structure

- `apps/web` : le site (React Router, Tailwind). La navigation se définit dans `app/lib/navigation.ts`.
- `packages/shared` : règles de validation communes (inscription, mots de passe, liste des instruments).
- `supabase` : configuration, migrations et modèles d'e-mails.
