# RGPD : reste à faire avant l'ouverture au public

Le site contient déjà les pages légales, le consentement à l'inscription, l'export et la suppression des données.
Ces points restent à traiter ; ils dépendent de la structure éditrice et de la mise en ligne.

## Informations à compléter

- [x] Remplir `apps/web/app/lib/legal-info.ts` : structure, immatriculation, adresse, directeur de publication,
  adresse de contact RGPD, hébergeur.
- [x] Compléter les mêmes champs dans `registre-des-traitements.md`.
- [ ] Mettre à jour l'adresse du site (`siteUrl`) au passage à un nom de domaine.

## Sous-traitants

- [ ] Créer le projet Supabase dans une région de l'Union européenne (ex. Francfort) et accepter leur accord de
  traitement des données (DPA) dans le tableau de bord.
- [ ] Remplacer Gmail par un service d'envoi européen (ex. Brevo) avec un DPA, ce qui supprime le transfert vers les
  États-Unis. Mettre à jour `legal-info.ts` en conséquence.
- [ ] Vérifier le DPA de l'hébergeur du site et sa région.

## Fonctionnalités promises par la politique de confidentialité

- [x] Suppression des comptes inactifs depuis 2 ans, avec un e-mail d'avertissement un mois avant
  (maintenance lancée par la tâche planifiée, `apps/web/app/lib/maintenance.server.ts`).
- [x] Suppression des signalements 1 an après leur traitement.
- [x] Alerte de l'équipe à chaque nouveau signalement (e-mail aux adresses de `MODERATEURS`) et interface de
  modération (`/moderation`).
- [ ] Renseigner `MODERATEURS` sur Render, et traiter les demandes RGPD sous un mois.

## Relecture

- [ ] Faire relire les textes (mentions légales, CGU, confidentialité) par un juriste, ou les confronter aux modèles
  et guides de la CNIL. Ces textes sont un point de départ solide, pas un avis juridique.
- [ ] Changer `TERMS_VERSION` (packages/shared) à chaque modification des CGU ou de la politique : les membres devront
  les accepter à nouveau à leur prochaine visite.
