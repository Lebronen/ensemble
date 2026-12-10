import { redirect } from "react-router";
import { assertSameOrigin } from "~/lib/security.server";
import { createSupabase } from "~/lib/supabase.server";
import type { Route } from "./+types/deconnexion";

export async function loader() {
  return redirect("/");
}

export async function action({ request }: Route.ActionArgs) {
  assertSameOrigin(request);
  const { supabase, headers } = createSupabase(request);
  await supabase.auth.signOut({ scope: "local" });
  return redirect("/", { headers });
}
