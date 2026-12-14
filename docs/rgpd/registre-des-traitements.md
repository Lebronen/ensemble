# Registre des activités de traitement

Document interne exigé par l'article 30 du RGPD. Il doit être tenu à jour et présenté à la CNIL sur demande.
Les champs entre crochets sont à compléter une fois la structure éditrice créée.

- **Responsable du traitement :** [nom de la structure], [adresse], [représentant légal]
- **Contact RGPD :** [adresse e-mail dédiée]
- **Dernière mise à jour :** 11 décembre 2026

## 1. Gestion des comptes membres

| Rubrique | Contenu |
|---|---|
| Finalité | Création et gestion des comptes, authentification, réinitialisation du mot de passe |
| Base légale | Exécution du contrat (CGU), art. 6.1.b |
| Personnes concernées | Membres majeurs (18 ans et plus) |
| Données | E-mail, empreinte du mot de passe (bcrypt), prénom, nom, déclaration de majorité, version et date d'acceptation des CGU |
| Destinataires | Équipe de l'éditeur ; sous-traitants : Supabase (base et authentification), Google (envoi des e-mails) |
| Transferts hors UE | Google LLC (États-Unis), Data Privacy Framework |
| Durée | Durée du compte ; suppression après 2 ans d'inactivité, avec avertissement un mois avant |
| Sécurité | HTTPS, cookies de session httpOnly, empreinte bcrypt, refus des mots de passe fuités, limitation des tentatives, RLS |

## 2. Profils, suggestions et mise en relation

| Rubrique | Contenu |
|---|---|
| Finalité | Afficher les profils, classer les suggestions, gérer likes, refus et matchs |
| Base légale | Exécution du contrat, art. 6.1.b |
| Données | Instruments, recherche, groupe, bio, commune (centre géographique uniquement), rayon de recherche, photos (réencodées, métadonnées retirées), vocaux et vidéos, likes, refus, messages joints aux likes |
| Destinataires | Autres membres connectés (prénom, commune, instruments, recherche, groupe, bio) ; destinataire d'un like |
| Profilage | Classement automatique des suggestions (compatibilité, distance, préférences apprises des likes). Aucun effet juridique ni significatif au sens de l'art. 22 |
| Durée | Durée du compte |

## 3. Messagerie

| Rubrique | Contenu |
|---|---|
| Finalité | Échanges entre membres ayant matché |
| Base légale | Exécution du contrat, art. 6.1.b |
| Données | Contenu des messages, dates d'envoi et de lecture |
| Destinataires | Destinataire du message ; équipe de modération pour un message signalé |
| Durée | Durée du compte de l'expéditeur et du destinataire (suppression en cascade) |

## 4. Modération et sécurité

| Rubrique | Contenu |
|---|---|
| Finalité | Blocages, signalements, prévention des abus et de la fraude |
| Base légale | Intérêt légitime (protection des membres et du service), art. 6.1.f |
| Données | Blocages ; signalements (motif, précisions, copie du message signalé) ; adresses IP pour la limitation des tentatives |
| Destinataires | Équipe de modération ; autorités sur réquisition |
| Durée | Blocages : durée du compte. Signalements : 1 an après traitement. Compteurs de tentatives : 1 heure en mémoire |

## 5. Données de connexion

| Rubrique | Contenu |
|---|---|
| Finalité | Respect des obligations de conservation des données de connexion |
| Base légale | Obligation légale, art. 6.1.c |
| Données | Journaux techniques (IP, date, requête) |
| Durée | 1 an |
