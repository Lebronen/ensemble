import { z } from "zod";

/** Instruments proposés. Garder synchronisé avec la contrainte `profiles_instruments_valid` en base. */
export const INSTRUMENTS = [
  { id: "chant", label: "Chant" },
  { id: "guitare", label: "Guitare" },
  { id: "basse", label: "Basse" },
  { id: "batterie", label: "Batterie" },
  { id: "percussions", label: "Percussions" },
  { id: "piano", label: "Piano" },
  { id: "claviers", label: "Claviers" },
  { id: "violon", label: "Violon" },
  { id: "alto", label: "Alto" },
  { id: "violoncelle", label: "Violoncelle" },
  { id: "contrebasse", label: "Contrebasse" },
  { id: "flute", label: "Flûte" },
  { id: "clarinette", label: "Clarinette" },
  { id: "hautbois", label: "Hautbois" },
  { id: "basson", label: "Basson" },
  { id: "saxophone", label: "Saxophone" },
  { id: "trompette", label: "Trompette" },
  { id: "trombone", label: "Trombone" },
  { id: "cor", label: "Cor" },
  { id: "tuba", label: "Tuba" },
  { id: "harpe", label: "Harpe" },
  { id: "accordeon", label: "Accordéon" },
  { id: "mao", label: "MAO / DJ" },
  { id: "autre", label: "Autre" },
] as const;

export type InstrumentId = (typeof INSTRUMENTS)[number]["id"];

/** Styles musicaux. Garder synchronisé avec la contrainte `profiles_genres_valid` en base. */
export const GENRES = [
  { id: "rock", label: "Rock" },
  { id: "pop", label: "Pop" },
  { id: "metal", label: "Métal" },
  { id: "punk", label: "Punk" },
  { id: "blues", label: "Blues" },
  { id: "jazz", label: "Jazz" },
  { id: "funk_soul", label: "Funk / Soul" },
  { id: "rap", label: "Rap / Hip-hop" },
  { id: "electro", label: "Électro" },
  { id: "reggae", label: "Reggae" },
  { id: "chanson", label: "Chanson" },
  { id: "folk", label: "Folk" },
  { id: "classique", label: "Classique" },
  { id: "monde", label: "Musiques du monde" },
  { id: "autre", label: "Autre" },
] as const;

/** Niveaux, du moins au plus avancé (l'ordre sert à mesurer l'écart entre deux musiciens). */
export const LEVELS = [
  { id: "debutant", label: "Débutant" },
  { id: "intermediaire", label: "Intermédiaire" },
  { id: "confirme", label: "Confirmé" },
  { id: "professionnel", label: "Professionnel" },
] as const;

export const GOALS = [
  { id: "loisir", label: "Jouer pour le plaisir" },
  { id: "concerts", label: "Faire des concerts" },
  { id: "enregistrement", label: "Enregistrer" },
  { id: "carriere", label: "En faire mon métier" },
] as const;

export const REPERTOIRE = [
  { id: "reprises", label: "Reprises" },
  { id: "compositions", label: "Compositions" },
] as const;

export const AVAILABILITY = [
  { id: "semaine_journee", label: "En semaine, en journée" },
  { id: "semaine_soir", label: "En semaine, le soir" },
  { id: "weekend", label: "Le week-end" },
] as const;

export type LevelId = (typeof LEVELS)[number]["id"];
/** Niveau atteint sur chaque instrument joué, par exemple { piano: "confirme", chant: "debutant" }. */
export type InstrumentLevels = Partial<Record<string, string>>;

/**
 * Meilleur niveau parmi les instruments donnés (ou parmi tous si aucun d'eux n'a de niveau).
 * Renvoie null si aucun niveau n'est renseigné.
 */
export function bestLevel(levels: InstrumentLevels | null | undefined, among?: string[]): string | null {
  const rank = (l: string | undefined) => LEVELS.findIndex((x) => x.id === l);
  const pick = (keys: string[]) => {
    let best: string | null = null;
    for (const k of keys) {
      const l = levels?.[k];
      if (l !== undefined && rank(l) >= 0 && (best === null || rank(l) > rank(best))) best = l;
    }
    return best;
  };
  return (among && among.length > 0 ? pick(among) : null) ?? pick(Object.keys(levels ?? {}));
}

type Option = { readonly id: string; readonly label: string };
const ids = <T extends readonly Option[]>(options: T) => options.map((o) => o.id) as unknown as [T[number]["id"], ...T[number]["id"][]];

/** Libellé d'une valeur de n'importe quelle liste (style, niveau, objectif…). */
export function optionLabel(id: string): string {
  for (const list of [GENRES, LEVELS, GOALS, REPERTOIRE, AVAILABILITY] as const) {
    const found = (list as readonly Option[]).find((o) => o.id === id);
    if (found) return found.label;
  }
  return id;
}

/** Valeur de « recherche » signifiant que l'on cherche un groupe à rejoindre. */
export const BAND = "groupe";

/** Ce que l'on peut rechercher : un groupe, ou des musiciens qui jouent d'un instrument. */
export const LOOKING_FOR_OPTIONS = [{ id: BAND, label: "Un groupe" }, ...INSTRUMENTS] as const;

export type LookingForId = (typeof LOOKING_FOR_OPTIONS)[number]["id"];

const instrumentIds = INSTRUMENTS.map((i) => i.id) as [InstrumentId, ...InstrumentId[]];
const lookingForIds = LOOKING_FOR_OPTIONS.map((o) => o.id) as [LookingForId, ...LookingForId[]];

export function labelOf(id: string): string {
  return LOOKING_FOR_OPTIONS.find((o) => o.id === id)?.label ?? id;
}

/**
 * Politique de mot de passe : 10 caractères minimum, avec au moins une majuscule, un chiffre et un caractère spécial.
 * 72 octets maximum : limite de bcrypt utilisé par Supabase. Les mots de passe fuités sont aussi refusés (côté serveur).
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_BYTES = 72;
export const BIO_MAX_LENGTH = 500;

/** Règles affichées en direct sous le champ et vérifiées par le schéma. */
export const PASSWORD_RULES = [
  { id: "length", label: `Au moins ${PASSWORD_MIN_LENGTH} caractères`, test: (p: string) => p.length >= PASSWORD_MIN_LENGTH },
  { id: "upper", label: "Une majuscule", test: (p: string) => /\p{Lu}/u.test(p) },
  { id: "digit", label: "Un chiffre", test: (p: string) => /\p{Nd}/u.test(p) },
  { id: "symbol", label: "Un caractère spécial (ex. ! ? @ # €)", test: (p: string) => /[^\p{L}\p{N}\s]/u.test(p) },
] as const;

const utf8Length = (value: string) => new TextEncoder().encode(value).length;

export const passwordSchema = z
  .string()
  .superRefine((p, ctx) => {
    const missing = PASSWORD_RULES.filter((rule) => !rule.test(p)).map((rule) => rule.label.toLowerCase());
    if (missing.length > 0) {
      ctx.addIssue({ code: "custom", message: `Il manque : ${missing.join(", ")}.` });
    }
    if (utf8Length(p) > PASSWORD_MAX_BYTES) {
      ctx.addIssue({ code: "custom", message: "Mot de passe trop long (72 octets maximum)." });
    }
  });

const PASSWORD_MISMATCH = "Les deux mots de passe ne correspondent pas.";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Adresse e-mail trop longue.")
  .pipe(z.email("Adresse e-mail invalide."));

const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

function nameSchema(field: string) {
  return z
    .string()
    .trim()
    .min(1, `${field} est obligatoire.`)
    .max(50, `${field} est trop long (50 caractères maximum).`)
    .regex(NAME_PATTERN, `${field} ne peut contenir que des lettres, des espaces, des apostrophes et des tirets.`);
}

/** Code INSEE d'une commune (2A/2B pour la Corse). */
export const cityCodeSchema = z
  .string("Choisissez votre commune dans la liste.")
  .regex(/^[0-9][0-9AB][0-9]{3}$/, "Choisissez votre commune dans la liste.");

/** Champs du profil communs à l'inscription et à la page « Mon profil ». */
const profileFields = {
  firstName: nameSchema("Le prénom"),
  lastName: nameSchema("Le nom"),
  instruments: z
    .array(z.enum(instrumentIds, "Instrument inconnu."))
    .min(1, "Choisissez au moins un instrument.")
    .max(10, "10 instruments maximum."),
  lookingFor: z
    .array(z.enum(lookingForIds, "Choix inconnu."))
    .min(1, "Indiquez ce que vous recherchez.")
    .max(10, "10 choix maximum."),
  inBand: z.boolean("Indiquez si vous faites déjà partie d'un groupe."),
  bio: z.string().trim().max(BIO_MAX_LENGTH, `${BIO_MAX_LENGTH} caractères maximum.`),
  cityCode: cityCodeSchema,
  genres: z.array(z.enum(ids(GENRES), "Style inconnu.")).min(1, "Choisissez au moins un style.").max(8, "8 styles maximum."),
  instrumentLevels: z.partialRecord(z.enum(instrumentIds, "Instrument inconnu."), z.enum(ids(LEVELS), "Niveau inconnu.")),
  goals: z.array(z.enum(ids(GOALS), "Objectif inconnu.")).min(1, "Choisissez au moins un objectif."),
  repertoire: z.array(z.enum(ids(REPERTOIRE), "Choix inconnu.")).min(1, "Indiquez si vous jouez des reprises, des compositions ou les deux."),
  availability: z.array(z.enum(ids(AVAILABILITY), "Choix inconnu.")).min(1, "Indiquez quand vous êtes disponible."),
};

/** Chaque instrument joué doit avoir un niveau, et seulement eux. */
function checkInstrumentLevels(
  value: { instruments: string[]; instrumentLevels: Partial<Record<string, string>> },
  ctx: z.RefinementCtx,
) {
  for (const instrument of value.instruments) {
    if (!value.instrumentLevels[instrument]) {
      ctx.addIssue({ code: "custom", path: ["instrumentLevels"], message: "Indiquez votre niveau pour chaque instrument." });
      return;
    }
  }
  for (const instrument of Object.keys(value.instrumentLevels)) {
    if (!value.instruments.includes(instrument)) {
      ctx.addIssue({ code: "custom", path: ["instrumentLevels"], message: "Niveau donné pour un instrument non choisi." });
      return;
    }
  }
}

/** Version des CGU et de la politique de confidentialité. À changer à chaque modification des textes. */
export const TERMS_VERSION = "2026-12-11";
export const MINIMUM_AGE = 18;

export const signUpSchema = z
  .object({
    ...profileFields,
    email: emailSchema,
    password: passwordSchema,
    passwordConfirm: z.string(),
    adult: z.literal(true, `L'inscription est réservée aux personnes de ${MINIMUM_AGE} ans et plus.`),
    acceptTerms: z.literal(true, "Vous devez accepter les conditions d'utilisation pour créer un compte."),
  })
  .superRefine((value, ctx) => {
    checkInstrumentLevels(value, ctx);
    if (value.password !== value.passwordConfirm) {
      ctx.addIssue({ code: "custom", path: ["passwordConfirm"], message: PASSWORD_MISMATCH });
    }
    // Mot de passe contextuel interdit (NIST) : il ne doit pas reprendre l'adresse e-mail.
    const localPart = value.email.split("@")[0] ?? "";
    if (localPart.length >= 4 && value.password.toLowerCase().includes(localPart)) {
      ctx.addIssue({ code: "custom", path: ["password"], message: "Le mot de passe ne doit pas reprendre votre adresse e-mail." });
    }
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Saisissez votre mot de passe.").max(1024, "Mot de passe trop long."),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, passwordConfirm: z.string() })
  .refine((v) => v.password === v.passwordConfirm, { path: ["passwordConfirm"], message: PASSWORD_MISMATCH });

export const citySchema = z.object({ cityCode: cityCodeSchema });

/** Rayons de recherche proposés, en km (null : toute la France). */
export const RADIUS_OPTIONS = [10, 25, 50, 100, null] as const;
export const DEFAULT_RADIUS_KM = 50;

/** Longueur maximale du message envoyé avec un like (même limite qu'en base). */
export const LIKE_MESSAGE_MAX_LENGTH = 200;

/** Longueur maximale d'un message de la messagerie (même limite qu'en base). */
export const MESSAGE_MAX_LENGTH = 2000;

/** Valeur du rayon dans les formulaires : un nombre de km, ou « tout » pour toute la France. */
export const radiusFieldSchema = z
  .enum(["10", "25", "50", "100", "tout"], "Choisissez un rayon dans la liste.")
  .transform((v) => (v === "tout" ? null : Number(v)));

export const profileUpdateSchema = z
  .object({ ...profileFields, searchRadius: radiusFieldSchema })
  .superRefine(checkInstrumentLevels);

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

/** Motifs de signalement (mêmes valeurs qu'en base). */
export const REPORT_REASONS = [
  { id: "harcelement", label: "Harcèlement ou propos insultants" },
  { id: "contenu_inapproprie", label: "Contenu sexuel ou inapproprié" },
  { id: "arnaque", label: "Arnaque, spam ou publicité" },
  { id: "faux_profil", label: "Faux profil ou usurpation" },
  { id: "mineur", label: "La personne semble mineure" },
  { id: "autre", label: "Autre raison" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
export const REPORT_DETAILS_MAX_LENGTH = 1000;

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS.map((r) => r.id) as [ReportReason, ...ReportReason[]], "Choisissez un motif."),
  details: z.string().trim().max(REPORT_DETAILS_MAX_LENGTH, `${REPORT_DETAILS_MAX_LENGTH} caractères maximum.`),
  messageId: z.coerce.number().int().positive().nullable(),
  alsoBlock: z.boolean(),
});
