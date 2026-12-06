# Documentation technique — Frontend

## Environnement

- Node.js 20 ou supérieur, vérifié avec Node.js 22.
- npm.
- Vite.
- React.
- TypeScript.
- Tailwind CSS.
- Framer Motion.
- Recharts.
- Lucide React.
- Canvas HTML pour la visualisation future.

## Structure

```text
frontend/
  src/
    app/
      App.tsx
    components/
      ModuleCard.tsx
      Panel.tsx
      StatusBadge.tsx
    features/
      health/
        HealthPanel.tsx
    pages/
      DashboardPage.tsx
    layouts/
      AppLayout.tsx
    hooks/
      useHealth.ts
    services/
      api.ts
    types/
      api.ts
    utils/
      cn.ts
    styles/
      index.css
    main.tsx
    vite-env.d.ts
  public/
    favicon.svg
  index.html
  package.json
  vite.config.ts
  tsconfig.json
  tailwind.config.js
  postcss.config.js
```

## Démarrage

```powershell
cd frontend
npm install
npm run dev
```

Le serveur Vite écoute sur `http://localhost:5173`.

## Build

```powershell
npm run build
npm run preview
```

`npm run build` exécute `tsc --noEmit` avant `vite build`.

## Appels API

`src/services/api.ts` centralise les appels. Le préfixe par défaut est `/api`.

```ts
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";
```

En développement, Vite redirige `/api` vers `http://localhost:8080`. Pour cibler une
autre URL :

```powershell
$env:VITE_API_BASE_URL = "http://localhost:8080/api"
npm run dev
```

## État du backend

`useHealth` interroge `GET /api/health` et expose trois états :

- `loading` : requête en cours ;
- `online` : réponse valide ;
- `offline` : backend indisponible ou erreur réseau.

Le panneau affiche le service, la version, la version Java et permet une actualisation
manuelle.

## Design system

- Fond sombre `slate-950` avec dégradés radiaux cyan / violet.
- Panneaux vitrés avec bordure translucide.
- Accent principal cyan, accents secondaires violet et émeraude.
- Police système sans-serif pour le texte, monospace pour les noms de modules.
- Animations d'entrée et de survol avec Framer Motion.
- Grille décorative en fond, sans données simulées.

## Règles

- Aucune formule physique dans React.
- Aucune donnée de performance inventée.
- Les futurs graphiques doivent consommer des résultats backend.
- Le Canvas affichera uniquement les positions fournies par l'API.
- Les types frontend doivent refléter les DTO Java.

## Prochaines étapes

1. Ajouter un Canvas de visualisation des particules.
2. Ajouter les contrôles de simulation et de benchmark.
3. Afficher les écarts de validation.
4. Ajouter les courbes Recharts de temps et de speedup.
