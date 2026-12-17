# Plateforme d’engagement et de suivi d’activités

Application mobile **Expo / React Native** et site vitrine **Astro** pour déclarer,
valider et suivre les activités d’une communauté : rapports, programmes, réunions,
mobilisations et sorties d’évangélisation.

L’ensemble fonctionne **100 % sur le plan Firebase Spark** : pas de Cloud Functions,
pas de Cloud Storage, pas de SMS. Les points sont attribués par une transaction
atomique côté client, contrôlée par les règles de sécurité Firestore.

## Sommaire

- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [Commandes](#commandes)
- [Configuration](#configuration)
- [Modèle de données](#modèle-de-données)
- [Points et niveaux](#points-et-niveaux)
- [Sécurité](#sécurité)
- [Déploiement](#déploiement)
- [Tests et audit](#tests-et-audit)
- [Documentation](#documentation)

## Architecture

```
engagement-platform/
├── app/          Application Expo (Android, iOS, web)
├── site/         Site vitrine Astro + Tailwind v4 (statique)
├── shared/       Thème, types, niveaux, formats partagés
├── firebase/     Règles Firestore, index et tests des règles
├── scripts/      Thème, seed, audit des points, signature Android
└── docs/         Guide de mise en place
```

| Brique | Technologies |
| --- | --- |
| Mobile | Expo 58, expo-router, React Native 0.88, React 19 |
| Données | Firebase JS SDK 13 (Auth + Firestore) |
| Site | Astro 7, Tailwind CSS v4, Fontsource |
| Tests | Vitest + `@firebase/rules-unit-testing` |
| Distribution | GitHub Releases (`app.apk`), Firebase Hosting |

Le thème est défini une seule fois dans `shared/src/theme.ts`. Le script
`scripts/sync-theme.mjs` génère `site/src/styles/theme.generated.css` au `prepare`
et avant chaque build du site.

## Démarrage rapide

Prérequis : **Node.js 22+**, **Java 21+** (émulateur Firestore), npm 10+, et un projet
Firebase (plan Spark).

```powershell
npm install
npm run theme:sync

# Site vitrine — http://localhost:4321
npm run dev:site

# Application mobile — Expo
npm run dev:app
```

Sans variables Firebase, l’application affiche un écran **« Configuration requise »**
et le site reste consultable (actualités vides, formulaire de contact inactif).
Aucun crash n’est provoqué par l’absence de configuration.

La procédure complète est décrite dans [docs/mise-en-place.md](docs/mise-en-place.md).

## Commandes

| Commande | Effet |
| --- | --- |
| `npm run dev:site` | Serveur Astro de développement |
| `npm run build:site` | Thème + build statique dans `site/dist` |
| `npm run dev:app` | Serveur Expo (QR code, Android, iOS, web) |
| `npm run typecheck` | Vérification TypeScript de `shared` et `app` |
| `npm -w @engagement/site run check` | Vérification Astro / TypeScript du site |
| `npm run test:rules` | Tests des règles Firestore sur l’émulateur |
| `npm run emulators` | Émulateurs Firestore + Auth + UI |
| `npm run seed` | Barèmes, groupes et rôles initiaux |
| `npm run migrate:responsable` | Ajout du rattachement leader → responsable sur les anciens documents |
| `npm run audit:points` | Contrôle d’intégrité du journal des points |
| `npm run deploy:rules` | Déploiement des règles et index Firestore |
| `npm run deploy:site` | Build + déploiement Firebase Hosting |

Toutes les commandes s’exécutent depuis la **racine** du dépôt. Sous PowerShell,
utilisez `npm.cmd` si `npm.ps1` est bloqué par la politique d’exécution. La CLI
Firebase est installée localement : `npx firebase-tools …`.

## Configuration

### Application — `app/.env`

Copier `app/.env.example` vers `app/.env` puis renseigner les valeurs de
l’application **Web** Firebase (Paramètres du projet → Vos applications) :

```dotenv
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
EXPO_PUBLIC_CONTACT_EMAIL=contact@exemple.fr
```

Ces valeurs sont publiques par nature. La sécurité repose sur les règles Firestore.
Les variables `EXPO_PUBLIC_*` sont intégrées au bundle : ne jamais y placer de secret.

### Site — `site/.env`

Copier `site/.env.example` vers `site/.env` (mêmes identifiants Firebase, plus
`PUBLIC_SITE_URL`, `PUBLIC_APK_URL`, `PUBLIC_GITHUB_URL`, `PUBLIC_CONTACT_EMAIL`).
Le site n’active l’espace connecté que si Firebase est configuré.

### Projet Firebase

`.firebaserc` contient un nom de projet d’exemple (`engagement-platform`).
Remplacez-le par votre identifiant réel :

```powershell
npx firebase-tools use VOTRE_PROJET
```

## Modèle de données

| Collection | Rôle |
| --- | --- |
| `users` | Profil, rôle (`membre`, `validateur`, `leader`, `responsable`, `admin`), groupe, responsable, cumul de points |
| `groups` | Équipes créées par un leader ou l’administrateur |
| `activityTypes` | Barème modifiable depuis l’administration |
| `submissions` | Déclarations (`en_attente`, `valide`, `rejete`) |
| `pointsLedger` | Journal immuable des points (source de vérité) |
| `events` | Agenda : réunions, programmes, mobilisations |

L’identifiant d’une déclaration est déterministe : `{uid}_{typeId}_{AAAA-MM-JJ}`.
Il empêche une double déclaration du même type le même jour, sans transaction
supplémentaire.

### Validation atomique

Un responsable, un leader ou un administrateur valide une déclaration en une seule transaction :

1. `submissions/{id}` passe à `valide` avec `pointsAttribues` et `validePar` ;
2. `pointsLedger/{id}` reçoit une entrée immuable ;
3. `users/{uid}.totalPoints` est incrémenté du montant exact.

Les règles vérifient les trois écritures ensemble via `getAfter()`. Une validation
partielle, un montant falsifié ou une double validation sont refusés.

## Points et niveaux

| Activité | Points |
| --- | ---: |
| Rapport d’activité | 1 |
| Participation à un programme | 3 |
| Réunion en ligne | 2 |
| Mobilisation d’autres membres | 2 |
| Sortie d’évangélisation | 5 |

| Niveau | Seuil |
| --- | ---: |
| Semeur | 0 |
| Serviteur | 50 |
| Ouvrier | 150 |
| Ambassadeur | 350 |

Le barème réel est stocké dans `activityTypes` : un administrateur peut le modifier
sans redéployer l’application (les points déjà attribués restent inchangés).

## Sécurité

- Un membre ne peut créer que **ses** déclarations, en attente et à 0 point.
- Il ne peut jamais modifier son rôle, son groupe ni son `totalPoints`.
- Un compte est toujours créé **sans groupe** : un admin ou un leader l’affecte ensuite.
- Seul un **administrateur** peut créer un leader ou un coordonnateur.
- Un leader crée son équipe, ajoute/retire ses membres et valide les déclarations
  de **son groupe** ; un validateur est limité au même groupe.
- Un **coordonnateur** valide uniquement les déclarations des leaders qui
  lui sont rattachés (`responsableUid`) ; il ne gère ni équipe ni barème.
  L’admin agit partout.
- Le journal `pointsLedger` est **immuable** : aucune mise à jour ni suppression.
- Toute règle non prévue est refusée par défaut.

## Déploiement

### Site vitrine

Le workflow `.github/workflows/deploy-site.yml` vérifie les types, compile le site
et publie sur Firebase Hosting à chaque push sur `main` touchant `site/`, `shared/`
ou la configuration Firebase.

Variables GitHub **Actions → Variables** : `PUBLIC_FIREBASE_AUTH_DOMAIN`,
`FIREBASE_PROJECT_ID`, `PUBLIC_FIREBASE_STORAGE_BUCKET`,
`PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `PUBLIC_FIREBASE_APP_ID`, `PUBLIC_APK_URL`,
`PUBLIC_CONTACT_EMAIL`, `PUBLIC_SITE_URL`.
Secret : `PUBLIC_FIREBASE_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`.

### Règles Firestore

Le workflow `.github/workflows/deploy-rules.yml` exécute les tests sur émulateur
puis déploie `firestore:rules` et `firestore:indexes` sur `main`.
Secret requis : `FIREBASE_SERVICE_ACCOUNT` (JSON du compte de service).

### APK Android

Le workflow `.github/workflows/build-apk.yml` se déclenche sur un tag `v*` ou
manuellement. Il génère le projet natif, signe l’APK et publie l’asset **`app.apk`**
dans une release GitHub marquée *latest*. Le lien permanent est donc :

```
https://github.com/OWNER/REPO/releases/latest/download/app.apk
```

Secrets requis : `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

Génération du keystore (à conserver précieusement, il est ignoré par Git) :

```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore engagement-release.keystore `
  -alias engagement -keyalg RSA -keysize 2048 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("engagement-release.keystore")) | Set-Clipboard
```

Collez le contenu du presse-papiers dans le secret `ANDROID_KEYSTORE_BASE64`.
Une clé perdue empêche toute mise à jour de l’application installée.

## Tests et audit

```powershell
npm run test:rules        # règles Firestore (émulateur)
npm run typecheck         # shared + app
npm -w @engagement/site run check
npm run audit:points      # intégrité cumul / journal (compte de service)
```

`npm run audit:points` vérifie que chaque `totalPoints` égale la somme du journal,
que chaque déclaration validée possède son entrée et qu’aucune déclaration en
attente n’a de points. Il renvoie un code de sortie non nul en cas d’anomalie.

## Documentation

- [Guide de mise en place](docs/mise-en-place.md) — Firebase, seed, signatures, CI.
- [Site vitrine](site/README.md) — contenu, SEO, actualités, contact.
