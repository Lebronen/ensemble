import type { MetaFunction } from "react-router";
import { metaI18n, useI18n } from "~/lib/i18n";

export const meta: MetaFunction = ({ matches }) => [
  { title: metaI18n(matches).t("home.places.title") },
];

export default function Page() {
  const { t } = useI18n();
  return <h1 className="text-3xl font-semibold">{t("home.places.title")}</h1>;
}
