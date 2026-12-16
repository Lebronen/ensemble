/** Erreurs renvoyées par une action de formulaire. Ne contient jamais le mot de passe. */
export type FormResult<Values = Record<string, unknown>> = {
  errors?: Partial<Record<string, string[]>>;
  formError?: string;
  values?: Partial<Values>;
};

export function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function list(formData: FormData, name: string): string[] {
  return formData
    .getAll(name)
    .filter((v): v is string => typeof v === "string");
}
