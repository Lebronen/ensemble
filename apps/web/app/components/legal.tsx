import type { ReactNode } from "react";
import { Link } from "react-router";
import { useI18n } from "~/lib/i18n";
import { isTodo } from "~/lib/legal-info";
import { cn } from "~/lib/utils";

/** Mise en page commune des pages légales. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <article className="mx-auto max-w-3xl py-6 leading-relaxed [&_a]:text-accent [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:ps-6">
      <h1 className="text-3xl font-semibold">{title}</h1>
      <p className="!mt-2 text-sm text-muted">
        {t("common.legal.updated", { date: updated })}
      </p>
      {children}
    </article>
  );
}

/** Affiche une valeur légale, ou un repère bien visible si elle reste à compléter. */
export function V({ children }: { children: string }) {
  if (!isTodo(children)) return <>{children}</>;
  return (
    <mark className="rounded bg-amber-500/25 px-1 text-amber-200">
      [{children}]
    </mark>
  );
}

export function LegalLinks({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <nav
      aria-label={t("common.legal.nav")}
      className={cn(
        "flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted",
        className,
      )}
    >
      <Link to="/mentions-legales" className="hover:text-ink">
        {t("common.legal.notice")}
      </Link>
      <Link to="/confidentialite" className="hover:text-ink">
        {t("common.legal.privacy")}
      </Link>
      <Link to="/conditions" className="hover:text-ink">
        {t("common.legal.terms")}
      </Link>
    </nav>
  );
}
