import type { SupabaseClient } from "@supabase/supabase-js";

/** Ligne renvoyée par la fonction `moderation_reports` de la base. */
export type ModerationReport = {
  id: number;
  status: "ouvert" | "traite" | "rejete";
  reason: string;
  details: string;
  created_at: string;
  handled_at: string | null;
  handled_by: string | null;
  moderator_note: string | null;
  message_id: number | null;
  message_body: string | null;
  message_exists: boolean;
  ad_id: string | null;
  ad_title: string | null;
  ad_exists: boolean;
  reporter_id: string | null;
  reporter_name: string | null;
  reported_id: string | null;
  reported_name: string | null;
  reported_email: string | null;
  reported_suspended_until: string | null;
  reports_against: number;
};

export async function moderationReports(
  admin: SupabaseClient,
): Promise<ModerationReport[]> {
  const { data, error } = await admin.rpc("moderation_reports");
  if (error) throw error;
  return (data ?? []) as ModerationReport[];
}

/** Ajoute une ligne datée au journal interne du signalement. */
export async function appendModeratorNote(
  admin: SupabaseClient,
  reportId: number,
  author: string,
  line: string,
) {
  const { data } = await admin
    .from("reports")
    .select("moderator_note")
    .eq("id", reportId)
    .maybeSingle<{ moderator_note: string | null }>();
  const stamp = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(new Date());
  const note = [data?.moderator_note, `[${stamp}, ${author}] ${line}`]
    .filter(Boolean)
    .join("\n")
    .slice(-2000);
  await admin
    .from("reports")
    .update({ moderator_note: note })
    .eq("id", reportId);
}
