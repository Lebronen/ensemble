# Mettre le site en ligne (hébergement gratuit)

Pour faire tester le site à des personnes de confiance, sans nom de domaine :

- **le site** tourne sur [Render](https://render.com) (offre gratuite), à une adresse du type `https://ensemble.onrender.com` ;
- **la base de données, l'authentification et les fichiers** sont sur [Supabase](https://supabase.com) en ligne (offre gratuite), en Europe ;
- **une tâche planifiée** sur [cron-job.org](https://cron-job.org) (gratuit) appelle le site toutes les 5 minutes : elle envoie les notifications par e-mail et empêche le site et la base de s'endormir.

Votre PC reste l'environnement de développement, avec sa base locale. Le site en ligne a sa propre base : les comptes créés en local n'y sont pas.

Comptez environ une heure la première fois.

---

## 0. Préparer le projet

Sur votre PC, à la racine du projet :

```powershell
pnpm install          # installe nodemailer et met à jour pnpm-lock.yaml
pnpm build            # vérifie que la version de production se construit
pnpm start            # lance la version de production sur http://localhost:3000 (Ctrl+C pour arrêter)
```

Puis committez et poussez tout sur GitHub (dont `pnpm-lock.yaml` et `render.yaml`) : Render construit le site à partir du dépôt GitHub.

## 1. Créer la base sur Supabase

1. Créez un compte sur https://supabase.com, puis **New project** :
   - Name : `ensemble` ;
   - Database password : générez-en un et **gardez-le** (gestionnaire de mots de passe) ;
   - Region : **West EU (Paris)** ou **Central EU (Frankfurt)**. Indispensable pour le RGPD.
2. Une fois le projet prêt, notez son identifiant (« Reference ID ») : il apparaît dans l'adresse du tableau de bord, `https://supabase.com/dashboard/project/<identifiant>`.
3. Envoyez la structure de la base (toutes les migrations) depuis votre PC :

   ```powershell
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <identifiant>
   pnpm exec supabase db push
   ```

   `link` demande le mot de passe de la base. `db push` liste les migrations à appliquer : confirmez.

## 2. Régler l'authentification sur Supabase

Ces réglages sont dans `supabase/config.toml` pour la base locale ; en ligne, on les reporte dans le tableau de bord. Choisissez dès maintenant le nom du site sur Render (étape 3), par exemple `ensemble` : l'adresse sera `https://ensemble.onrender.com`. Si ce nom est pris, Render ajoute un suffixe ; vous corrigerez les adresses ci-dessous ensuite.

**Authentication > URL Configuration**
- Site URL : `https://ensemble.onrender.com`
- Redirect URLs : ajoutez `https://ensemble.onrender.com/**`

**Authentication > Sign In / Providers > Email**
- Confirm email : activé
- Secure email change : activé
- Minimum password length : `10`

**Authentication > Emails > SMTP Settings** : activez « Enable custom SMTP ». Sans cela, Supabase n'envoie les e-mails qu'aux membres de votre équipe Supabase.
- Sender email : votre adresse Gmail ; Sender name : `Ensemble`
- Host : `smtp.gmail.com` ; Port : `587`
- Username : votre adresse Gmail ; Password : le mot de passe d'application Gmail (le même qu'en local)

**Authentication > Emails > Templates**
- « Confirm signup » : sujet `Ensemble : confirmez votre adresse · Confirm your email`, et collez le contenu de `supabase/templates/confirmation.html`.
- « Reset password » : sujet `Ensemble : nouveau mot de passe · New password`, et collez le contenu de `supabase/templates/recovery.html`.
- Ces modèles sont écrits dans les 10 langues du site et choisissent la bonne d'après le compte : recollez-les à chaque modification des fichiers.

**Authentication > Rate Limits** : « Rate limit for sending emails » : `30` par heure.

**Project Settings > API Keys** : notez la **Publishable key** et la **Secret key** (cette dernière donne tous les droits sur la base : ne la partagez jamais, ne la mettez jamais dans Git). Notez aussi l'adresse du projet, `https://<identifiant>.supabase.co`.

## 3. Créer le site sur Render

1. Créez un compte sur https://render.com avec votre compte GitHub, et autorisez l'accès au dépôt du projet.
2. **New > Blueprint**, choisissez le dépôt : Render lit `render.yaml` et prépare le service `ensemble` (offre gratuite, région Francfort).
3. Renseignez les valeurs demandées :

   | Variable                   | Valeur                              |
   | -------------------------- | ----------------------------------- |
   | `PUBLIC_URL`               | `https://ensemble.onrender.com`     |
   | `APP_ORIGIN`               | la même adresse                     |
   | `SUPABASE_URL`             | `https://<identifiant>.supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | la Publishable key                  |
   | `SUPABASE_SECRET_KEY`      | la Secret key                       |
   | `SMTP_USER`, `SMTP_PASS`   | les identifiants Gmail              |
   | `MODERATEURS`              | vos adresses de modération          |

   `CRON_SECRET` est généré automatiquement.
4. Lancez le déploiement (quelques minutes). Vérifiez ensuite `https://ensemble.onrender.com/api/sante`, qui doit afficher `ok`.
5. Si l'adresse finale n'est pas `ensemble.onrender.com`, corrigez `PUBLIC_URL`, `APP_ORIGIN` et les deux adresses de l'étape 2.

## 4. Programmer la tâche planifiée

1. Sur Render, ouvrez le service > **Environment** et copiez la valeur de `CRON_SECRET`.
2. Créez un compte sur https://cron-job.org, puis **Create cronjob** :
   - URL : `https://ensemble.onrender.com/api/cron/notifications`
   - Execution schedule : toutes les **5 minutes**
   - Onglet **Advanced** > Headers : ajoutez `Authorization` avec la valeur `Bearer <CRON_SECRET>` (le mot « Bearer », une espace, puis le secret).
3. Lancez un essai (« Test run ») : la réponse doit commencer par `{"ok":true,"sent":0`.

Pourquoi toutes les 5 minutes : sans visite pendant 15 minutes, Render endort le site gratuit (une minute de réveil ensuite) ; sans activité pendant 7 jours, Supabase met la base en pause. La tâche évite les deux, envoie les e-mails en attente et lance la maintenance (comptes inactifs, signalements anciens) au plus toutes les 6 heures. Un seul service allumé en permanence tient dans les 750 heures gratuites par mois de Render.

## 5. Vérifier

Depuis un téléphone ou un autre ordinateur :
1. Créez un compte : l'e-mail de confirmation doit arriver et son lien ouvrir `https://ensemble.onrender.com/...`.
2. Ajoutez une photo de profil, publiez une annonce avec un compte et répondez-y avec un second compte de test ; acceptez la réponse et échangez un message.
3. Laissez un message non lu plus de 15 minutes : l'e-mail de notification doit arriver.

En cas de problème : Render > service > **Logs** (erreurs du site), Supabase > **Logs** (authentification, base).

## Mettre à jour le site

1. **Si la mise à jour contient de nouvelles migrations**, appliquez-les d'abord :
   `pnpm exec supabase db push` (les migrations sont écrites pour que l'ancien code continue de fonctionner).
2. Poussez le code sur GitHub (`git push`) : Render reconstruit et redéploie automatiquement.

## Limites de l'offre gratuite

- Supabase : base de 500 Mo, fichiers 1 Go au total (d'où les vidéos limitées à 20 Mo), 2 projets.
- Render : service redémarré de temps en temps ; mémoire limitée.
- Gmail : environ 500 e-mails par jour, largement suffisant pour une phase de test.

## Avant d'inviter des testeurs

- Remplissez au moins l'éditeur et l'hébergeur dans `apps/web/app/lib/legal-info.ts` (mentions légales) : pour une phase de test, l'éditeur peut être vous-même, à titre personnel.
- Prévenez les testeurs qu'il s'agit d'une version de test, et que leurs données pourront être effacées à la fin de la phase de test.
