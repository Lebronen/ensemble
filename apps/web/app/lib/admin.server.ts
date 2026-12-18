import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const KEY = Symbol.for("ensemble.admin-client");
const globals = globalThis as typeof globalThis & {
  [KEY]?: SupabaseClient | null;
};

/**
 * Client Supabase du serveur, avec la clé secrète (SUPABASE_SECRET_KEY) : il contourne les règles
 * d'accès de la base. Réservé aux tâches du serveur (notifications, maintenance, modération), jamais
 * utilisé pour répondre directement à une demande d'un membre sans vérification préalable.
 * null si la clé n'est pas configurée.
 */
export function adminClient(): SupabaseClient | null {
  if (globals[KEY] === undefined) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    globals[KEY] =
      url && key
        ? createClient(url, key, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
  }
  return globals[KEY];
}
