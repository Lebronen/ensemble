import type { Config } from "@react-router/dev/config";

// Derrière le proxy de Render, le serveur reçoit les requêtes en http alors que le navigateur
// envoie une origine en https : on autorise explicitement l'adresse publique du site.
const appOrigin = process.env.APP_ORIGIN;

export default {
  ssr: true,
  allowedActionOrigins: appOrigin ? [new URL(appOrigin).host] : [],
} satisfies Config;
