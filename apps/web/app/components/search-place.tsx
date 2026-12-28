import { roundPosition } from "@app/shared/geo";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigation, useSearchParams } from "react-router";
import { CityField } from "~/components/city-field";
import { buttonClass } from "~/components/page";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";

export type PlaceSource = "profile" | "position" | "city";

/**
 * Lieu autour duquel chercher : la ville du profil, la position actuelle ou une autre ville. Le
 * choix est gardé dans l'adresse de la page (`lieu`, et `position=1` après une géolocalisation).
 */
export function SearchPlace({
  source,
  label,
}: {
  source: PlaceSource;
  /** Nom de la ville autour de laquelle on cherche. */
  label: string;
}) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const pending = useNavigation().location;
  const [choosing, setChoosing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<"denied" | "failed" | null>(null);
  // Une réponse de géolocalisation arrivée après un autre choix (ou après avoir quitté la page) est
  // ignorée.
  const attempt = useRef(0);
  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );

  // La réponse de géolocalisation arrive après d'autres rendus : on lit alors les paramètres les plus
  // récents, pas ceux du moment du clic.
  const latest = useRef({ params, setParams, pathname, pending });
  latest.current = { params, setParams, pathname, pending };

  function cancelLocating() {
    attempt.current++;
    setLocating(false);
    setError(null);
  }

  function go(code: string | null, fromPosition = false) {
    const { params, setParams, pathname, pending } = latest.current;
    // Une autre page est en cours de chargement : on ne ramène pas le membre ici.
    if (pending && pending.pathname !== pathname) return;
    // Un filtre peut être en cours de chargement : il fait partie des paramètres à garder.
    const next = new URLSearchParams(pending?.search ?? params);
    next.delete("lieu");
    next.delete("position");
    if (code) next.set("lieu", code);
    if (code && fromPosition) next.set("position", "1");
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function locate() {
    cancelLocating();
    setChoosing(false);
    if (!navigator.geolocation) {
      setError("failed");
      return;
    }
    const current = attempt.current;
    const fail = (reason: "denied" | "failed") => {
      if (current !== attempt.current) return;
      setLocating(false);
      setError(reason);
    };
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        if (current !== attempt.current) return;
        try {
          const response = await fetch("/api/ville-proche", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(roundPosition(coords)),
          });
          if (!response.ok) return fail("failed");
          const city = (await response.json()) as { code: string };
          if (current !== attempt.current) return;
          setLocating(false);
          go(city.code, true);
        } catch {
          fail("failed");
        }
      },
      (e) => fail(e.code === e.PERMISSION_DENIED ? "denied" : "failed"),
      { timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }

  const choice = (active: boolean) =>
    cn(buttonClass.small, active && "border-accent bg-accent/15");

  return (
    <div className="mt-6 text-sm">
      <p aria-live="polite">
        {t("ads.place.around")} <strong>{label}</strong>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={source === "profile"}
          onClick={() => {
            cancelLocating();
            setChoosing(false);
            go(null);
          }}
          className={choice(source === "profile")}
        >
          <MapPin size={14} /> {t("ads.place.myCity")}
        </button>
        <button
          type="button"
          aria-pressed={source === "position"}
          disabled={locating}
          onClick={locate}
          className={choice(source === "position")}
        >
          <LocateFixed size={14} />{" "}
          {locating ? t("ads.place.locating") : t("ads.place.myPosition")}
        </button>
        <button
          type="button"
          aria-pressed={source === "city"}
          aria-expanded={choosing}
          onClick={() => {
            cancelLocating();
            setChoosing((c) => !c);
          }}
          className={choice(source === "city")}
        >
          <Search size={14} /> {t("ads.place.otherCity")}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-red-400">
          {t(`ads.place.${error}`)}
        </p>
      )}
      {choosing && (
        <div className="mt-3">
          <CityField
            name="lieu"
            label={t("ads.place.cityLabel")}
            onSelect={(code) => {
              setChoosing(false);
              go(code);
            }}
          />
        </div>
      )}
    </div>
  );
}
