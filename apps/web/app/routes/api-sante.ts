/** Vérification de santé utilisée par l'hébergeur : le serveur répond. */
export function loader() {
  return new Response("ok", {
    headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
  });
}
