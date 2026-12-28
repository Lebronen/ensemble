import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";

type Suggestion = { code: string; label: string };

/**
 * Champ ville avec autocomplétion (communes françaises et villes du monde entier).
 * Envoie le code de la ville (`name` : code INSEE, ou « gn:<id> » GeoNames hors de France) et le libellé (`${name}Label`, pour réafficher le formulaire en cas d'erreur).
 */
export function CityField({
  name,
  label,
  defaultCode = "",
  defaultLabel = "",
  errors,
  hint,
  onSelect,
}: {
  name: string;
  label?: string;
  defaultCode?: string;
  defaultLabel?: string;
  errors?: string[];
  hint?: string;
  /** Appelé quand une ville est choisie dans la liste. */
  onSelect?: (code: string) => void;
}) {
  const { t, msg } = useI18n();
  const id = useId();
  const [text, setText] = useState(defaultLabel);
  const [code, setCode] = useState(defaultCode);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const skipNextSearch = useRef(true);

  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    const query = text.trim();
    // Deux lettres au moins, ou un seul caractère chinois, japonais ou coréen (« 京 »).
    if (
      query.length < 2 &&
      !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(
        query,
      )
    ) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/communes?q=${encodeURIComponent(text)}`,
          { signal: controller.signal },
        );
        const data = response.ok
          ? ((await response.json()) as Suggestion[])
          : [];
        setSuggestions(data);
        setActive(0);
        setOpen(true);
      } catch {
        // Recherche annulée par une nouvelle frappe.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  function choose(s: Suggestion) {
    skipNextSearch.current = true;
    setText(s.label);
    setCode(s.code);
    setOpen(false);
    onSelect?.(s.code);
  }

  const listId = `${id}-list`;
  const showList = open && suggestions.length > 0;

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label ?? t("profile.city.label")}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-invalid={errors?.length ? true : undefined}
        placeholder={t("profile.city.placeholder")}
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value);
          setCode("");
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + suggestions.length) % suggestions.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            const s = suggestions[active];
            if (s) choose(s);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="w-full rounded-md border border-line bg-panel px-3 py-2 text-ink outline-none placeholder:text-muted focus:border-accent aria-[invalid=true]:border-red-500"
      />
      <input type="hidden" name={name} value={code} />
      <input type="hidden" name={`${name}Label`} value={code ? text : ""} />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-line bg-panel py-1 shadow-xl"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.code}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(s);
              }}
              className={cn(
                "cursor-pointer px-3 py-2 text-sm",
                i === active && "bg-line",
              )}
            >
              {s.label}
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      {errors?.length ? (
        <p className="mt-1 text-sm text-red-400">{msg(errors[0] ?? "")}</p>
      ) : null}
    </div>
  );
}
