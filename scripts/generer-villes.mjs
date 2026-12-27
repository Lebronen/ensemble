/**
 * Génère apps/web/app/data/villes.tsv, les villes hors de France proposées par le champ « Ville »
 * (les communes françaises viennent de communes.tsv, voir generer-communes.mjs).
 *
 * Source : GeoNames (https://www.geonames.org), licence Creative Commons Attribution 4.0, créditée
 * dans les mentions légales. Fichiers à télécharger sur https://download.geonames.org/export/dump/
 * et à placer, décompressés, à la racine du projet (ils sont ignorés par git) :
 * - cities1000.txt (cities1000.zip) : les localités de 1 000 habitants ou plus ;
 * - admin1CodesASCII.txt : les noms des régions (États, provinces…).
 *
 * Usage : pnpm villes:generer
 * À relancer de temps en temps (une fois par an suffit), puis committer le fichier généré.
 *
 * Colonnes produites : identifiant GeoNames, nom, code pays (ISO 3166), région, population, latitude,
 * longitude, autres noms (villes de 100 000 habitants ou plus seulement, déjà normalisés, séparés
 * par « | ») pour trouver « Londres », « Bécs » ou « 東京 ».
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (name) => {
  try {
    return readFileSync(new URL(name, root), "utf8");
  } catch {
    console.error(
      `Fichier absent : ${name}. Téléchargez-le sur https://download.geonames.org/export/dump/ et placez-le à la racine du projet.`,
    );
    process.exit(1);
  }
};

/** Pays déjà couverts par la liste des communes françaises (métropole et DROM). */
const COVERED_BY_INSEE = new Set(["FR", "GP", "MQ", "GF", "RE", "YT"]);
/** Types de lieux retenus : villes et villages, pas les quartiers ni les lieux abandonnés. */
const KEPT_FEATURES = new Set([
  "PPL",
  "PPLA",
  "PPLA2",
  "PPLA3",
  "PPLA4",
  "PPLA5",
  "PPLC",
  "PPLG",
  "PPLS",
  "PPLF",
  "PPLR",
  "PPLL",
]);
const MIN_POPULATION = 1000;
const ALT_NAMES_POPULATION = 100000;

/** Même normalisation que normalize() dans apps/web/app/lib/geo.server.ts. */
function normalize(text) {
  return text
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .map((word) => (word === "st" ? "saint" : word === "ste" ? "sainte" : word))
    .join(" ");
}

const clean = (s) => s.replace(/[\t\n|]/g, " ").trim();

const regions = new Map();
for (const line of read("admin1CodesASCII.txt").split("\n")) {
  const [code, name] = line.split("\t");
  if (code && name) regions.set(code, clean(name));
}

const rows = [];
for (const line of read("cities1000.txt").split("\n")) {
  const f = line.split("\t");
  if (f.length < 15) continue;
  const [id, name, ascii, alternates, lat, lon, , feature, country, , admin1] =
    f;
  const population = Number(f[14]) || 0;
  if (COVERED_BY_INSEE.has(country) || !KEPT_FEATURES.has(feature)) continue;
  if (population < MIN_POPULATION) continue;
  let alts = "";
  if (population >= ALT_NAMES_POPULATION) {
    const own = new Set([normalize(name), normalize(ascii)]);
    const set = new Set();
    for (const a of alternates.split(",")) {
      const n = normalize(a);
      if (n.length >= 2 && n.length <= 40 && !own.has(n)) set.add(n);
    }
    alts = [...set].join("|");
  }
  rows.push([
    id,
    clean(name),
    country,
    regions.get(`${country}.${admin1}`) ?? "",
    population,
    Number(lat).toFixed(4),
    Number(lon).toFixed(4),
    alts,
  ]);
}
rows.sort((a, b) => b[4] - a[4]);

const header =
  "id\tnom\tpays\tregion\tpopulation\tlatitude\tlongitude\tautres_noms";
writeFileSync(
  new URL("apps/web/app/data/villes.tsv", root),
  `${header}\n${rows.map((r) => r.join("\t")).join("\n")}\n`,
);
console.log(`${rows.length} villes écrites dans apps/web/app/data/villes.tsv`);
