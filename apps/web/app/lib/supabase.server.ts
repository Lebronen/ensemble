import {
  type CookieOptions,
  createServerClient,
  parseCookieHeader,
  serializeCookieHeader,
} from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { redirect } from "react-router";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(
      `Variable d'environnement manquante : ${name} (voir apps/web/.env.example).`,
    );
  return value;
}

/**
 * Toute l'authentification passe par le serveur : les cookies de session sont httpOnly
 * (inaccessibles au JavaScript de la page, donc à l'abri d'une faille XSS), Secure en production
 * et SameSite=Lax (non envoyés par les formulaires d'autres sites).
 */
export function createSupabase(request: Request) {
  const headers = new Headers();
  const cookieDefaults = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };

  const supabase = createServerClient(
    requireEnv("SUPABASE_URL"),
    requireEnv("SUPABASE_PUBLISHABLE_KEY"),
    {
      cookieOptions: cookieDefaults,
      cookies: {
        getAll: () =>
          parseCookieHeader(request.headers.get("Cookie") ?? "").map(
            ({ name, value }) => ({ name, value: value ?? "" }),
          ),
        setAll: (
          cookies: { name: string; value: string; options: CookieOptions }[],
        ) => {
          for (const { name, value, options } of cookies) {
            headers.append(
              "Set-Cookie",
              serializeCookieHeader(name, value, {
                ...options,
                ...cookieDefaults,
              }),
            );
          }
        },
      },
    },
  );

  return { supabase, headers };
}

/**
 * Renvoie l'utilisateur connecté. `getUser` fait vérifier la session par le serveur d'authentification
 * au lieu de faire confiance au contenu du cookie.
 */
export async function getUser(
  request: Request,
): Promise<{ user: User | null } & ReturnType<typeof createSupabase>> {
  const client = createSupabase(request);
  const {
    data: { user },
  } = await client.supabase.auth.getUser();
  return { user, ...client };
}

/** Comme getUser, mais redirige vers la connexion si personne n'est connecté. */
export async function requireUser(request: Request) {
  const result = await getUser(request);
  if (!result.user) {
    const { pathname, search } = new URL(request.url);
    throw redirect(
      `/connexion?redirectTo=${encodeURIComponent(pathname + search)}`,
      { headers: result.headers },
    );
  }
  return { ...result, user: result.user };
}
