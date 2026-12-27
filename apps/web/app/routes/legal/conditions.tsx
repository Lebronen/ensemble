import { LegalDocument } from "~/components/legal";
import { loadLegalText } from "~/lib/legal-texts.server";
import type { Route } from "./+types/conditions";

export const loader = ({ request }: Route.LoaderArgs) =>
  loadLegalText(request, "conditions");

export const meta = ({ data }: Route.MetaArgs) => [{ title: data?.title }];

export default function Terms({ loaderData }: Route.ComponentProps) {
  return <LegalDocument {...loaderData} />;
}
