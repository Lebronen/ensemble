import { MINIMUM_AGE } from "@app/shared";
import { LegalPage, V } from "~/components/legal";
import { LEGAL } from "~/lib/legal-info";

export const meta = () => [{ title: "Conditions d'utilisation" }];

export default function Terms() {
  return (
    <LegalPage
      title="Conditions générales d'utilisation"
      updated="18 décembre 2026"
    >
      <h2>1. Objet</h2>
      <p>
        {LEGAL.siteName} met en relation des musiciens, des groupes et des lieux
        qui souhaitent jouer ensemble. Ces conditions encadrent l'utilisation du
        service, édité par <V>{LEGAL.publisher.name}</V>. Créer un compte vaut
        acceptation de ces conditions.
      </p>

      <h2>2. Inscription</h2>
      <ul>
        <li>
          Le service est réservé aux personnes de {MINIMUM_AGE} ans et plus.
        </li>
        <li>
          Les informations fournies doivent être exactes. Un seul compte par
          personne.
        </li>
        <li>
          Vous êtes responsable de la confidentialité de votre mot de passe et
          de l'activité de votre compte.
        </li>
      </ul>

      <h2>3. Règles de conduite</h2>
      <p>Il est interdit de :</p>
      <ul>
        <li>harceler, menacer, insulter ou discriminer d'autres membres ;</li>
        <li>
          publier ou envoyer des contenus sexuels, violents, haineux ou
          illicites ;
        </li>
        <li>
          usurper l'identité d'une autre personne ou créer un faux profil ;
        </li>
        <li>
          utiliser le service à des fins de prospection commerciale, de spam ou
          d'arnaque ;
        </li>
        <li>
          collecter les données d'autres membres ou perturber le fonctionnement
          du service.
        </li>
      </ul>

      <h2>4. Modération</h2>
      <p>
        Chaque membre peut bloquer ou signaler un profil, un message ou une
        annonce. L'équipe de modération de l'éditeur examine chaque signalement
        et peut, selon la gravité : classer le signalement sans suite, supprimer
        le contenu en cause, adresser un avertissement par e-mail, suspendre le
        compte pour une durée limitée (1, 7 ou 30 jours) ou définitivement, et
        le cas échéant saisir les autorités. Pendant une suspension, le profil
        et les annonces de la personne sont masqués et ses conversations sont
        fermées ; tout réapparaît à la fin d'une suspension temporaire. La
        personne est informée par e-mail de la mesure et de son motif, et peut
        la contester en écrivant à l'adresse indiquée dans les mentions
        légales. L'éditeur n'a pas d'obligation générale de surveiller les
        contenus.
      </p>

      <h2>5. Rencontres</h2>
      <p>
        {LEGAL.siteName} facilite la mise en relation mais n'intervient pas dans
        les échanges ni les rencontres entre membres, dont chacun reste
        responsable. Pour une première rencontre, privilégiez un lieu public
        (studio de répétition, salle, café) et prévenez un proche.
      </p>

      <h2>6. Vos contenus</h2>
      <p>
        Vous restez propriétaire de ce que vous publiez (bio, messages). Vous
        autorisez l'éditeur à l'afficher sur le service, uniquement pour son
        fonctionnement et pour la durée d'existence de votre compte.
      </p>

      <h2>7. Disponibilité</h2>
      <p>
        Le service est fourni gratuitement et sans garantie de disponibilité
        permanente. Il peut évoluer, être interrompu pour maintenance ou arrêté,
        après information des membres.
      </p>

      <h2>8. Fin d'utilisation</h2>
      <p>
        Vous pouvez supprimer votre compte à tout moment depuis « Mon profil ».
        L'éditeur peut supprimer un compte qui ne respecte pas ces conditions.
      </p>

      <h2>9. Données personnelles</h2>
      <p>
        Voir la <a href="/confidentialite">politique de confidentialité</a>.
      </p>

      <h2>10. Modifications et droit applicable</h2>
      <p>
        Ces conditions peuvent être modifiées ; la nouvelle version vous sera
        présentée à votre prochaine connexion. Elles sont soumises au droit
        français. Pour toute question : <V>{LEGAL.publisher.email}</V>.
      </p>
    </LegalPage>
  );
}
