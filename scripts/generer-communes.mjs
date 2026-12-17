/**
 * Génère apps/web/app/data/communes.tsv, la liste des communes utilisée par le champ « Ville ».
 *
 * Deux sources publiques :
 * - la liste officielle des communes (codes INSEE, noms, codes postaux, population) du paquet
 *   @etalab/decoupage-administratif (data.gouv.fr), celle qu'utilise geo.api.gouv.fr ;
 * - les coordonnées du centre de chaque commune, tirées du jeu « Communes et villes de France »
 *   de data.gouv.fr (Licence Ouverte 2.0) : https://www.data.gouv.fr/fr/datasets/6745d9ae4524d845d2138193/
 *   Fichier à télécharger : la version csv.gz de l'édition de l'année, à placer à la racine du projet.
 *
 * Usage : pnpm communes:generer communes-france-2026.csv.gz
 * La liste officielle est téléchargée depuis unpkg.com (version ETALAB_VERSION ci-dessous).
 * Pour utiliser un fichier déjà téléchargé : pnpm communes:generer communes-france-2026.csv.gz communes.json
 *
 * À relancer une fois par an (fusions de communes, nouveaux codes) en mettant à jour ETALAB_VERSION,
 * puis committer le fichier généré.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const ETALAB_VERSION = "6.1.0";
const ETALAB_URL = `https://unpkg.com/@etalab/decoupage-administratif@${ETALAB_VERSION}/data/communes.json`;

const [coordinatesFile, etalabFile] = process.argv.slice(2);
if (!coordinatesFile) {
  console.error(
    "Indiquez le fichier des coordonnées : pnpm communes:generer communes-france-2026.csv.gz",
  );
  process.exit(1);
}
const output = new URL("../apps/web/app/data/communes.tsv", import.meta.url);

/** Lecteur CSV (RFC 4180) : champs entre guillemets, guillemets doublés, virgules dans les champs. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// 1. Coordonnées du centre, par code INSEE.
const raw = readFileSync(coordinatesFile);
const text = (coordinatesFile.endsWith(".gz") ? gunzipSync(raw) : raw)
  .toString("utf8")
  .replace(/^\uFEFF/, "");
const [header, ...lines] = parseCsv(text);
const col = (name) => {
  const index = header.indexOf(name);
  if (index < 0)
    throw new Error(`Colonne absente du fichier des coordonnées : ${name}`);
  return index;
};
const C = {
  code: col("code_insee"),
  lat: col("latitude_centre"),
  lon: col("longitude_centre"),
  latMairie: col("latitude_mairie"),
  lonMairie: col("longitude_mairie"),
};
const coordinates = new Map();
for (const r of lines) {
  const lat = Number.parseFloat(r[C.lat] || r[C.latMairie]);
  const lon = Number.parseFloat(r[C.lon] || r[C.lonMairie]);
  if (Number.isFinite(lat) && Number.isFinite(lon))
    coordinates.set(r[C.code], { lat, lon });
}

// 2. Liste officielle des communes.
let official;
if (etalabFile) {
  official = JSON.parse(readFileSync(etalabFile, "utf8"));
} else {
  console.log(`Téléchargement de ${ETALAB_URL}`);
  const response = await fetch(ETALAB_URL);
  if (!response.ok)
    throw new Error(
      `Téléchargement impossible (${response.status}) : ${ETALAB_URL}`,
    );
  official = await response.json();
}

const CODE_PATTERN = /^[0-9][0-9AB][0-9]{3}$/;
const communes = official
  .filter((c) => c.type === "commune-actuelle" && CODE_PATTERN.test(c.code))
  .map((c) => ({
    code: c.code,
    name: c.nom,
    dep: c.departement ?? c.collectiviteOutremer ?? "",
    population: c.population ?? 0,
    postcodes: [...new Set(c.codesPostaux ?? [])],
    ...(coordinates.get(c.code) ?? { lat: null, lon: null }),
  }));

// 3. Communes sans coordonnées (communes nouvelles ou rétablies dans l'année) : moyenne des centres
// des communes qui partagent un de leurs codes postaux. Approximation de quelques kilomètres.
const byPostcode = new Map();
for (const c of communes) {
  if (c.lat === null) continue;
  for (const p of c.postcodes) {
    if (!byPostcode.has(p)) byPostcode.set(p, []);
    byPostcode.get(p).push(c);
  }
}
const approximated = [];
const dropped = [];
for (const c of communes) {
  if (c.lat !== null) continue;
  const neighbours = [
    ...new Set(c.postcodes.flatMap((p) => byPostcode.get(p) ?? [])),
  ];
  if (neighbours.length === 0) {
    dropped.push(`${c.code} ${c.name}`);
    continue;
  }
  c.lat = neighbours.reduce((sum, n) => sum + n.lat, 0) / neighbours.length;
  c.lon = neighbours.reduce((sum, n) => sum + n.lon, 0) / neighbours.length;
  approximated.push(`${c.code} ${c.name}`);
}

const kept = communes
  .filter((c) => c.lat !== null)
  .sort((a, b) => a.code.localeCompare(b.code));
const tsv = [
  "code\tnom\tdepartement\tpopulation\tlatitude\tlongitude\tcodes_postaux",
  ...kept.map((c) =>
    [
      c.code,
      c.name,
      c.dep,
      c.population,
      c.lat.toFixed(4),
      c.lon.toFixed(4),
      c.postcodes.join(" "),
    ].join("\t"),
  ),
].join("\n");
writeFileSync(output, `${tsv}\n`);

console.log(
  `${kept.length} communes écrites dans apps/web/app/data/communes.tsv`,
);
if (approximated.length) {
  console.log(
    `Centre approximé (${approximated.length}, codes postaux voisins) : ${approximated.join(", ")}`,
  );
}
if (dropped.length)
  console.warn(
    `Ignorées faute de coordonnées (${dropped.length}) : ${dropped.join(", ")}`,
  );
