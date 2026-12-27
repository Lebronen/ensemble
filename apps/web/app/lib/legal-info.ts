/**
 * Informations légales de l'éditeur, insérées dans les textes légaux (app/legal/<page>.<langue>.md)
 * à la place des repères {publisherName}, {siren}… L'éditeur est pour l'instant la micro-entreprise de
 * Ronen Shay ; à mettre à jour si une société reprend le site (et revoir alors les textes, qui
 * décrivent un entrepreneur individuel). Une valeur « À compléter » s'affiche en évidence sur le site.
 *
 * Les sous-traitants (Supabase, Google, Render) sont décrits dans la section 4 de la politique de
 * confidentialité, dans chaque langue : les y mettre à jour, ainsi que dans docs/rgpd/registre.
 */
import { MINIMUM_AGE } from "@app/shared";

export const TODO = "À compléter";

export const LEGAL = {
  siteName: "Ensemble",
  siteUrl: "https://ensemble-capj.onrender.com",
  publisher: {
    name: "Ronen Shay",
    siren: "134 553 155",
    address: "8 rue de Douaumont, 78700 Conflans-Sainte-Honorine, France",
    phone: "+33 7 82 85 11 94",
    email: "ronenshay78@gmail.com", // adresse de contact générale
    publicationDirector: "Ronen Shay", // personne physique responsable de la publication
  },
  /** Adresse dédiée aux demandes RGPD (accès, rectification, effacement…). */
  privacyEmail: "ronenshay78@gmail.com",
  host: {
    name: "Render Services, Inc.",
    address: "525 Brannan Street, Suite 300, San Francisco, CA 94107, USA",
    phone: "+1 415 830 4762",
  },
} as const;

/** Valeurs des repères {…} des textes légaux. */
export const LEGAL_VARS: Record<string, string> = {
  siteName: LEGAL.siteName,
  siteUrl: LEGAL.siteUrl,
  publisherName: LEGAL.publisher.name,
  siren: LEGAL.publisher.siren,
  publisherAddress: LEGAL.publisher.address,
  publisherPhone: LEGAL.publisher.phone,
  publisherEmail: LEGAL.publisher.email,
  publicationDirector: LEGAL.publisher.publicationDirector,
  privacyEmail: LEGAL.privacyEmail,
  hostName: LEGAL.host.name,
  hostAddress: LEGAL.host.address,
  hostPhone: LEGAL.host.phone,
  minAge: String(MINIMUM_AGE),
};

export const isTodo = (value: string) => value === TODO;
