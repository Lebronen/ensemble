import { expect, test } from "vitest";
import { bestLevel, profileUpdateSchema, resetPasswordSchema, signInSchema, signUpSchema } from "./index";

const valid = {
  firstName: "Léa",
  lastName: "N'Diaye-Martin",
  email: "  Lea.Martin@Example.fr ",
  password: "Violon&Piano7",
  passwordConfirm: "Violon&Piano7",
  instruments: ["violon", "alto"],
  lookingFor: ["piano"],
  inBand: false,
  bio: "Je cherche un pianiste pour de la musique de chambre.",
  cityCode: "78172",
  genres: ["classique", "jazz"],
  instrumentLevels: { violon: "confirme", alto: "intermediaire" },
  goals: ["concerts"],
  repertoire: ["reprises"],
  availability: ["weekend"],
  adult: true,
  acceptTerms: true,
};

test("accepte une inscription valide et normalise l'e-mail", () => {
  const result = signUpSchema.safeParse(valid);
  expect(result.success).toBe(true);
  expect(result.data?.email).toBe("lea.martin@example.fr");
});

const withPassword = (password: string) => ({ ...valid, password, passwordConfirm: password });

test("refuse un mot de passe de moins de 10 caractères", () => {
  expect(signUpSchema.safeParse(withPassword("Court7!")).success).toBe(false);
});

test("exige une majuscule, un chiffre et un caractère spécial", () => {
  expect(signUpSchema.safeParse(withPassword("violon&piano7")).success).toBe(false);
  expect(signUpSchema.safeParse(withPassword("Violon&Piano")).success).toBe(false);
  expect(signUpSchema.safeParse(withPassword("ViolonPiano7")).success).toBe(false);
});

test("refuse un mot de passe de plus de 72 octets", () => {
  expect(signUpSchema.safeParse(withPassword(`A1!${"é".repeat(36)}`)).success).toBe(false);
});

test("refuse une confirmation différente", () => {
  expect(signUpSchema.safeParse({ ...valid, passwordConfirm: "Violon&Piano8" }).success).toBe(false);
  expect(resetPasswordSchema.safeParse({ password: "Violon&Piano7", passwordConfirm: "x" }).success).toBe(false);
});

test("refuse un mot de passe qui reprend l'adresse e-mail", () => {
  expect(signUpSchema.safeParse(withPassword("Lea.Martin-2026!")).success).toBe(false);
});

test("refuse un instrument inconnu ou une liste vide", () => {
  expect(signUpSchema.safeParse({ ...valid, instruments: ["kazoo"] }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, instruments: [] }).success).toBe(false);
});

test("exige de dire si l'on est déjà dans un groupe", () => {
  expect(signUpSchema.safeParse({ ...valid, inBand: undefined }).success).toBe(false);
});

test("refuse un prénom avec des caractères spéciaux", () => {
  expect(signUpSchema.safeParse({ ...valid, firstName: "<script>" }).success).toBe(false);
});

test("la connexion exige un mot de passe", () => {
  expect(signInSchema.safeParse({ email: "a@b.fr", password: "" }).success).toBe(false);
});

test("exige une commune valide", () => {
  expect(signUpSchema.safeParse({ ...valid, cityCode: "" }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, cityCode: "2A004" }).success).toBe(true);
});

test("la modification du profil accepte un rayon et refuse un rayon inconnu", () => {
  const { email: _e, password: _p, passwordConfirm: _c, adult: _a, acceptTerms: _t, ...profile } = valid;
  const ok = profileUpdateSchema.safeParse({ ...profile, searchRadius: "tout" });
  expect(ok.success).toBe(true);
  expect(ok.data?.searchRadius).toBe(null);
  expect(profileUpdateSchema.safeParse({ ...profile, searchRadius: "25" }).data?.searchRadius).toBe(25);
  expect(profileUpdateSchema.safeParse({ ...profile, searchRadius: "30" }).success).toBe(false);
});

test("exige la majorité et l'acceptation des conditions", () => {
  expect(signUpSchema.safeParse({ ...valid, adult: false }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, acceptTerms: undefined }).success).toBe(false);
});

test("exige le profil musical complet", () => {
  expect(signUpSchema.safeParse({ ...valid, genres: [] }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, genres: ["polka"] }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, instrumentLevels: {} }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, goals: [] }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, availability: ["nuit"] }).success).toBe(false);
});

test("chaque instrument choisi doit avoir un niveau, et seulement eux", () => {
  expect(signUpSchema.safeParse({ ...valid, instrumentLevels: { violon: "confirme" } }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, instrumentLevels: { violon: "confirme", alto: "debutant", piano: "debutant" } }).success).toBe(false);
  expect(signUpSchema.safeParse({ ...valid, instrumentLevels: { violon: "expert", alto: "debutant" } }).success).toBe(false);
  expect(profileUpdateSchema.safeParse({ ...valid, searchRadius: "50", instrumentLevels: { violon: "confirme" } }).success).toBe(false);
});

test("le meilleur niveau privilégie les instruments demandés", () => {
  expect(bestLevel({ piano: "debutant", guitare: "professionnel" }, ["piano"])).toBe("debutant");
  expect(bestLevel({ piano: "debutant", guitare: "professionnel" })).toBe("professionnel");
  expect(bestLevel({ piano: "debutant" }, ["batterie"])).toBe("debutant");
  expect(bestLevel({})).toBe(null);
});
