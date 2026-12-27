import { type Locale, localeDir } from "@app/shared/i18n";
import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { useI18n } from "~/lib/i18n";
import { isTodo, LEGAL_VARS } from "~/lib/legal-info";
import { cn } from "~/lib/utils";

/**
 * Page légale : le texte (format décrit dans lib/legal-texts.server.ts) dans la langue où il est
 * écrit, avec, pour une traduction, le rappel que seule la version française fait foi.
 */
export function LegalDocument({
  source,
  locale,
  updated,
}: {
  source: string;
  locale: Locale;
  updated: string;
}) {
  const { t, fmt } = useI18n();
  const [first, ...rest] = blocks(source);
  const title = first?.startsWith("# ") ? first.slice(2).trim() : "";
  const body = title ? rest : [first, ...rest].filter(Boolean);
  return (
    <article
      lang={locale}
      dir={localeDir(locale)}
      className="mx-auto max-w-3xl py-6 leading-relaxed [&_a]:text-accent [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:ps-6"
    >
      <h1 className="text-3xl font-semibold">{title}</h1>
      <p className="!mt-2 text-sm text-muted">
        {t("common.legal.updated", { date: fmt.day(updated) })}
      </p>
      {locale !== "fr" && (
        <p className="rounded-lg border border-line bg-panel px-4 py-3 text-sm text-muted">
          {t("common.legal.frenchPrevails")}{" "}
          <Link to="?langue=fr" lang="fr" dir="ltr">
            {t("common.legal.readFrench")}
          </Link>
        </p>
      )}
      {body.map((block) => (
        // Chaque bloc d'un texte légal est unique : son texte sert de clé.
        <Fragment key={block}>{renderBlock(block)}</Fragment>
      ))}
    </article>
  );
}

/** Blocs séparés par une ligne vide. */
function blocks(source: string): string[] {
  return source
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.replace(/\s+$/, ""))
    .filter((b) => b.trim());
}

function renderBlock(block: string): ReactNode {
  if (block.startsWith("### ")) return <h3>{inline(block.slice(4))}</h3>;
  if (block.startsWith("## ")) return <h2>{inline(block.slice(3))}</h2>;
  const lines = block.split("\n");
  if (lines.every((l) => /^( {2})?- /.test(l))) return renderList(lines);
  return <p>{inline(lines.map((l) => l.trim()).join(" "))}</p>;
}

/** Liste à puces, avec un niveau d'imbrication (« - » précédé de deux espaces). */
function renderList(lines: string[]): ReactNode {
  const items: { text: string; children: string[] }[] = [];
  for (const line of lines) {
    if (line.startsWith("  - ")) items.at(-1)?.children.push(line.slice(4));
    else items.push({ text: line.slice(2), children: [] });
  }
  return (
    <ul>
      {items.map((item) => (
        <li key={item.text}>
          {inline(item.text)}
          {item.children.length > 0 && (
            <ul>
              {item.children.map((c) => (
                <li key={c}>{inline(c)}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\{(\w+)\}/g;

/** **gras**, [lien](/chemin) et repères {nom} remplacés par les valeurs légales. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = out.length;
    if (m[1] !== undefined) out.push(<strong key={key}>{inline(m[1])}</strong>);
    else if (m[2] !== undefined && m[3] !== undefined) {
      const href = m[3];
      out.push(
        href.startsWith("/") ? (
          <Link key={key} to={href}>
            {m[2]}
          </Link>
        ) : (
          <a key={key} href={href} rel="noopener noreferrer" target="_blank">
            {m[2]}
          </a>
        ),
      );
    } else {
      const value = m[4] !== undefined ? LEGAL_VARS[m[4]] : undefined;
      out.push(value === undefined ? m[0] : <V key={key}>{value}</V>);
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Affiche une valeur légale, ou un repère bien visible si elle reste à compléter. */
export function V({ children }: { children: string }) {
  if (!isTodo(children)) return <bdi>{children}</bdi>;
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
