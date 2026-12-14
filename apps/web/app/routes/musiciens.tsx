import { DEFAULT_RADIUS_KM, GENRES, INSTRUMENTS, LEVELS, LIKE_MESSAGE_MAX_LENGTH, labelOf, optionLabel, RADIUS_OPTIONS } from "@app/shared";
import { computeAffinity, rankCandidates, type SwipeRecord } from "@app/shared/matching";
import { Flag, Heart, MapPin, MessageCircle, Sparkles, X } from "lucide-react";
import { ReportDialog } from "~/components/safety";
import { useCallback, useEffect, useId, useState } from "react";
import { data, Form, Link, useLoaderData, useNavigate, useRevalidator, useSearchParams, useSubmit } from "react-router";
import { ProfileMedia } from "~/components/profile-media";
import { mediaByProfile } from "~/lib/media.server";
import { AdCard } from "~/components/ad-card";
import { adFeed, rankAdsFor } from "~/lib/ads.server";
import { requireUser } from "~/lib/supabase.server";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/musiciens";
import type { SwipeResponse } from "./api-swipe";

export const meta: Route.MetaFunction = () => [{ title: "Trouver des musiciens" }];

type View = "decouverte" | "liste";
type CandidateRow = {
  id: string;
  first_name: string;
  instruments: string[];
  looking_for: string[];
  in_band: boolean;
  bio: string;
  city: string | null;
  distance_km: number | null;
  created_at: string;
  my_action: "like" | "pass" | null;
  genres: string[];
  instrument_levels: Record<string, string>;
  goals: string[];
  repertoire: string[];
  availability: string[];
};
type MatchRow = {
  id: string;
  first_name: string;
  instruments: string[];
  city: string | null;
  their_message: string | null;
  my_message: string | null;
};
type IncomingRow = {
  id: string;
  first_name: string;
  instruments: string[];
  looking_for: string[];
  in_band: boolean;
  bio: string;
  city: string | null;
  message: string | null;
  genres: string[];
  instrument_levels: Record<string, string>;
  goals: string[];
  repertoire: string[];
  availability: string[];
};

/** Rayon choisi dans l'URL, sinon celui enregistré sur le profil (`fallback`). */
function parseRadius(value: string | null, fallback: number | null = DEFAULT_RADIUS_KM): number | null {
  if (value === "tout") return null;
  const n = Number(value);
  return value !== null && RADIUS_OPTIONS.includes(n as (typeof RADIUS_OPTIONS)[number]) ? n : fallback;
}

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, user, headers } = await requireUser(request);
  const url = new URL(request.url);
  const view: View = url.searchParams.get("vue") === "liste" ? "liste" : "decouverte";
  const instrument = url.searchParams.get("instrument") ?? "";
  const band = url.searchParams.get("groupe") ?? "";
  const genre = url.searchParams.get("style") ?? "";
  const level = url.searchParams.get("niveau") ?? "";

  const [meResult, historyResult, matchesResult, incomingResult] = await Promise.all([
    supabase.from("profiles").select("instruments, looking_for, in_band, city, search_radius_km, genres, instrument_levels, goals, repertoire, availability").eq("id", user.id).single(),
    supabase
      .from("swipes")
      .select("action, target:profiles!swipes_target_id_fkey(instruments)")
      .order("updated_at", { ascending: false })
      .limit(500),
    supabase.rpc("my_matches"),
    supabase.rpc("incoming_likes"),
  ]);
  if (meResult.error) throw meResult.error;

  const me = meResult.data as {
    instruments: string[];
    looking_for: string[];
    in_band: boolean;
    city: string | null;
    search_radius_km: number | null;
    genres: string[];
    instrument_levels: Record<string, string>;
    goals: string[];
    repertoire: string[];
    availability: string[];
  };
  const radius = parseRadius(url.searchParams.get("rayon"), me.search_radius_km);
  const candidatesQuery = await supabase.rpc("discovery_candidates", {
    p_radius_km: radius,
    p_include_swiped: view === "liste",
    p_limit: 300,
  });
  if (candidatesQuery.error) throw candidatesQuery.error;
  const history: SwipeRecord[] = ((historyResult.data ?? []) as unknown as Array<{ action: "like" | "pass"; target: { instruments: string[] } | null }>)
    .filter((h) => h.target)
    .map((h) => ({ action: h.action, instruments: h.target?.instruments ?? [] }));

  const rows = (candidatesQuery.data ?? []) as CandidateRow[];
  const ranked = rankCandidates(
    {
      id: user.id,
      instruments: me.instruments,
      lookingFor: me.looking_for,
      inBand: me.in_band,
      genres: me.genres,
      instrumentLevels: me.instrument_levels,
      goals: me.goals,
      repertoire: me.repertoire,
      availability: me.availability,
    },
    rows.map((r) => ({ ...r, instrumentLevels: r.instrument_levels, lookingFor: r.looking_for, inBand: r.in_band, distanceKm: r.distance_km, createdAt: r.created_at })),
    computeAffinity(history),
  )
    .filter((c) => view === "decouverte" || !instrument || c.instruments.includes(instrument))
    .filter((c) => view === "decouverte" || !band || c.inBand === (band === "oui"))
    .filter((c) => view === "decouverte" || !genre || c.genres.includes(genre))
    // Niveau sur l'instrument filtré, ou sur au moins un de ses instruments.
    .filter((c) => view === "decouverte" || !level || (instrument ? c.instrumentLevels[instrument] === level : Object.values(c.instrumentLevels).includes(level)))
    .slice(0, view === "decouverte" ? 20 : 60);

  const incomingRows = (incomingResult.data ?? []) as IncomingRow[];
  // Annonces qui recherchent ce que l'on joue : les plus pertinentes s'affichent au-dessus des profils.
  const suggestedAds = rankAdsFor(
    { id: user.id, instruments: me.instruments, lookingFor: me.looking_for, inBand: me.in_band, genres: me.genres, instrumentLevels: me.instrument_levels },
    // Sur cette page, seulement les annonces de mise en relation (musiciens, groupes, concerts).
    (await adFeed(supabase, radius)).filter((r) => r.category === "musique" || r.category === "prestations"),
  ).slice(0, 4);
  const media = await mediaByProfile(supabase, [...ranked.map((c) => c.id), ...incomingRows.map((r) => r.id)]);

  return data(
    {
      view,
      radius,
      instrument,
      band,
      genre,
      level,
      suggestedAds,
      hasCity: Boolean(me.city),
      matches: (matchesResult.data ?? []) as MatchRow[],
      incoming: incomingRows.map((r) => ({
        id: r.id,
        firstName: r.first_name,
        instruments: r.instruments,
        lookingFor: r.looking_for,
        inBand: r.in_band,
        bio: r.bio,
        city: r.city,
        message: r.message,
        genres: r.genres,
        instrumentLevels: r.instrument_levels,
        goals: r.goals,
        repertoire: r.repertoire,
        availability: r.availability,
        reasons: [] as string[],
        myAction: null as "like" | "pass" | null,
        media: media[r.id] ?? [],
      })),
      candidates: ranked.map((c) => ({
        id: c.id,
        firstName: c.first_name,
        instruments: c.instruments,
        lookingFor: c.lookingFor,
        inBand: c.inBand,
        bio: c.bio,
        city: c.city,
        genres: c.genres,
        instrumentLevels: c.instrumentLevels,
        goals: c.goals,
        repertoire: c.repertoire,
        availability: c.availability,
        reasons: c.reasons,
        myAction: c.my_action,
        media: media[c.id] ?? [],
      })),
    },
    { headers },
  );
}

type Card = Route.ComponentProps["loaderData"]["candidates"][number];
type Incoming = Route.ComponentProps["loaderData"]["incoming"][number];
type SwipeFn = (card: { id: string; firstName: string }, action: "like" | "pass", message?: string) => Promise<boolean>;

async function sendSwipe(target: string, action: "like" | "pass", message = ""): Promise<SwipeResponse> {
  try {
    const response = await fetch("/api/swipe", { method: "POST", body: new URLSearchParams({ target, action, message }) });
    return (await response.json()) as SwipeResponse;
  } catch {
    return { ok: false, error: "Connexion impossible. Réessayez." };
  }
}

export default function Musicians({ loaderData }: Route.ComponentProps) {
  const { view, candidates, matches, incoming, hasCity, suggestedAds } = loaderData;
  const [match, setMatch] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const swipe = useCallback<SwipeFn>(async (card, action, message) => {
    const result = await sendSwipe(card.id, action, message);
    if (!result.ok) setError(result.error);
    else if (result.matched) setMatch({ id: card.id, name: card.firstName });
    return result.ok;
  }, []);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Trouver des musiciens</h1>
          <p className="mt-1 text-muted">Des profils classés selon ce que vous cherchez, ce qu'ils cherchent et la distance.</p>
        </div>
        <Toolbar />
      </header>

      {!hasCity && (
        <p className="mt-6 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          Indiquez votre ville sur{" "}
          <Link to="/mon-profil" className="underline">
            Mon profil
          </Link>{" "}
          pour voir en priorité les musiciens proches de chez vous.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-6 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      {incoming.length > 0 && <IncomingLikes incoming={incoming} onSwipe={swipe} />}
      {matches.length > 0 && <Matches matches={matches} />}
      {suggestedAds.length > 0 && (
        <section aria-labelledby="ads-for-you" className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="ads-for-you" className="text-lg font-semibold">
              Annonces pour vous
            </h2>
            <Link to="/annonces" className="text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
              Toutes les annonces
            </Link>
          </div>
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {suggestedAds.map((ad) => (
              <li key={ad.id}>
                <AdCard ad={ad} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8">
        {view === "decouverte" ? <Discovery candidates={candidates} onSwipe={swipe} /> : <List candidates={candidates} onSwipe={swipe} />}
      </div>

      {match && <MatchDialog id={match.id} name={match.name} onClose={() => setMatch(null)} />}
    </div>
  );
}

function Toolbar() {
  const { view, radius, instrument, band, genre, level } = useLoaderData<typeof loader>();
  const submit = useSubmit();
  const [searchParams] = useSearchParams();
  const tab = (v: View) => {
    const params = new URLSearchParams(searchParams);
    params.set("vue", v);
    return `?${params}`;
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <nav aria-label="Mode d'affichage" className="flex rounded-md border border-line p-0.5 text-sm">
        {(["decouverte", "liste"] as const).map((v) => (
          <Link
            key={v}
            to={tab(v)}
            aria-current={view === v ? "page" : undefined}
            className={cn("rounded px-3 py-1.5", view === v ? "bg-line text-ink" : "text-muted hover:text-ink")}
          >
            {v === "decouverte" ? "Découverte" : "Liste"}
          </Link>
        ))}
      </nav>
      <Form method="get" onChange={(e) => submit(e.currentTarget, { replace: true })} className="flex flex-wrap gap-2 text-sm">
        <input type="hidden" name="vue" value={view} />
        <Select label="Rayon" name="rayon" defaultValue={radius === null ? "tout" : String(radius)}>
          {RADIUS_OPTIONS.map((r) => (
            <option key={String(r)} value={r === null ? "tout" : r}>
              {r === null ? "Toute la France" : `${r} km`}
            </option>
          ))}
        </Select>
        {view === "liste" && (
          <>
            <Select label="Instrument" name="instrument" defaultValue={instrument}>
              <option value="">Tous les instruments</option>
              {INSTRUMENTS.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </Select>
            <Select label="Style" name="style" defaultValue={genre}>
              <option value="">Tous les styles</option>
              {GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </Select>
            <Select label="Niveau" name="niveau" defaultValue={level}>
              <option value="">Tous les niveaux</option>
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
            <Select label="Groupe" name="groupe" defaultValue={band}>
              <option value="">Avec ou sans groupe</option>
              <option value="oui">Déjà dans un groupe</option>
              <option value="non">Sans groupe</option>
            </Select>
          </>
        )}
        <noscript>
          <button type="submit" className="rounded-md border border-line px-3 py-1.5">
            Filtrer
          </button>
        </noscript>
      </Form>
    </div>
  );
}

function Select({ label, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">{label}</span>
      <select {...props} className="rounded-md border border-line bg-panel px-2 py-1.5 text-ink">
        {children}
      </select>
    </label>
  );
}

/** Mode découverte : un profil à la fois, comme une appli de rencontre. Flèches ← et → du clavier. */
function Discovery({ candidates, onSwipe }: { candidates: Card[]; onSwipe: SwipeFn }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [composing, setComposing] = useState(false);
  const revalidator = useRevalidator();
  const queue = candidates.filter((c) => !done.has(c.id));
  const current = queue[0];

  const act = useCallback(
    (action: "like" | "pass", message?: string) => {
      if (!current) return;
      const remaining = queue.length - 1;
      setComposing(false);
      setDone((d) => new Set(d).add(current.id));
      void onSwipe(current, action, message).then((ok) => {
        if (!ok) {
          setDone((d) => {
            const next = new Set(d);
            next.delete(current.id);
            return next;
          });
        } else if (remaining <= 3) {
          // Presque plus de profils dans la file : on en recharge (au plus une fois par choix).
          void revalidator.revalidate();
        }
      });
    },
    [current, onSwipe, queue.length, revalidator],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (composing) return;
      if (e.target instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (e.key === "ArrowLeft") act("pass");
      if (e.key === "ArrowRight") act("like");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, composing]);

  if (!current) {
    return (
      <div className="rounded-xl border border-line bg-panel p-10 text-center">
        <p className="text-lg font-medium">Vous avez vu tous les profils pour le moment.</p>
        <p className="mt-2 text-muted">Élargissez le rayon de recherche, ou revenez plus tard : de nouveaux musiciens s'inscrivent chaque jour.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <ProfileCard card={current} large />
      {composing ? (
        <LikeComposer key={current.id} name={current.firstName} onSend={(m) => act("like", m)} onCancel={() => setComposing(false)} />
      ) : (
      <div className="mt-5 flex justify-center gap-6">
        <button
          type="button"
          onClick={() => act("pass")}
          aria-label={`Passer ${current.firstName}`}
          className="flex size-16 items-center justify-center rounded-full border border-line bg-panel text-muted transition hover:border-red-400 hover:text-red-400"
        >
          <X size={28} />
        </button>
        <button
          type="button"
          onClick={() => setComposing(true)}
          aria-label={`Intéressé par ${current.firstName}`}
          className="flex size-16 items-center justify-center rounded-full bg-accent text-black transition hover:brightness-110"
        >
          <Heart size={28} />
        </button>
      </div>
      )}
      {!composing && <p className="mt-3 text-center text-xs text-muted">Raccourcis : ← passer, → intéressé sans message</p>}
    </div>
  );
}

/** Mode liste : tous les profils classés par pertinence, avec filtres. */
function List({ candidates, onSwipe }: { candidates: Card[]; onSwipe: SwipeFn }) {
  const [choices, setChoices] = useState<Record<string, "like" | "pass" | null>>({});
  const [composingFor, setComposingFor] = useState<string | null>(null);

  if (candidates.length === 0) {
    return <p className="rounded-xl border border-line bg-panel p-10 text-center text-muted">Aucun profil ne correspond à ces filtres.</p>;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {candidates.map((card) => {
        const choice = choices[card.id] !== undefined ? choices[card.id] : card.myAction;
        const send = async (next: "like" | "pass", message?: string) => {
          setComposingFor(null);
          setChoices((c) => ({ ...c, [card.id]: next }));
          if (!(await onSwipe(card, next, message))) setChoices((c) => ({ ...c, [card.id]: choice }));
        };
        return (
          <li key={card.id}>
            <ProfileCard card={card}>
              {composingFor === card.id ? (
                <LikeComposer name={card.firstName} onSend={(m) => send("like", m)} onCancel={() => setComposingFor(null)} />
              ) : (
              <button
                type="button"
                onClick={() => (choice === "like" ? send("pass") : setComposingFor(card.id))}
                aria-pressed={choice === "like"}
                className={cn(
                  "mt-4 flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
                  choice === "like" ? "bg-accent text-black" : "border border-line text-ink hover:border-accent",
                )}
              >
                <Heart size={16} className={choice === "like" ? "fill-current" : undefined} />
                {choice === "like" ? "Intéressé" : "Je suis intéressé"}
              </button>
              )}
            </ProfileCard>
          </li>
        );
      })}
    </ul>
  );
}

function ProfileCard({ card, large = false, children }: { card: Card; large?: boolean; children?: React.ReactNode }) {
  return (
    <article className={cn("h-full rounded-xl border border-line bg-panel", large ? "p-6" : "p-4")}>
      {card.media.length > 0 && (
        <div className="mb-4">
          <ProfileMedia media={card.media} name={card.firstName} compact={!large} />
        </div>
      )}
      <div className="flex items-start justify-between gap-3">
        <h2 className={cn("font-semibold", large ? "text-2xl" : "text-lg")}>{card.firstName}</h2>
        {card.city && (
          <span className="flex items-center gap-1 text-sm text-muted">
            <MapPin size={14} aria-hidden />
            {card.city}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">
        {card.instruments
          .map((i) => {
            const level = card.instrumentLevels[i];
            return level ? `${labelOf(i)} (${optionLabel(level).toLowerCase()})` : labelOf(i);
          })
          .join(", ")}
        {card.inBand ? " · dans un groupe" : ""}
      </p>
      {card.genres.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Styles">
          {card.genres.map((g) => (
            <li key={g} className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">
              {optionLabel(g)}
            </li>
          ))}
        </ul>
      )}
      {(card.goals.length > 0 || card.repertoire.length > 0 || card.availability.length > 0) && (
        <p className="mt-2 text-xs text-muted">
          {[card.goals, card.repertoire, card.availability]
            .filter((list) => list.length > 0)
            .map((list) => list.map(optionLabel).join(", "))
            .join(" · ")}
        </p>
      )}
      <p className="mt-3 text-sm">
        <span className="text-muted">Recherche : </span>
        {card.lookingFor.map(labelOf).join(", ")}
      </p>
      {card.bio && <p className={cn("mt-3 whitespace-pre-line text-sm", !large && "line-clamp-4")}>{card.bio}</p>}
      {card.reasons.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Pourquoi ce profil">
          {card.reasons.map((r) => (
            <li key={r} className="flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 text-xs text-amber-200">
              <Sparkles size={12} aria-hidden />
              {r}
            </li>
          ))}
        </ul>
      )}
      {children}
    </article>
  );
}

function Matches({ matches }: { matches: MatchRow[] }) {
  return (
    <section className="mt-8" aria-labelledby="matches-title">
      <h2 id="matches-title" className="text-sm font-medium text-muted">
        Vos matchs ({matches.length})
      </h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {matches.map((m) => (
          <li key={m.id}>
            <Link to={`/messages/${m.id}`} className="block rounded-2xl border border-accent/50 bg-accent/10 px-3 py-1.5 text-sm hover:bg-accent/20">
            <span className="font-medium">{m.first_name}</span>
            <span className="text-muted">
              {" "}
              · {m.instruments.map(labelOf).join(", ")}
              {m.city ? ` · ${m.city}` : ""}
            </span>
            {m.their_message && <span className="mt-1 block text-xs italic text-muted">« {m.their_message} »</span>}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Cliquez sur un match pour lui écrire.</p>
    </section>
  );
}

function MatchDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-title"
        className="w-full max-w-sm rounded-2xl border border-accent/50 bg-panel p-8 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Heart size={40} className="mx-auto fill-accent text-accent" aria-hidden />
        <h2 id="match-title" className="mt-4 text-2xl font-semibold">
          C'est un match !
        </h2>
        <p className="mt-2 text-muted">Vous et {name} êtes intéressés l'un par l'autre.</p>
        <button
          type="button"
          autoFocus
          onClick={() => navigate(`/messages/${id}`)}
          className="mt-6 w-full rounded-md bg-accent px-4 py-2.5 font-medium text-black"
        >
          Écrire à {name}
        </button>
        <button type="button" onClick={onClose} className="mt-2 w-full rounded-md px-4 py-2 text-sm text-muted hover:text-ink">
          Continuer à découvrir
        </button>
      </div>
    </div>
  );
}

/** Message facultatif joint au like, comme sur Hinge. */
function LikeComposer({ name, onSend, onCancel }: { name: string; onSend: (message: string) => void; onCancel: () => void }) {
  const [message, setMessage] = useState("");
  const id = useId();
  return (
    <form
      className="mt-4 rounded-xl border border-accent/40 bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSend(message.trim());
      }}
    >
      <label htmlFor={id} className="mb-2 flex items-center gap-2 text-sm font-medium">
        <MessageCircle size={16} aria-hidden />
        Un mot pour {name} ? <span className="font-normal text-muted">(facultatif)</span>
      </label>
      <textarea
        id={id}
        autoFocus
        rows={2}
        maxLength={LIKE_MESSAGE_MAX_LENGTH}
        value={message}
        onChange={(e) => setMessage(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onSend(message.trim());
          if (e.key === "Escape") onCancel();
        }}
        placeholder="Ex. : J'adore ton répertoire, on se fait une session ?"
        className="w-full resize-none rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink outline-none placeholder:text-muted focus:border-accent"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-muted">
          {message.length} / {LIKE_MESSAGE_MAX_LENGTH}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-md px-3 py-1.5 text-sm text-muted hover:text-ink">
            Annuler
          </button>
          <button type="submit" className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black hover:brightness-110">
            <Heart size={14} aria-hidden />
            {message.trim() ? "Envoyer" : "Liker sans message"}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Personnes qui vous ont liké, avec leur message : un like en retour crée le match. */
function IncomingLikes({ incoming, onSwipe }: { incoming: Incoming[]; onSwipe: SwipeFn }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [composingFor, setComposingFor] = useState<string | null>(null);
  const [reporting, setReporting] = useState<Incoming | null>(null);
  const visible = incoming.filter((i) => !hidden.has(i.id));
  if (visible.length === 0) return null;

  const answer = async (person: Incoming, action: "like" | "pass", message?: string) => {
    setComposingFor(null);
    setHidden((h) => new Set(h).add(person.id));
    if (!(await onSwipe(person, action, message))) {
      setHidden((h) => {
        const next = new Set(h);
        next.delete(person.id);
        return next;
      });
    }
  };

  return (
    <section className="mt-8" aria-labelledby="incoming-title">
      <h2 id="incoming-title" className="text-sm font-medium text-muted">
        Ils s'intéressent à vous ({visible.length})
      </h2>
      <ul className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((person) => (
          <li key={person.id}>
            <ProfileCard card={person}>
              {person.message && (
                <p className="mt-4 rounded-xl rounded-tl-sm bg-accent/15 px-3 py-2 text-sm">
                  <span className="sr-only">Message de {person.firstName} : </span>
                  {person.message}
                </p>
              )}
              <button
                type="button"
                onClick={() => setReporting(person)}
                className="mt-3 flex items-center gap-1 text-xs text-muted hover:text-red-300"
              >
                <Flag size={12} aria-hidden /> Signaler
              </button>
              {composingFor === person.id ? (
                <LikeComposer name={person.firstName} onSend={(m) => answer(person, "like", m)} onCancel={() => setComposingFor(null)} />
              ) : (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => answer(person, "pass")}
                    className="flex-1 rounded-md border border-line px-3 py-2 text-sm text-muted hover:text-ink"
                  >
                    Passer
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposingFor(person.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110"
                  >
                    <Heart size={14} aria-hidden />
                    Liker en retour
                  </button>
                </div>
              )}
            </ProfileCard>
          </li>
        ))}
      </ul>
      {reporting && (
        <ReportDialog
          person={reporting}
          onClose={() => setReporting(null)}
          onDone={(blocked) => blocked && setHidden((h) => new Set(h).add(reporting.id))}
        />
      )}
    </section>
  );
}
