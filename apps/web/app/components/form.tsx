import { PASSWORD_MIN_LENGTH, PASSWORD_RULES } from "@app/shared";
import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useNavigation } from "react-router";
import { useI18n } from "~/lib/i18n";
import { cn } from "~/lib/utils";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-xl py-6">
      <h1 className="text-3xl font-semibold">{title}</h1>
      {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-line bg-panel px-3 py-2 text-ink outline-none placeholder:text-muted focus:border-accent aria-[invalid=true]:border-red-500";

export function FieldErrors({ id, errors }: { id: string; errors?: string[] }) {
  const { msg } = useI18n();
  if (!errors?.length) return null;
  return (
    <ul id={id} className="mt-1 text-sm text-red-400">
      {errors.map((e) => (
        <li key={e}>{msg(e)}</li>
      ))}
    </ul>
  );
}

type TextFieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  errors?: string[];
  hint?: ReactNode;
};

export function TextField({
  label,
  errors,
  hint,
  className,
  ...input
}: TextFieldProps) {
  const id = useId();
  const describedBy =
    [hint && `${id}-hint`, errors?.length && `${id}-errors`]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className={inputClass}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </div>
  );
}

/**
 * Champ mot de passe avec bouton afficher/masquer.
 * Avec `showRules`, les règles de composition s'affichent et se cochent au fil de la saisie.
 */
export function PasswordField({
  label,
  name,
  errors,
  autoComplete,
  showRules = false,
}: {
  label: string;
  name: string;
  errors?: string[];
  autoComplete: "current-password" | "new-password";
  showRules?: boolean;
}) {
  const id = useId();
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const describedBy =
    [showRules && `${id}-rules`, errors?.length && `${id}-errors`]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => setValue(e.currentTarget.value)}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          maxLength={256}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputClass, "pe-12 [&::-ms-reveal]:hidden")}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={
            visible
              ? t("common.form.hidePassword")
              : t("common.form.showPassword")
          }
          aria-controls={id}
          aria-pressed={visible}
          className="absolute inset-y-0 end-0 z-10 flex w-11 items-center justify-center rounded-e-md text-muted hover:text-ink"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {showRules && (
        <ul
          id={`${id}-rules`}
          className="mt-2 grid gap-1 text-sm sm:grid-cols-2"
        >
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(value);
            return (
              <li
                key={rule.id}
                className={cn(
                  "flex items-center gap-1.5",
                  ok ? "text-emerald-400" : "text-muted",
                )}
              >
                {ok ? (
                  <Check size={14} aria-hidden />
                ) : (
                  <Circle size={14} aria-hidden />
                )}
                {t(`errors.passwordRule.${rule.id}`, {
                  min: PASSWORD_MIN_LENGTH,
                })}
                <span className="sr-only">
                  {ok ? t("common.form.ruleOk") : t("common.form.ruleMissing")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </div>
  );
}

/** Groupe de cases à cocher présentées comme des pastilles. */
export function ChipGroup({
  legend,
  name,
  options,
  defaultValue = [],
  errors,
  hint,
}: {
  legend: string;
  name: string;
  options: ReadonlyArray<{ id: string; label: string }>;
  defaultValue?: string[];
  errors?: string[];
  hint?: string;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={errors?.length ? `${id}-errors` : undefined}>
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.id} className="relative cursor-pointer">
            <input
              type="checkbox"
              name={name}
              value={option.id}
              defaultChecked={defaultValue.includes(option.id)}
              className="peer sr-only"
            />
            <span className="inline-block rounded-full border border-line px-3 py-1 text-sm text-muted transition peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
              {option.label}
            </span>
          </label>
        ))}
      </div>
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </fieldset>
  );
}

export function RadioGroup({
  legend,
  name,
  options,
  defaultValue,
  errors,
}: {
  legend: string;
  name: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  defaultValue?: string;
  errors?: string[];
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={errors?.length ? `${id}-errors` : undefined}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={defaultValue === option.value}
              className="accent-amber-500"
            />
            {option.label}
          </label>
        ))}
      </div>
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </fieldset>
  );
}

export function TextAreaField({
  label,
  name,
  maxLength,
  defaultValue = "",
  errors,
  placeholder,
}: {
  label: string;
  name: string;
  maxLength: number;
  defaultValue?: string;
  errors?: string[];
  placeholder?: string;
}) {
  const id = useId();
  const [count, setCount] = useState(defaultValue.length);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={4}
        maxLength={maxLength}
        defaultValue={defaultValue}
        placeholder={placeholder}
        onChange={(e) => setCount(e.currentTarget.value.length)}
        aria-invalid={errors?.length ? true : undefined}
        className={cn(inputClass, "resize-y")}
      />
      <p className="mt-1 text-end text-xs text-muted">
        {count} / {maxLength}
      </p>
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </div>
  );
}

export function SubmitButton({
  children,
  pendingLabel,
}: {
  children: ReactNode;
  pendingLabel: string;
}) {
  const navigation = useNavigation();
  const pending = navigation.state === "submitting";
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-md bg-accent px-4 py-2.5 font-medium text-black transition hover:brightness-110 disabled:opacity-60"
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success";
  children: ReactNode;
}) {
  const { msg } = useI18n();
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-6 rounded-md border px-4 py-3 text-sm",
        tone === "error"
          ? "border-red-500/40 bg-red-500/10 text-red-200"
          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
      )}
    >
      {typeof children === "string" ? msg(children) : children}
    </div>
  );
}

/** Case à cocher obligatoire (consentement), jamais pré-cochée. */
export function Checkbox({
  name,
  errors,
  children,
}: {
  name: string;
  errors?: string[];
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-start gap-2 text-sm">
        <input
          id={id}
          type="checkbox"
          name={name}
          required
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? `${id}-errors` : undefined}
          className="mt-0.5 size-4 shrink-0 accent-amber-500"
        />
        <label htmlFor={id}>{children}</label>
      </div>
      <FieldErrors id={`${id}-errors`} errors={errors} />
    </div>
  );
}
