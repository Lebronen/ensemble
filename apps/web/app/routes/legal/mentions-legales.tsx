import { LegalPage, V } from "~/components/legal";
import { LEGAL } from "~/lib/legal-info";

export const meta = () => [{ title: "Mentions légales" }];

export default function LegalNotice() {
  const { publisher: p, host } = LEGAL;
  return (
    <LegalPage title="Mentions légales" updated="27 décembre 2026">
      <p>
        Conformément aux articles 6-III et 19 de la loi n° 2004-575 du 21 juin
        2004 pour la confiance dans l'économie numérique (LCEN), voici les
        informations relatives à l'éditeur et à l'hébergeur du site{" "}
        {LEGAL.siteName} (<V>{LEGAL.siteUrl}</V>).
      </p>

      <h2>Éditeur</h2>
      <ul>
        <li>
          Nom : <V>{p.name}</V>
        </li>
        <li>
          Forme juridique : <V>{p.legalForm}</V>
        </li>
        <li>
          Immatriculation : <V>{p.registration}</V>
        </li>
        <li>
          Adresse : <V>{p.address}</V>
        </li>
        <li>
          Téléphone : <V>{p.phone}</V>
        </li>
        <li>
          E-mail : <V>{p.email}</V>
        </li>
        <li>
          Directeur ou directrice de la publication :{" "}
          <V>{p.publicationDirector}</V>
        </li>
      </ul>

      <h2>Hébergement</h2>
      <ul>
        <li>
          Site : <V>{host.name}</V>, <V>{host.address}</V>, <V>{host.phone}</V>
        </li>
        <li>
          Base de données et comptes : Supabase Inc.,{" "}
          <V>{LEGAL.processors[0].location}</V>
        </li>
      </ul>

      <h2>Signaler un contenu illicite</h2>
      <p>
        Chaque profil, chaque message et chaque annonce peut être signalé
        directement depuis le site. Vous pouvez aussi écrire à <V>{p.email}</V>{" "}
        en précisant le contenu concerné, son emplacement et les raisons pour
        lesquelles il vous semble illicite.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        La structure, le code et les éléments graphiques du site sont protégés
        par le droit d'auteur. Les contenus publiés par les membres (bio,
        messages) restent leur propriété ; voir les conditions d'utilisation.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Le traitement de vos données est décrit dans la{" "}
        <a href="/confidentialite">politique de confidentialité</a>.
      </p>
    </LegalPage>
  );
}
