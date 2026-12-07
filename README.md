# Qiadati — Portail des Chefs SHM

Application de gestion des rapports et des documents destinée aux chefs de l'écosystème SHM. Elle fonctionne dans le navigateur, sur Netlify, et en application Android packagée avec Capacitor.

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Architecture](#architecture)
3. [Structure du dépôt](#structure-du-dépôt)
4. [Fonctionnement hors ligne](#fonctionnement-hors-ligne)
5. [Sécurité](#sécurité)
6. [Configuration](#configuration)
7. [Installation et commandes](#installation-et-commandes)
8. [Base de données](#base-de-données)
9. [Déploiement](#déploiement)
10. [Tests et vérifications](#tests-et-vérifications)

---

## Fonctionnalités

- **Tableau de bord** : compteur et activité récente des rapports, chargés en un seul appel API.
- **Rapports** : consultation, modification et suppression des rapports de cellule, avec génération de PDF.
- **Documents** : création et consultation de documents (`/nouveau-document`, `/mes-documents`).
- **Compte** : consultation et modification du profil du chef connecté.
- **Inscription** : création de compte chef avec vérification par code et e-mail.
- **Stockage hors ligne** : cache de la liste des rapports, consultable sans connexion (`/sync-cache`).
- **Widget de contact** et pages « À propos » et « Contact ».

---

## Architecture

### Vue d'ensemble

```text
┌──────────────────────────┐        ┌──────────────────────────────┐
│ Navigateur / WebView     │        │ Serveur Express (API)        │
│ React 18 + Vite          │ HTTPS  │ server/index.ts              │
│ IndexedDB (cache)        │──────▶ │ Netlify Functions            │
│ Capacitor (Android)      │ /api/* │ ou Node (npm start)          │
└────────────┬─────────────┘        └──────────────┬───────────────┘
             │ clé anonyme                         │ clé service role
             ▼                                     ▼
┌──────────────────────────────────────────────────────────────────┐
│ Supabase : PostgreSQL, stockage des PDF                          │
│ Fonction Edge query-database (supabase/functions)                │
└──────────────────────────────────────────────────────────────────┘
        Services externes : SMTP (e-mails)
```

### Frontend

- **React 18** et **TypeScript**, bâtis avec **Vite** (`vite.config.ts`, sortie dans `dist/spa`).
- **React Router** pour le routage ; les pages privées sont encapsulées dans `RequireAuth`.
- **TanStack Query** pour les appels de données, **Tailwind CSS** pour le style, **lucide-react** pour les icônes.
- Le point d'entrée est `client/main.tsx`, et l'arborescence des routes est dans `client/App.tsx`.
- Les appels HTTP passent par `client/lib/api.ts`, avec l'URL de base issue de `client/lib/apiConfig.ts`.

### Backend

- **Express 5** : l'application est construite par `createServer()` dans `server/index.ts`, réutilisée par trois points d'entrée :
  - en développement, branchée comme middleware de Vite (`vite.config.ts`, plugin `express-plugin`) ;
  - en production Node, compilée par `vite.config.server.ts` vers `dist/server/node-build.mjs` ;
  - sur Netlify, une fonction par domaine dans `netlify/functions/` (adaptateur `serverless-http` dans `server/lib/netlifyFunction.ts`).
- Les routes sont montées sous `/api`. Les middlewares de sécurité sont appliqués avant elles (voir [Sécurité](#sécurité)).
- Les PDF sont générés côté serveur avec **PDFKit**.
- Les e-mails sont envoyés avec **Nodemailer**.

### Routes API

| Préfixe | Rôle | Protection principale |
|---|---|---|
| `/api/auth` | Inscription, connexion, codes de vérification e-mail | Limiteurs de débit |
| `/api/data` | Rapports, tableau de bord, compte | `requireAuth` |
| `/api/documents` | Documents créés par le chef | `requireAuth` |
| `/api/offline` | Vérification de la clé d'accès terrain | Limiteur de débit |

### Base de données et stockage

- **Supabase** (PostgreSQL) héberge les tables : chefs (`user_chefs`), rapports, documents, appareils de confiance (`trusted_devices`) et phrase d'accès d'équipe (`team_access_passphrase`, `team_access_tokens`).
- Le serveur accède à Supabase avec la **clé service role**, uniquement côté serveur (`server/lib/supabase.ts`), avec un délai d'attente de 5 secondes par requête.
- Le navigateur utilise uniquement la **clé anonyme** (`client/lib/supabase.ts`).
- La fonction Edge `supabase/functions/query-database` est conservée ; elle dispose de son propre `README.md`.

### Application Android

- Le projet Android est généré et maintenu avec **Capacitor 7** (`capacitor.config.ts`, dossier `android/`).
- L'APK embarque le build client. Il appelle l'API de production via `VITE_API_BASE_URL`.
- Le workflow `.github/workflows/build.yml` compile le web (typecheck + build) puis l'APK, en version debug ou signée selon la présence d'un keystore.

---

## Structure du dépôt

```text
.
├── client/                  Application React
│   ├── App.tsx              Routes de l'application
│   ├── pages/               Pages (tableau de bord, rapports, documents, compte…)
│   ├── components/          Composants (Header, Sidebar, widget de contact…)
│   ├── components/ui/       Toaster, tooltip (composants partagés)
│   ├── contexts/            Contextes React
│   ├── hooks/               Hooks personnalisés
│   └── lib/                 API, authentification, PDF
│       └── offline/         Cache IndexedDB des rapports, accès terrain
├── server/                  API Express
│   ├── index.ts             Création de l'application et montage des routes
│   ├── node-build.ts        Démarrage en production Node
│   ├── routes/              Une route par domaine fonctionnel
│   ├── middleware/          Authentification, sécurité
│   └── lib/                 Supabase, limiteur de débit, appareils
├── netlify/functions/       Une fonction Netlify par domaine de l'API
├── supabase/functions/      Fonction Edge query-database
├── docs/                    Documentation et scripts SQL de migration
├── android/                 Projet Android Capacitor
├── public/                  Fichiers statiques (service worker, manifeste)
└── .github/workflows/       Pipeline de build (web et APK)
```

---

## Fonctionnement hors ligne

Le cache des rapports est stocké dans **IndexedDB** (`client/lib/offline/db.ts`). Le fournisseur `OfflineSyncProvider` rafraîchit ce cache dès que le réseau revient, via `client/lib/offline/orchestrator.ts`.

Trois mécanismes permettent d'accéder au cache hors ligne, du plus identifié au plus partagé :

| Mécanisme | Identité | Durée | Périmètre |
|---|---|---|---|
| Session JWT | Chef identifié | 12 h, ou 21 j avec « rester connecté » | Toutes les routes de l'application |
| Jeton d'appareil personnel | Chef identifié | 10 jours | Lecture du cache hors ligne |
| Accès terrain (clé d'équipe) | Aucune identité individuelle | 30 jours | Lecture du cache hors ligne |

---

## Sécurité

### Authentification et sessions

- Les mots de passe des chefs sont hachés avec **bcrypt** (coût 12). Les anciens hachages sont mis à niveau automatiquement à la connexion suivante.
- Le code de vérification demandé à l'inscription n'est stocké que sous forme de hachage bcrypt dans `SIGNUP_CODE_HASH`. La connexion exige aussi la clé d'accès terrain (`FIELD_ACCESS_KEY`), vérifiée de la même façon que pour l'accès hors ligne.
- Les sessions sont des **JWT signés** avec `JWT_SECRET`, portant une audience dédiée (`shm-chefs`).
- Le middleware `requireAuth` (`server/middleware/requireAuth.ts`) contrôle la signature, l'expiration, la présence de `user_id` et l'audience.
- Côté navigateur, la session est conservée dans `localStorage` via `client/lib/sessionStore.ts` ; les jetons d'appareil sont conservés dans IndexedDB.

### Accès hors ligne

- Les jetons d'appareil ne sont stockés que sous forme de **hachage SHA-256**, comparés en temps constant (`crypto.timingSafeEqual`). Ils peuvent être révoqués depuis le compte du chef.
- Les enveloppes d'appareil sont signées en HMAC-SHA256 avec `DEVICE_TOKEN_SECRET`, pour que le client puisse vérifier l'expiration sans réseau.
- L'accès terrain repose sur un JWT **HS256** avec audience (`qada-field-access`) et émetteur (`qada-api`) fixés. Il expire au bout de 30 jours. Un changement de `FIELD_ACCESS_KEY` invalide tous les jetons émis.
- La phrase d'accès d'équipe n'est jamais stockée en clair : seul son hachage `scrypt` avec sel est conservé. Une rotation invalide les jetons émis avec l'ancienne version.

### Limitation de débit

Le module `server/lib/rateLimit.ts` applique des compteurs par adresse IP (lue depuis `x-nf-client-connection-ip` ou `x-forwarded-for`) :

| Limiteur | Portée | Seuil |
|---|---|---|
| Général `/api` | IP | 600 requêtes par minute |
| Connexion | IP et identifiant saisi | 10 tentatives par 15 minutes |
| Connexion | IP, tous identifiants confondus | 60 tentatives par 15 minutes |
| Inscription, codes e-mail, accès terrain | IP et route | 40 requêtes par 15 minutes |

Les compteurs sont en mémoire, par instance du serveur.

### Réseau et en-têtes

- **CORS** : seules les origines de l'application packagée (`capacitor://localhost`, `localhost`) et celles listées dans `CORS_ORIGIN` sont acceptées.
- **En-têtes de l'API** : `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Powered-By` désactivé.
- **En-têtes du site** (`netlify.toml`) : politique de sécurité de contenu (CSP) restreinte à `self` et aux domaines Supabase et Google Fonts, `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security` sur deux ans, `Permissions-Policy` désactivant géolocalisation et micro.
- **Taille des requêtes** : limitée à 20 Mo, pour les PDF générés.

### Données et secrets

- Les secrets (clés, mots de passe SMTP, clé service role) sont fournis par variables d'environnement, jamais versionnés dans le dépôt.
- La clé service role de Supabase n'est utilisée que dans le serveur ; le navigateur ne connaît que la clé anonyme.
- Les routes de lecture de données privées renvoient des données minimales : le hachage du mot de passe n'est jamais exposé (`GET /api/data/account`).

---

## Configuration

Les variables sont lues à l'exécution côté serveur, et au moment du build côté client (préfixe `VITE_`).

### Serveur (`process.env`)

| Variable | Rôle |
|---|---|
| `SUPABASE_URL` | URL du projet Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service role, serveur uniquement |
| `JWT_SECRET` | Signature des sessions chefs |
| `DEVICE_TOKEN_SECRET` | Signature des enveloppes d'appareil et des jetons d'équipe |
| `FIELD_ACCESS_KEY` | Clé d'accès terrain (équipe), aussi exigée à la connexion des chefs |
| `SIGNUP_CODE_HASH` | Hachage bcrypt du code de vérification demandé à l'inscription |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Envoi d'e-mails |
| `CORS_ORIGIN` | Origines supplémentaires autorisées, séparées par des virgules |
| `PORT` | Port d'écoute en production (3000 par défaut) |

### Client (build, `import.meta.env`)

| Variable | Rôle |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clé anonyme Supabase |
| `VITE_API_BASE_URL` | URL de l'API (vide sur le web, requise pour l'APK) |

Créer un fichier `.env` à la racine pour le développement local. Les variables de production sont définies dans Netlify et dans les secrets GitHub Actions.

---

## Installation et commandes

Le projet utilise **pnpm** (version fixée dans `package.json`).

```bash
corepack enable
pnpm install
```

| Commande | Effet |
|---|---|
| `pnpm dev` | Serveur de développement Vite (port 8080), API Express incluse |
| `pnpm typecheck` | Vérification TypeScript |
| `pnpm test` | Tests unitaires (Vitest) |
| `pnpm build` | Build client (`dist/spa`) et serveur (`dist/server`) |
| `pnpm start` | Lancement du serveur de production |
| `pnpm format.fix` | Formatage avec Prettier |
| `pnpm android:sync` | Build client puis synchronisation Capacitor |
| `pnpm android:open` | Ouverture du projet dans Android Studio |

---

## Base de données

Les scripts SQL de référence sont dans `docs/` :

| Fichier | Contenu |
|---|---|
| `SUPABASE_SETUP.md` | Mise en place du projet Supabase |
| `SIGNUP_FIELDS.md` | Champs d'inscription |

---

## Déploiement

### Web (Netlify)

- `netlify.toml` lance `npm run build:client` et publie `dist/spa`.
- Chaque préfixe `/api` est redirigé vers sa propre fonction (table `[[redirects]]` de `netlify.toml`) : une fonction en panne n'empêche pas les autres de répondre.
- Les en-têtes de sécurité du site sont définis dans `netlify.toml`.
- Les variables `VITE_*` et les secrets serveur sont à renseigner dans l'interface Netlify.

### Application Android (APK)

- Le workflow GitHub Actions `Build` s'exécute sur `master` et sur les pull requests.
- Le job web vérifie les types et construit le client et le serveur.
- Le job Android construit le client avec `VITE_API_BASE_URL`, synchronise Capacitor, génère le wrapper Gradle, puis produit l'APK. Il est signé si les secrets `ANDROID_KEYSTORE_*` sont présents, sinon l'APK est en version debug.
- Les secrets nécessaires sont décrits dans l'en-tête de `.github/workflows/build.yml` et dans `docs/ANDROID_BUILD.md`.

---

## Tests et vérifications

Avant chaque mise en production :

- `pnpm typecheck` et `pnpm test` passent ;
- `pnpm build` produit le client et le serveur ;
- connexion, déconnexion et accès aux pages protégées ;
- vérification du comportement sur ordinateur, tablette, mobile et dans l'APK.

---

## Documentation complémentaire

- `docs/AUTHENTICATION_SYSTEM.md` : fonctionnement de l'authentification.
- `docs/ANDROID_BUILD.md` : génération de l'APK et secrets GitHub.
- `docs/SUPABASE_SETUP.md` : mise en place de Supabase.
- `AGENTS.md` : consignes pour les agents de développement.

---

## Licence

Projet privé — **SHM**. Tous droits réservés.
