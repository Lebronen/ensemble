import { createHash } from "node:crypto";

/**
 * Vérifie si un mot de passe figure dans les fuites de données connues (Have I Been Pwned).
 * Méthode k-anonymity : seuls les 5 premiers caractères de son empreinte SHA-1 quittent le serveur,
 * jamais le mot de passe. En cas d'indisponibilité du service, on laisse passer plutôt que de bloquer l'inscription.
 */
export async function isPasswordPwned(password: string): Promise<boolean> {
  const hash = createHash("sha1")
    .update(password, "utf8")
    .digest("hex")
    .toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  try {
    const response = await fetch(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        headers: { "Add-Padding": "true" },
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!response.ok) return false;
    const body = await response.text();
    return body.split("\n").some((line) => {
      const [candidate, count] = line.trim().split(":");
      return candidate === suffix && Number(count) > 0;
    });
  } catch (error) {
    console.warn("Vérification Have I Been Pwned impossible :", error);
    return false;
  }
}
