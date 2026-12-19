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
export function bestLevel(
  levels: InstrumentLevels | null | undefined,
  among?: string[],
): string | null {
  const rank = (l: string | undefined) => LEVELS.findIndex((x) => x.id === l);
  const pick = (keys: string[]) => {
    let best: string | null = null;
    for (const k of keys) {
      const l = levels?.[k];
      if (
        l !== undefined &&
        rank(l) >= 0 &&
        (best === null || rank(l) > rank(best))
      )
        best = l;
    }
    return best;
  };
  return (
    (among && among.length > 0 ? pick(among) : null) ??
    pick(Object.keys(levels ?? {}))
  );
}

type Option = { readonly id: string; readonly label: string };
const ids = <T extends readonly Option[]>(options: T) =>
  options.map((o) => o.id) as unknown as [
    T[number]["id"],
    ...T[number]["id"][],
  ];

/** Libellé d'une valeur de n'importe quelle liste (style, niveau, objectif…). */
export function optionLabel(id: string): string {
  for (const list of [
    GENRES,
    LEVELS,
    GOALS,
    REPERTOIRE,
    AVAILABILITY,
  ] as const) {
    const found = (list as readonly Option[]).find((o) => o.id === id);
    if (found) return found.label;
  }
  return id;
}

/** Valeur de « recherche » signifiant que l'on cherche un groupe à rejoindre. */
export const BAND = "groupe";

/** Ce que l'on peut rechercher : un groupe, ou des musiciens qui jouent d'un instrument. */
export const LOOKING_FOR_OPTIONS = [
  { id: BAND, label: "Un groupe" },
  ...INSTRUMENTS,
] as const;

export type LookingForId = (typeof LOOKING_FOR_OPTIONS)[number]["id"];

const instrumentIds = INSTRUMENTS.map((i) => i.id) as [
  InstrumentId,
  ...InstrumentId[],
];
const lookingForIds = LOOKING_FOR_OPTIONS.map((o) => o.id) as [
  LookingForId,
  ...LookingForId[],
];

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
  {
    id: "length",
    label: `Au moins ${PASSWORD_MIN_LENGTH} caractères`,
    test: (p: string) => p.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "upper",
    label: "Une majuscule",
    test: (p: string) => /\p{Lu}/u.test(p),
  },
  { id: "digit", label: "Un chiffre", test: (p: string) => /\p{Nd}/u.test(p) },
  {
    id: "symbol",
    label: "Un caractère spécial (ex. ! ? @ # €)",
    test: (p: string) => /[^\p{L}\p{N}\s]/u.test(p),
  },
] as const;

const utf8Length = (value: string) => new TextEncoder().encode(value).length;

export const passwordSchema = z.string().superRefine((p, ctx) => {
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(p)).map((rule) =>
    rule.label.toLowerCase(),
  );
  if (missing.length > 0) {
    ctx.addIssue({
      code: "custom",
      message: `Il manque : ${missing.join(", ")}.`,
    });
  }
  if (utf8Length(p) > PASSWORD_MAX_BYTES) {
    ctx.addIssue({
      code: "custom",
      message: "Mot de passe trop long (72 octets maximum).",
    });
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
    .regex(
      NAME_PATTERN,
      `${field} ne peut contenir que des lettres, des espaces, des apostrophes et des tirets.`,
    );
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
  bio: z
    .string()
    .trim()
    .max(BIO_MAX_LENGTH, `${BIO_MAX_LENGTH} caractères maximum.`),
  cityCode: cityCodeSchema,
  genres: z
    .array(z.enum(ids(GENRES), "Style inconnu."))
    .min(1, "Choisissez au moins un style.")
    .max(8, "8 styles maximum."),
  instrumentLevels: z.partialRecord(
    z.enum(instrumentIds, "Instrument inconnu."),
    z.enum(ids(LEVELS), "Niveau inconnu."),
  ),
  goals: z
    .array(z.enum(ids(GOALS), "Objectif inconnu."))
    .min(1, "Choisissez au moins un objectif."),
  repertoire: z
    .array(z.enum(ids(REPERTOIRE), "Choix inconnu."))
    .min(
      1,
      "Indiquez si vous jouez des reprises, des compositions ou les deux.",
    ),
  availability: z
    .array(z.enum(ids(AVAILABILITY), "Choix inconnu."))
    .min(1, "Indiquez quand vous êtes disponible."),
};

/** Chaque instrument joué doit avoir un niveau, et seulement eux. */
function checkInstrumentLevels(
  value: {
    instruments: string[];
    instrumentLevels: Partial<Record<string, string>>;
  },
  ctx: z.RefinementCtx,
) {
  for (const instrument of value.instruments) {
    if (!value.instrumentLevels[instrument]) {
      ctx.addIssue({
        code: "custom",
        path: ["instrumentLevels"],
        message: "Indiquez votre niveau pour chaque instrument.",
      });
      return;
    }
  }
  for (const instrument of Object.keys(value.instrumentLevels)) {
    if (!value.instruments.includes(instrument)) {
      ctx.addIssue({
        code: "custom",
        path: ["instrumentLevels"],
        message: "Niveau donné pour un instrument non choisi.",
      });
      return;
    }
  }
}

/** Version des CGU et de la politique de confidentialité. À changer à chaque modification des textes. */
export const TERMS_VERSION = "2026-12-18";
export const MINIMUM_AGE = 18;

export const signUpSchema = z
  .object({
    ...profileFields,
    email: emailSchema,
    password: passwordSchema,
    passwordConfirm: z.string(),
    adult: z.literal(
      true,
      `L'inscription est réservée aux personnes de ${MINIMUM_AGE} ans et plus.`,
    ),
    acceptTerms: z.literal(
      true,
      "Vous devez accepter les conditions d'utilisation pour créer un compte.",
    ),
  })
  .superRefine((value, ctx) => {
    checkInstrumentLevels(value, ctx);
    if (value.password !== value.passwordConfirm) {
      ctx.addIssue({
        code: "custom",
        path: ["passwordConfirm"],
        message: PASSWORD_MISMATCH,
      });
    }
    // Mot de passe contextuel interdit (NIST) : il ne doit pas reprendre l'adresse e-mail.
    const localPart = value.email.split("@")[0] ?? "";
    if (
      localPart.length >= 4 &&
      value.password.toLowerCase().includes(localPart)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "Le mot de passe ne doit pas reprendre votre adresse e-mail.",
      });
    }
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Saisissez votre mot de passe.")
    .max(1024, "Mot de passe trop long."),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, passwordConfirm: z.string() })
  .refine((v) => v.password === v.passwordConfirm, {
    path: ["passwordConfirm"],
    message: PASSWORD_MISMATCH,
  });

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
  reason: z.enum(
    REPORT_REASONS.map((r) => r.id) as [ReportReason, ...ReportReason[]],
    "Choisissez un motif.",
  ),
  details: z
    .string()
    .trim()
    .max(
      REPORT_DETAILS_MAX_LENGTH,
      `${REPORT_DETAILS_MAX_LENGTH} caractères maximum.`,
    ),
  messageId: z.coerce.number().int().positive().nullable(),
  alsoBlock: z.boolean(),
});

// ============================================================================================
// Groupes et annonces
// ============================================================================================

export const BAND_NAME_MAX_LENGTH = 80;
export const BAND_BIO_MAX_LENGTH = 1000;
export const AD_TITLE_MAX_LENGTH = 100;
export const AD_BODY_MAX_LENGTH = 2000;
export const AD_RESPONSE_MAX_LENGTH = 500;
/** Durée de publication d'une annonce, en jours (même valeur qu'en base). */
export const AD_LIFETIME_DAYS = 60;

const genresField = z
  .array(z.enum(ids(GENRES), "Style inconnu."))
  .max(8, "8 styles maximum.");
const instrumentsField = z
  .array(z.enum(instrumentIds, "Instrument inconnu."))
  .max(10, "10 instruments maximum.");

/** Informations d'un groupe, à la création comme à la modification. */
export const bandSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Donnez un nom au groupe.")
    .max(BAND_NAME_MAX_LENGTH, `${BAND_NAME_MAX_LENGTH} caractères maximum.`),
  bio: z
    .string()
    .trim()
    .max(BAND_BIO_MAX_LENGTH, `${BAND_BIO_MAX_LENGTH} caractères maximum.`),
  genres: genresField.min(1, "Choisissez au moins un style."),
  seeking: instrumentsField,
  cityCode: cityCodeSchema,
});

export const createBandSchema = bandSchema.extend({
  myInstruments: instrumentsField.min(
    1,
    "Indiquez ce que vous jouez dans le groupe.",
  ),
});

/** Membre sans compte : un nom et ses instruments. */
export const namedMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Indiquez son nom.")
    .max(50, "50 caractères maximum."),
  instruments: instrumentsField,
});

export const inviteMemberSchema = z.object({
  profileId: z.uuid("Choisissez une personne."),
  instruments: instrumentsField,
});

/**
 * Catégories d'annonces. `offer` et `request` donnent le libellé de chaque sens (propose / recherche) ;
 * les annonces « musique » sont toujours des recherches (de musiciens ou d'un groupe).
 */
export const AD_CATEGORIES = [
  {
    id: "musique",
    label: "Musiciens et groupes",
    offer: null,
    request: "Recherche des musiciens ou un groupe",
    priceUnits: [],
  },
  {
    id: "materiel",
    label: "Matériel",
    offer: "Vend",
    request: "Cherche à acheter",
    priceUnits: ["total"],
  },
  {
    id: "cours",
    label: "Cours",
    offer: "Donne des cours",
    request: "Cherche des cours",
    priceUnits: ["heure", "seance"],
  },
  {
    id: "prestations",
    label: "Concerts et prestations",
    offer: "Propose ses services",
    request: "Cherche un ou des artistes",
    priceUnits: ["total", "heure"],
  },
  {
    id: "salles",
    label: "Salles et studios",
    offer: "Propose une salle",
    request: "Cherche une salle",
    priceUnits: ["heure", "jour", "mois"],
  },
  {
    id: "autre",
    label: "Autre",
    offer: "Propose",
    request: "Recherche",
    priceUnits: ["total"],
  },
] as const;

export type AdCategory = (typeof AD_CATEGORIES)[number]["id"];
export type AdDirection = "offer" | "request";

export const PRICE_UNITS = [
  { id: "total", label: "" },
  { id: "heure", label: "de l'heure" },
  { id: "seance", label: "la séance" },
  { id: "jour", label: "la journée" },
  { id: "mois", label: "par mois" },
] as const;

export const CONDITIONS = [
  { id: "neuf", label: "Neuf" },
  { id: "tres_bon", label: "Très bon état" },
  { id: "bon", label: "Bon état" },
  { id: "a_reparer", label: "À réparer" },
] as const;

/** Prix maximal d'une annonce, en euros. */
export const AD_MAX_PRICE = 100_000;

export function adCategory(id: string) {
  return (
    AD_CATEGORIES.find((c) => c.id === id) ??
    AD_CATEGORIES[AD_CATEGORIES.length - 1]
  );
}

/** « Vend », « Cherche des cours »… : ce que fait l'annonce. */
export function adDirectionLabel(category: string, direction: string): string {
  const c = adCategory(category);
  return (direction === "offer" ? c.offer : c.request) ?? c.request;
}

/** Une vente doit avoir un prix ; ailleurs il est facultatif. */
export const priceRequired = (category: string, direction: string) =>
  category === "materiel" && direction === "offer";

/** « 120 € », « 25 € de l'heure », « 1 250,50 € »… */
export function formatPrice(cents: number, unit?: string | null): string {
  const euros = new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
  const suffix = PRICE_UNITS.find((u) => u.id === unit)?.label;
  return suffix ? `${euros} ${suffix}` : euros;
}

/** Prix saisi (« 120 », « 12,50 », « 1 200 € ») en centimes ; null si vide, NaN si illisible. */
export function parsePrice(input: string): number | null {
  const cleaned = input.replace(/[\s\u00a0€]/g, "").replace(",", ".");
  if (cleaned === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  return Math.round(Number(cleaned) * 100);
}

export const adSchema = z
  .object({
    /** Vide : annonce personnelle ; sinon, identifiant du groupe au nom duquel on publie. */
    bandId: z
      .union([z.literal(""), z.uuid("Groupe inconnu.")])
      .transform((v) => (v === "" ? null : v)),
    category: z.enum(ids(AD_CATEGORIES), "Choisissez une catégorie."),
    direction: z.enum(
      ["offer", "request"],
      "Indiquez si vous proposez ou recherchez.",
    ),
    title: z
      .string()
      .trim()
      .min(5, "Le titre doit faire au moins 5 caractères.")
      .max(AD_TITLE_MAX_LENGTH, `${AD_TITLE_MAX_LENGTH} caractères maximum.`),
    body: z
      .string()
      .trim()
      .min(1, "Décrivez votre annonce.")
      .max(AD_BODY_MAX_LENGTH, `${AD_BODY_MAX_LENGTH} caractères maximum.`),
    seeking: z
      .array(z.enum(lookingForIds, "Choix inconnu."))
      .max(10, "10 choix maximum."),
    instruments: instrumentsField,
    genres: genresField,
    price: z.string().transform((v, ctx) => {
      const cents = parsePrice(v);
      if (
        cents !== null &&
        (Number.isNaN(cents) || cents > AD_MAX_PRICE * 100)
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Indiquez un prix en euros, par exemple 120 ou 12,50.",
        });
        return z.NEVER;
      }
      return cents;
    }),
    priceUnit: z
      .union([z.literal(""), z.enum(ids(PRICE_UNITS))])
      .transform((v) => (v === "" ? null : v)),
    condition: z
      .union([z.literal(""), z.enum(ids(CONDITIONS))])
      .transform((v) => (v === "" ? null : v)),
    cityCode: cityCodeSchema,
  })
  .superRefine((ad, ctx) => {
    if (ad.category === "musique" && ad.seeking.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["seeking"],
        message: "Indiquez ce que vous recherchez.",
      });
    }
    if (priceRequired(ad.category, ad.direction) && ad.price === null) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Indiquez le prix de vente.",
      });
    }
  })
  .transform((ad) => {
    const musique = ad.category === "musique";
    const sale = ad.category === "materiel" && ad.direction === "offer";
    const units: readonly string[] = adCategory(ad.category).priceUnits;
    return {
      ...ad,
      // Chaque catégorie ne garde que les champs qui la concernent.
      direction: musique ? ("request" as const) : ad.direction,
      seeking: musique ? ad.seeking : [],
      instruments: musique ? [] : ad.instruments,
      priceUnit:
        ad.price === null
          ? null
          : ad.priceUnit && units.includes(ad.priceUnit)
            ? ad.priceUnit
            : (units[0] ?? "total"),
      condition: sale ? ad.condition : null,
    };
  });

export type AdInput = z.infer<typeof adSchema>;

export const adResponseSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Écrivez quelques mots pour vous présenter.")
    .max(
      AD_RESPONSE_MAX_LENGTH,
      `${AD_RESPONSE_MAX_LENGTH} caractères maximum.`,
    ),
});

// ============================================================================================
// Signalement d'une annonce et modération
// ============================================================================================

export const adReportSchema = z.object({
  reason: z.enum(
    REPORT_REASONS.map((r) => r.id) as [ReportReason, ...ReportReason[]],
    "Choisissez un motif.",
  ),
  details: z
    .string()
    .trim()
    .max(
      REPORT_DETAILS_MAX_LENGTH,
      `${REPORT_DETAILS_MAX_LENGTH} caractères maximum.`,
    ),
});

export const MODERATION_NOTE_MAX_LENGTH = 2000;

/** Classement d'un signalement par un modérateur. */
export const reportDecisionSchema = z.object({
  status: z.enum(["traite", "rejete"], "Choisissez une décision."),
  note: z
    .string()
    .trim()
    .max(
      MODERATION_NOTE_MAX_LENGTH,
      `${MODERATION_NOTE_MAX_LENGTH} caractères maximum.`,
    ),
});

/** Avertissement envoyé par e-mail à la personne signalée. */
export const moderationWarningSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, "Rédigez l'avertissement (10 caractères au moins).")
    .max(
      MODERATION_NOTE_MAX_LENGTH,
      `${MODERATION_NOTE_MAX_LENGTH} caractères maximum.`,
    ),
});

/** Suspension d'un compte : durée en jours, ou définitive. */
export const suspensionSchema = z.object({
  duration: z.enum(["1", "7", "30", "definitive"], "Choisissez une durée."),
  reason: z
    .string()
    .trim()
    .min(
      10,
      "Indiquez le motif (10 caractères au moins), il sera envoyé à la personne.",
    )
    .max(1000, "1000 caractères maximum."),
});
