/**
 * Informations légales de l'éditeur, reprises dans les mentions légales, la politique de confidentialité
 * et les CGU. L'éditeur est pour l'instant la micro-entreprise de Ronen Shay ; à mettre à jour si une
 * société reprend le site. Une valeur « À compléter » s'affiche en évidence sur le site.
 */
export const TODO = "À compléter";

export const LEGAL = {
  siteName: "Ensemble",
  siteUrl: "https://ensemble-capj.onrender.com",
  publisher: {
    name: "Ronen Shay, entrepreneur individuel (EI)",
    legalForm: "Entrepreneur individuel (micro-entreprise)",
    registration:
      "SIREN 134 553 155, inscrit au Registre national des entreprises",
    address: "8 rue de Douaumont, 78700 Conflans-Sainte-Honorine, France",
    phone: "07 82 85 11 94",
    email: "ronenshay78@gmail.com", // adresse de contact générale
    publicationDirector: "Ronen Shay", // personne physique responsable de la publication
  },
  /** Adresse dédiée aux demandes RGPD (accès, rectification, effacement…). */
  privacyEmail: "ronenshay78@gmail.com",
  host: {
    name: "Render Services, Inc.",
    address:
      "525 Brannan Street, Suite 300, San Francisco, CA 94107, États-Unis",
    phone: "+1 415 830 4762",
  },
  /** Sous-traitants qui traitent des données personnelles pour le compte de l'éditeur. */
  processors: [
    {
      name: "Supabase Inc.",
      role: "Hébergement de la base de données, des photos, vocaux et vidéos, et authentification des comptes",
      location: "Union européenne (région choisie à la création du projet)",
    },
    {
      name: "Google LLC (Gmail)",
      role: "Envoi des e-mails de confirmation, de réinitialisation du mot de passe et de notification ; réception des demandes envoyées à l'éditeur, dont celles sur vos données",
      location:
        "États-Unis, transfert encadré par le Data Privacy Framework UE–États-Unis",
    },
    {
      name: "Render Services, Inc.",
      role: "Hébergement et exécution du site web",
      location: "Francfort (Allemagne) ; société établie aux États-Unis",
    },
  ],
} as const;

export const isTodo = (value: string) => value === TODO;
