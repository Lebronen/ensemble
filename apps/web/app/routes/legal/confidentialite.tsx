import { MINIMUM_AGE } from "@app/shared";
import { LegalPage, V } from "~/components/legal";
import { LEGAL } from "~/lib/legal-info";

export const meta = () => [{ title: "Politique de confidentialité" }];

export default function Privacy() {
  const contact = LEGAL.privacyEmail;
  return (
    <LegalPage title="Politique de confidentialité" updated="27 décembre 2026">
      <p>
        Cette page explique quelles données {LEGAL.siteName} collecte, pourquoi,
        combien de temps elles sont gardées et comment exercer vos droits,
        conformément au Règlement général sur la protection des données (RGPD)
        et à la loi Informatique et Libertés.
      </p>

      <h2>1. Responsable du traitement</h2>
      <p>
        <V>{LEGAL.publisher.name}</V>, <V>{LEGAL.publisher.address}</V>. Pour
        toute question sur vos données : <V>{contact}</V>.
      </p>

      <h2>2. Données collectées</h2>
      <ul>
        <li>
          <strong>Compte :</strong> adresse e-mail, mot de passe (stocké
          uniquement sous forme d'empreinte chiffrée, que personne ne peut
          relire), prénom, nom, déclaration d'avoir {MINIMUM_AGE} ans ou plus,
          date d'acceptation des conditions.
        </li>
        <li>
          <strong>Profil :</strong> instruments, ce que vous recherchez,
          appartenance à un groupe, bio, commune et rayon de recherche. Seul le
          centre géographique de la commune est enregistré, jamais votre
          adresse. Les photos, vocaux et vidéos que vous choisissez d'ajouter ;
          les photos sont réencodées, ce qui retire leurs informations cachées
          (modèle d'appareil, date, position GPS). Les vidéos et fichiers audio
          sont conservés tels quels : évitez d'y montrer des éléments permettant
          de vous localiser.
        </li>
        <li>
          <strong>Activité :</strong> annonces publiées (avec leurs photos et
          leur prix éventuel), réponses envoyées et reçues, groupes dont vous
          êtes membre, messages échangés, personnes bloquées, signalements
          envoyés, choix de notifications par e-mail, historique des changements
          qui vous concernent dans vos groupes (rôle, retrait, suppression du
          groupe), dates de votre dernière consultation de vos annonces et de
          vos groupes (pour signaler les nouveautés), date de votre dernière
          visite connectée (une fois par jour au plus, pour appliquer la
          suppression des comptes inactifs).
        </li>
        <li>
          <strong>Modération :</strong> si un de vos contenus est signalé, le
          signalement (motif, précisions, auteur), les décisions prises et leurs
          notes, et le cas échéant la durée et le motif d'une suspension.
        </li>
        <li>
          <strong>Données techniques :</strong> cookies de session (voir la
          section 9) et adresse IP, utilisée pour limiter les tentatives
          abusives et conservée dans les journaux techniques.
        </li>
      </ul>
      <p>
        Nous ne collectons aucune donnée sensible au sens du RGPD et ne vous en
        demandons pas.
      </p>

      <h2>3. Finalités et bases légales</h2>
      <ul>
        <li>
          <strong>Fournir le service</strong> (compte, profil, groupes,
          annonces, messagerie, notifications par e-mail) : exécution du contrat
          que constituent les conditions d'utilisation (article 6.1.b du RGPD).
        </li>
        <li>
          <strong>Classer les annonces et les réponses</strong> : vos
          instruments et leur niveau, vos styles et votre commune servent à
          afficher en premier les annonces qui vous concernent, et à classer les
          réponses reçues sur vos annonces. Ce classement automatique n'a aucun
          effet juridique et ne vous empêche jamais de voir une annonce ou une
          réponse (exécution du contrat).
        </li>
        <li>
          <strong>Sécurité et modération</strong> (limitation des tentatives,
          refus des mots de passe compromis, blocages, signalements) : intérêt
          légitime à protéger les membres et le service (article 6.1.f).
        </li>
        <li>
          <strong>Obligations légales</strong> : conservation des données de
          connexion et réponse aux réquisitions des autorités (article 6.1.c).
        </li>
      </ul>
      <p>
        Vos données ne sont ni vendues, ni louées, ni utilisées à des fins
        publicitaires.
      </p>

      <h2>4. Qui voit vos données</h2>
      <ul>
        <li>
          <strong>Les autres membres connectés</strong> voient votre prénom,
          votre commune, vos instruments, votre recherche, si vous êtes dans un
          groupe, votre bio et vos photos, vocaux et vidéos. Jamais votre nom ni
          votre adresse e-mail.
        </li>
        <li>
          <strong>L'auteur d'une annonce</strong> (et les administrateurs du
          groupe qui l'a publiée) voit les réponses que vous y envoyez. Les
          membres d'un groupe sont visibles sur sa page ; le nom d'un membre
          sans compte y est saisi par un administrateur.
        </li>
        <li>
          <strong>Vos messages</strong> ne sont lisibles que par leur
          destinataire, et par l'équipe de modération quand un message lui est
          signalé.
        </li>
        <li>
          <strong>L'équipe de modération</strong>, quand vous êtes visé par un
          signalement, voit le contenu signalé, votre prénom, votre adresse
          e-mail (pour vous avertir ou vous informer d'une mesure) et le nombre
          de signalements vous visant. L'auteur d'un signalement n'est jamais
          communiqué à la personne signalée.
        </li>
        <li>
          <strong>Nos sous-traitants</strong>, liés par contrat et uniquement
          pour faire fonctionner le service :
          <ul>
            {LEGAL.processors.map((p) => (
              <li key={p.name}>
                {p.name} : {p.role} (<V>{p.location}</V>).
              </li>
            ))}
          </ul>
        </li>
      </ul>
      <p>
        Le site interroge aussi un service sans lui transmettre de donnée vous
        identifiant : Have I Been Pwned, à qui seuls les 5 premiers caractères
        de l'empreinte de votre nouveau mot de passe sont envoyés pour vérifier
        qu'il n'a pas fuité.
      </p>

      <h2>5. Transferts hors de l'Union européenne</h2>
      <p>
        L'envoi des e-mails et la réception de ceux que vous nous adressez
        passent par Google (États-Unis). Ce transfert est encadré par le cadre
        de protection des données UE–États-Unis (Data Privacy Framework),
        reconnu par la Commission européenne. Les autres données sont hébergées
        dans l'Union européenne.
      </p>

      <h2>6. Durées de conservation</h2>
      <ul>
        <li>
          <strong>Compte, profil, annonces, réponses et messages :</strong> tant
          que votre compte existe. Ils sont supprimés immédiatement quand vous
          supprimez votre compte.
        </li>
        <li>
          <strong>Titre d'une annonce supprimée :</strong> quand une annonce est
          supprimée, son titre reste visible dans les conversations qu'elle a
          ouvertes, au plus tard jusqu'à la suppression du compte de son auteur.
          Il n'est pas conservé quand l'annonce est retirée par la modération.
        </li>
        <li>
          <strong>Comptes inactifs :</strong> supprimés, avec leurs fichiers,
          après 2 ans sans aucune visite connectée, après un e-mail
          d'avertissement un mois avant. Il suffit de se connecter pour
          conserver son compte. Un compte dont l'adresse e-mail n'a jamais été
          confirmée est supprimé 30 jours après l'inscription.
        </li>
        <li>
          <strong>Signalements :</strong> supprimés automatiquement 1 an après
          leur traitement (classement ou sans suite). Un signalement visant un
          compte supprimé est conservé sans lien avec ce compte.
        </li>
        <li>
          <strong>Journaux techniques et données de connexion :</strong> 1 an au
          plus, durée prévue par la réglementation.
        </li>
        <li>
          <strong>Compteurs de tentatives :</strong> 1 heure au plus, en
          mémoire.
        </li>
      </ul>

      <h2>7. Sécurité</h2>
      <p>
        Connexions chiffrées (HTTPS), mots de passe stockés sous forme
        d'empreinte, cookies de session inaccessibles aux scripts de la page,
        règles d'accès appliquées par la base de données elle-même (chacun ne
        lit que ce qu'il a le droit de lire), limitation des tentatives et refus
        des mots de passe ayant fuité.
      </p>

      <h2>8. Vos droits</h2>
      <p>Vous disposez des droits suivants sur vos données :</p>
      <ul>
        <li>
          <strong>Accès et portabilité :</strong> « Télécharger mes données »
          sur <a href="/mon-profil">Mon profil</a> fournit l'ensemble de vos
          données dans un fichier JSON.
        </li>
        <li>
          <strong>Rectification :</strong> modifiez directement votre profil sur{" "}
          <a href="/mon-profil">Mon profil</a>.
        </li>
        <li>
          <strong>Effacement :</strong> « Supprimer mon compte » sur{" "}
          <a href="/mon-profil">Mon profil</a>, effet immédiat.
        </li>
        <li>
          <strong>Opposition et limitation</strong>, ainsi que le droit de
          définir des directives sur le sort de vos données après votre décès :
          écrivez à <V>{contact}</V>.
        </li>
      </ul>
      <p>
        Nous répondons dans un délai d'un mois. Si vous estimez que vos droits
        ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (
        <a href="https://www.cnil.fr/fr/plaintes">www.cnil.fr/fr/plaintes</a>).
      </p>

      <h2>9. Cookies</h2>
      <p>
        Le site n'utilise que des cookies{" "}
        <strong>strictement nécessaires</strong> à son fonctionnement : ceux qui
        maintiennent votre session ouverte après la connexion. Ils sont exemptés
        de consentement (article 82 de la loi Informatique et Libertés), c'est
        pourquoi aucun bandeau ne vous est présenté. Aucun cookie de mesure
        d'audience, de publicité ou de réseau social n'est déposé.
      </p>

      <h2>10. Âge minimum</h2>
      <p>
        Le service est réservé aux personnes de {MINIMUM_AGE} ans et plus. Si
        nous apprenons qu'un compte appartient à une personne plus jeune, il est
        supprimé. Tout membre peut le signaler.
      </p>

      <h2>11. Modifications</h2>
      <p>
        En cas de modification importante de cette politique, vous en serez
        informé et invité à l'accepter à votre prochaine connexion.
      </p>
    </LegalPage>
  );
}
