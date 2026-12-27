import { type Locale, LOCALES } from "@app/shared/i18n";
import { Languages } from "lucide-react";
import { Form, useLocation, useSubmit } from "react-router";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";

/** Liste déroulante de la langue de l'interface ; le choix est appliqué aussitôt. */
export function LanguageSelect({
  className,
  compact = false,
}: {
  className?: string;
  /** Icône seule sur petit écran (barre latérale repliée). */
  compact?: boolean;
}) {
  const { locale, t } = useI18n();
  const location = useLocation();
  const submit = useSubmit();
  return (
    <Form
      method="post"
      action="/api/langue"
      className={cn(
        "relative flex items-center gap-2 text-sm text-muted",
        className,
      )}
    >
      <input
        type="hidden"
        name="redirectTo"
        value={location.pathname + location.search}
      />
      <Languages size={18} className="shrink-0" aria-hidden="true" />
      {/* Barre repliée : la liste, invisible, recouvre l'icône et s'ouvre en la touchant. */}
      <label
        className={cn(
          "min-w-0 flex-1",
          compact && "absolute inset-0 opacity-0 md:static md:opacity-100",
        )}
      >
        <span className="sr-only">{t("common.language.choose")}</span>
        <select
          name="locale"
          defaultValue={locale}
          key={locale}
          onChange={(e) => submit(e.currentTarget.form)}
          className="h-full w-full cursor-pointer rounded-md border border-line bg-panel px-2 py-1 text-ink"
        >
          {LOCALES.map((l) => (
            <option key={l.id} value={l.id} lang={l.id} dir={l.dir}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <noscript>
        <button type="submit" className="underline">
          OK
        </button>
      </noscript>
    </Form>
  );
}

/** Envoie le changement de langue (utilisé par la palette de commandes). */
export function useChangeLocale() {
  const submit = useSubmit();
  const location = useLocation();
  return (locale: Locale) =>
    submit(
      { locale, redirectTo: location.pathname + location.search },
      { method: "post", action: "/api/langue" },
    );
}
