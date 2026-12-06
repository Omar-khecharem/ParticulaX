# ParticulaX Frontend

Interface React de ParticulaX, construite avec Vite, TypeScript et Tailwind CSS.

## Stack

- React 18
- Vite
- TypeScript
- Tailwind CSS
- Framer Motion
- Recharts
- Lucide React
- Canvas HTML prévu pour la visualisation des particules

## Installation

```powershell
cd frontend
npm install
```

## Démarrage

```powershell
npm run dev
```

Ouvrir `http://localhost:5173`.

Le serveur Vite redirige les requêtes `/api` vers `http://localhost:8080` :

```ts
server: {
  port: 5173,
  proxy: {
    "/api": {
      target: "http://localhost:8080",
      changeOrigin: true
    }
  }
}
```

Le backend doit être lancé pour que le panneau « Backend Java » passe en ligne :

```powershell
cd backend
.\scripts\run.ps1
```

## Build

```powershell
npm run build
npm run preview
```

## Structure

| Dossier | Rôle |
| --- | --- |
| `src/app` | Racine de l'application |
| `src/components` | Composants réutilisables (`Panel`, `StatusBadge`, `ModuleCard`) |
| `src/features` | Fonctionnalités par domaine, ici l'état du backend |
| `src/pages` | Pages de l'application |
| `src/layouts` | En-tête, pied de page et fond global |
| `src/hooks` | Hooks, dont `useHealth` |
| `src/services` | Appels HTTP |
| `src/types` | Contrats TypeScript |
| `src/utils` | Utilitaires sans logique métier |
| `src/styles` | Tailwind et styles globaux |

## API

Le frontend consomme actuellement `GET /api/health` et affiche :

- l'état en ligne / hors ligne ;
- le nom du service ;
- la version du backend ;
- la version Java du serveur.

La base d'URL peut être changée avec `VITE_API_BASE_URL` :

```powershell
$env:VITE_API_BASE_URL = "http://localhost:8080/api"
npm run dev
```

## Règles d'architecture

- Aucune formule physique dans React.
- Aucune donnée scientifique simulée ou inventée.
- Les contrats viennent du backend Java.
- Les visualisations scientifiques seront ajoutées après les routes backend.

## Prochaines étapes

1. Ajouter le Canvas de visualisation des positions.
2. Ajouter les contrôles de lancement de simulation.
3. Afficher les résultats de validation.
4. Ajouter les courbes de temps et de speedup avec Recharts.
