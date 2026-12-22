import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

/** En-tête de page : titre, sous-titre et actions à droite. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold break-words">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mt-10", className)}>
      <h2 className="text-xl font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Pill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  /** `new` : nouveauté depuis la dernière visite (même rouge que les pastilles). */
  tone?: "neutral" | "accent" | "new";
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-full border px-2 py-0.5 text-xs",
        tone === "accent" && "border-accent/60 bg-accent/15 text-ink",
        tone === "new" && "border-red-500/60 bg-red-500/15 text-red-200",
        tone === "neutral" && "border-line text-muted",
      )}
    >
      {children}
    </span>
  );
}

/** Classes des boutons et liens-boutons. */
export const buttonClass = {
  primary:
    "inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-black transition hover:brightness-110 disabled:opacity-60",
  secondary:
    "inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm transition hover:bg-line disabled:opacity-60",
  danger:
    "inline-flex items-center gap-2 rounded-md border border-red-500/50 px-4 py-2 text-sm text-red-300 transition hover:bg-red-500/10 disabled:opacity-60",
  small:
    "inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs transition hover:bg-line disabled:opacity-60",
};

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted">
      {children}
    </p>
  );
}

export function Select({
  label,
  children,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className={cn("flex items-center gap-2", className)}>
      <span className="sr-only">{label}</span>
      <select
        {...props}
        className="rounded-md border border-line bg-panel px-2 py-1.5 text-ink"
      >
        {children}
      </select>
    </label>
  );
}
