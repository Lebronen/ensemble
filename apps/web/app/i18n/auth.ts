import { defineMessages } from "./define";

/** Comptes : inscription, connexion, mot de passe, confirmation, conditions, suspension. */
export default defineMessages({
  fr: {
    signIn: {
      title: "Se connecter",
      noAccount: "Pas encore de compte ?",
      createAccount: "Créer un compte",
      forgot: "Mot de passe oublié ?",
      pending: "Connexion…",
      tooMany15: "Trop de tentatives. Réessayez dans 15 minutes.",
      tooMany: "Trop de tentatives. Réessayez dans quelques minutes.",
      notConfirmed:
        "Confirmez d'abord votre adresse avec le lien reçu par e-mail.",
      banned:
        "Votre compte est suspendu par l'équipe de modération. Le motif vous a été envoyé par e-mail.",
      invalid: "Adresse e-mail ou mot de passe incorrect.",
      confirmed: "Adresse confirmée. Vous pouvez vous connecter.",
      badLink: "Ce lien est invalide ou a expiré. Recommencez la démarche.",
    },
    field: {
      email: "Adresse e-mail",
      password: "Mot de passe",
      passwordConfirm: "Confirmez le mot de passe",
      newPassword: "Nouveau mot de passe",
      firstName: "Prénom",
      firstNameHint: "Affiché sur votre profil.",
      lastName: "Nom",
      lastNameHint: "Jamais affiché publiquement.",
      cityHint:
        "Seule la ville est utilisée, pour vous proposer des musiciens proches.",
      lookingFor: "Vous recherchez",
      lookingForHint:
        "Un groupe à rejoindre, ou des musiciens qui jouent de ces instruments.",
      inBand: "Faites-vous déjà partie d'un groupe ?",
      bio: "Votre bio",
      bioPlaceholder:
        "Votre parcours, vos influences, ce que vous aimeriez jouer…",
    },
    forgot: {
      title: "Mot de passe oublié",
      subtitle:
        "Indiquez votre adresse e-mail pour recevoir un lien de réinitialisation.",
      sentTitle: "Vérifiez vos e-mails",
      sentBody:
        "Si un compte existe pour cette adresse, un lien pour choisir un nouveau mot de passe vient d'être envoyé.",
      submit: "Envoyer le lien",
      pending: "Envoi…",
      back: "Retour à la connexion",
    },
    reset: {
      title: "Nouveau mot de passe",
      pwned:
        "Ce mot de passe apparaît dans des fuites de données connues. Choisissez-en un autre.",
      same: "Choisissez un mot de passe différent de l'ancien.",
      reauth:
        "Pour des raisons de sécurité, recommencez la démarche depuis « Mot de passe oublié ».",
      failed: "Le mot de passe n'a pas pu être modifié. Réessayez.",
    },
    save: "Enregistrer",
    saving: "Enregistrement…",
    checkEmail: {
      title: "Vérifiez vos e-mails",
      body: "Si cette adresse peut être utilisée, un lien de confirmation vient de vous être envoyé.",
      open: "Ouvrez-le pour activer votre compte. Pensez à regarder dans les courriers indésirables.",
      already:
        "Vous avez déjà un compte avec cette adresse ? <signin>Connectez-vous</signin> ou <reset>réinitialisez votre mot de passe</reset>.",
    },
    confirm: {
      metaTitle: "Confirmation",
      recoveryTitle: "Réinitialiser le mot de passe",
      title: "Confirmer votre adresse",
      pending: "Vérification…",
      continue: "Continuer",
      submit: "Confirmer mon adresse",
    },
    terms: {
      metaTitle: "Conditions d'utilisation",
      mustCheck: "Cochez les deux cases pour continuer à utiliser le site.",
      failed: "L'enregistrement a échoué. Réessayez.",
      title: "Nos conditions ont évolué",
      intro:
        "Pour continuer, merci de confirmer votre âge et d'accepter les conditions d'utilisation. Vous pouvez aussi <delete>supprimer votre compte</delete>.",
      adult: "J'ai {age} ans ou plus.",
      accept:
        "J'accepte les <terms>conditions d'utilisation</terms> et j'ai lu la <privacy>politique de confidentialité</privacy>.",
      continue: "Continuer",
    },
    suspended: {
      title: "Compte suspendu",
      permanent:
        "Votre compte a été fermé définitivement par l'équipe de modération, pour non-respect des conditions d'utilisation.",
      until:
        "Votre compte est suspendu par l'équipe de modération jusqu'au {date}, pour non-respect des conditions d'utilisation.",
      noDate:
        "Votre compte est suspendu par l'équipe de modération, pour non-respect des conditions d'utilisation.",
      details:
        "Le motif vous a été envoyé par e-mail. Pendant la suspension, vos annonces et votre profil ne sont plus visibles et vous ne pouvez pas vous connecter.",
      contest:
        "Pour contester cette décision ou exercer vos droits sur vos données, écrivez-nous à l'adresse indiquée dans les <notice>mentions légales</notice>.",
    },
    signUp: {
      title: "Créer un compte",
      already: "Déjà inscrit ?",
      tooMany: "Trop de tentatives. Réessayez dans une heure.",
      cityNotFound:
        "Ville introuvable. Choisissez-la dans la liste, ou réessayez dans un instant.",
      weak: "Ce mot de passe est trop faible. Choisissez-en un autre.",
      unavailable:
        "Le service est momentanément indisponible. Réessayez dans quelques instants.",
      failed: "L'inscription n'a pas pu aboutir. Réessayez plus tard.",
      beforeCreating: "Avant de créer votre compte",
      pending: "Création du compte…",
      submit: "Créer mon compte",
    },
    yes: "Oui",
    no: "Non",
    welcome: {
      metaTitle: "Bienvenue",
      title: "Bienvenue !",
      subtitle:
        "Votre compte est activé. Pour vous présenter, ajoutez une photo, un extrait de ce que vous jouez ou une vidéo. Quand vous répondez à une annonce, son auteur voit votre profil : les profils avec médias sont bien plus souvent acceptés.",
      continue: "Continuer",
      skip: "Passer cette étape",
      later:
        "Vous pourrez ajouter ou supprimer vos médias à tout moment depuis « Mon profil ».",
    },
  },
  en: {
    signIn: {
      title: "Sign in",
      noAccount: "Don't have an account yet?",
      createAccount: "Create an account",
      forgot: "Forgot your password?",
      pending: "Signing in…",
      tooMany15: "Too many attempts. Try again in 15 minutes.",
      tooMany: "Too many attempts. Try again in a few minutes.",
      notConfirmed: "First confirm your address with the link we emailed you.",
      banned:
        "Your account has been suspended by the moderation team. The reason was sent to you by email.",
      invalid: "Incorrect email address or password.",
      confirmed: "Address confirmed. You can now sign in.",
      badLink: "This link is invalid or has expired. Please start again.",
    },
    field: {
      email: "Email address",
      password: "Password",
      passwordConfirm: "Confirm the password",
      newPassword: "New password",
      firstName: "First name",
      firstNameHint: "Shown on your profile.",
      lastName: "Last name",
      lastNameHint: "Never shown publicly.",
      cityHint: "Only your city is used, to suggest musicians near you.",
      lookingFor: "You're looking for",
      lookingForHint:
        "A band to join, or musicians who play these instruments.",
      inBand: "Are you already in a band?",
      bio: "Your bio",
      bioPlaceholder:
        "Your background, your influences, what you'd like to play…",
    },
    forgot: {
      title: "Forgot your password",
      subtitle: "Enter your email address to receive a reset link.",
      sentTitle: "Check your email",
      sentBody:
        "If an account exists for this address, a link to choose a new password has just been sent.",
      submit: "Send the link",
      pending: "Sending…",
      back: "Back to sign in",
    },
    reset: {
      title: "New password",
      pwned:
        "This password appears in known data breaches. Choose another one.",
      same: "Choose a password different from your old one.",
      reauth:
        "For security reasons, please start again from “Forgot your password”.",
      failed: "The password couldn't be changed. Please try again.",
    },
    save: "Save",
    saving: "Saving…",
    checkEmail: {
      title: "Check your email",
      body: "If this address can be used, a confirmation link has just been sent to you.",
      open: "Open it to activate your account. Remember to check your spam folder.",
      already:
        "Already have an account with this address? <signin>Sign in</signin> or <reset>reset your password</reset>.",
    },
    confirm: {
      metaTitle: "Confirmation",
      recoveryTitle: "Reset your password",
      title: "Confirm your address",
      pending: "Checking…",
      continue: "Continue",
      submit: "Confirm my address",
    },
    terms: {
      metaTitle: "Terms of use",
      mustCheck: "Tick both boxes to keep using the site.",
      failed: "Saving failed. Please try again.",
      title: "Our terms have changed",
      intro:
        "To continue, please confirm your age and accept the terms of use. You can also <delete>delete your account</delete>.",
      adult: "I am {age} or older.",
      accept:
        "I accept the <terms>terms of use</terms> and have read the <privacy>privacy policy</privacy>.",
      continue: "Continue",
    },
    suspended: {
      title: "Account suspended",
      permanent:
        "Your account has been permanently closed by the moderation team for breaching the terms of use.",
      until:
        "Your account has been suspended by the moderation team until {date} for breaching the terms of use.",
      noDate:
        "Your account has been suspended by the moderation team for breaching the terms of use.",
      details:
        "The reason was sent to you by email. During the suspension, your listings and profile are hidden and you cannot sign in.",
      contest:
        "To contest this decision or exercise your data rights, write to us at the address given in the <notice>legal notice</notice>.",
    },
    signUp: {
      title: "Create an account",
      already: "Already have an account?",
      tooMany: "Too many attempts. Try again in an hour.",
      cityNotFound:
        "City not found. Choose it from the list, or try again in a moment.",
      weak: "This password is too weak. Choose another one.",
      unavailable:
        "The service is temporarily unavailable. Try again in a few moments.",
      failed: "Sign-up couldn't be completed. Try again later.",
      beforeCreating: "Before creating your account",
      pending: "Creating your account…",
      submit: "Create my account",
    },
    yes: "Yes",
    no: "No",
    welcome: {
      metaTitle: "Welcome",
      title: "Welcome!",
      subtitle:
        "Your account is active. To introduce yourself, add a photo, a clip of what you play or a video. When you reply to a listing, its author sees your profile: profiles with media are accepted far more often.",
      continue: "Continue",
      skip: "Skip this step",
      later: "You can add or remove your media at any time from “My profile”.",
    },
  },
  es: {
    signIn: {
      title: "Iniciar sesión",
      noAccount: "¿Todavía no tienes cuenta?",
      createAccount: "Crear una cuenta",
      forgot: "¿Has olvidado tu contraseña?",
      pending: "Iniciando sesión…",
      tooMany15:
        "Demasiados intentos. Vuelve a intentarlo dentro de 15 minutos.",
      tooMany:
        "Demasiados intentos. Vuelve a intentarlo dentro de unos minutos.",
      notConfirmed:
        "Primero confirma tu dirección con el enlace que te hemos enviado por correo.",
      banned:
        "Tu cuenta ha sido suspendida por el equipo de moderación. Te hemos enviado el motivo por correo.",
      invalid: "Correo electrónico o contraseña incorrectos.",
      confirmed: "Dirección confirmada. Ya puedes iniciar sesión.",
      badLink: "Este enlace no es válido o ha caducado. Vuelve a empezar.",
    },
    field: {
      email: "Correo electrónico",
      password: "Contraseña",
      passwordConfirm: "Confirma la contraseña",
      newPassword: "Nueva contraseña",
      firstName: "Nombre",
      firstNameHint: "Se muestra en tu perfil.",
      lastName: "Apellidos",
      lastNameHint: "Nunca se muestran públicamente.",
      cityHint: "Solo se usa tu ciudad, para proponerte músicos cercanos.",
      lookingFor: "Buscas",
      lookingForHint:
        "Un grupo al que unirte, o músicos que toquen estos instrumentos.",
      inBand: "¿Ya formas parte de un grupo?",
      bio: "Tu biografía",
      bioPlaceholder:
        "Tu trayectoria, tus influencias, lo que te gustaría tocar…",
    },
    forgot: {
      title: "Contraseña olvidada",
      subtitle:
        "Indica tu correo electrónico para recibir un enlace de restablecimiento.",
      sentTitle: "Revisa tu correo",
      sentBody:
        "Si existe una cuenta con esta dirección, acabamos de enviar un enlace para elegir una nueva contraseña.",
      submit: "Enviar el enlace",
      pending: "Enviando…",
      back: "Volver a iniciar sesión",
    },
    reset: {
      title: "Nueva contraseña",
      pwned:
        "Esta contraseña aparece en filtraciones de datos conocidas. Elige otra.",
      same: "Elige una contraseña distinta de la anterior.",
      reauth:
        "Por motivos de seguridad, vuelve a empezar desde «¿Has olvidado tu contraseña?».",
      failed: "No se ha podido cambiar la contraseña. Inténtalo de nuevo.",
    },
    save: "Guardar",
    saving: "Guardando…",
    checkEmail: {
      title: "Revisa tu correo",
      body: "Si esta dirección puede usarse, acabamos de enviarte un enlace de confirmación.",
      open: "Ábrelo para activar tu cuenta. No olvides mirar en la carpeta de spam.",
      already:
        "¿Ya tienes una cuenta con esta dirección? <signin>Inicia sesión</signin> o <reset>restablece tu contraseña</reset>.",
    },
    confirm: {
      metaTitle: "Confirmación",
      recoveryTitle: "Restablecer la contraseña",
      title: "Confirma tu dirección",
      pending: "Comprobando…",
      continue: "Continuar",
      submit: "Confirmar mi dirección",
    },
    terms: {
      metaTitle: "Condiciones de uso",
      mustCheck: "Marca las dos casillas para seguir usando el sitio.",
      failed: "No se ha podido guardar. Inténtalo de nuevo.",
      title: "Nuestras condiciones han cambiado",
      intro:
        "Para continuar, confirma tu edad y acepta las condiciones de uso. También puedes <delete>eliminar tu cuenta</delete>.",
      adult: "Tengo {age} años o más.",
      accept:
        "Acepto las <terms>condiciones de uso</terms> y he leído la <privacy>política de privacidad</privacy>.",
      continue: "Continuar",
    },
    suspended: {
      title: "Cuenta suspendida",
      permanent:
        "El equipo de moderación ha cerrado tu cuenta de forma definitiva por incumplir las condiciones de uso.",
      until:
        "El equipo de moderación ha suspendido tu cuenta hasta el {date} por incumplir las condiciones de uso.",
      noDate:
        "El equipo de moderación ha suspendido tu cuenta por incumplir las condiciones de uso.",
      details:
        "Te hemos enviado el motivo por correo. Durante la suspensión, tus anuncios y tu perfil están ocultos y no puedes iniciar sesión.",
      contest:
        "Para impugnar esta decisión o ejercer tus derechos sobre tus datos, escríbenos a la dirección indicada en el <notice>aviso legal</notice>.",
    },
    signUp: {
      title: "Crear una cuenta",
      already: "¿Ya tienes cuenta?",
      tooMany: "Demasiados intentos. Vuelve a intentarlo dentro de una hora.",
      cityNotFound:
        "Ciudad no encontrada. Elígela de la lista o vuelve a intentarlo en un momento.",
      weak: "Esta contraseña es demasiado débil. Elige otra.",
      unavailable:
        "El servicio no está disponible en este momento. Vuelve a intentarlo en unos instantes.",
      failed: "No se ha podido completar el registro. Inténtalo más tarde.",
      beforeCreating: "Antes de crear tu cuenta",
      pending: "Creando tu cuenta…",
      submit: "Crear mi cuenta",
    },
    yes: "Sí",
    no: "No",
    welcome: {
      metaTitle: "Bienvenida",
      title: "¡Bienvenido!",
      subtitle:
        "Tu cuenta está activa. Para presentarte, añade una foto, un fragmento de lo que tocas o un vídeo. Cuando respondes a un anuncio, su autor ve tu perfil: los perfiles con contenido multimedia se aceptan mucho más a menudo.",
      continue: "Continuar",
      skip: "Saltar este paso",
      later:
        "Puedes añadir o eliminar tus archivos en cualquier momento desde «Mi perfil».",
    },
  },
  de: {
    signIn: {
      title: "Anmelden",
      noAccount: "Noch kein Konto?",
      createAccount: "Konto erstellen",
      forgot: "Passwort vergessen?",
      pending: "Anmeldung …",
      tooMany15: "Zu viele Versuche. Versuche es in 15 Minuten erneut.",
      tooMany: "Zu viele Versuche. Versuche es in ein paar Minuten erneut.",
      notConfirmed:
        "Bestätige zuerst deine Adresse über den Link, den wir dir per E-Mail geschickt haben.",
      banned:
        "Dein Konto wurde vom Moderationsteam gesperrt. Der Grund wurde dir per E-Mail mitgeteilt.",
      invalid: "E-Mail-Adresse oder Passwort falsch.",
      confirmed: "Adresse bestätigt. Du kannst dich jetzt anmelden.",
      badLink:
        "Dieser Link ist ungültig oder abgelaufen. Bitte fang von vorne an.",
    },
    field: {
      email: "E-Mail-Adresse",
      password: "Passwort",
      passwordConfirm: "Passwort bestätigen",
      newPassword: "Neues Passwort",
      firstName: "Vorname",
      firstNameHint: "Wird in deinem Profil angezeigt.",
      lastName: "Nachname",
      lastNameHint: "Wird nie öffentlich angezeigt.",
      cityHint:
        "Nur deine Stadt wird verwendet, um dir Musiker in deiner Nähe vorzuschlagen.",
      lookingFor: "Du suchst",
      lookingForHint:
        "Eine Band, der du beitreten kannst, oder Musiker, die diese Instrumente spielen.",
      inBand: "Bist du schon in einer Band?",
      bio: "Über dich",
      bioPlaceholder:
        "Dein Werdegang, deine Einflüsse, was du gern spielen würdest …",
    },
    forgot: {
      title: "Passwort vergessen",
      subtitle:
        "Gib deine E-Mail-Adresse ein, um einen Link zum Zurücksetzen zu erhalten.",
      sentTitle: "Sieh in deinen E-Mails nach",
      sentBody:
        "Falls ein Konto mit dieser Adresse existiert, wurde gerade ein Link zum Festlegen eines neuen Passworts verschickt.",
      submit: "Link senden",
      pending: "Wird gesendet …",
      back: "Zurück zur Anmeldung",
    },
    reset: {
      title: "Neues Passwort",
      pwned:
        "Dieses Passwort taucht in bekannten Datenlecks auf. Wähle ein anderes.",
      same: "Wähle ein anderes Passwort als dein bisheriges.",
      reauth:
        "Aus Sicherheitsgründen fang bitte noch einmal bei „Passwort vergessen?“ an.",
      failed:
        "Das Passwort konnte nicht geändert werden. Bitte versuche es erneut.",
    },
    save: "Speichern",
    saving: "Wird gespeichert …",
    checkEmail: {
      title: "Sieh in deinen E-Mails nach",
      body: "Falls diese Adresse verwendet werden kann, haben wir dir gerade einen Bestätigungslink geschickt.",
      open: "Öffne ihn, um dein Konto zu aktivieren. Sieh auch im Spam-Ordner nach.",
      already:
        "Du hast schon ein Konto mit dieser Adresse? <signin>Melde dich an</signin> oder <reset>setze dein Passwort zurück</reset>.",
    },
    confirm: {
      metaTitle: "Bestätigung",
      recoveryTitle: "Passwort zurücksetzen",
      title: "Adresse bestätigen",
      pending: "Wird geprüft …",
      continue: "Weiter",
      submit: "Meine Adresse bestätigen",
    },
    terms: {
      metaTitle: "Nutzungsbedingungen",
      mustCheck: "Kreuze beide Kästchen an, um die Seite weiter zu nutzen.",
      failed: "Speichern fehlgeschlagen. Bitte versuche es erneut.",
      title: "Unsere Bedingungen haben sich geändert",
      intro:
        "Um fortzufahren, bestätige bitte dein Alter und akzeptiere die Nutzungsbedingungen. Du kannst auch <delete>dein Konto löschen</delete>.",
      adult: "Ich bin {age} Jahre oder älter.",
      accept:
        "Ich akzeptiere die <terms>Nutzungsbedingungen</terms> und habe die <privacy>Datenschutzerklärung</privacy> gelesen.",
      continue: "Weiter",
    },
    suspended: {
      title: "Konto gesperrt",
      permanent:
        "Dein Konto wurde vom Moderationsteam wegen Verstoßes gegen die Nutzungsbedingungen dauerhaft geschlossen.",
      until:
        "Dein Konto wurde vom Moderationsteam wegen Verstoßes gegen die Nutzungsbedingungen bis zum {date} gesperrt.",
      noDate:
        "Dein Konto wurde vom Moderationsteam wegen Verstoßes gegen die Nutzungsbedingungen gesperrt.",
      details:
        "Der Grund wurde dir per E-Mail mitgeteilt. Während der Sperre sind deine Anzeigen und dein Profil ausgeblendet und du kannst dich nicht anmelden.",
      contest:
        "Um diese Entscheidung anzufechten oder deine Datenschutzrechte auszuüben, schreib uns an die im <notice>Impressum</notice> angegebene Adresse.",
    },
    signUp: {
      title: "Konto erstellen",
      already: "Schon registriert?",
      tooMany: "Zu viele Versuche. Versuche es in einer Stunde erneut.",
      cityNotFound:
        "Stadt nicht gefunden. Wähle sie aus der Liste oder versuche es gleich noch einmal.",
      weak: "Dieses Passwort ist zu schwach. Wähle ein anderes.",
      unavailable:
        "Der Dienst ist vorübergehend nicht verfügbar. Versuche es in ein paar Augenblicken erneut.",
      failed:
        "Die Registrierung konnte nicht abgeschlossen werden. Versuche es später erneut.",
      beforeCreating: "Bevor du dein Konto erstellst",
      pending: "Konto wird erstellt …",
      submit: "Mein Konto erstellen",
    },
    yes: "Ja",
    no: "Nein",
    welcome: {
      metaTitle: "Willkommen",
      title: "Willkommen!",
      subtitle:
        "Dein Konto ist aktiviert. Stell dich vor: Füge ein Foto, einen Ausschnitt von dem, was du spielst, oder ein Video hinzu. Wenn du auf eine Anzeige antwortest, sieht ihr Verfasser dein Profil – Profile mit Medien werden viel häufiger angenommen.",
      continue: "Weiter",
      skip: "Diesen Schritt überspringen",
      later:
        "Du kannst deine Medien jederzeit unter „Mein Profil“ hinzufügen oder löschen.",
    },
  },
  it: {
    signIn: {
      title: "Accedi",
      noAccount: "Non hai ancora un account?",
      createAccount: "Crea un account",
      forgot: "Password dimenticata?",
      pending: "Accesso in corso…",
      tooMany15: "Troppi tentativi. Riprova tra 15 minuti.",
      tooMany: "Troppi tentativi. Riprova tra qualche minuto.",
      notConfirmed:
        "Conferma prima il tuo indirizzo con il link che ti abbiamo inviato per e-mail.",
      banned:
        "Il tuo account è stato sospeso dal team di moderazione. Il motivo ti è stato inviato per e-mail.",
      invalid: "Indirizzo e-mail o password errati.",
      confirmed: "Indirizzo confermato. Ora puoi accedere.",
      badLink: "Questo link non è valido o è scaduto. Ricomincia la procedura.",
    },
    field: {
      email: "Indirizzo e-mail",
      password: "Password",
      passwordConfirm: "Conferma la password",
      newPassword: "Nuova password",
      firstName: "Nome",
      firstNameHint: "Visibile sul tuo profilo.",
      lastName: "Cognome",
      lastNameHint: "Mai visibile pubblicamente.",
      cityHint: "Usiamo solo la tua città, per proporti musicisti vicini.",
      lookingFor: "Cerchi",
      lookingForHint:
        "Una band a cui unirti, o musicisti che suonano questi strumenti.",
      inBand: "Fai già parte di una band?",
      bio: "La tua bio",
      bioPlaceholder:
        "Il tuo percorso, le tue influenze, cosa ti piacerebbe suonare…",
    },
    forgot: {
      title: "Password dimenticata",
      subtitle:
        "Inserisci il tuo indirizzo e-mail per ricevere un link di reimpostazione.",
      sentTitle: "Controlla la tua e-mail",
      sentBody:
        "Se esiste un account con questo indirizzo, ti abbiamo appena inviato un link per scegliere una nuova password.",
      submit: "Invia il link",
      pending: "Invio in corso…",
      back: "Torna all'accesso",
    },
    reset: {
      title: "Nuova password",
      pwned:
        "Questa password compare in violazioni di dati note. Scegline un'altra.",
      same: "Scegli una password diversa da quella precedente.",
      reauth: "Per motivi di sicurezza, ricomincia da «Password dimenticata?».",
      failed: "Impossibile cambiare la password. Riprova.",
    },
    save: "Salva",
    saving: "Salvataggio…",
    checkEmail: {
      title: "Controlla la tua e-mail",
      body: "Se questo indirizzo può essere usato, ti abbiamo appena inviato un link di conferma.",
      open: "Aprilo per attivare il tuo account. Controlla anche la cartella spam.",
      already:
        "Hai già un account con questo indirizzo? <signin>Accedi</signin> o <reset>reimposta la password</reset>.",
    },
    confirm: {
      metaTitle: "Conferma",
      recoveryTitle: "Reimposta la password",
      title: "Conferma il tuo indirizzo",
      pending: "Verifica in corso…",
      continue: "Continua",
      submit: "Conferma il mio indirizzo",
    },
    terms: {
      metaTitle: "Condizioni d'uso",
      mustCheck: "Spunta entrambe le caselle per continuare a usare il sito.",
      failed: "Salvataggio non riuscito. Riprova.",
      title: "Le nostre condizioni sono cambiate",
      intro:
        "Per continuare, conferma la tua età e accetta le condizioni d'uso. Puoi anche <delete>eliminare il tuo account</delete>.",
      adult: "Ho {age} anni o più.",
      accept:
        "Accetto le <terms>condizioni d'uso</terms> e ho letto l'<privacy>informativa sulla privacy</privacy>.",
      continue: "Continua",
    },
    suspended: {
      title: "Account sospeso",
      permanent:
        "Il team di moderazione ha chiuso definitivamente il tuo account per violazione delle condizioni d'uso.",
      until:
        "Il team di moderazione ha sospeso il tuo account fino al {date} per violazione delle condizioni d'uso.",
      noDate:
        "Il team di moderazione ha sospeso il tuo account per violazione delle condizioni d'uso.",
      details:
        "Il motivo ti è stato inviato per e-mail. Durante la sospensione i tuoi annunci e il tuo profilo non sono visibili e non puoi accedere.",
      contest:
        "Per contestare questa decisione o esercitare i tuoi diritti sui dati, scrivici all'indirizzo indicato nelle <notice>note legali</notice>.",
    },
    signUp: {
      title: "Crea un account",
      already: "Hai già un account?",
      tooMany: "Troppi tentativi. Riprova tra un'ora.",
      cityNotFound:
        "Città non trovata. Sceglila dall'elenco o riprova tra un attimo.",
      weak: "Questa password è troppo debole. Scegline un'altra.",
      unavailable:
        "Il servizio è momentaneamente non disponibile. Riprova tra qualche istante.",
      failed: "Impossibile completare la registrazione. Riprova più tardi.",
      beforeCreating: "Prima di creare il tuo account",
      pending: "Creazione dell'account…",
      submit: "Crea il mio account",
    },
    yes: "Sì",
    no: "No",
    welcome: {
      metaTitle: "Benvenuto",
      title: "Benvenuto!",
      subtitle:
        "Il tuo account è attivo. Per presentarti, aggiungi una foto, un estratto di ciò che suoni o un video. Quando rispondi a un annuncio, l'autore vede il tuo profilo: i profili con contenuti vengono accettati molto più spesso.",
      continue: "Continua",
      skip: "Salta questo passaggio",
      later:
        "Puoi aggiungere o eliminare i tuoi contenuti in qualsiasi momento da «Il mio profilo».",
    },
  },
  pt: {
    signIn: {
      title: "Iniciar sessão",
      noAccount: "Ainda não tem conta?",
      createAccount: "Criar uma conta",
      forgot: "Esqueceu-se da palavra-passe?",
      pending: "A iniciar sessão…",
      tooMany15: "Demasiadas tentativas. Tente novamente daqui a 15 minutos.",
      tooMany: "Demasiadas tentativas. Tente novamente daqui a alguns minutos.",
      notConfirmed:
        "Confirme primeiro o seu endereço com a ligação que lhe enviámos por e-mail.",
      banned:
        "A sua conta foi suspensa pela equipa de moderação. O motivo foi-lhe enviado por e-mail.",
      invalid: "Endereço de e-mail ou palavra-passe incorretos.",
      confirmed: "Endereço confirmado. Já pode iniciar sessão.",
      badLink: "Esta ligação é inválida ou expirou. Recomece o processo.",
    },
    field: {
      email: "Endereço de e-mail",
      password: "Palavra-passe",
      passwordConfirm: "Confirme a palavra-passe",
      newPassword: "Nova palavra-passe",
      firstName: "Nome próprio",
      firstNameHint: "Mostrado no seu perfil.",
      lastName: "Apelido",
      lastNameHint: "Nunca mostrado publicamente.",
      cityHint: "Só a sua cidade é usada, para lhe sugerir músicos próximos.",
      lookingFor: "Procura",
      lookingForHint:
        "Uma banda para integrar, ou músicos que toquem estes instrumentos.",
      inBand: "Já faz parte de uma banda?",
      bio: "A sua biografia",
      bioPlaceholder:
        "O seu percurso, as suas influências, o que gostaria de tocar…",
    },
    forgot: {
      title: "Palavra-passe esquecida",
      subtitle:
        "Indique o seu endereço de e-mail para receber uma ligação de redefinição.",
      sentTitle: "Verifique o seu e-mail",
      sentBody:
        "Se existir uma conta com este endereço, acabámos de enviar uma ligação para escolher uma nova palavra-passe.",
      submit: "Enviar a ligação",
      pending: "A enviar…",
      back: "Voltar a iniciar sessão",
    },
    reset: {
      title: "Nova palavra-passe",
      pwned:
        "Esta palavra-passe aparece em fugas de dados conhecidas. Escolha outra.",
      same: "Escolha uma palavra-passe diferente da anterior.",
      reauth:
        "Por motivos de segurança, recomece a partir de «Esqueceu-se da palavra-passe?».",
      failed: "Não foi possível alterar a palavra-passe. Tente novamente.",
    },
    save: "Guardar",
    saving: "A guardar…",
    checkEmail: {
      title: "Verifique o seu e-mail",
      body: "Se este endereço puder ser utilizado, acabámos de lhe enviar uma ligação de confirmação.",
      open: "Abra-a para ativar a sua conta. Não se esqueça de verificar a pasta de spam.",
      already:
        "Já tem uma conta com este endereço? <signin>Inicie sessão</signin> ou <reset>redefina a sua palavra-passe</reset>.",
    },
    confirm: {
      metaTitle: "Confirmação",
      recoveryTitle: "Redefinir a palavra-passe",
      title: "Confirme o seu endereço",
      pending: "A verificar…",
      continue: "Continuar",
      submit: "Confirmar o meu endereço",
    },
    terms: {
      metaTitle: "Condições de utilização",
      mustCheck: "Assinale as duas caixas para continuar a usar o site.",
      failed: "Não foi possível guardar. Tente novamente.",
      title: "As nossas condições mudaram",
      intro:
        "Para continuar, confirme a sua idade e aceite as condições de utilização. Também pode <delete>eliminar a sua conta</delete>.",
      adult: "Tenho {age} anos ou mais.",
      accept:
        "Aceito as <terms>condições de utilização</terms> e li a <privacy>política de privacidade</privacy>.",
      continue: "Continuar",
    },
    suspended: {
      title: "Conta suspensa",
      permanent:
        "A equipa de moderação fechou definitivamente a sua conta por incumprimento das condições de utilização.",
      until:
        "A equipa de moderação suspendeu a sua conta até {date} por incumprimento das condições de utilização.",
      noDate:
        "A equipa de moderação suspendeu a sua conta por incumprimento das condições de utilização.",
      details:
        "O motivo foi-lhe enviado por e-mail. Durante a suspensão, os seus anúncios e o seu perfil ficam ocultos e não pode iniciar sessão.",
      contest:
        "Para contestar esta decisão ou exercer os seus direitos sobre os seus dados, escreva-nos para o endereço indicado no <notice>aviso legal</notice>.",
    },
    signUp: {
      title: "Criar uma conta",
      already: "Já tem conta?",
      tooMany: "Demasiadas tentativas. Tente novamente daqui a uma hora.",
      cityNotFound:
        "Cidade não encontrada. Escolha-a na lista ou tente novamente daqui a pouco.",
      weak: "Esta palavra-passe é demasiado fraca. Escolha outra.",
      unavailable:
        "O serviço está temporariamente indisponível. Tente novamente daqui a pouco.",
      failed: "Não foi possível concluir o registo. Tente mais tarde.",
      beforeCreating: "Antes de criar a sua conta",
      pending: "A criar a sua conta…",
      submit: "Criar a minha conta",
    },
    yes: "Sim",
    no: "Não",
    welcome: {
      metaTitle: "Bem-vindo",
      title: "Bem-vindo!",
      subtitle:
        "A sua conta está ativa. Para se apresentar, adicione uma foto, um excerto do que toca ou um vídeo. Quando responde a um anúncio, o autor vê o seu perfil: os perfis com conteúdos são aceites muito mais vezes.",
      continue: "Continuar",
      skip: "Saltar este passo",
      later:
        "Pode adicionar ou eliminar os seus ficheiros a qualquer momento em «O meu perfil».",
    },
  },
  hu: {
    signIn: {
      title: "Bejelentkezés",
      noAccount: "Még nincs fiókod?",
      createAccount: "Fiók létrehozása",
      forgot: "Elfelejtetted a jelszavad?",
      pending: "Bejelentkezés…",
      tooMany15: "Túl sok próbálkozás. Próbáld újra 15 perc múlva.",
      tooMany: "Túl sok próbálkozás. Próbáld újra néhány perc múlva.",
      notConfirmed: "Előbb erősítsd meg a címedet az e-mailben kapott linkkel.",
      banned:
        "A fiókodat a moderátorok felfüggesztették. Az indoklást e-mailben elküldtük.",
      invalid: "Hibás e-mail-cím vagy jelszó.",
      confirmed: "A cím megerősítve. Most már bejelentkezhetsz.",
      badLink: "Ez a link érvénytelen vagy lejárt. Kezdd újra.",
    },
    field: {
      email: "E-mail-cím",
      password: "Jelszó",
      passwordConfirm: "Jelszó megerősítése",
      newPassword: "Új jelszó",
      firstName: "Keresztnév",
      firstNameHint: "Megjelenik a profilodon.",
      lastName: "Vezetéknév",
      lastNameHint: "Soha nem jelenik meg nyilvánosan.",
      cityHint:
        "Csak a településedet használjuk, hogy közeli zenészeket ajánlhassunk.",
      lookingFor: "Mit keresel?",
      lookingForHint:
        "Zenekart, amelyhez csatlakozhatsz, vagy zenészeket, akik ezeken a hangszereken játszanak.",
      inBand: "Tagja vagy már egy zenekarnak?",
      bio: "Bemutatkozás",
      bioPlaceholder: "Zenei múltad, hatásaid, amit szívesen játszanál…",
    },
    forgot: {
      title: "Elfelejtett jelszó",
      subtitle:
        "Add meg az e-mail-címedet, és küldünk egy linket a jelszó visszaállításához.",
      sentTitle: "Nézd meg az e-mailjeidet",
      sentBody:
        "Ha létezik fiók ezzel a címmel, most küldtünk egy linket az új jelszó megadásához.",
      submit: "Link küldése",
      pending: "Küldés…",
      back: "Vissza a bejelentkezéshez",
    },
    reset: {
      title: "Új jelszó",
      pwned: "Ez a jelszó szerepel ismert adatszivárgásokban. Válassz másikat.",
      same: "Válassz a korábbitól eltérő jelszót.",
      reauth:
        "Biztonsági okokból kezdd újra az „Elfelejtetted a jelszavad?” résznél.",
      failed: "Nem sikerült megváltoztatni a jelszót. Próbáld újra.",
    },
    save: "Mentés",
    saving: "Mentés…",
    checkEmail: {
      title: "Nézd meg az e-mailjeidet",
      body: "Ha ez a cím használható, most küldtünk egy megerősítő linket.",
      open: "Nyisd meg a fiókod aktiválásához. Nézd meg a spam mappát is.",
      already:
        "Már van fiókod ezzel a címmel? <signin>Jelentkezz be</signin>, vagy <reset>állítsd vissza a jelszavad</reset>.",
    },
    confirm: {
      metaTitle: "Megerősítés",
      recoveryTitle: "Jelszó visszaállítása",
      title: "Erősítsd meg a címedet",
      pending: "Ellenőrzés…",
      continue: "Tovább",
      submit: "Címem megerősítése",
    },
    terms: {
      metaTitle: "Felhasználási feltételek",
      mustCheck: "A webhely további használatához jelöld be mindkét négyzetet.",
      failed: "A mentés nem sikerült. Próbáld újra.",
      title: "Megváltoztak a feltételeink",
      intro:
        "A folytatáshoz erősítsd meg az életkorodat, és fogadd el a felhasználási feltételeket. <delete>Törölheted is a fiókodat</delete>.",
      adult: "Elmúltam {age} éves.",
      accept:
        "Elfogadom a <terms>felhasználási feltételeket</terms>, és elolvastam az <privacy>adatvédelmi tájékoztatót</privacy>.",
      continue: "Tovább",
    },
    suspended: {
      title: "Felfüggesztett fiók",
      permanent:
        "A moderátorok a felhasználási feltételek megsértése miatt véglegesen megszüntették a fiókodat.",
      until:
        "A moderátorok a felhasználási feltételek megsértése miatt {date}-ig felfüggesztették a fiókodat.",
      noDate:
        "A moderátorok a felhasználási feltételek megsértése miatt felfüggesztették a fiókodat.",
      details:
        "Az indoklást e-mailben elküldtük. A felfüggesztés alatt a hirdetéseid és a profilod nem láthatók, és nem tudsz bejelentkezni.",
      contest:
        "Ha vitatnád a döntést, vagy élnél az adataiddal kapcsolatos jogaiddal, írj nekünk a <notice>jogi nyilatkozatban</notice> megadott címre.",
    },
    signUp: {
      title: "Fiók létrehozása",
      already: "Már regisztráltál?",
      tooMany: "Túl sok próbálkozás. Próbáld újra egy óra múlva.",
      cityNotFound:
        "A település nem található. Válaszd ki a listából, vagy próbáld újra kicsit később.",
      weak: "Ez a jelszó túl gyenge. Válassz másikat.",
      unavailable:
        "A szolgáltatás átmenetileg nem érhető el. Próbáld újra néhány pillanat múlva.",
      failed: "A regisztráció nem sikerült. Próbáld újra később.",
      beforeCreating: "Mielőtt létrehozod a fiókodat",
      pending: "Fiók létrehozása…",
      submit: "Fiókom létrehozása",
    },
    yes: "Igen",
    no: "Nem",
    welcome: {
      metaTitle: "Üdvözlünk",
      title: "Üdvözlünk!",
      subtitle:
        "A fiókod aktív. Mutatkozz be: adj hozzá egy fotót, egy részletet abból, amit játszol, vagy egy videót. Ha válaszolsz egy hirdetésre, a feladója látja a profilodat – a médiát tartalmazó profilokat sokkal gyakrabban fogadják el.",
      continue: "Tovább",
      skip: "Lépés kihagyása",
      later:
        "A médiafájljaidat bármikor hozzáadhatod vagy törölheted a „Profilom” oldalon.",
    },
  },
  ja: {
    signIn: {
      title: "ログイン",
      noAccount: "アカウントをお持ちでないですか？",
      createAccount: "アカウントを作成",
      forgot: "パスワードをお忘れですか？",
      pending: "ログイン中…",
      tooMany15: "試行回数が多すぎます。15分後にもう一度お試しください。",
      tooMany: "試行回数が多すぎます。数分後にもう一度お試しください。",
      notConfirmed:
        "まず、メールでお送りしたリンクからメールアドレスを確認してください。",
      banned:
        "あなたのアカウントはモデレーションチームにより停止されました。理由はメールでお知らせしています。",
      invalid: "メールアドレスまたはパスワードが正しくありません。",
      confirmed: "メールアドレスが確認されました。ログインできます。",
      badLink:
        "このリンクは無効か、有効期限が切れています。最初からやり直してください。",
    },
    field: {
      email: "メールアドレス",
      password: "パスワード",
      passwordConfirm: "パスワード（確認）",
      newPassword: "新しいパスワード",
      firstName: "名",
      firstNameHint: "プロフィールに表示されます。",
      lastName: "姓",
      lastNameHint: "公開されることはありません。",
      cityHint:
        "近くのミュージシャンを提案するために、都市名だけを使用します。",
      lookingFor: "探しているもの",
      lookingForHint:
        "加入するバンド、またはこれらの楽器を演奏するミュージシャン。",
      inBand: "すでにバンドに所属していますか？",
      bio: "自己紹介",
      bioPlaceholder: "経歴、影響を受けた音楽、演奏してみたいこと…",
    },
    forgot: {
      title: "パスワードをお忘れの方",
      subtitle: "メールアドレスを入力すると、再設定用のリンクをお送りします。",
      sentTitle: "メールをご確認ください",
      sentBody:
        "このメールアドレスのアカウントが存在する場合、新しいパスワードを設定するためのリンクをお送りしました。",
      submit: "リンクを送信",
      pending: "送信中…",
      back: "ログインに戻る",
    },
    reset: {
      title: "新しいパスワード",
      pwned:
        "このパスワードは既知のデータ漏えいに含まれています。別のパスワードを選んでください。",
      same: "以前とは異なるパスワードを選んでください。",
      reauth:
        "セキュリティのため、「パスワードをお忘れですか？」からやり直してください。",
      failed: "パスワードを変更できませんでした。もう一度お試しください。",
    },
    save: "保存",
    saving: "保存中…",
    checkEmail: {
      title: "メールをご確認ください",
      body: "このメールアドレスが使用可能な場合、確認用のリンクをお送りしました。",
      open: "リンクを開いてアカウントを有効にしてください。迷惑メールフォルダもご確認ください。",
      already:
        "このメールアドレスのアカウントをすでにお持ちですか？ <signin>ログイン</signin>するか、<reset>パスワードを再設定</reset>してください。",
    },
    confirm: {
      metaTitle: "確認",
      recoveryTitle: "パスワードの再設定",
      title: "メールアドレスの確認",
      pending: "確認中…",
      continue: "続ける",
      submit: "メールアドレスを確認する",
    },
    terms: {
      metaTitle: "利用規約",
      mustCheck:
        "サイトを引き続き利用するには、両方のチェックボックスにチェックを入れてください。",
      failed: "保存できませんでした。もう一度お試しください。",
      title: "利用規約が変更されました",
      intro:
        "続けるには、年齢を確認し、利用規約に同意してください。<delete>アカウントを削除</delete>することもできます。",
      adult: "{age}歳以上です。",
      accept:
        "<terms>利用規約</terms>に同意し、<privacy>プライバシーポリシー</privacy>を読みました。",
      continue: "続ける",
    },
    suspended: {
      title: "アカウント停止",
      permanent:
        "利用規約に違反したため、モデレーションチームによりあなたのアカウントは完全に閉鎖されました。",
      until:
        "利用規約に違反したため、モデレーションチームによりあなたのアカウントは{date}まで停止されています。",
      noDate:
        "利用規約に違反したため、モデレーションチームによりあなたのアカウントは停止されています。",
      details:
        "理由はメールでお知らせしています。停止期間中は、あなたの投稿とプロフィールは表示されず、ログインもできません。",
      contest:
        "この決定に異議を申し立てる場合や、データに関する権利を行使する場合は、<notice>運営者情報</notice>に記載のアドレスまでご連絡ください。",
    },
    signUp: {
      title: "アカウントを作成",
      already: "すでに登録済みですか？",
      tooMany: "試行回数が多すぎます。1時間後にもう一度お試しください。",
      cityNotFound:
        "都市が見つかりません。リストから選ぶか、少し時間をおいてもう一度お試しください。",
      weak: "このパスワードは弱すぎます。別のパスワードを選んでください。",
      unavailable:
        "サービスは一時的に利用できません。しばらくしてからもう一度お試しください。",
      failed:
        "登録を完了できませんでした。しばらくしてからもう一度お試しください。",
      beforeCreating: "アカウントを作成する前に",
      pending: "アカウントを作成中…",
      submit: "アカウントを作成する",
    },
    yes: "はい",
    no: "いいえ",
    welcome: {
      metaTitle: "ようこそ",
      title: "ようこそ！",
      subtitle:
        "アカウントが有効になりました。自己紹介として、写真、演奏の音源、動画を追加しましょう。投稿に応募すると投稿者にあなたのプロフィールが表示されます。メディア付きのプロフィールはずっと承認されやすくなります。",
      continue: "続ける",
      skip: "このステップをスキップ",
      later: "メディアは「マイプロフィール」からいつでも追加・削除できます。",
    },
  },
  zh: {
    signIn: {
      title: "登录",
      noAccount: "还没有账户？",
      createAccount: "创建账户",
      forgot: "忘记密码？",
      pending: "正在登录…",
      tooMany15: "尝试次数过多，请 15 分钟后再试。",
      tooMany: "尝试次数过多，请几分钟后再试。",
      notConfirmed: "请先通过邮件中的链接确认你的邮箱地址。",
      banned: "你的账户已被管理团队暂停，原因已通过邮件发送给你。",
      invalid: "邮箱地址或密码不正确。",
      confirmed: "邮箱地址已确认，现在可以登录了。",
      badLink: "此链接无效或已过期，请重新开始。",
    },
    field: {
      email: "邮箱地址",
      password: "密码",
      passwordConfirm: "确认密码",
      newPassword: "新密码",
      firstName: "名",
      firstNameHint: "显示在你的个人资料中。",
      lastName: "姓",
      lastNameHint: "绝不公开显示。",
      cityHint: "只使用你所在的城市，用于向你推荐附近的乐手。",
      lookingFor: "你在寻找",
      lookingForHint: "可以加入的乐队，或演奏这些乐器的乐手。",
      inBand: "你已经在乐队中了吗？",
      bio: "个人简介",
      bioPlaceholder: "你的经历、受到的影响、想演奏的音乐…",
    },
    forgot: {
      title: "忘记密码",
      subtitle: "输入你的邮箱地址，接收重置链接。",
      sentTitle: "请查收邮件",
      sentBody: "如果此地址对应一个账户，我们刚刚发送了设置新密码的链接。",
      submit: "发送链接",
      pending: "正在发送…",
      back: "返回登录",
    },
    reset: {
      title: "新密码",
      pwned: "此密码出现在已知的数据泄露中，请换一个。",
      same: "请选择与旧密码不同的密码。",
      reauth: "出于安全考虑，请从“忘记密码？”重新开始。",
      failed: "无法修改密码，请重试。",
    },
    save: "保存",
    saving: "正在保存…",
    checkEmail: {
      title: "请查收邮件",
      body: "如果此地址可以使用，我们刚刚向你发送了确认链接。",
      open: "打开链接以激活账户，也请查看垃圾邮件文件夹。",
      already:
        "已经用这个地址注册过账户？请<signin>登录</signin>或<reset>重置密码</reset>。",
    },
    confirm: {
      metaTitle: "确认",
      recoveryTitle: "重置密码",
      title: "确认你的邮箱地址",
      pending: "正在验证…",
      continue: "继续",
      submit: "确认我的邮箱地址",
    },
    terms: {
      metaTitle: "使用条款",
      mustCheck: "请勾选两个复选框以继续使用本网站。",
      failed: "保存失败，请重试。",
      title: "我们的条款已更新",
      intro:
        "如需继续，请确认你的年龄并接受使用条款。你也可以<delete>删除账户</delete>。",
      adult: "我已年满 {age} 岁。",
      accept:
        "我接受<terms>使用条款</terms>，并已阅读<privacy>隐私政策</privacy>。",
      continue: "继续",
    },
    suspended: {
      title: "账户已暂停",
      permanent: "由于违反使用条款，你的账户已被管理团队永久关闭。",
      until: "由于违反使用条款，你的账户已被管理团队暂停至 {date}。",
      noDate: "由于违反使用条款，你的账户已被管理团队暂停。",
      details:
        "原因已通过邮件发送给你。暂停期间，你的信息和个人资料不会显示，你也无法登录。",
      contest:
        "如需对此决定提出异议或行使你的数据权利，请写信至<notice>法律声明</notice>中列出的地址。",
    },
    signUp: {
      title: "创建账户",
      already: "已经注册？",
      tooMany: "尝试次数过多，请一小时后再试。",
      cityNotFound: "未找到城市。请从列表中选择，或稍后再试。",
      weak: "此密码太弱，请换一个。",
      unavailable: "服务暂时不可用，请稍后再试。",
      failed: "注册未能完成，请稍后再试。",
      beforeCreating: "创建账户之前",
      pending: "正在创建账户…",
      submit: "创建我的账户",
    },
    yes: "是",
    no: "否",
    welcome: {
      metaTitle: "欢迎",
      title: "欢迎！",
      subtitle:
        "你的账户已激活。添加一张照片、一段演奏片段或一个视频来介绍自己吧。当你回复信息时，发布者会看到你的个人资料：有媒体内容的资料更容易被接受。",
      continue: "继续",
      skip: "跳过此步骤",
      later: "你可以随时在“我的资料”中添加或删除媒体。",
    },
  },
  ar: {
    signIn: {
      title: "تسجيل الدخول",
      noAccount: "ليس لديك حساب بعد؟",
      createAccount: "إنشاء حساب",
      forgot: "هل نسيت كلمة المرور؟",
      pending: "جارٍ تسجيل الدخول…",
      tooMany15: "محاولات كثيرة جدًا. حاول مجددًا بعد 15 دقيقة.",
      tooMany: "محاولات كثيرة جدًا. حاول مجددًا بعد بضع دقائق.",
      notConfirmed:
        "أكّد عنوانك أولًا عبر الرابط الذي أرسلناه إليك بالبريد الإلكتروني.",
      banned: "علّق فريق الإشراف حسابك. أُرسل إليك السبب بالبريد الإلكتروني.",
      invalid: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
      confirmed: "تم تأكيد العنوان. يمكنك الآن تسجيل الدخول.",
      badLink: "هذا الرابط غير صالح أو انتهت صلاحيته. ابدأ من جديد.",
    },
    field: {
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      passwordConfirm: "تأكيد كلمة المرور",
      newPassword: "كلمة المرور الجديدة",
      firstName: "الاسم الأول",
      firstNameHint: "يظهر في ملفك الشخصي.",
      lastName: "اسم العائلة",
      lastNameHint: "لا يظهر للعموم أبدًا.",
      cityHint: "نستخدم مدينتك فقط لنقترح عليك موسيقيين قريبين منك.",
      lookingFor: "تبحث عن",
      lookingForHint: "فرقة تنضم إليها، أو موسيقيين يعزفون على هذه الآلات.",
      inBand: "هل أنت عضو في فرقة بالفعل؟",
      bio: "نبذة عنك",
      bioPlaceholder: "مسيرتك، تأثيراتك، ما تودّ عزفه…",
    },
    forgot: {
      title: "نسيت كلمة المرور",
      subtitle: "أدخل بريدك الإلكتروني لتتلقى رابط إعادة التعيين.",
      sentTitle: "تحقّق من بريدك الإلكتروني",
      sentBody:
        "إذا كان هناك حساب بهذا العنوان، فقد أرسلنا للتو رابطًا لاختيار كلمة مرور جديدة.",
      submit: "إرسال الرابط",
      pending: "جارٍ الإرسال…",
      back: "العودة إلى تسجيل الدخول",
    },
    reset: {
      title: "كلمة المرور الجديدة",
      pwned: "تظهر كلمة المرور هذه في تسريبات بيانات معروفة. اختر غيرها.",
      same: "اختر كلمة مرور مختلفة عن السابقة.",
      reauth: "لأسباب أمنية، ابدأ من جديد من «هل نسيت كلمة المرور؟».",
      failed: "تعذّر تغيير كلمة المرور. حاول مرة أخرى.",
    },
    save: "حفظ",
    saving: "جارٍ الحفظ…",
    checkEmail: {
      title: "تحقّق من بريدك الإلكتروني",
      body: "إذا كان هذا العنوان صالحًا للاستخدام، فقد أرسلنا إليك للتو رابط تأكيد.",
      open: "افتحه لتفعيل حسابك. لا تنسَ التحقق من مجلد الرسائل غير المرغوب فيها.",
      already:
        "لديك حساب بهذا العنوان بالفعل؟ <signin>سجّل الدخول</signin> أو <reset>أعد تعيين كلمة المرور</reset>.",
    },
    confirm: {
      metaTitle: "تأكيد",
      recoveryTitle: "إعادة تعيين كلمة المرور",
      title: "تأكيد عنوانك",
      pending: "جارٍ التحقق…",
      continue: "متابعة",
      submit: "تأكيد عنواني",
    },
    terms: {
      metaTitle: "شروط الاستخدام",
      mustCheck: "حدّد المربعين لمتابعة استخدام الموقع.",
      failed: "تعذّر الحفظ. حاول مرة أخرى.",
      title: "تغيّرت شروطنا",
      intro:
        "للمتابعة، أكّد عمرك واقبل شروط الاستخدام. يمكنك أيضًا <delete>حذف حسابك</delete>.",
      adult: "عمري {age} عامًا أو أكثر.",
      accept:
        "أقبل <terms>شروط الاستخدام</terms> وقد قرأت <privacy>سياسة الخصوصية</privacy>.",
      continue: "متابعة",
    },
    suspended: {
      title: "الحساب معلّق",
      permanent: "أغلق فريق الإشراف حسابك نهائيًا بسبب مخالفة شروط الاستخدام.",
      until: "علّق فريق الإشراف حسابك حتى {date} بسبب مخالفة شروط الاستخدام.",
      noDate: "علّق فريق الإشراف حسابك بسبب مخالفة شروط الاستخدام.",
      details:
        "أُرسل إليك السبب بالبريد الإلكتروني. خلال فترة التعليق تُخفى إعلاناتك وملفك الشخصي ولا يمكنك تسجيل الدخول.",
      contest:
        "للاعتراض على هذا القرار أو ممارسة حقوقك المتعلقة ببياناتك، راسلنا على العنوان المذكور في <notice>البيانات القانونية</notice>.",
    },
    signUp: {
      title: "إنشاء حساب",
      already: "مسجّل بالفعل؟",
      tooMany: "محاولات كثيرة جدًا. حاول مجددًا بعد ساعة.",
      cityNotFound:
        "لم يتم العثور على المدينة. اخترها من القائمة أو حاول مجددًا بعد قليل.",
      weak: "كلمة المرور هذه ضعيفة جدًا. اختر غيرها.",
      unavailable: "الخدمة غير متاحة مؤقتًا. حاول مجددًا بعد لحظات.",
      failed: "تعذّر إكمال التسجيل. حاول لاحقًا.",
      beforeCreating: "قبل إنشاء حسابك",
      pending: "جارٍ إنشاء حسابك…",
      submit: "إنشاء حسابي",
    },
    yes: "نعم",
    no: "لا",
    welcome: {
      metaTitle: "مرحبًا",
      title: "مرحبًا بك!",
      subtitle:
        "تم تفعيل حسابك. لتقدّم نفسك، أضف صورة أو مقطعًا مما تعزفه أو فيديو. عندما ترد على إعلان، يرى صاحبه ملفك الشخصي: الملفات التي تحتوي على وسائط تُقبل أكثر بكثير.",
      continue: "متابعة",
      skip: "تخطّي هذه الخطوة",
      later: "يمكنك إضافة وسائطك أو حذفها في أي وقت من «ملفي الشخصي».",
    },
  },
});
