import { defineMessages } from "./define";

/** E-mails envoyés par le site (notifications, comptes inactifs, modération), dans la langue du destinataire. */
export default defineMessages({
  fr: {
    greeting: "Bonjour {name},",
    greetingNoName: "Bonjour,",
    signature: "L'équipe Ensemble",
    someone: "Un membre",
    site: "Ensemble",
    others: "{names} et {count} autres",
    quote: "« {title} »",
    yourAd: "votre annonce",
    aBand: "un groupe",
    seeBand: "Voir le groupe",
    seeMyBands: "Voir mes groupes",
    unsubscribe: "Ne plus recevoir ces e-mails",
    manage: "Gérer vos notifications",
    message: {
      subjectOne: "Nouveau message de {name}",
      subjectMany: "Nouveaux messages de {names}",
      lineOne: "{name} vous a écrit sur Ensemble.",
      lineMany: "{names} vous ont écrit sur Ensemble.",
      cta: "Lire",
    },
    ad_response: {
      subjectOne: "Nouvelle réponse à votre annonce {title}",
      subjectMany: "{count} nouvelles réponses à vos annonces",
      lineOne: "{name} a répondu à votre annonce {title}.",
      lineMany: "{names} ont répondu à vos annonces.",
      hint: "Acceptez une réponse pour ouvrir la conversation.",
      cta: "Voir les réponses",
    },
    ad_accepted: {
      subjectOne: "Votre réponse à {title} a été acceptée",
      subjectMany: "Vos réponses à des annonces ont été acceptées",
      lineOne: "{name} a accepté votre réponse à l'annonce {title}.",
      lineMany: "{names} ont accepté vos réponses à leurs annonces.",
      hint: "La conversation est ouverte.",
      ctaOne: "Écrire à {name}",
      ctaMany: "Voir mes messages",
    },
    band_invite: {
      subjectOne: "Invitation à rejoindre {band}",
      subjectMany: "Des groupes vous invitent",
      lineOne: "{name} vous invite à rejoindre le groupe {band} sur Ensemble.",
      lineMany: "Vous êtes invité à rejoindre {bands}.",
      cta: "Voir l'invitation",
    },
    band_admin: {
      subjectOne: "Vous êtes administrateur de {band}",
      subjectMany: "Vous êtes administrateur de nouveaux groupes",
      lineOne: "{name} vous a nommé administrateur du groupe {band}.",
      lineMany: "Vous êtes désormais administrateur de {bands}.",
      hint: "Vous pouvez modifier sa page, gérer ses membres et publier des annonces en son nom.",
    },
    band_unadmin: {
      subjectOne: "Vous n'êtes plus administrateur de {band}",
      subjectMany: "Vous n'êtes plus administrateur de certains groupes",
      lineOne:
        "{name} vous a retiré le rôle d'administrateur du groupe {band}. Vous en restez membre.",
      lineMany:
        "Vous n'êtes plus administrateur de {bands}. Vous en restez membre.",
    },
    band_removed: {
      subjectOne: "Vous ne faites plus partie de {band}",
      subjectMany: "Vous ne faites plus partie de certains groupes",
      lineOne: "{name} vous a retiré du groupe {band}.",
      lineMany: "Vous avez été retiré de {bands}.",
    },
    band_deleted: {
      subjectOne: "Le groupe {band} a été supprimé",
      subjectMany: "Des groupes dont vous faisiez partie ont été supprimés",
      lineOne: "{name} a supprimé le groupe {band}, dont vous faisiez partie.",
      lineMany: "{bands} ont été supprimés.",
    },
    footer: {
      message:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand vous avez un message non lu.",
      ad_response:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand quelqu'un répond à vos annonces.",
      ad_accepted:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand votre réponse à une annonce est acceptée.",
      band_invite:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand on vous invite dans un groupe.",
      band_admin:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand votre rôle change dans un de vos groupes.",
      band_unadmin:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand votre rôle change dans un de vos groupes.",
      band_removed:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand on vous retire d'un groupe.",
      band_deleted:
        "Vous recevez cet e-mail car vous avez demandé à être prévenu quand un de vos groupes est supprimé.",
    },
    inactive: {
      subject: "Votre compte Ensemble sera bientôt supprimé",
      p1: "Vous ne vous êtes pas connecté à Ensemble depuis près de deux ans. Comme le prévoit notre politique de confidentialité, votre compte et toutes ses données seront supprimés dans un mois.",
      p2: "Pour garder votre compte, il vous suffit de vous connecter d'ici là. Si vous ne souhaitez plus l'utiliser, vous n'avez rien à faire.",
      cta: "Me connecter",
    },
    warning: {
      subject: "Avertissement de l'équipe de modération d'Ensemble",
      p1: "Un de vos contenus ou de vos comportements sur Ensemble nous a été signalé. Après examen, l'équipe de modération vous adresse cet avertissement :",
      p3: "En cas de nouveau manquement aux conditions d'utilisation, votre compte pourra être suspendu.",
      cta: "Relire les conditions",
    },
    suspended: {
      subjectClosed: "Votre compte Ensemble est fermé",
      subject: "Votre compte Ensemble est suspendu",
      closed:
        "Après examen d'un signalement, l'équipe de modération a fermé définitivement votre compte, pour non-respect des conditions d'utilisation.",
      until:
        "Après examen d'un signalement, l'équipe de modération a suspendu votre compte jusqu'au {date}, pour non-respect des conditions d'utilisation.",
      reason: "Motif : {reason}",
      details:
        "Pendant la suspension, vos annonces et votre profil ne sont plus visibles et vous ne pouvez pas vous connecter. Pour contester cette décision, répondez à cet e-mail.",
    },
  },
  en: {
    greeting: "Hi {name},",
    greetingNoName: "Hello,",
    signature: "The Ensemble team",
    someone: "A member",
    site: "Ensemble",
    others: "{names} and {count} others",
    quote: "“{title}”",
    yourAd: "your listing",
    aBand: "a band",
    seeBand: "See the band",
    seeMyBands: "See my bands",
    unsubscribe: "Stop receiving these emails",
    manage: "Manage your notifications",
    message: {
      subjectOne: "New message from {name}",
      subjectMany: "New messages from {names}",
      lineOne: "{name} wrote to you on Ensemble.",
      lineMany: "{names} wrote to you on Ensemble.",
      cta: "Read",
    },
    ad_response: {
      subjectOne: "New reply to your listing {title}",
      subjectMany: "{count} new replies to your listings",
      lineOne: "{name} replied to your listing {title}.",
      lineMany: "{names} replied to your listings.",
      hint: "Accept a reply to open the conversation.",
      cta: "See the replies",
    },
    ad_accepted: {
      subjectOne: "Your reply to {title} has been accepted",
      subjectMany: "Your replies to listings have been accepted",
      lineOne: "{name} accepted your reply to the listing {title}.",
      lineMany: "{names} accepted your replies to their listings.",
      hint: "The conversation is open.",
      ctaOne: "Write to {name}",
      ctaMany: "See my messages",
    },
    band_invite: {
      subjectOne: "Invitation to join {band}",
      subjectMany: "Bands are inviting you",
      lineOne: "{name} is inviting you to join the band {band} on Ensemble.",
      lineMany: "You're invited to join {bands}.",
      cta: "See the invitation",
    },
    band_admin: {
      subjectOne: "You're now an admin of {band}",
      subjectMany: "You're now an admin of new bands",
      lineOne: "{name} made you an admin of the band {band}.",
      lineMany: "You're now an admin of {bands}.",
      hint: "You can edit its page, manage its members and post listings on its behalf.",
    },
    band_unadmin: {
      subjectOne: "You're no longer an admin of {band}",
      subjectMany: "You're no longer an admin of some bands",
      lineOne:
        "{name} removed your admin role in the band {band}. You're still a member.",
      lineMany: "You're no longer an admin of {bands}. You're still a member.",
    },
    band_removed: {
      subjectOne: "You're no longer in {band}",
      subjectMany: "You're no longer in some bands",
      lineOne: "{name} removed you from the band {band}.",
      lineMany: "You've been removed from {bands}.",
    },
    band_deleted: {
      subjectOne: "The band {band} has been deleted",
      subjectMany: "Bands you were in have been deleted",
      lineOne: "{name} deleted the band {band}, which you were in.",
      lineMany: "{bands} have been deleted.",
    },
    footer: {
      message:
        "You're receiving this email because you asked to be told when you have an unread message.",
      ad_response:
        "You're receiving this email because you asked to be told when someone replies to your listings.",
      ad_accepted:
        "You're receiving this email because you asked to be told when your reply to a listing is accepted.",
      band_invite:
        "You're receiving this email because you asked to be told when you're invited to a band.",
      band_admin:
        "You're receiving this email because you asked to be told when your role changes in one of your bands.",
      band_unadmin:
        "You're receiving this email because you asked to be told when your role changes in one of your bands.",
      band_removed:
        "You're receiving this email because you asked to be told when you're removed from a band.",
      band_deleted:
        "You're receiving this email because you asked to be told when one of your bands is deleted.",
    },
    inactive: {
      subject: "Your Ensemble account will soon be deleted",
      p1: "You haven't signed in to Ensemble for almost two years. As our privacy policy states, your account and all its data will be deleted in one month.",
      p2: "To keep your account, just sign in before then. If you no longer want to use it, you don't need to do anything.",
      cta: "Sign in",
    },
    warning: {
      subject: "Warning from the Ensemble moderation team",
      p1: "Some of your content or behaviour on Ensemble was reported to us. After review, the moderation team is sending you this warning:",
      p3: "If you breach the terms of use again, your account may be suspended.",
      cta: "Read the terms again",
    },
    suspended: {
      subjectClosed: "Your Ensemble account has been closed",
      subject: "Your Ensemble account has been suspended",
      closed:
        "After reviewing a report, the moderation team has permanently closed your account for breaching the terms of use.",
      until:
        "After reviewing a report, the moderation team has suspended your account until {date} for breaching the terms of use.",
      reason: "Reason: {reason}",
      details:
        "During the suspension, your listings and profile are hidden and you cannot sign in. To contest this decision, reply to this email.",
    },
  },
  es: {
    greeting: "Hola, {name}:",
    greetingNoName: "Hola:",
    signature: "El equipo de Ensemble",
    someone: "Un miembro",
    site: "Ensemble",
    others: "{names} y {count} más",
    quote: "«{title}»",
    yourAd: "tu anuncio",
    aBand: "un grupo",
    seeBand: "Ver el grupo",
    seeMyBands: "Ver mis grupos",
    unsubscribe: "No recibir más estos correos",
    manage: "Gestionar tus notificaciones",
    message: {
      subjectOne: "Nuevo mensaje de {name}",
      subjectMany: "Nuevos mensajes de {names}",
      lineOne: "{name} te ha escrito en Ensemble.",
      lineMany: "{names} te han escrito en Ensemble.",
      cta: "Leer",
    },
    ad_response: {
      subjectOne: "Nueva respuesta a tu anuncio {title}",
      subjectMany: "{count} respuestas nuevas a tus anuncios",
      lineOne: "{name} ha respondido a tu anuncio {title}.",
      lineMany: "{names} han respondido a tus anuncios.",
      hint: "Acepta una respuesta para abrir la conversación.",
      cta: "Ver las respuestas",
    },
    ad_accepted: {
      subjectOne: "Se ha aceptado tu respuesta a {title}",
      subjectMany: "Se han aceptado tus respuestas a anuncios",
      lineOne: "{name} ha aceptado tu respuesta al anuncio {title}.",
      lineMany: "{names} han aceptado tus respuestas a sus anuncios.",
      hint: "La conversación está abierta.",
      ctaOne: "Escribir a {name}",
      ctaMany: "Ver mis mensajes",
    },
    band_invite: {
      subjectOne: "Invitación para unirte a {band}",
      subjectMany: "Varios grupos te invitan",
      lineOne: "{name} te invita a unirte al grupo {band} en Ensemble.",
      lineMany: "Te han invitado a unirte a {bands}.",
      cta: "Ver la invitación",
    },
    band_admin: {
      subjectOne: "Eres administrador de {band}",
      subjectMany: "Eres administrador de nuevos grupos",
      lineOne: "{name} te ha nombrado administrador del grupo {band}.",
      lineMany: "Ahora eres administrador de {bands}.",
      hint: "Puedes modificar su página, gestionar sus miembros y publicar anuncios en su nombre.",
    },
    band_unadmin: {
      subjectOne: "Ya no eres administrador de {band}",
      subjectMany: "Ya no eres administrador de algunos grupos",
      lineOne:
        "{name} te ha retirado el rol de administrador del grupo {band}. Sigues siendo miembro.",
      lineMany: "Ya no eres administrador de {bands}. Sigues siendo miembro.",
    },
    band_removed: {
      subjectOne: "Ya no formas parte de {band}",
      subjectMany: "Ya no formas parte de algunos grupos",
      lineOne: "{name} te ha retirado del grupo {band}.",
      lineMany: "Te han retirado de {bands}.",
    },
    band_deleted: {
      subjectOne: "Se ha eliminado el grupo {band}",
      subjectMany: "Se han eliminado grupos de los que formabas parte",
      lineOne: "{name} ha eliminado el grupo {band}, del que formabas parte.",
      lineMany: "Se han eliminado {bands}.",
    },
    footer: {
      message:
        "Recibes este correo porque pediste que te avisáramos cuando tuvieras un mensaje sin leer.",
      ad_response:
        "Recibes este correo porque pediste que te avisáramos cuando alguien respondiera a tus anuncios.",
      ad_accepted:
        "Recibes este correo porque pediste que te avisáramos cuando se aceptara tu respuesta a un anuncio.",
      band_invite:
        "Recibes este correo porque pediste que te avisáramos cuando te invitaran a un grupo.",
      band_admin:
        "Recibes este correo porque pediste que te avisáramos cuando cambiara tu rol en uno de tus grupos.",
      band_unadmin:
        "Recibes este correo porque pediste que te avisáramos cuando cambiara tu rol en uno de tus grupos.",
      band_removed:
        "Recibes este correo porque pediste que te avisáramos cuando te retiraran de un grupo.",
      band_deleted:
        "Recibes este correo porque pediste que te avisáramos cuando se eliminara uno de tus grupos.",
    },
    inactive: {
      subject: "Tu cuenta de Ensemble se eliminará pronto",
      p1: "No has iniciado sesión en Ensemble desde hace casi dos años. Como establece nuestra política de privacidad, tu cuenta y todos sus datos se eliminarán dentro de un mes.",
      p2: "Para conservar tu cuenta, basta con que inicies sesión antes de esa fecha. Si ya no quieres usarla, no tienes que hacer nada.",
      cta: "Iniciar sesión",
    },
    warning: {
      subject: "Advertencia del equipo de moderación de Ensemble",
      p1: "Nos han denunciado uno de tus contenidos o comportamientos en Ensemble. Tras revisarlo, el equipo de moderación te envía esta advertencia:",
      p3: "Si vuelves a incumplir las condiciones de uso, tu cuenta podrá ser suspendida.",
      cta: "Volver a leer las condiciones",
    },
    suspended: {
      subjectClosed: "Tu cuenta de Ensemble se ha cerrado",
      subject: "Tu cuenta de Ensemble está suspendida",
      closed:
        "Tras revisar una denuncia, el equipo de moderación ha cerrado definitivamente tu cuenta por incumplir las condiciones de uso.",
      until:
        "Tras revisar una denuncia, el equipo de moderación ha suspendido tu cuenta hasta el {date} por incumplir las condiciones de uso.",
      reason: "Motivo: {reason}",
      details:
        "Durante la suspensión, tus anuncios y tu perfil están ocultos y no puedes iniciar sesión. Para impugnar esta decisión, responde a este correo.",
    },
  },
  de: {
    greeting: "Hallo {name},",
    greetingNoName: "Hallo,",
    signature: "Dein Ensemble-Team",
    someone: "Ein Mitglied",
    site: "Ensemble",
    others: "{names} und {count} weitere",
    quote: "„{title}“",
    yourAd: "deine Anzeige",
    aBand: "eine Band",
    seeBand: "Band ansehen",
    seeMyBands: "Meine Bands ansehen",
    unsubscribe: "Diese E-Mails nicht mehr erhalten",
    manage: "Benachrichtigungen verwalten",
    message: {
      subjectOne: "Neue Nachricht von {name}",
      subjectMany: "Neue Nachrichten von {names}",
      lineOne: "{name} hat dir auf Ensemble geschrieben.",
      lineMany: "{names} haben dir auf Ensemble geschrieben.",
      cta: "Lesen",
    },
    ad_response: {
      subjectOne: "Neue Antwort auf deine Anzeige {title}",
      subjectMany: "{count} neue Antworten auf deine Anzeigen",
      lineOne: "{name} hat auf deine Anzeige {title} geantwortet.",
      lineMany: "{names} haben auf deine Anzeigen geantwortet.",
      hint: "Nimm eine Antwort an, um die Unterhaltung zu beginnen.",
      cta: "Antworten ansehen",
    },
    ad_accepted: {
      subjectOne: "Deine Antwort auf {title} wurde angenommen",
      subjectMany: "Deine Antworten auf Anzeigen wurden angenommen",
      lineOne: "{name} hat deine Antwort auf die Anzeige {title} angenommen.",
      lineMany: "{names} haben deine Antworten auf ihre Anzeigen angenommen.",
      hint: "Die Unterhaltung ist eröffnet.",
      ctaOne: "{name} schreiben",
      ctaMany: "Meine Nachrichten ansehen",
    },
    band_invite: {
      subjectOne: "Einladung in die Band {band}",
      subjectMany: "Bands laden dich ein",
      lineOne:
        "{name} lädt dich ein, auf Ensemble der Band {band} beizutreten.",
      lineMany: "Du wurdest eingeladen, {bands} beizutreten.",
      cta: "Einladung ansehen",
    },
    band_admin: {
      subjectOne: "Du bist jetzt Admin von {band}",
      subjectMany: "Du bist jetzt Admin neuer Bands",
      lineOne: "{name} hat dich zum Admin der Band {band} gemacht.",
      lineMany: "Du bist jetzt Admin von {bands}.",
      hint: "Du kannst ihre Seite bearbeiten, ihre Mitglieder verwalten und Anzeigen in ihrem Namen veröffentlichen.",
    },
    band_unadmin: {
      subjectOne: "Du bist nicht mehr Admin von {band}",
      subjectMany: "Du bist nicht mehr Admin einiger Bands",
      lineOne:
        "{name} hat dir die Admin-Rolle in der Band {band} entzogen. Du bleibst Mitglied.",
      lineMany: "Du bist nicht mehr Admin von {bands}. Du bleibst Mitglied.",
    },
    band_removed: {
      subjectOne: "Du bist nicht mehr in {band}",
      subjectMany: "Du bist nicht mehr in einigen Bands",
      lineOne: "{name} hat dich aus der Band {band} entfernt.",
      lineMany: "Du wurdest aus {bands} entfernt.",
    },
    band_deleted: {
      subjectOne: "Die Band {band} wurde gelöscht",
      subjectMany: "Bands, in denen du warst, wurden gelöscht",
      lineOne: "{name} hat die Band {band} gelöscht, in der du warst.",
      lineMany: "{bands} wurden gelöscht.",
    },
    footer: {
      message:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn du eine ungelesene Nachricht hast.",
      ad_response:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn jemand auf deine Anzeigen antwortet.",
      ad_accepted:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn deine Antwort auf eine Anzeige angenommen wird.",
      band_invite:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn du in eine Band eingeladen wirst.",
      band_admin:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn sich deine Rolle in einer deiner Bands ändert.",
      band_unadmin:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn sich deine Rolle in einer deiner Bands ändert.",
      band_removed:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn du aus einer Band entfernt wirst.",
      band_deleted:
        "Du erhältst diese E-Mail, weil du benachrichtigt werden wolltest, wenn eine deiner Bands gelöscht wird.",
    },
    inactive: {
      subject: "Dein Ensemble-Konto wird bald gelöscht",
      p1: "Du hast dich seit fast zwei Jahren nicht mehr bei Ensemble angemeldet. Wie in unserer Datenschutzerklärung vorgesehen, werden dein Konto und alle zugehörigen Daten in einem Monat gelöscht.",
      p2: "Um dein Konto zu behalten, melde dich einfach bis dahin an. Wenn du es nicht mehr nutzen möchtest, musst du nichts tun.",
      cta: "Anmelden",
    },
    warning: {
      subject: "Verwarnung des Ensemble-Moderationsteams",
      p1: "Ein Inhalt oder ein Verhalten von dir auf Ensemble wurde uns gemeldet. Nach Prüfung sendet dir das Moderationsteam diese Verwarnung:",
      p3: "Bei einem erneuten Verstoß gegen die Nutzungsbedingungen kann dein Konto gesperrt werden.",
      cta: "Nutzungsbedingungen erneut lesen",
    },
    suspended: {
      subjectClosed: "Dein Ensemble-Konto wurde geschlossen",
      subject: "Dein Ensemble-Konto wurde gesperrt",
      closed:
        "Nach Prüfung einer Meldung hat das Moderationsteam dein Konto wegen Verstoßes gegen die Nutzungsbedingungen dauerhaft geschlossen.",
      until:
        "Nach Prüfung einer Meldung hat das Moderationsteam dein Konto wegen Verstoßes gegen die Nutzungsbedingungen bis zum {date} gesperrt.",
      reason: "Grund: {reason}",
      details:
        "Während der Sperre sind deine Anzeigen und dein Profil ausgeblendet und du kannst dich nicht anmelden. Um diese Entscheidung anzufechten, antworte auf diese E-Mail.",
    },
  },
  it: {
    greeting: "Ciao {name},",
    greetingNoName: "Ciao,",
    signature: "Il team di Ensemble",
    someone: "Un membro",
    site: "Ensemble",
    others: "{names} e altri {count}",
    quote: "«{title}»",
    yourAd: "il tuo annuncio",
    aBand: "una band",
    seeBand: "Vedi la band",
    seeMyBands: "Vedi le mie band",
    unsubscribe: "Non ricevere più queste e-mail",
    manage: "Gestisci le notifiche",
    message: {
      subjectOne: "Nuovo messaggio da {name}",
      subjectMany: "Nuovi messaggi da {names}",
      lineOne: "{name} ti ha scritto su Ensemble.",
      lineMany: "{names} ti hanno scritto su Ensemble.",
      cta: "Leggi",
    },
    ad_response: {
      subjectOne: "Nuova risposta al tuo annuncio {title}",
      subjectMany: "{count} nuove risposte ai tuoi annunci",
      lineOne: "{name} ha risposto al tuo annuncio {title}.",
      lineMany: "{names} hanno risposto ai tuoi annunci.",
      hint: "Accetta una risposta per aprire la conversazione.",
      cta: "Vedi le risposte",
    },
    ad_accepted: {
      subjectOne: "La tua risposta a {title} è stata accettata",
      subjectMany: "Le tue risposte ad alcuni annunci sono state accettate",
      lineOne: "{name} ha accettato la tua risposta all'annuncio {title}.",
      lineMany: "{names} hanno accettato le tue risposte ai loro annunci.",
      hint: "La conversazione è aperta.",
      ctaOne: "Scrivi a {name}",
      ctaMany: "Vedi i miei messaggi",
    },
    band_invite: {
      subjectOne: "Invito a unirti a {band}",
      subjectMany: "Alcune band ti invitano",
      lineOne: "{name} ti invita a unirti alla band {band} su Ensemble.",
      lineMany: "Sei stato invitato a unirti a {bands}.",
      cta: "Vedi l'invito",
    },
    band_admin: {
      subjectOne: "Sei amministratore di {band}",
      subjectMany: "Sei amministratore di nuove band",
      lineOne: "{name} ti ha nominato amministratore della band {band}.",
      lineMany: "Ora sei amministratore di {bands}.",
      hint: "Puoi modificarne la pagina, gestirne i membri e pubblicare annunci a suo nome.",
    },
    band_unadmin: {
      subjectOne: "Non sei più amministratore di {band}",
      subjectMany: "Non sei più amministratore di alcune band",
      lineOne:
        "{name} ti ha tolto il ruolo di amministratore della band {band}. Resti un membro.",
      lineMany: "Non sei più amministratore di {bands}. Resti un membro.",
    },
    band_removed: {
      subjectOne: "Non fai più parte di {band}",
      subjectMany: "Non fai più parte di alcune band",
      lineOne: "{name} ti ha rimosso dalla band {band}.",
      lineMany: "Sei stato rimosso da {bands}.",
    },
    band_deleted: {
      subjectOne: "La band {band} è stata eliminata",
      subjectMany: "Alcune band di cui facevi parte sono state eliminate",
      lineOne: "{name} ha eliminato la band {band}, di cui facevi parte.",
      lineMany: "{bands} sono state eliminate.",
    },
    footer: {
      message:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando hai un messaggio non letto.",
      ad_response:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando qualcuno risponde ai tuoi annunci.",
      ad_accepted:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando la tua risposta a un annuncio viene accettata.",
      band_invite:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando vieni invitato in una band.",
      band_admin:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando il tuo ruolo cambia in una delle tue band.",
      band_unadmin:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando il tuo ruolo cambia in una delle tue band.",
      band_removed:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando vieni rimosso da una band.",
      band_deleted:
        "Ricevi questa e-mail perché hai chiesto di essere avvisato quando una delle tue band viene eliminata.",
    },
    inactive: {
      subject: "Il tuo account Ensemble sarà presto eliminato",
      p1: "Non accedi a Ensemble da quasi due anni. Come previsto dalla nostra informativa sulla privacy, il tuo account e tutti i suoi dati saranno eliminati tra un mese.",
      p2: "Per conservare il tuo account, basta accedere entro quella data. Se non vuoi più usarlo, non devi fare nulla.",
      cta: "Accedi",
    },
    warning: {
      subject: "Avvertimento del team di moderazione di Ensemble",
      p1: "Un tuo contenuto o comportamento su Ensemble ci è stato segnalato. Dopo averlo esaminato, il team di moderazione ti invia questo avvertimento:",
      p3: "In caso di nuova violazione delle condizioni d'uso, il tuo account potrà essere sospeso.",
      cta: "Rileggi le condizioni",
    },
    suspended: {
      subjectClosed: "Il tuo account Ensemble è stato chiuso",
      subject: "Il tuo account Ensemble è stato sospeso",
      closed:
        "Dopo aver esaminato una segnalazione, il team di moderazione ha chiuso definitivamente il tuo account per violazione delle condizioni d'uso.",
      until:
        "Dopo aver esaminato una segnalazione, il team di moderazione ha sospeso il tuo account fino al {date} per violazione delle condizioni d'uso.",
      reason: "Motivo: {reason}",
      details:
        "Durante la sospensione, i tuoi annunci e il tuo profilo non sono visibili e non puoi accedere. Per contestare questa decisione, rispondi a questa e-mail.",
    },
  },
  pt: {
    greeting: "Olá, {name},",
    greetingNoName: "Olá,",
    signature: "A equipa do Ensemble",
    someone: "Um membro",
    site: "Ensemble",
    others: "{names} e mais {count}",
    quote: "«{title}»",
    yourAd: "o seu anúncio",
    aBand: "uma banda",
    seeBand: "Ver a banda",
    seeMyBands: "Ver as minhas bandas",
    unsubscribe: "Deixar de receber estes e-mails",
    manage: "Gerir as suas notificações",
    message: {
      subjectOne: "Nova mensagem de {name}",
      subjectMany: "Novas mensagens de {names}",
      lineOne: "{name} escreveu-lhe no Ensemble.",
      lineMany: "{names} escreveram-lhe no Ensemble.",
      cta: "Ler",
    },
    ad_response: {
      subjectOne: "Nova resposta ao seu anúncio {title}",
      subjectMany: "{count} novas respostas aos seus anúncios",
      lineOne: "{name} respondeu ao seu anúncio {title}.",
      lineMany: "{names} responderam aos seus anúncios.",
      hint: "Aceite uma resposta para abrir a conversa.",
      cta: "Ver as respostas",
    },
    ad_accepted: {
      subjectOne: "A sua resposta a {title} foi aceite",
      subjectMany: "As suas respostas a anúncios foram aceites",
      lineOne: "{name} aceitou a sua resposta ao anúncio {title}.",
      lineMany: "{names} aceitaram as suas respostas aos anúncios deles.",
      hint: "A conversa está aberta.",
      ctaOne: "Escrever a {name}",
      ctaMany: "Ver as minhas mensagens",
    },
    band_invite: {
      subjectOne: "Convite para se juntar a {band}",
      subjectMany: "Há bandas a convidá-lo",
      lineOne: "{name} convida-o a juntar-se à banda {band} no Ensemble.",
      lineMany: "Foi convidado para se juntar a {bands}.",
      cta: "Ver o convite",
    },
    band_admin: {
      subjectOne: "É administrador de {band}",
      subjectMany: "É administrador de novas bandas",
      lineOne: "{name} nomeou-o administrador da banda {band}.",
      lineMany: "Passou a ser administrador de {bands}.",
      hint: "Pode editar a página, gerir os membros e publicar anúncios em nome da banda.",
    },
    band_unadmin: {
      subjectOne: "Já não é administrador de {band}",
      subjectMany: "Já não é administrador de algumas bandas",
      lineOne:
        "{name} retirou-lhe o papel de administrador da banda {band}. Continua a ser membro.",
      lineMany: "Já não é administrador de {bands}. Continua a ser membro.",
    },
    band_removed: {
      subjectOne: "Já não faz parte de {band}",
      subjectMany: "Já não faz parte de algumas bandas",
      lineOne: "{name} retirou-o da banda {band}.",
      lineMany: "Foi retirado de {bands}.",
    },
    band_deleted: {
      subjectOne: "A banda {band} foi eliminada",
      subjectMany: "Bandas de que fazia parte foram eliminadas",
      lineOne: "{name} eliminou a banda {band}, da qual fazia parte.",
      lineMany: "{bands} foram eliminadas.",
    },
    footer: {
      message:
        "Recebe este e-mail porque pediu para ser avisado quando tem uma mensagem não lida.",
      ad_response:
        "Recebe este e-mail porque pediu para ser avisado quando alguém responde aos seus anúncios.",
      ad_accepted:
        "Recebe este e-mail porque pediu para ser avisado quando a sua resposta a um anúncio é aceite.",
      band_invite:
        "Recebe este e-mail porque pediu para ser avisado quando é convidado para uma banda.",
      band_admin:
        "Recebe este e-mail porque pediu para ser avisado quando o seu papel muda numa das suas bandas.",
      band_unadmin:
        "Recebe este e-mail porque pediu para ser avisado quando o seu papel muda numa das suas bandas.",
      band_removed:
        "Recebe este e-mail porque pediu para ser avisado quando é retirado de uma banda.",
      band_deleted:
        "Recebe este e-mail porque pediu para ser avisado quando uma das suas bandas é eliminada.",
    },
    inactive: {
      subject: "A sua conta Ensemble será eliminada em breve",
      p1: "Não inicia sessão no Ensemble há quase dois anos. Como prevê a nossa política de privacidade, a sua conta e todos os seus dados serão eliminados dentro de um mês.",
      p2: "Para manter a sua conta, basta iniciar sessão até lá. Se já não a quiser usar, não precisa de fazer nada.",
      cta: "Iniciar sessão",
    },
    warning: {
      subject: "Aviso da equipa de moderação do Ensemble",
      p1: "Um dos seus conteúdos ou comportamentos no Ensemble foi-nos denunciado. Após análise, a equipa de moderação envia-lhe este aviso:",
      p3: "Em caso de novo incumprimento das condições de utilização, a sua conta poderá ser suspensa.",
      cta: "Reler as condições",
    },
    suspended: {
      subjectClosed: "A sua conta Ensemble foi fechada",
      subject: "A sua conta Ensemble foi suspensa",
      closed:
        "Após analisar uma denúncia, a equipa de moderação fechou definitivamente a sua conta por incumprimento das condições de utilização.",
      until:
        "Após analisar uma denúncia, a equipa de moderação suspendeu a sua conta até {date} por incumprimento das condições de utilização.",
      reason: "Motivo: {reason}",
      details:
        "Durante a suspensão, os seus anúncios e o seu perfil ficam ocultos e não pode iniciar sessão. Para contestar esta decisão, responda a este e-mail.",
    },
  },
  hu: {
    greeting: "Szia, {name}!",
    greetingNoName: "Üdvözlünk!",
    signature: "Az Ensemble csapata",
    someone: "Egy tag",
    site: "Ensemble",
    others: "{names} és még {count} fő",
    quote: "„{title}”",
    yourAd: "a hirdetésed",
    aBand: "egy zenekar",
    seeBand: "Zenekar megtekintése",
    seeMyBands: "Zenekaraim megtekintése",
    unsubscribe: "Nem kérek több ilyen e-mailt",
    manage: "Értesítések kezelése",
    message: {
      subjectOne: "Új üzenet tőle: {name}",
      subjectMany: "Új üzenetek tőlük: {names}",
      lineOne: "{name} írt neked az Ensemble-ön.",
      lineMany: "{names} írtak neked az Ensemble-ön.",
      cta: "Elolvasom",
    },
    ad_response: {
      subjectOne: "Új válasz a hirdetésedre: {title}",
      subjectMany: "{count} új válasz a hirdetéseidre",
      lineOne: "{name} válaszolt a hirdetésedre: {title}.",
      lineMany: "{names} válaszoltak a hirdetéseidre.",
      hint: "Fogadj el egy választ a beszélgetés elindításához.",
      cta: "Válaszok megtekintése",
    },
    ad_accepted: {
      subjectOne: "Elfogadták a válaszodat: {title}",
      subjectMany: "Elfogadták a hirdetésekre adott válaszaidat",
      lineOne: "{name} elfogadta a válaszodat erre a hirdetésre: {title}.",
      lineMany: "{names} elfogadták a hirdetéseikre adott válaszaidat.",
      hint: "A beszélgetés elindult.",
      ctaOne: "Írok neki: {name}",
      ctaMany: "Üzeneteim megtekintése",
    },
    band_invite: {
      subjectOne: "Meghívás a(z) {band} zenekarba",
      subjectMany: "Zenekarok hívnak meg",
      lineOne:
        "{name} meghívott, hogy csatlakozz a(z) {band} zenekarhoz az Ensemble-ön.",
      lineMany: "Meghívtak, hogy csatlakozz ide: {bands}.",
      cta: "Meghívás megtekintése",
    },
    band_admin: {
      subjectOne: "Adminisztrátor lettél: {band}",
      subjectMany: "Új zenekarok adminisztrátora lettél",
      lineOne: "{name} adminisztrátorrá tett a(z) {band} zenekarban.",
      lineMany: "Mostantól adminisztrátor vagy itt: {bands}.",
      hint: "Szerkesztheted az oldalát, kezelheted a tagjait, és hirdetéseket adhatsz fel a nevében.",
    },
    band_unadmin: {
      subjectOne: "Már nem vagy adminisztrátor: {band}",
      subjectMany: "Már nem vagy adminisztrátor néhány zenekarban",
      lineOne:
        "{name} visszavonta az adminisztrátori szerepedet a(z) {band} zenekarban. Tag maradsz.",
      lineMany: "Már nem vagy adminisztrátor itt: {bands}. Tag maradsz.",
    },
    band_removed: {
      subjectOne: "Már nem vagy tagja: {band}",
      subjectMany: "Már nem vagy tagja néhány zenekarnak",
      lineOne: "{name} eltávolított a(z) {band} zenekarból.",
      lineMany: "Eltávolítottak innen: {bands}.",
    },
    band_deleted: {
      subjectOne: "A(z) {band} zenekart törölték",
      subjectMany: "Töröltek zenekarokat, amelyeknek tagja voltál",
      lineOne: "{name} törölte a(z) {band} zenekart, amelynek tagja voltál.",
      lineMany: "Törölték: {bands}.",
    },
    footer: {
      message:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha olvasatlan üzeneted van.",
      ad_response:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha valaki válaszol a hirdetéseidre.",
      ad_accepted:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha elfogadják egy hirdetésre adott válaszodat.",
      band_invite:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha meghívnak egy zenekarba.",
      band_admin:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha megváltozik a szereped valamelyik zenekarodban.",
      band_unadmin:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha megváltozik a szereped valamelyik zenekarodban.",
      band_removed:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha eltávolítanak egy zenekarból.",
      band_deleted:
        "Azért kapod ezt az e-mailt, mert kérted, hogy szóljunk, ha törlik valamelyik zenekarodat.",
    },
    inactive: {
      subject: "Ensemble-fiókodat hamarosan töröljük",
      p1: "Közel két éve nem jelentkeztél be az Ensemble-re. Az adatvédelmi tájékoztatónk szerint a fiókodat és minden adatát egy hónap múlva töröljük.",
      p2: "Ha meg szeretnéd tartani a fiókodat, elég addig bejelentkezned. Ha már nem szeretnéd használni, nincs teendőd.",
      cta: "Bejelentkezés",
    },
    warning: {
      subject: "Figyelmeztetés az Ensemble moderátoraitól",
      p1: "Egy tartalmadat vagy viselkedésedet jelentették nekünk az Ensemble-ön. A vizsgálat után a moderátorok ezt a figyelmeztetést küldik:",
      p3: "A felhasználási feltételek ismételt megsértése esetén a fiókodat felfüggeszthetjük.",
      cta: "Feltételek újraolvasása",
    },
    suspended: {
      subjectClosed: "Ensemble-fiókodat megszüntettük",
      subject: "Ensemble-fiókodat felfüggesztettük",
      closed:
        "Egy bejelentés kivizsgálása után a moderátorok a felhasználási feltételek megsértése miatt véglegesen megszüntették a fiókodat.",
      until:
        "Egy bejelentés kivizsgálása után a moderátorok a felhasználási feltételek megsértése miatt {date}-ig felfüggesztették a fiókodat.",
      reason: "Indoklás: {reason}",
      details:
        "A felfüggesztés alatt a hirdetéseid és a profilod nem láthatók, és nem tudsz bejelentkezni. Ha vitatnád a döntést, válaszolj erre az e-mailre.",
    },
  },
  ja: {
    greeting: "{name}さん",
    greetingNoName: "こんにちは。",
    signature: "Ensembleチーム",
    someone: "メンバー",
    site: "Ensemble",
    others: "{names}ほか{count}人",
    quote: "「{title}」",
    yourAd: "あなたの投稿",
    aBand: "バンド",
    seeBand: "バンドを見る",
    seeMyBands: "自分のバンドを見る",
    unsubscribe: "このメールの配信を停止",
    manage: "通知を管理",
    message: {
      subjectOne: "{name}さんから新しいメッセージ",
      subjectMany: "{names}さんから新しいメッセージ",
      lineOne: "{name}さんがEnsembleであなたにメッセージを送りました。",
      lineMany: "{names}さんがEnsembleであなたにメッセージを送りました。",
      cta: "読む",
    },
    ad_response: {
      subjectOne: "あなたの投稿{title}に新しい応募",
      subjectMany: "あなたの投稿に{count}件の新しい応募",
      lineOne: "{name}さんがあなたの投稿{title}に応募しました。",
      lineMany: "{names}さんがあなたの投稿に応募しました。",
      hint: "応募を承認すると会話が始まります。",
      cta: "応募を見る",
    },
    ad_accepted: {
      subjectOne: "{title}への応募が承認されました",
      subjectMany: "投稿への応募が承認されました",
      lineOne: "{name}さんが投稿{title}へのあなたの応募を承認しました。",
      lineMany: "{names}さんがあなたの応募を承認しました。",
      hint: "会話が始まっています。",
      ctaOne: "{name}さんにメッセージ",
      ctaMany: "メッセージを見る",
    },
    band_invite: {
      subjectOne: "{band}への招待",
      subjectMany: "バンドから招待が届いています",
      lineOne: "{name}さんがあなたをEnsembleのバンド{band}に招待しています。",
      lineMany: "{bands}への加入に招待されています。",
      cta: "招待を見る",
    },
    band_admin: {
      subjectOne: "{band}の管理者になりました",
      subjectMany: "新しいバンドの管理者になりました",
      lineOne: "{name}さんがあなたをバンド{band}の管理者にしました。",
      lineMany: "{bands}の管理者になりました。",
      hint: "バンドのページの編集、メンバーの管理、バンド名義での投稿ができます。",
    },
    band_unadmin: {
      subjectOne: "{band}の管理者ではなくなりました",
      subjectMany: "いくつかのバンドの管理者ではなくなりました",
      lineOne:
        "{name}さんがバンド{band}でのあなたの管理者権限を外しました。メンバーとしては残ります。",
      lineMany: "{bands}の管理者ではなくなりました。メンバーとしては残ります。",
    },
    band_removed: {
      subjectOne: "{band}のメンバーではなくなりました",
      subjectMany: "いくつかのバンドのメンバーではなくなりました",
      lineOne: "{name}さんがあなたをバンド{band}から外しました。",
      lineMany: "{bands}から外されました。",
    },
    band_deleted: {
      subjectOne: "バンド{band}が削除されました",
      subjectMany: "所属していたバンドが削除されました",
      lineOne: "{name}さんが、あなたが所属していたバンド{band}を削除しました。",
      lineMany: "{bands}が削除されました。",
    },
    footer: {
      message:
        "未読メッセージがあるときに通知を希望されたため、このメールをお送りしています。",
      ad_response:
        "投稿に応募があったときに通知を希望されたため、このメールをお送りしています。",
      ad_accepted:
        "応募が承認されたときに通知を希望されたため、このメールをお送りしています。",
      band_invite:
        "バンドに招待されたときに通知を希望されたため、このメールをお送りしています。",
      band_admin:
        "バンドでの役割が変わったときに通知を希望されたため、このメールをお送りしています。",
      band_unadmin:
        "バンドでの役割が変わったときに通知を希望されたため、このメールをお送りしています。",
      band_removed:
        "バンドから外されたときに通知を希望されたため、このメールをお送りしています。",
      band_deleted:
        "所属バンドが削除されたときに通知を希望されたため、このメールをお送りしています。",
    },
    inactive: {
      subject: "Ensembleのアカウントがまもなく削除されます",
      p1: "2年近くEnsembleにログインされていません。プライバシーポリシーに基づき、アカウントとすべてのデータは1か月後に削除されます。",
      p2: "アカウントを残すには、それまでにログインするだけで大丈夫です。今後使う予定がない場合は、何もする必要はありません。",
      cta: "ログイン",
    },
    warning: {
      subject: "Ensembleモデレーションチームからの警告",
      p1: "Ensembleでのあなたの投稿内容または行動について通報がありました。確認の結果、モデレーションチームより次の警告をお送りします：",
      p3: "今後も利用規約に違反した場合、アカウントが停止されることがあります。",
      cta: "利用規約を読み直す",
    },
    suspended: {
      subjectClosed: "Ensembleのアカウントが閉鎖されました",
      subject: "Ensembleのアカウントが停止されました",
      closed:
        "通報を確認した結果、利用規約違反のため、モデレーションチームはあなたのアカウントを完全に閉鎖しました。",
      until:
        "通報を確認した結果、利用規約違反のため、モデレーションチームはあなたのアカウントを{date}まで停止しました。",
      reason: "理由：{reason}",
      details:
        "停止期間中は、あなたの投稿とプロフィールは表示されず、ログインもできません。この決定に異議がある場合は、このメールに返信してください。",
    },
  },
  zh: {
    greeting: "{name}，你好：",
    greetingNoName: "你好：",
    signature: "Ensemble 团队",
    someone: "一位成员",
    site: "Ensemble",
    others: "{names}等 {count} 人",
    quote: "“{title}”",
    yourAd: "你的信息",
    aBand: "某个乐队",
    seeBand: "查看乐队",
    seeMyBands: "查看我的乐队",
    unsubscribe: "不再接收此类邮件",
    manage: "管理通知",
    message: {
      subjectOne: "{name}发来新消息",
      subjectMany: "{names}发来新消息",
      lineOne: "{name}在 Ensemble 上给你发了消息。",
      lineMany: "{names}在 Ensemble 上给你发了消息。",
      cta: "阅读",
    },
    ad_response: {
      subjectOne: "你的信息{title}收到新回复",
      subjectMany: "你的信息收到 {count} 条新回复",
      lineOne: "{name}回复了你的信息{title}。",
      lineMany: "{names}回复了你的信息。",
      hint: "接受一条回复即可开启对话。",
      cta: "查看回复",
    },
    ad_accepted: {
      subjectOne: "你对{title}的回复已被接受",
      subjectMany: "你对信息的回复已被接受",
      lineOne: "{name}接受了你对信息{title}的回复。",
      lineMany: "{names}接受了你对他们信息的回复。",
      hint: "对话已开启。",
      ctaOne: "给{name}发消息",
      ctaMany: "查看我的消息",
    },
    band_invite: {
      subjectOne: "邀请你加入{band}",
      subjectMany: "有乐队邀请你加入",
      lineOne: "{name}邀请你加入 Ensemble 上的乐队{band}。",
      lineMany: "你被邀请加入{bands}。",
      cta: "查看邀请",
    },
    band_admin: {
      subjectOne: "你已成为{band}的管理员",
      subjectMany: "你已成为新乐队的管理员",
      lineOne: "{name}任命你为乐队{band}的管理员。",
      lineMany: "你现在是{bands}的管理员。",
      hint: "你可以编辑乐队页面、管理成员，并以乐队名义发布信息。",
    },
    band_unadmin: {
      subjectOne: "你已不再是{band}的管理员",
      subjectMany: "你已不再是部分乐队的管理员",
      lineOne: "{name}取消了你在乐队{band}的管理员身份。你仍是成员。",
      lineMany: "你已不再是{bands}的管理员。你仍是成员。",
    },
    band_removed: {
      subjectOne: "你已不在{band}中",
      subjectMany: "你已不在部分乐队中",
      lineOne: "{name}将你移出了乐队{band}。",
      lineMany: "你已被移出{bands}。",
    },
    band_deleted: {
      subjectOne: "乐队{band}已被删除",
      subjectMany: "你所在的乐队已被删除",
      lineOne: "{name}删除了你所在的乐队{band}。",
      lineMany: "{bands}已被删除。",
    },
    footer: {
      message: "你收到这封邮件，是因为你要求在有未读消息时收到通知。",
      ad_response: "你收到这封邮件，是因为你要求在有人回复你的信息时收到通知。",
      ad_accepted:
        "你收到这封邮件，是因为你要求在你对信息的回复被接受时收到通知。",
      band_invite: "你收到这封邮件，是因为你要求在被邀请加入乐队时收到通知。",
      band_admin:
        "你收到这封邮件，是因为你要求在你在乐队中的角色变化时收到通知。",
      band_unadmin:
        "你收到这封邮件，是因为你要求在你在乐队中的角色变化时收到通知。",
      band_removed: "你收到这封邮件，是因为你要求在被移出乐队时收到通知。",
      band_deleted: "你收到这封邮件，是因为你要求在你的乐队被删除时收到通知。",
    },
    inactive: {
      subject: "你的 Ensemble 账户即将被删除",
      p1: "你已近两年未登录 Ensemble。根据我们的隐私政策，你的账户及其所有数据将在一个月后删除。",
      p2: "如需保留账户，只需在此之前登录即可。如果你不想再使用，无需任何操作。",
      cta: "登录",
    },
    warning: {
      subject: "来自 Ensemble 管理团队的警告",
      p1: "你在 Ensemble 上的某个内容或行为被举报。经审核，管理团队向你发出以下警告：",
      p3: "如再次违反使用条款，你的账户可能会被暂停。",
      cta: "重新阅读条款",
    },
    suspended: {
      subjectClosed: "你的 Ensemble 账户已被关闭",
      subject: "你的 Ensemble 账户已被暂停",
      closed: "经审核一项举报，管理团队因你违反使用条款已永久关闭你的账户。",
      until:
        "经审核一项举报，管理团队因你违反使用条款已将你的账户暂停至 {date}。",
      reason: "原因：{reason}",
      details:
        "暂停期间，你的信息和个人资料不会显示，你也无法登录。如需提出异议，请回复此邮件。",
    },
  },
  ar: {
    greeting: "مرحبًا {name}،",
    greetingNoName: "مرحبًا،",
    signature: "فريق Ensemble",
    someone: "أحد الأعضاء",
    site: "Ensemble",
    others: "{names} و{count} آخرون",
    quote: "«{title}»",
    yourAd: "إعلانك",
    aBand: "فرقة",
    seeBand: "عرض الفرقة",
    seeMyBands: "عرض فرقي",
    unsubscribe: "إيقاف تلقي هذه الرسائل",
    manage: "إدارة الإشعارات",
    message: {
      subjectOne: "رسالة جديدة من {name}",
      subjectMany: "رسائل جديدة من {names}",
      lineOne: "راسلك {name} على Ensemble.",
      lineMany: "راسلك {names} على Ensemble.",
      cta: "قراءة",
    },
    ad_response: {
      subjectOne: "ردّ جديد على إعلانك {title}",
      subjectMany: "{count} ردود جديدة على إعلاناتك",
      lineOne: "ردّ {name} على إعلانك {title}.",
      lineMany: "ردّ {names} على إعلاناتك.",
      hint: "اقبل ردًا لبدء المحادثة.",
      cta: "عرض الردود",
    },
    ad_accepted: {
      subjectOne: "تم قبول ردّك على {title}",
      subjectMany: "تم قبول ردودك على إعلانات",
      lineOne: "قبل {name} ردّك على الإعلان {title}.",
      lineMany: "قبل {names} ردودك على إعلاناتهم.",
      hint: "المحادثة مفتوحة.",
      ctaOne: "مراسلة {name}",
      ctaMany: "عرض رسائلي",
    },
    band_invite: {
      subjectOne: "دعوة للانضمام إلى {band}",
      subjectMany: "فرق تدعوك",
      lineOne: "يدعوك {name} للانضمام إلى فرقة {band} على Ensemble.",
      lineMany: "دُعيت للانضمام إلى {bands}.",
      cta: "عرض الدعوة",
    },
    band_admin: {
      subjectOne: "أصبحت مشرفًا على {band}",
      subjectMany: "أصبحت مشرفًا على فرق جديدة",
      lineOne: "عيّنك {name} مشرفًا على فرقة {band}.",
      lineMany: "أصبحت الآن مشرفًا على {bands}.",
      hint: "يمكنك تعديل صفحتها وإدارة أعضائها ونشر إعلانات باسمها.",
    },
    band_unadmin: {
      subjectOne: "لم تعد مشرفًا على {band}",
      subjectMany: "لم تعد مشرفًا على بعض الفرق",
      lineOne: "سحب {name} منك دور المشرف في فرقة {band}. ما زلت عضوًا فيها.",
      lineMany: "لم تعد مشرفًا على {bands}. ما زلت عضوًا فيها.",
    },
    band_removed: {
      subjectOne: "لم تعد عضوًا في {band}",
      subjectMany: "لم تعد عضوًا في بعض الفرق",
      lineOne: "أخرجك {name} من فرقة {band}.",
      lineMany: "تم إخراجك من {bands}.",
    },
    band_deleted: {
      subjectOne: "تم حذف فرقة {band}",
      subjectMany: "تم حذف فرق كنت عضوًا فيها",
      lineOne: "حذف {name} فرقة {band} التي كنت عضوًا فيها.",
      lineMany: "تم حذف {bands}.",
    },
    footer: {
      message:
        "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما تكون لديك رسالة غير مقروءة.",
      ad_response:
        "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما يرد أحد على إعلاناتك.",
      ad_accepted:
        "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما يُقبل ردّك على إعلان.",
      band_invite: "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما تُدعى إلى فرقة.",
      band_admin:
        "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما يتغير دورك في إحدى فرقك.",
      band_unadmin:
        "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما يتغير دورك في إحدى فرقك.",
      band_removed: "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما تُخرج من فرقة.",
      band_deleted: "تتلقى هذه الرسالة لأنك طلبت إشعارك عندما تُحذف إحدى فرقك.",
    },
    inactive: {
      subject: "سيُحذف حسابك على Ensemble قريبًا",
      p1: "لم تسجّل الدخول إلى Ensemble منذ قرابة عامين. وفقًا لسياسة الخصوصية لدينا، سيُحذف حسابك وجميع بياناته بعد شهر.",
      p2: "للاحتفاظ بحسابك، يكفي أن تسجّل الدخول قبل ذلك. وإذا لم تعد ترغب في استخدامه، فلا داعي لفعل أي شيء.",
      cta: "تسجيل الدخول",
    },
    warning: {
      subject: "تحذير من فريق الإشراف في Ensemble",
      p1: "تم الإبلاغ عن أحد محتوياتك أو تصرفاتك على Ensemble. بعد المراجعة، يرسل إليك فريق الإشراف هذا التحذير:",
      p3: "في حال مخالفة شروط الاستخدام مجددًا، قد يُعلّق حسابك.",
      cta: "إعادة قراءة الشروط",
    },
    suspended: {
      subjectClosed: "تم إغلاق حسابك على Ensemble",
      subject: "تم تعليق حسابك على Ensemble",
      closed:
        "بعد مراجعة بلاغ، أغلق فريق الإشراف حسابك نهائيًا بسبب مخالفة شروط الاستخدام.",
      until:
        "بعد مراجعة بلاغ، علّق فريق الإشراف حسابك حتى {date} بسبب مخالفة شروط الاستخدام.",
      reason: "السبب: {reason}",
      details:
        "خلال فترة التعليق تُخفى إعلاناتك وملفك الشخصي ولا يمكنك تسجيل الدخول. للاعتراض على هذا القرار، ردّ على هذه الرسالة.",
    },
  },
});
