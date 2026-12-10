/** Origine publique du site. À définir en production derrière un proxy (ex. https://ensemble.fr). */
export function appOrigin(request: Request): string {
  return process.env.APP_ORIGIN ?? new URL(request.url).origin;
}

/**
 * Adresse utilisée dans les liens envoyés par e-mail (confirmation, mot de passe oublié).
 * PUBLIC_URL permet de la fixer, pour qu'un lien fonctionne sur tous les appareils (ex. http://192.168.1.25:5173).
 */
export function publicUrl(request: Request): string {
  return (process.env.PUBLIC_URL ?? appOrigin(request)).replace(/\/+$/, "");
}

/**
 * Protection CSRF : refuse toute requête de modification qui ne vient pas d'une page du site.
 * Complète les cookies SameSite=Lax.
 */
export function assertSameOrigin(request: Request) {
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  const origin = request.headers.get("Origin");
  if ((fetchSite && fetchSite !== "same-origin") || origin !== appOrigin(request)) {
    throw new Response("Requête refusée", { status: 403 });
  }
}

/** N'accepte que des chemins internes, pour éviter les redirections vers un site tiers. */
export function safeRedirect(target: FormDataEntryValue | string | null | undefined, fallback = "/"): string {
  if (typeof target !== "string" || !target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\")) {
    return fallback;
  }
  return target;
}
