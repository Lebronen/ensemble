import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  layout("routes/layout.tsx", [
    index("routes/home.tsx"),
    route("musiciens", "routes/musiciens.tsx"),
    route("annonces", "routes/annonces.tsx"),
    route("evenements", "routes/evenements.tsx"),
    route("lieux", "routes/lieux.tsx"),

    route("inscription", "routes/inscription.tsx"),
    route("inscription/verifier-email", "routes/inscription-verifier-email.tsx"),
    route("connexion", "routes/connexion.tsx"),
    route("deconnexion", "routes/deconnexion.tsx"),
    route("mot-de-passe-oublie", "routes/mot-de-passe-oublie.tsx"),
    route("reinitialiser-mot-de-passe", "routes/reinitialiser-mot-de-passe.tsx"),
    route("auth/confirm", "routes/auth-confirm.tsx"),
    route("mon-profil", "routes/mon-profil.tsx"),
  ]),
] satisfies RouteConfig;
