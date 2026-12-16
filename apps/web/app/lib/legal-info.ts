/**
 * Informations légales de l'éditeur, reprises dans les mentions légales, la politique de confidentialité
 * et les CGU. À compléter dès que la structure (association ou entreprise) et l'hébergeur sont choisis :
 * les valeurs « À compléter » s'affichent en évidence sur le site tant qu'elles ne sont pas remplies.
 */
export const TODO = "À compléter";

export const LEGAL = {
  siteName: "Ensemble",
  siteUrl: TODO,
  publisher: {
    name: TODO, // ex. « Association Ensemble » ou « Ensemble SAS »
    legalForm: TODO, // ex. « Association loi 1901 », « SAS au capital de 1 000 € »
    registration: TODO, // n° RNA (association) ou SIREN / RCS (entreprise)
    address: TODO,
    phone: TODO,
    email: TODO, // adresse de contact générale
    publicationDirector: TODO, // personne physique responsable de la publication
  },
  /** Adresse dédiée aux demandes RGPD (accès, rectification, effacement…). */
  privacyEmail: TODO,
  host: {
    name: "Render Services, Inc.",
    address: TODO,
    phone: TODO,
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
      role: "Envoi des e-mails de confirmation, de réinitialisation du mot de passe et de notification",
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
