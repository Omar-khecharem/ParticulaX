# ParticulaX

ParticulaX est une plateforme scientifique interactive de simulation de particules et
d'analyse de la programmation parallèle et concurrente.

Le projet compare une exécution séquentielle de référence à plusieurs exécutions
parallèles, met en évidence les conditions de concurrence, vérifie la reproductibilité
des résultats et mesure les performances.

## État actuel

Le socle exécutable et le moteur scientifique Java sont en place :

- backend Java SE 17+ compilable et lançable ;
- serveur HTTP natif du JDK avec les routes de santé, simulation, benchmark et
  validation ;
- jobs asynchrones exécutés hors des threads HTTP, avec progression, erreurs et arrêt
  propre ;
- moteur physique déterministe conforme au sujet ;
- exécution séquentielle de référence ;
- version parallèle simple avec création de threads à chaque pas et `join()` ;
- version à threads persistants avec `MonitorBarrier` et `LockBarrier` ;
- compteur de rencontres non sécurisé, compteur sûr avec `ReentrantLock` et
  démonstration de condition de concurrence ;
- `SimulationResult` avec positions finales, temps et nombre de rencontres ;
- benchmarks réels avec speedup, efficacité et validation contre la référence ;
- suites de tests Java SE sans dépendance externe pour le moteur, les barrières, les
  compteurs et l'API HTTP ;
- frontend React + Vite + TypeScript + Tailwind CSS qui démarre et vérifie l'état du
  backend ;
- documentation d'architecture, technique, API et expérimentale.

L'analyse dédiée du speedup, la visualisation frontend des résultats et la démonstration
d'une version sans barrière restent à développer. Aucune donnée scientifique simulée
n'est affichée dans le frontend à ce stade.

## Paramètres du sujet

| Paramètre | Valeur |
| --- | --- |
| Particules | 2 000 |
| Pas de simulation | 100 |
| Graine aléatoire | 42 |
| `DT` | 0.01 |
| `EPS2` | 0.01 |
| `SEUIL` | 0.5 |
| Masse | `m = 1` |
| Constante gravitationnelle | `G = 1` |

Chaque pas comporte deux phases strictement séparées :

1. `computeAccelerations(start, end)` lit toutes les positions et écrit `ax` / `ay`.
2. `updatePositions(start, end)` met à jour les vitesses puis les positions du bloc.

Une synchronisation est obligatoire entre ces deux phases, puis avant le pas suivant.
Les formules physiques fournies par le sujet sont conservées dans le moteur Java, jamais
dans React.

## Structure

```text
ParticulaX/
├── backend/
│   ├── src/main/java/particulax/
│   │   ├── simulation/       moteur physique, résultats et stratégies
│   │   ├── synchronization/  Barrier, MonitorBarrier, LockBarrier
│   │   ├── counter/          compteur sécurisé / non sécurisé
│   │   ├── service/          jobs asynchrones simulation / benchmark / validation
│   │   ├── benchmark/        emplacement réservé
│   │   ├── validation/       emplacement réservé
│   │   ├── analysis/         speedup et efficacité
│   │   ├── server/           serveur HTTP, routeur et handlers
│   │   ├── dto/              contrats JSON
│   │   ├── json/             parser et writer JSON
│   │   └── Main.java
│   ├── src/test/java/particulax/
│   │   ├── TestSupport.java
│   │   ├── simulation/
│   │   │   └── SimulationEngineTest.java
│   │   ├── synchronization/
│   │   │   └── SynchronizationTest.java
│   │   ├── counter/
│   │   │   └── CounterTest.java
│   │   └── server/
│   │       └── HttpApiTest.java
│   ├── lib/
│   ├── scripts/
│   ├── README.md
│   ├── out/                  généré par la compilation
│   └── out-test/             généré par les tests
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   └── styles/
│   ├── public/
│   ├── package.json
│   └── README.md
├── docs/
│   ├── architecture/
│   ├── technical/
│   └── experiments/
└── README.md
```

## Prérequis

- JDK 17 ou supérieur. Le projet a été vérifié avec JDK 21.
- Node.js 20 ou supérieur. Le projet a été vérifié avec Node.js 22.
- npm.
- PowerShell 5.1+ pour les scripts backend Windows.

Le chemin Windows peut encore pointer vers Java 8. Les scripts utilisent donc
`JAVA_HOME` et non le `java` global. Vérifiez-le :

```powershell
$env:JAVA_HOME
& "$env:JAVA_HOME\bin\java.exe" -version
& "$env:JAVA_HOME\bin\javac.exe" -version
```

Si nécessaire, pour la session courante :

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
```

## Démarrage rapide

### 1. Backend

```powershell
cd backend
.\scripts\build.ps1 -Clean
.\scripts\run.ps1
```

Le serveur écoute par défaut sur `http://localhost:8080`.

Vérification :

```powershell
Invoke-RestMethod http://localhost:8080/api/health
```

Réponse attendue :

```json
{
  "status": "ok",
  "service": "ParticulaX",
  "version": "0.1.0",
  "javaVersion": "21.0.3"
}
```

### 2. Frontend

Dans un second terminal :

```powershell
cd frontend
npm install
npm run dev
```

Ouvrir `http://localhost:5173`. Le proxy Vite redirige automatiquement `/api` vers
`http://localhost:8080`.

### 3. Vérification de production du frontend

```powershell
cd frontend
npm run build
npm run preview
```

## Commandes exactes

### Backend

```powershell
cd backend
.\scripts\build.ps1 -Clean
.\scripts\run.ps1
.\scripts\run.ps1 -Port 9090
.\scripts\test.ps1 -Clean
```

Compilation et exécution directes, sans script :

```powershell
cd backend
New-Item -ItemType Directory -Path out -Force | Out-Null
$sources = Get-ChildItem -Path src\main\java -Recurse -Filter *.java | ForEach-Object { $_.FullName }
& "$env:JAVA_HOME\bin\javac.exe" --release 17 -encoding UTF-8 -d out $sources
& "$env:JAVA_HOME\bin\java.exe" -cp out particulax.Main 8080
```

Démonstration de la condition de concurrence et du compteur sûr :

```powershell
cd backend
& "$env:JAVA_HOME\bin\java.exe" -cp out particulax.counter.CounterDemonstration
```

### Frontend

```powershell
cd frontend
npm install
npm run dev
npm run build
npm run preview
```

## API

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | État du service, version et version Java |
| `POST` | `/api/simulation/start` | Créer un job de simulation asynchrone |
| `GET` | `/api/simulation/{id}` | Statut, progression et configuration |
| `GET` | `/api/simulation/{id}/results` | Résultats finaux, particules et statistiques |
| `POST` | `/api/benchmark/run` | Créer un job de benchmark asynchrone |
| `GET` | `/api/benchmark/{id}` | Statut et progression du benchmark |
| `GET` | `/api/benchmark/{id}/results` | Runs réels, speedup et validation |
| `GET` | `/api/validation/{id}` | Rapport de validation d'une simulation ou d'un benchmark |

Les contrats JSON détaillés sont dans [la documentation API](docs/technical/api.md).

## Documentation

- [Architecture](docs/architecture/overview.md)
- [Moteur scientifique](docs/technical/engine.md)
- [API HTTP](docs/technical/api.md)
- [Backend](docs/technical/backend.md)
- [Frontend](docs/technical/frontend.md)
- [Protocole expérimental](docs/experiments/README.md)
- [README backend](backend/README.md)
- [README frontend](frontend/README.md)

## Contraintes d'architecture

- Java SE uniquement, sans Spring Boot ni framework backend.
- Physique, synchronisation, mesures et validation restent côté Java.
- React ne contient aucune formule physique.
- Aucune dépendance backend superflue : le serveur HTTP et la sérialisation JSON de
  base utilisent le JDK.
- Les résultats scientifiques seront produits par le moteur, jamais inventés par
  l'interface.

## Prochaines étapes

1. Connecter le frontend aux jobs de simulation, de benchmark et de validation.
2. Ajouter la visualisation Canvas et les courbes Recharts.
3. Renforcer l'analyse dédiée du speedup et de l'efficacité.
4. Démontrer le bug d'une version volontairement sans barrière.
5. Ajouter des tests de charge et de fermeture pendant des jobs actifs.
