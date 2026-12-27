import { REPORT_DETAILS_MAX_LENGTH, REPORT_REASONS } from "@app/shared";
import { Ban, Flag, MoreVertical, UserX } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";
import type { SafetyResult } from "~/routes/api-safety";

type Person = { id: string; firstName: string };

/** Fenêtre modale accessible (élément <dialog> natif : focus piégé, Échap pour fermer). */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line bg-panel p-6 text-ink backdrop:bg-black/70"
    >
      <h2 id={titleId} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </dialog>
  );
}

/** Menu « ⋮ » d'une conversation : mettre fin au contact, bloquer, signaler. */
export function SafetyMenu({
  person,
  onDone,
}: {
  person: Person;
  onDone: (blockedOrEnded: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"end" | "block" | "report" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const item =
    "flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-line";
  const { t } = useI18n();
  const name = { name: person.firstName };

  return (
    <div ref={menuRef} className="relative ms-auto">
      <button
        type="button"
        aria-label={t("messages.safety.options", name)}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-line hover:text-ink"
      >
        <MoreVertical size={18} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 z-30 mt-1 w-56 overflow-hidden rounded-lg border border-line bg-panel py-1 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => (setOpen(false), setDialog("end"))}
          >
            <UserX size={16} aria-hidden /> {t("messages.safety.endMenu")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={cn(item, "text-red-300")}
            onClick={() => (setOpen(false), setDialog("block"))}
          >
            <Ban size={16} aria-hidden /> {t("messages.safety.blockMenu", name)}
          </button>
          <button
            type="button"
            role="menuitem"
            className={cn(item, "text-red-300")}
            onClick={() => (setOpen(false), setDialog("report"))}
          >
            <Flag size={16} aria-hidden />{" "}
            {t("messages.safety.reportMenu", name)}
          </button>
        </div>
      )}
      {(dialog === "end" || dialog === "block") && (
        <ConfirmAction
          intent={dialog}
          person={person}
          onClose={() => setDialog(null)}
          onDone={() => onDone(true)}
        />
      )}
      {dialog === "report" && (
        <ReportDialog
          person={person}
          onClose={() => setDialog(null)}
          onDone={(blocked) => blocked && onDone(true)}
        />
      )}
    </div>
  );
}

function ConfirmAction({
  intent,
  person,
  onClose,
  onDone,
}: {
  intent: "end" | "block";
  person: Person;
  onClose: () => void;
  onDone: () => void;
}) {
  const fetcher = useFetcher<SafetyResult>();
  const { t, msg } = useI18n();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onDone();
  }, [fetcher.state, fetcher.data, onDone]);

  return (
    <Modal
      title={t(`messages.safety.${intent}.title`, { name: person.firstName })}
      onClose={onClose}
    >
      <p className="text-sm text-muted">
        {t(`messages.safety.${intent}.body`)}
      </p>
      {fetcher.data && !fetcher.data.ok && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {msg(fetcher.data.error)}
        </p>
      )}
      <fetcher.Form
        method="post"
        action="/api/safety"
        className="mt-6 flex justify-end gap-2"
      >
        <input type="hidden" name="intent" value={intent} />
        <input type="hidden" name="other" value={person.id} />
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-4 py-2 text-sm text-muted hover:text-ink"
        >
          {t("messages.safety.cancel")}
        </button>
        <button
          type="submit"
          disabled={fetcher.state !== "idle"}
          className="rounded-md bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-400 disabled:opacity-60"
        >
          {fetcher.state !== "idle"
            ? "…"
            : t(`messages.safety.${intent}.button`)}
        </button>
      </fetcher.Form>
    </Modal>
  );
}

/** Signaler un membre, éventuellement à propos d'un message précis. */
export function ReportDialog({
  person,
  message,
  onClose,
  onDone,
}: {
  person: Person;
  message?: { id: number; body: string };
  onClose: () => void;
  onDone?: (blocked: boolean) => void;
}) {
  const fetcher = useFetcher<SafetyResult>();
  const result = fetcher.data;
  const errors = result && !result.ok ? result.errors : undefined;
  const { t, msg, label } = useI18n();
  const name = { name: person.firstName };

  useEffect(() => {
    if (fetcher.state === "idle" && result?.ok) onDone?.(result.blocked);
  }, [fetcher.state, result, onDone]);

  if (result?.ok) {
    return (
      <Modal title={t("messages.safety.thanks")} onClose={onClose}>
        <p className="text-sm text-muted">
          {t("messages.safety.review")}{" "}
          {result.blocked ? t("messages.safety.nowBlocked", name) : ""}
        </p>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black"
          >
            {t("messages.safety.close")}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={
        message
          ? t("messages.safety.reportMessage")
          : t("messages.safety.reportPerson", name)
      }
      onClose={onClose}
    >
      {message && (
        <blockquote className="mb-4 rounded-lg bg-surface px-3 py-2 text-sm italic">
          {t("messages.conv.quote", { body: message.body })}
        </blockquote>
      )}
      <fetcher.Form method="post" action="/api/safety" className="space-y-4">
        <input type="hidden" name="intent" value="report" />
        <input type="hidden" name="other" value={person.id} />
        {message && <input type="hidden" name="messageId" value={message.id} />}
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            {t("messages.safety.reason")}
          </legend>
          <div className="space-y-1.5">
            {REPORT_REASONS.map((r) => (
              <label key={r.id} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="reason"
                  value={r.id}
                  required
                  className="accent-amber-500"
                />
                {label("reason", r.id)}
              </label>
            ))}
          </div>
          {errors?.reason && (
            <p className="mt-1 text-sm text-red-400">
              {msg(errors.reason[0] ?? "")}
            </p>
          )}
        </fieldset>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">
            {t("messages.safety.details")}
          </span>
          <textarea
            name="details"
            rows={3}
            maxLength={REPORT_DETAILS_MAX_LENGTH}
            className="w-full resize-none rounded-md border border-line bg-surface px-3 py-2 text-ink outline-none focus:border-accent"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="alsoBlock"
            defaultChecked
            className="accent-amber-500"
          />
          {t("messages.safety.alsoBlock", name)}
        </label>
        {result && !result.ok && !errors && (
          <p role="alert" className="text-sm text-red-400">
            {msg(result.error)}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-2 text-sm text-muted hover:text-ink"
          >
            {t("messages.safety.cancel")}
          </button>
          <button
            type="submit"
            disabled={fetcher.state !== "idle"}
            className="rounded-md bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-400 disabled:opacity-60"
          >
            {fetcher.state !== "idle"
              ? t("messages.safety.sending")
              : t("messages.safety.send")}
          </button>
        </div>
      </fetcher.Form>
    </Modal>
  );
}
