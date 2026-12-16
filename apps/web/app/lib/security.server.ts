import { networkInterfaces } from "node:os";

/** Origine publique du site. À définir en production derrière un proxy (ex. https://ensemble.fr). */
export function appOrigin(request: Request): string {
  return process.env.APP_ORIGIN ?? new URL(request.url).origin;
}

/**
 * Adresse utilisée dans les liens envoyés par e-mail (confirmation, mot de passe oublié).
 * 1. PUBLIC_URL si elle est définie (ex. http://192.168.1.25:5173, ou le domaine en production) ;
 * 2. en développement, si l'on passe par localhost, l'adresse de ce PC sur le réseau local,
 *    pour que le lien s'ouvre aussi sur les autres appareils ;
 * 3. sinon, l'adresse utilisée pour faire la demande.
 */
export function publicUrl(request: Request): string {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, "");
  const origin = new URL(appOrigin(request));
  if (
    process.env.NODE_ENV !== "production" &&
    LOCAL_HOSTS.has(origin.hostname)
  ) {
    const lan = localNetworkAddress();
    if (lan) origin.hostname = lan;
    else
      console.warn(
        "[e-mails] Adresse réseau de ce PC introuvable : les liens pointeront vers localhost. Cartes vues :",
        describeInterfaces(),
      );
  }
  if (process.env.NODE_ENV !== "production")
    console.info(`[e-mails] Liens envoyés vers ${origin.origin}`);
  return origin.origin;
}

/** Résumé des cartes réseau (nom et adresses IPv4), pour le diagnostic. */
function describeInterfaces(): string {
  return Object.entries(networkInterfaces())
    .map(
      ([name, addresses]) =>
        `${name} = ${
          (addresses ?? [])
            .filter((a) => a.family === "IPv4")
            .map((a) => a.address)
            .join(", ") || "-"
        }`,
    )
    .join(" | ");
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Adresse IPv4 de ce PC sur le réseau domestique (box), en ignorant les cartes virtuelles (WSL, Docker). */
function localNetworkAddress(): string | null {
  const candidates = Object.entries(networkInterfaces())
    .filter(
      ([name]) =>
        !/vethernet|virtual|vmware|docker|wsl|loopback|hyper-v/i.test(name),
    )
    .flatMap(([, addresses]) => addresses ?? [])
    .filter((a) => a.family === "IPv4" && !a.internal)
    .map((a) => a.address);
  return (
    candidates.find((a) => a.startsWith("192.168.")) ??
    candidates.find((a) => a.startsWith("10.")) ??
    null
  );
}

/**
 * Protection CSRF : refuse toute requête de modification qui ne vient pas d'une page du site.
 * Complète les cookies SameSite=Lax.
 */
export function assertSameOrigin(request: Request) {
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  const origin = request.headers.get("Origin");
  if (
    (fetchSite && fetchSite !== "same-origin") ||
    origin !== appOrigin(request)
  ) {
    throw new Response("Requête refusée", { status: 403 });
  }
}

/** N'accepte que des chemins internes, pour éviter les redirections vers un site tiers. */
export function safeRedirect(
  target: FormDataEntryValue | string | null | undefined,
  fallback = "/",
): string {
  if (
    typeof target !== "string" ||
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target.startsWith("/\\")
  ) {
    return fallback;
  }
  return target;
}
