import {
  NOTIFICATION_SETTINGS,
  type NotificationSetting,
} from "@app/shared/notifications";
import { useFetcher } from "react-router";
import type { NotificationSettingsResult } from "~/routes/api-notifications";

/** Choix des notifications par e-mail, enregistrés dès qu'une case change. */
export function NotificationSettings({
  values,
}: {
  values: Record<NotificationSetting, boolean>;
}) {
  const fetcher = useFetcher<NotificationSettingsResult>();
  const saving = fetcher.state !== "idle";
  return (
    <fetcher.Form
      method="post"
      action="/api/notifications"
      onChange={(e) => fetcher.submit(e.currentTarget)}
      className="space-y-3"
    >
      {NOTIFICATION_SETTINGS.map((s) => (
        <label key={s.id} className="flex items-start gap-3">
          <input
            type="checkbox"
            name={s.id}
            defaultChecked={values[s.id]}
            className="mt-1 size-4 shrink-0 accent-amber-500"
          />
          <span>
            <span className="text-sm">{s.label}</span>
            {"hint" in s && s.hint && (
              <span className="block text-xs text-muted">{s.hint}</span>
            )}
          </span>
        </label>
      ))}
      <p aria-live="polite" className="h-5 text-xs text-muted">
        {saving
          ? "Enregistrement…"
          : fetcher.data?.ok
            ? "Enregistré."
            : fetcher.data?.error}
      </p>
      <noscript>
        <button
          type="submit"
          className="rounded-md border border-line px-3 py-1 text-sm"
        >
          Enregistrer
        </button>
      </noscript>
    </fetcher.Form>
  );
}
