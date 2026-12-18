import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useFetcher } from "react-router";
import { buttonClass } from "~/components/page";
import { cn } from "~/lib/utils";

/**
 * Une étape du tutoriel : un texte court et, s'il y en a un, l'élément de la page à montrer
 * (repéré par son attribut `data-tutoriel`). Sans élément visible, l'encadré s'affiche au centre.
 */
export type TutorialStep = { target?: string; title: string; text: string };

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "Bienvenue sur Ensemble !",
    text: "Un tour rapide des fonctionnalités, en quelques étapes. Vous pouvez le passer à tout moment.",
  },
  {
    target: "/annonces",
    title: "Annonces",
    text: "Le cœur du site : musiciens et groupes, matériel, cours, concerts, salles… Toutes les annonces dans un seul fil, classées selon votre profil. Répondez-y directement depuis le fil.",
  },
  {
    target: "publier",
    title: "Publier une annonce",
    text: "Cherchez un musicien, vendez du matériel, proposez des cours ou une prestation, en votre nom ou au nom de votre groupe.",
  },
  {
    target: "/groupes",
    title: "Groupes",
    text: "Créez la page de votre groupe, invitez ses membres et publiez des annonces en son nom.",
  },
  {
    target: "/evenements",
    title: "Concerts et événements",
    text: "Bientôt : les concerts et événements musicaux près de chez vous.",
  },
  {
    target: "/lieux",
    title: "Conservatoires et magasins",
    text: "Bientôt : un annuaire des conservatoires, écoles de musique et magasins d'instruments.",
  },
  {
    target: "/messages",
    title: "Messages",
    text: "Quand l'auteur d'une annonce accepte votre réponse, une conversation s'ouvre ici.",
  },
  {
    target: "/mon-profil",
    title: "Mon profil",
    text: "Votre profil musical, vos photos, vocaux et vidéos, vos notifications et vos données.",
  },
  {
    target: "palette",
    title: "Tout à portée de main",
    text: "Ctrl + K ouvre la palette de commandes : tapez où vous voulez aller, depuis n'importe quelle page.",
  },
];

const GAP = 12;
const MARGIN = 16;

type Position = { spot: DOMRect | null; top: number; left: number };

/** Élément visible correspondant à l'étape, ou null (absent, ou masqué sur petit écran). */
function findTarget(target?: string): HTMLElement | null {
  if (!target) return null;
  const element = document.querySelector<HTMLElement>(
    `[data-tutoriel="${CSS.escape(target)}"]`,
  );
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? element : null;
}

/** Place l'encadré à droite de l'élément, sinon dessous, sinon dessus, sans sortir de l'écran. */
function computePosition(
  target: HTMLElement | null,
  box: HTMLElement,
): Position {
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!target) {
    return { spot: null, top: (vh - height) / 2, left: (vw - width) / 2 };
  }
  const spot = target.getBoundingClientRect();
  let top: number;
  let left: number;
  if (spot.right + GAP + width + MARGIN <= vw) {
    left = spot.right + GAP;
    top = spot.top + spot.height / 2 - height / 2;
  } else if (spot.bottom + GAP + height + MARGIN <= vh) {
    top = spot.bottom + GAP;
    left = spot.left;
  } else {
    top = spot.top - GAP - height;
    left = spot.left;
  }
  const clamp = (value: number, max: number) =>
    Math.min(Math.max(value, MARGIN), Math.max(MARGIN, max));
  return {
    spot,
    top: clamp(top, vh - height - MARGIN),
    left: clamp(left, vw - width - MARGIN),
  };
}

/**
 * Tutoriel de première connexion : de petits encadrés qui présentent chaque fonctionnalité.
 * On peut passer à l'étape suivante, revenir en arrière ou passer tout le tutoriel ;
 * dans les deux derniers cas, il n'est plus jamais proposé.
 */
export function Tutorial({
  steps: allSteps = TUTORIAL_STEPS,
}: {
  steps?: TutorialStep[];
}) {
  const fetcher = useFetcher();
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState(allSteps);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState<Position | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const textId = useId();

  const step = steps[index];
  const isLast = index === steps.length - 1;

  // Ouvert seulement côté navigateur : la position dépend de la page affichée. Les étapes dont
  // l'élément n'est pas visible (ex. le raccourci Ctrl + K, masqué sur téléphone) sont sautées.
  useEffect(() => {
    setSteps(allSteps.filter((s) => !s.target || findTarget(s.target)));
    setOpen(true);
  }, [allSteps]);

  const finish = useCallback(() => {
    setOpen(false);
    fetcher.submit({}, { method: "post", action: "/api/tutoriel" });
  }, [fetcher]);

  const place = useCallback(() => {
    const box = boxRef.current;
    if (!box || !step) return;
    const target = findTarget(step.target);
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
    setPosition(computePosition(target, box));
  }, [step]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    primaryRef.current?.focus();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      finish();
      return;
    }
    // Garde le focus dans l'encadré tant que le tutoriel est ouvert.
    if (event.key === "Tab" && boxRef.current) {
      const buttons = Array.from(boxRef.current.querySelectorAll("button"));
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  if (!open || !step) return null;

  const spot = position?.spot;
  return (
    <div className="fixed inset-0 z-50">
      {/* Fond : assombrit la page et bloque les clics, sauf l'élément mis en avant qui reste visible. */}
      {spot ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-lg ring-2 ring-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] transition-all duration-200"
          style={{
            top: spot.top - 4,
            left: spot.left - 4,
            width: spot.width + 8,
            height: spot.height + 8,
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-black/65" />
      )}

      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        onKeyDown={onKeyDown}
        className={cn(
          "fixed w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-line bg-panel p-4 text-ink shadow-2xl transition-[top,left] duration-200",
          // Encore invisible tant qu'il n'est pas placé, mais focalisable.
          !position && "opacity-0",
        )}
        style={
          position ? { top: position.top, left: position.left } : undefined
        }
      >
        <p className="text-xs text-muted">
          Étape {index + 1} sur {steps.length}
        </p>
        <h2 id={titleId} className="mt-1 font-semibold">
          {step.title}
        </h2>
        <p id={textId} className="mt-1 text-sm text-muted">
          {step.text}
        </p>

        <div className="mt-3 flex gap-1" aria-hidden="true">
          {steps.map((s, i) => (
            <span
              key={s.title}
              className={cn(
                "h-1 flex-1 rounded-full",
                i <= index ? "bg-accent" : "bg-line",
              )}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline"
          >
            Passer le tutoriel
          </button>
          <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex(index - 1)}
                className={buttonClass.small}
              >
                Précédent
              </button>
            )}
            <button
              ref={primaryRef}
              type="button"
              onClick={() => (isLast ? finish() : setIndex(index + 1))}
              className="inline-flex items-center rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-black transition hover:brightness-110"
            >
              {isLast ? "Terminer" : "Suivant"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
