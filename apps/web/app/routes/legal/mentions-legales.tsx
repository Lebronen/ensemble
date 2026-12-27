import { LegalDocument } from "~/components/legal";
import { loadLegalText } from "~/lib/legal-texts.server";
import type { Route } from "./+types/mentions-legales";

export const loader = ({ request }: Route.LoaderArgs) =>
  loadLegalText(request, "mentions-legales");

export const meta = ({ data }: Route.MetaArgs) => [{ title: data?.title }];

export default function LegalNotice({ loaderData }: Route.ComponentProps) {
  return <LegalDocument {...loaderData} />;
}
