import type { MediaKind } from "@app/shared/media";
import { data } from "react-router";
import { text } from "~/lib/forms";
import {
  deleteMedia,
  type MediaOwner,
  makeMainPhoto,
  uploadMedia,
} from "~/lib/media.server";
import { HOUR, withinLimits } from "~/lib/rate-limit.server";
import { assertSameOrigin } from "~/lib/security.server";
import { getUser } from "~/lib/supabase.server";
import type { Route } from "./+types/api-media";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: MediaKind[] = ["photo", "audio", "video"];
/** Taille maximale d'une requête d'envoi (la plus grosse vidéo autorisée, plus une marge). */
const MAX_REQUEST_BYTES = 22 * 1024 * 1024;

export type MediaResponse = { ok: true } | { ok: false; error: string };

/** Ajout, suppression et choix de la photo principale. */
export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { user, supabase, headers } = await getUser(request);
  const fail = (error: string, status: number) =>
    data<MediaResponse>({ ok: false, error }, { status, headers });
  if (!user) return fail("Connectez-vous pour continuer.", 401);

  const length = Number(request.headers.get("Content-Length") ?? "0");
  if (length > MAX_REQUEST_BYTES)
    return fail("Fichier trop lourd (20 Mo maximum).", 413);

  const formData = await request.formData();
  const intent = text(formData, "intent");
  // Médias d'un groupe ou photos d'une annonce : la base vérifie que l'on a le droit de les gérer.
  const ownerType = text(formData, "ownerType");
  const ownerId = text(formData, "ownerId");
  let owner: MediaOwner = { type: "profile", id: user.id };
  if (ownerType === "band" || ownerType === "ad") {
    if (!UUID.test(ownerId)) return fail("Requête invalide.", 400);
    owner = { type: ownerType, id: ownerId };
  } else if (ownerType) {
    return fail("Requête invalide.", 400);
  }

  if (intent === "upload") {
    const kind = text(formData, "kind") as MediaKind;
    const file = formData.get("file");
    if (!KINDS.includes(kind) || !(file instanceof File))
      return fail("Requête invalide.", 400);
    if (!withinLimits([[`media:${user.id}`, 30, HOUR]]))
      return fail("Trop d'envois. Réessayez dans une heure.", 429);
    const result = await uploadMedia(supabase, owner, kind, file);
    return result.ok
      ? data<MediaResponse>({ ok: true }, { headers })
      : fail(result.error, 400);
  }

  const id = text(formData, "id");
  if (!UUID.test(id)) return fail("Requête invalide.", 400);
  if (intent === "delete") {
    return (await deleteMedia(supabase, owner, id))
      ? data<MediaResponse>({ ok: true }, { headers })
      : fail("Suppression impossible.", 400);
  }
  if (intent === "main") {
    return (await makeMainPhoto(supabase, owner, id))
      ? data<MediaResponse>({ ok: true }, { headers })
      : fail("Modification impossible.", 400);
  }
  return fail("Requête invalide.", 400);
}

export function loader() {
  return new Response("Méthode non autorisée", { status: 405 });
}
