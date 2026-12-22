/**
 * Libellés et valeurs de la modération utilisés aussi par les pages (donc hors des modules réservés au
 * serveur, que le build refuse d'inclure dans le code envoyé au navigateur).
 */

export const REPORT_STATUS_LABELS = {
  ouvert: "À traiter",
  traite: "Traité",
  rejete: "Sans suite",
} as const;

/** Durées de suspension proposées, en jours (null : définitive). */
export const SUSPENSION_OPTIONS = [
  { value: "1", label: "1 jour", days: 1 },
  { value: "7", label: "7 jours", days: 7 },
  { value: "30", label: "30 jours", days: 30 },
  { value: "definitive", label: "Définitive (bannissement)", days: null },
] as const;

/** Une suspension définitive est enregistrée comme allant jusqu'à cette date. */
export const PERMANENT_UNTIL = "9999-12-31T00:00:00Z";
