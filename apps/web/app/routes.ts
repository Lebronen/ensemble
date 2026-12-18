import {
  index,
  layout,
  type RouteConfig,
  route,
} from "@react-router/dev/routes";

export default [
  layout("routes/layout.tsx", [
    index("routes/home.tsx"),
    route("annonces", "routes/annonces.tsx"),
    route("annonces/nouvelle", "routes/annonce-nouvelle.tsx"),
    route("annonces/mes-annonces", "routes/mes-annonces.tsx"),
    route("annonces/:id", "routes/annonce.tsx"),
    route("groupes", "routes/groupes.tsx"),
    route("groupes/nouveau", "routes/groupe-nouveau.tsx"),
    route("groupes/:id", "routes/groupe.tsx"),
    route("groupes/:id/gerer", "routes/groupe-gerer.tsx"),
    route("evenements", "routes/evenements.tsx"),
    route("lieux", "routes/lieux.tsx"),

    route("inscription", "routes/inscription.tsx"),
    route(
      "inscription/verifier-email",
      "routes/inscription-verifier-email.tsx",
    ),
    route("connexion", "routes/connexion.tsx"),
    route("deconnexion", "routes/deconnexion.tsx"),
    route("mot-de-passe-oublie", "routes/mot-de-passe-oublie.tsx"),
    route(
      "reinitialiser-mot-de-passe",
      "routes/reinitialiser-mot-de-passe.tsx",
    ),
    route("auth/confirm", "routes/auth-confirm.tsx"),
    route("mon-profil", "routes/mon-profil.tsx"),
    route("bienvenue", "routes/bienvenue.tsx"),
    route("accepter-conditions", "routes/accepter-conditions.tsx"),
    route("notifications/desabonner", "routes/notifications-desabonner.tsx"),
    route("supprimer-mon-compte", "routes/supprimer-mon-compte.tsx"),
    route("mentions-legales", "routes/legal/mentions-legales.tsx"),
    route("confidentialite", "routes/legal/confidentialite.tsx"),
    route("conditions", "routes/legal/conditions.tsx"),
    route("messages", "routes/messages.tsx", [
      index("routes/messages-index.tsx"),
      route(":id", "routes/conversation.tsx"),
    ]),
  ]),
  // Route de données (sans page) : autocomplétion des communes.
  route("api/communes", "routes/api-communes.ts"),
  route("api/safety", "routes/api-safety.ts"),
  route("api/mes-donnees", "routes/api-mes-donnees.ts"),
  route("api/media", "routes/api-media.ts"),
  route("api/notifications", "routes/api-notifications.ts"),
  route("api/tutoriel", "routes/api-tutoriel.ts"),
  route("api/cron/notifications", "routes/api-cron-notifications.ts"),
  route("api/sante", "routes/api-sante.ts"),
  route("media/:id", "routes/media.ts"),
] satisfies RouteConfig;
