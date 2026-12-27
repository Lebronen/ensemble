import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BandRow = {
  id: string;
  name: string;
  bio: string;
  genres: string[];
  seeking: string[];
  city: string | null;
  city_code: string | null;
  created_at: string;
};

export type MemberRow = {
  id: string;
  profile_id: string | null;
  name: string | null;
  instruments: string[];
  role: "admin" | "member";
  status: "invited" | "active";
  created_at: string;
  profile: { first_name: string } | null;
};

export const BAND_COLUMNS =
  "id, name, bio, genres, seeking, city, city_code, created_at";

export async function getBand(
  supabase: SupabaseClient,
  id: string,
): Promise<BandRow | null> {
  if (!UUID.test(id)) return null;
  const { data } = await supabase
    .from("bands")
    .select(BAND_COLUMNS)
    .eq("id", id)
    .maybeSingle<BandRow>();
  return data;
}

/** Membres d'un groupe (les invitations en attente ne sont renvoyées qu'aux administrateurs et à l'invité). */
export async function bandMembers(
  supabase: SupabaseClient,
  bandId: string,
): Promise<MemberRow[]> {
  const { data } = await supabase
    .from("band_members")
    .select(
      "id, profile_id, name, instruments, role, status, created_at, profile:profiles!band_members_profile_id_fkey(first_name)",
    )
    .eq("band_id", bandId)
    .order("created_at");
  return (data ?? []) as unknown as MemberRow[];
}

/** Nom affiché d'un membre : son prénom s'il a un compte, sinon le nom saisi. */
/** Prénom du membre inscrit ou nom saisi ; null si aucun (le site affiche alors « Membre »). */
export const memberName = (m: MemberRow): string | null =>
  m.profile?.first_name ?? m.name ?? null;

export type MyBand = {
  role: "admin" | "member";
  status: "invited" | "active";
  band: Pick<BandRow, "id" | "name" | "city" | "genres">;
};

/** Groupes de l'utilisateur, invitations comprises. */
export async function myBands(
  supabase: SupabaseClient,
  userId: string,
): Promise<MyBand[]> {
  const { data } = await supabase
    .from("band_members")
    .select("role, status, band:bands(id, name, city, genres)")
    .eq("profile_id", userId)
    .order("created_at");
  return ((data ?? []) as unknown as MyBand[]).filter((b) => b.band);
}

/** Personnes avec qui l'on est en contact (réponse à une annonce acceptée). */
export async function myContacts(
  supabase: SupabaseClient,
): Promise<Array<{ id: string; first_name: string }>> {
  const { data } = await supabase.rpc("my_contacts");
  return ((data ?? []) as Array<{ id: string; first_name: string }>).map(
    ({ id, first_name }) => ({ id, first_name }),
  );
}

/**
 * Message à afficher pour une erreur levée par une fonction de la base. Nos fonctions lèvent des messages
 * en français pour les cas prévus (droits, limites, doublons) ; les autres erreurs restent génériques.
 */
/**
 * Messages levés par les fonctions de la base (« raise exception ») et leur clé de traduction.
 * À compléter si une migration ajoute un nouveau message montré aux membres.
 */
const DB_MESSAGES: Record<string, string> = {
  "Non connecté": "db.notSignedIn",
  "Réservé aux administrateurs du groupe": "db.bandAdminsOnly",
  "Limite de médias atteinte": "db.mediaLimit",
  "Conditions non acceptées ou majorité non déclarée": "db.termsNotAccepted",
  "Vous ne pouvez inviter que vos contacts": "db.inviteContactsOnly",
  "Réponse introuvable": "db.responseNotFound",
  "Action invalide": "db.invalidAction",
  "Vous ne pouvez pas signaler votre propre annonce": "db.ownAdReport",
  "Vous ne pouvez pas répondre à votre propre annonce": "db.ownAdReply",
  "Vous faites déjà partie de ce groupe": "db.alreadyMember",
  "Vous avez déjà répondu à cette annonce": "db.alreadyReplied",
  "Vous administrez déjà 5 groupes": "db.maxBands",
  "Utilisez « Quitter le groupe »": "db.useLeave",
  "Trop de membres": "db.tooManyMembers",
  "Seul un membre inscrit et actif peut être administrateur":
    "db.adminMustBeActive",
  "Profil introuvable": "db.profileNotFound",
  "Message introuvable": "db.messageNotFound",
  "Limite de 10 annonces ouvertes atteinte": "db.maxOpenAds",
  "Le groupe doit garder au moins un administrateur": "db.keepOneAdmin",
  "Annonce introuvable": "db.adNotFound",
  "Annonce introuvable ou fermée": "db.adClosed",
};

/**
 * Message à montrer pour une erreur de la base : une clé de traduction (traduite à l'affichage par
 * `msg`). Les erreurs attendues (droits, contraintes) ont leur propre message ; les autres sont
 * journalisées et remplacées par `fallback`.
 */
export function rpcError(
  error: PostgrestError | null,
  fallback = "db.failed",
): string {
  if (!error) return fallback;
  if (["42501", "23514", "22023", "P0002", "23505"].includes(error.code)) {
    const known = DB_MESSAGES[error.message];
    if (known) return known;
  }
  console.error("Erreur de la base :", error.code, error.message);
  return fallback;
}
