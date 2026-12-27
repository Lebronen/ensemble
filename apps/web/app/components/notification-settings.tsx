import {
  NOTIFICATION_SETTINGS,
  type NotificationSetting,
} from "@app/shared/notifications";
import { useFetcher } from "react-router";
import { useI18n } from "~/lib/i18n";
import type { NotificationSettingsResult } from "~/routes/api-notifications";

/** Choix des notifications par e-mail, enregistrés dès qu'une case change. */
export function NotificationSettings({
  values,
}: {
  values: Record<NotificationSetting, boolean>;
}) {
  const fetcher = useFetcher<NotificationSettingsResult>();
  const saving = fetcher.state !== "idle";
  const { t, msg } = useI18n();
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
            <span className="text-sm">{t(`profile.notify.${s.id}.label`)}</span>
            <span className="block text-xs text-muted">
              {t(`profile.notify.${s.id}.hint`)}
            </span>
          </span>
        </label>
      ))}
      <p aria-live="polite" className="h-5 text-xs text-muted">
        {saving
          ? t("profile.notify.saving")
          : fetcher.data?.ok
            ? t("profile.notify.saved")
            : fetcher.data?.error && msg(fetcher.data.error)}
      </p>
      <noscript>
        <button
          type="submit"
          className="rounded-md border border-line px-3 py-1 text-sm"
        >
          {t("profile.notify.save")}
        </button>
      </noscript>
    </fetcher.Form>
  );
}
