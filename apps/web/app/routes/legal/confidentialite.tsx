import { LegalDocument } from "~/components/legal";
import { loadLegalText } from "~/lib/legal-texts.server";
import type { Route } from "./+types/confidentialite";

export const loader = ({ request }: Route.LoaderArgs) =>
  loadLegalText(request, "confidentialite");

export const meta = ({ data }: Route.MetaArgs) => [{ title: data?.title }];

export default function Privacy({ loaderData }: Route.ComponentProps) {
  return <LegalDocument {...loaderData} />;
}
