import { describe, expect, it } from "vitest";
import {
  createTranslator,
  decodeMessage,
  mergeCatalogs,
  messageKey,
  negotiateLocale,
} from "./i18n";

describe("negotiateLocale", () => {
  it("suit l'ordre de préférence et ignore les langues non prises en charge", () => {
    expect(negotiateLocale("nl,pt-BR;q=0.8,en;q=0.9")).toBe("en");
    expect(negotiateLocale("pt-BR,en;q=0.8")).toBe("pt");
    expect(negotiateLocale("ja;q=0,de;q=0.5")).toBe("de");
  });

  it("retombe sur le français", () => {
    expect(negotiateLocale(null)).toBe("fr");
    expect(negotiateLocale("nl,sv")).toBe("fr");
  });
});

describe("traduction", () => {
  it("choisit la forme du pluriel selon la langue", () => {
    const catalog = { days: { one: "{count} day", other: "{count} days" } };
    const { t } = createTranslator("en", [catalog]);
    expect(t("days", { count: 1 })).toBe("1 day");
    expect(t("days", { count: 2 })).toBe("2 days");
  });

  it("transporte une clé et ses paramètres", () => {
    expect(decodeMessage(messageKey("errors.max", { max: 5 }))).toEqual({
      key: "errors.max",
      params: { max: 5 },
    });
    expect(decodeMessage("texte | libre")).toEqual({ key: "texte | libre" });
  });

  it("fusionne les catalogues en profondeur", () => {
    expect(mergeCatalogs({ a: { b: "1", c: "2" } }, { a: { c: "3" } })).toEqual(
      { a: { b: "1", c: "3" } },
    );
  });
});
