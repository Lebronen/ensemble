const TIME_ZONE = "Europe/Paris";

const time = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
const dayMonth = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
});
const full = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeZone: TIME_ZONE,
});
const dayKey = new Intl.DateTimeFormat("fr-CA", { timeZone: TIME_ZONE });

/** « 14:32 » aujourd'hui, sinon « 3 déc. ». */
export function shortDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  return dayKey.format(date) === dayKey.format(now)
    ? time.format(date)
    : dayMonth.format(date);
}

export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatDay = (iso: string) => full.format(new Date(iso));
export const sameDay = (a: string, b: string) =>
  dayKey.format(new Date(a)) === dayKey.format(new Date(b));
