# Mise en place pas à pas

Ce guide part d’un projet Firebase vide et aboutit à : application connectée, règles
déployées, site en ligne et APK publié sur GitHub Releases. Tout reste sur le
**plan Spark** (gratuit) : aucune Cloud Function, aucun Cloud Storage, aucun SMS.

## 1. Prérequis

- Node.js **22+** et npm.
- Java **21+** pour l’émulateur Firestore (tests des règles).
- Un compte Google et un projet Firebase.
- Git et un dépôt GitHub (pour les workflows et l’APK).
- Facultatif : Android Studio / SDK Android pour compiler localement.

```powershell
git clone <votre-depot> engagement-platform
cd engagement-platform
npm install
```

## 2. Créer le projet Firebase

1. [console.firebase.google.com](https://console.firebase.google.com) → **Ajouter un projet**.
2. Désactivez Google Analytics si vous n’en avez pas besoin (moins de quotas, rien à configurer).
3. Dans **Authentication → Sign-in method**, activez **E-mail/Mot de passe**.
   Aucun fournisseur SMS n’est nécessaire : la réinitialisation se fait par e-mail.
4. Dans **Firestore Database**, créez une base en **mode production**, région proche
   de vos utilisateurs (par exemple `europe-west1`).
5. Dans **Paramètres du projet → Vos applications**, ajoutez une application **Web**
   (l’application mobile utilise le SDK JS, pas besoin d’application Android native
   pour Firebase).

Vérifiez que le projet est bien sur le plan **Spark** (icône ⚡ en bas de la console).

## 3. Configurer le dépôt

Remplacez le projet par défaut dans `.firebaserc` :

```json
{
  "projects": { "default": "votre-projet-id" }
}
```

Ou en ligne de commande :

```powershell
npx firebase-tools login
npx firebase-tools use votre-projet-id
```

## 4. Variables d’environnement

### Application

```powershell
Copy-Item app/.env.example app/.env
```

Renseignez les six variables `EXPO_PUBLIC_FIREBASE_*` avec la configuration Web
(Paramètres du projet → Vos applications → Configuration du SDK). Ajoutez
éventuellement `EXPO_PUBLIC_CONTACT_EMAIL`.

Redémarrez Expo après toute modification : `npm run dev:app -- --clear`.

### Site

```powershell
Copy-Item site/.env.example site/.env
```

Mêmes identifiants plus :

| Variable | Exemple |
| --- | --- |
| `PUBLIC_SITE_URL` | `https://votre-projet.web.app` |
| `PUBLIC_APK_URL` | `https://github.com/OWNER/REPO/releases/latest/download/app.apk` |
| `PUBLIC_GITHUB_URL` | `https://github.com/OWNER/REPO` |
| `PUBLIC_CONTACT_EMAIL` | `contact@exemple.fr` |

Sans ces variables, le site compile et reste consultable : actualités en état vide,
formulaire désactivé proprement.

## 5. Déployer les règles et les index

Toutes ces commandes se lancent depuis la **racine** du dépôt (pas depuis `site/`
ni `app/`), après `npx firebase-tools login` et `npx firebase-tools use VOTRE_PROJET`.

```powershell
npm run test:rules     # émulateur local (Java 21+ requis)
npm run deploy:rules   # firestore:rules + firestore:indexes
```

Les index composites sont déclarés dans `firebase/firestore.indexes.json`. Si une
requête échoue avec `The query requires an index`, ouvrez le lien fourni par la
console : il crée l’index manquant, puis relancez `npm run deploy:rules` pour aligner
le fichier.

## 6. Initialiser les barèmes et le premier administrateur

Les règles interdisent à un membre de s’attribuer un rôle. La promotion initiale
passe donc par le **SDK Admin**, exécuté localement avec un compte de service.

1. **Paramètres du projet → Comptes de service → Générer une nouvelle clé privée**.
2. Enregistrez le JSON **hors du dépôt** (il est ignoré par Git).
3. Définissez la variable d’environnement :

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\secrets\votre-projet-firebase-adminsdk.json"
```

4. Créez d’abord votre compte dans l’application (inscription e-mail / mot de passe).
5. Lancez le seed :

```powershell
npm run seed -- --group "Groupe pilote" --admin vous@exemple.fr
```

Le script :

- crée ou met à jour les cinq types d’activité (1 / 3 / 2 / 2 / 5 points) ;
- crée le groupe demandé ;
- promeut le compte en `admin` et le rattache au groupe.

Options utiles :

```powershell
npm run seed -- --validator validateur@exemple.fr --group "Groupe pilote"
npm run seed -- --responsable timao@exemple.fr
npm run seed -- --leader nestor@exemple.fr --supervisor timao@exemple.fr
npm run seed -- --leader nestor@exemple.fr      # sans groupe : il créera son équipe
npm run seed -- --dry-run
```

Le profil se met à jour en temps réel dans l’application : déconnectez-vous /
reconnectez-vous si nécessaire. L’onglet **Gestion** permet ensuite de gérer
barèmes, groupes, leaders et rôles sans redéploiement.

### Rôles et délégation

| Rôle | Droits |
| --- | --- |
| `membre` | Déclare ses activités, consulte ses points et son agenda. |
| `validateur` | Valide/rejette les déclarations de son groupe et gère son agenda. |
| `leader` | Crée son équipe, y ajoute/retire des membres, valide et gère les événements de son groupe. |
| `responsable` | Pilote les leaders qui lui sont rattachés et valide leurs déclarations. |
| `admin` | Crée des leaders et des responsables, gère tous les groupes, rôles, barèmes et contenus. |

Un compte est toujours créé sans groupe. L’administrateur crée les comptes leaders
et responsables ; il rattache chaque leader à un responsable (champ
`responsableUid`). Le responsable général (par exemple Timao) valide les
déclarations des leaders qu’il pilote ; chaque leader valide ensuite celles des
membres de son équipe. Les leaders créent leur équipe depuis l’onglet **Gestion**
ou le tableau de bord web, puis ajoutent leurs membres. Les règles Firestore
garantissent qu’un leader ne peut agir que sur son propre groupe et qu’un
responsable ne voit que les leaders rattachés à lui.

Après l’ajout de ce niveau hiérarchique, exécuter une fois la migration des
anciens documents :

```powershell
npm run migrate:responsable -- --dry-run
npm run migrate:responsable -- --supervisor timao@exemple.fr
```

## 7. Site vitrine

### En local

```powershell
npm run dev:site                     # http://localhost:4321
npm -w @engagement/site run check    # types Astro
npm run build:site                   # site/dist
```

### En production

```powershell
npm run deploy:site
```

### Via GitHub Actions

`.github/workflows/deploy-site.yml` déploie à chaque push sur `main`.

### Espace connecté

La connexion se fait directement dans `/tableau-de-bord` : le formulaire
d’authentification s’affiche lorsqu’aucune session n’est active. L’ancienne URL
`/connexion` redirige automatiquement vers l’espace. Ce tableau de bord reproduit
les actions de l’APK selon le rôle : déclarations, rapports, agenda, validation
et gestion. Le domaine
`engagement-platform.web.app` doit être présent dans les domaines autorisés
Firebase Auth (sinon erreur `auth/unauthorized-domain`).

Créez dans **Settings → Secrets and variables → Actions** :

| Type | Nom | Contenu |
| --- | --- | --- |
| Secret | `PUBLIC_FIREBASE_API_KEY` | Clé Web |
| Secret | `FIREBASE_SERVICE_ACCOUNT` | JSON complet du compte de service |
| Variable | `FIREBASE_PROJECT_ID` | ID du projet |
| Variable | `PUBLIC_FIREBASE_AUTH_DOMAIN` | `projet.firebaseapp.com` |
| Variable | `PUBLIC_FIREBASE_STORAGE_BUCKET` | bucket indiqué par la console |
| Variable | `PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | identifiant d’expéditeur |
| Variable | `PUBLIC_FIREBASE_APP_ID` | ID de l’application Web |
| Variable | `PUBLIC_SITE_URL` | URL canonique du site |
| Variable | `PUBLIC_APK_URL` | lien permanent `…/releases/latest/download/app.apk` |
| Variable | `PUBLIC_GITHUB_URL` | URL du dépôt |
| Variable | `PUBLIC_CONTACT_EMAIL` | adresse affichée |

Le même secret `FIREBASE_SERVICE_ACCOUNT` alimente `deploy-rules.yml`.

## 8. APK Android signé

### Générer le keystore (une seule fois)

```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore engagement-release.keystore `
  -alias engagement -keyalg RSA -keysize 2048 -validity 10000
```

Conservez ce fichier et ses mots de passe hors du dépôt : sans eux, aucune mise à
jour de l’application installée n’est possible.

Encodage pour GitHub (PowerShell) :

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("engagement-release.keystore")) | Set-Clipboard
```

### Secrets GitHub

| Secret | Valeur |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | contenu Base64 du keystore |
| `ANDROID_KEYSTORE_PASSWORD` | mot de passe du keystore |
| `ANDROID_KEY_ALIAS` | alias (`engagement`) |
| `ANDROID_KEY_PASSWORD` | mot de passe de la clé |

### Publier une version

```powershell
git tag v1.0.1
git push origin v1.0.1
```

`.github/workflows/build-apk.yml` :

1. génère le projet natif (`expo prebuild`) ;
2. installe le keystore et configure la signature release ;
3. compile `assembleRelease` ;
4. publie `app.apk` dans une release GitHub marquée *latest*.

Le lien permanent reste :

```
https://github.com/OWNER/REPO/releases/latest/download/app.apk
```

On peut aussi lancer le workflow manuellement avec une version et un tag.

### Compiler en local (optionnel)

```powershell
cd app
npx expo prebuild --platform android --no-install
$env:ENGAGEMENT_KEYSTORE_PATH = "release.keystore"
$env:ENGAGEMENT_KEYSTORE_PASSWORD = "..."
$env:ENGAGEMENT_KEY_ALIAS = "engagement"
$env:ENGAGEMENT_KEY_PASSWORD = "..."
node ../scripts/configure-android-signing.mjs
cd android
.\gradlew assembleRelease
```

L’APK se trouve dans `app/android/app/build/outputs/apk/release/app-release.apk`.

## 9. Tests, émulateurs et audit

```powershell
npm run emulators      # UI http://localhost:4000, Firestore 8080, Auth 9099
npm run test:rules     # réinitialise et exécute les tests des règles
npm run typecheck
npm -w @engagement/site run check
```

L’audit d’intégrité vérifie que chaque cumul correspond au journal :

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\secrets\...json"
npm run audit:points
```

Sortie attendue : `✓ Intégrité vérifiée`. En cas d’écart, le code de sortie vaut 1 :
n’attribuez pas de points manuellement avant d’avoir compris l’origine de l’écart.

## 10. Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Écran « Configuration requise » | `app/.env` absent ou incomplet | Renseigner les variables, relancer `npm run dev:app -- --clear` |
| `permission-denied` à la validation | Profil sans groupe, rôle insuffisant, règles non déployées | `npm run deploy:rules`, vérifier le groupe et le rôle du validateur |
| `The query requires an index` | Index composite non déployé | Ouvrir le lien de la console ou `npm run deploy:rules` |
| Actualités vides sur le site | Aucune actualité `publie: true`, ou `site/.env` absent | Publier une actualité, vérifier la config, reconstruire |
| Formulaire de contact inactif | Firebase non configuré dans `site/.env` | Renseigner les variables puis reconstruire |
| Lien APK en 404 | Release absente ou asset nommé autrement | Vérifier que la dernière release contient `app.apk` |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | APK signé avec une autre clé | Réinstaller après désinstallation, puis toujours utiliser le même keystore |
| Accents cassés dans un fichier | Mauvais encodage d’un script PowerShell | Écrire en UTF-8 (le dépôt est en UTF-8 sans BOM) |
| `npm.ps1` bloqué | Politique PowerShell | Utiliser `npm.cmd` |

## 11. Limites du plan Spark et conséquences

| Limite | Conséquence dans ce projet |
| --- | --- |
| Pas de Cloud Functions | Validation et attribution des points réalisées par le client, sécurisées par les règles Firestore (`getAfter`, transactions). |
| Pas de Cloud Storage | Aucun envoi de photo : les avatars sont des initiales, les actualités utilisent une URL d’image optionnelle. |
| Pas de SMS | Authentification e-mail / mot de passe et réinitialisation par e-mail. |
| Quotas Firestore quotidiens | Requêtes limitées (`limit`) et abonnements temps réel ciblés ; surveiller la console. |
| Sauvegarde gérée indisponible | Export/import Firestore nécessite Blaze ; conserver un suivi via `npm run audit:points` et exporter périodiquement les collections avec le SDK Admin si nécessaire. |

Pour changer de projet ou passer ultérieurement sur Blaze, aucun code ne doit
changer : seules les variables d’environnement et `.firebaserc` sont à mettre à jour.
