# Site vitrine — Engagement

Site public de la plateforme d'engagement : présentation, activités, fonctionnement
des points, actualités publiées depuis Firestore, formulaire de contact et page de
téléchargement de l'APK.

## Stack

- **Astro 7** en sortie 100 % statique (`site/dist`)
- **Tailwind CSS v4** (configuration CSS-first, thème généré depuis `shared/src/theme.ts`)
- **Firebase JS SDK** chargé à la demande, uniquement pour les actualités et le contact
- **Fontsource** : Inter Variable (texte) et Poppins 600 (titres)
- Aucune fonction serveur : compatible **Firebase plan Spark**

## Démarrage

Depuis la racine du monorepo :

```powershell
npm install
npm run theme:sync
npm run dev:site        # http://localhost:4321
```

Autres commandes :

```powershell
npm -w @engagement/site run check    # vérification TypeScript / Astro
npm -w @engagement/site run build    # génère site/dist
npm -w @engagement/site run preview  # prévisualise le build
npm run build:site                   # thème + build
npm run deploy:site                  # build + firebase deploy --only hosting
```

## Configuration

Copier `site/.env.example` en `site/.env`, puis renseigner :

| Variable | Rôle |
| --- | --- |
| `PUBLIC_FIREBASE_API_KEY` | Clé Web Firebase (visible, normale) |
| `PUBLIC_FIREBASE_AUTH_DOMAIN` | `<projet>.firebaseapp.com` |
| `PUBLIC_FIREBASE_PROJECT_ID` | ID du projet Firebase |
| `PUBLIC_FIREBASE_STORAGE_BUCKET` | Bucket du projet (non utilisé par le site) |
| `PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Identifiant de l'expéditeur |
| `PUBLIC_FIREBASE_APP_ID` | ID de l'application Web Firebase |
| `PUBLIC_SITE_URL` | URL publique du site (canonique, sitemap, robots) |
| `PUBLIC_APK_URL` | Lien permanent GitHub Releases vers `app.apk` |
| `PUBLIC_GITHUB_URL` | URL du dépôt (pied de page) |
| `PUBLIC_CONTACT_EMAIL` | Adresse affichée sur la page Contact (optionnelle) |

Sans configuration Firebase, le site reste entièrement consultable : le fil
d'actualités affiche son état vide et le formulaire de contact explique qu'il n'est
pas encore activé. Aucune erreur n'est levée côté visiteur.

Le fichier `site/src/env.d.ts` déclare ces variables pour TypeScript.

## Contenu dynamique

### Actualités

Les cartes lisent la collection Firestore `news`, filtrée sur `publie == true` et
triée par `date` décroissante. Les règles n'autorisent la lecture publique que des
documents publiés.

```js
{
  titre: 'Rentrée du programme Alpha',
  resume: 'Une phrase d’accroche affichée sur la carte.',
  contenu: 'Texte complet, affiché via « Lire la suite ».',
  date: Timestamp,      // date de publication
  publie: true,
  auteurUid: '…'
}
```

Index composite nécessaire : `news(publie ASC, date DESC)` — déjà présent dans
`firebase/firestore.indexes.json`.

Le chargement est différé (IntersectionObserver) : le SDK Firebase n'est téléchargé
que lorsque la section approche du viewport.

### Formulaire de contact

Le formulaire écrit un document dans `messages` avec exactement les champs
`nom`, `email`, `texte`, `createdAt` (création seule, lecture réservée aux
administrateurs). Les règles imposent aussi les longueurs et le format de l'e-mail.

## SEO et performance

- URL canonique et balises Open Graph/Twitter par page
- Image de partage `public/og-image.png` (1200 × 630)
- `sitemap-index.xml` généré par `@astrojs/sitemap`
- `robots.txt` généré à partir de `PUBLIC_SITE_URL`
- Données structurées `Organization` (JSON-LD)
- CSS et polices auto-hébergés, préchargement des assets critiques
- Aucun JavaScript de framework : uniquement deux petits scripts vanilla
- En-têtes de sécurité et de cache définis dans `firebase.json`

## Déploiement

### Automatique (GitHub Actions)

`.github/workflows/deploy-site.yml` compile et déploie à chaque push sur `main`
touchant `site/`, `shared/` ou `firebase.json`.

Secrets et variables à créer dans le dépôt GitHub :

- secret `FIREBASE_SERVICE_ACCOUNT` : JSON du compte de service Firebase
- secret `PUBLIC_FIREBASE_API_KEY`
- variables `FIREBASE_PROJECT_ID`, `PUBLIC_FIREBASE_AUTH_DOMAIN`,
  `PUBLIC_FIREBASE_STORAGE_BUCKET`, `PUBLIC_FIREBASE_MESSAGING_SENDER_ID`,
  `PUBLIC_FIREBASE_APP_ID`, `PUBLIC_APK_URL`, `PUBLIC_CONTACT_EMAIL`,
  `PUBLIC_SITE_URL`

`PUBLIC_GITHUB_URL` est calculée automatiquement à partir du dépôt.

### Manuelle

```powershell
npm run build:site
npx firebase-tools deploy --only hosting --project <PROJET>
```

## Structure

```
site/
  astro.config.mjs
  src/
    components/      Header, Footer, Logo, Icon, NewsFeed, ContactForm…
    content/         vision.md
    data/            activities.ts (présentation éditoriale du barème)
    layouts/         BaseLayout.astro (SEO, header, footer)
    lib/             site.ts, firebase.ts, news.ts, contact.ts
    pages/           index, activites, fonctionnement, actualites,
                     telecharger, contact, 404
    styles/          global.css + theme.generated.css (généré)
  public/            favicon, icônes, og-image, robots.txt
```

Le thème (`theme.generated.css`) est généré par `scripts/sync-theme.mjs` à partir de
`shared/src/theme.ts`. Ne pas l'éditer à la main : lancer `npm run theme:sync`.



npm.cmd -w @engagement/site run preview -- --port 4321 --host 127.0.0.1