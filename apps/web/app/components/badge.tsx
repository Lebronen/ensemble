import { useRouteLoaderData } from "react-router";
import { cn } from "~/lib/utils";
import type { Badges, loader as layoutLoader } from "~/routes/layout";

const NO_BADGES: Badges = { messages: 0, ads: 0, bands: 0, band_invites: 0 };

/** Compteurs du membre connecté, chargés par la mise en page commune (zéro pour un visiteur). */
export function useBadges(): Badges {
  return (
    useRouteLoaderData<typeof layoutLoader>("routes/layout")?.account?.badges ??
    NO_BADGES
  );
}

/** Pastille rouge posée sur une icône : un nombre (« 9+ » au-delà de 9), rien à zéro. */
export function CountBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute -top-1.5 -right-2 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] font-semibold leading-4 text-white",
        className,
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** Libellé lu par les lecteurs d'écran : « Groupes, 2 nouveautés ». */
export function badgeLabel(
  label: string,
  count: number,
  singular: string,
  plural: string,
): string {
  return count > 0
    ? `${label}, ${count} ${count > 1 ? plural : singular}`
    : label;
}
