# Architecture ParticulaX

## Objectif

ParticulaX compare une simulation de particules séquentielle de référence à des
exécutions parallèles, puis expose les résultats, les mesures de temps et les
vérifications de reproductibilité dans une interface web.

Le projet doit rendre observables :

- les deux phases d'un pas de simulation ;
- le rôle des barrières entre lecture et écriture ;
- les conditions de concurrence ;
- le compteur de rencontres non sécurisé puis sécurisé ;
- le speedup et l'efficacité des exécutions parallèles.

## État actuel

Le socle, le moteur scientifique et l'API HTTP sont exécutables :

- backend Java SE compilable ;
- serveur HTTP natif avec routes de santé, simulation, benchmark et validation ;
- jobs asynchrones exécutés hors du pool HTTP, avec progression et arrêt propre ;
- moteur physique de référence fourni par le sujet ;
- stratégie séquentielle, parallèle simple et threads persistants ;
- `MonitorBarrier` et `LockBarrier` avec abandon sur interruption ;
- compteur de rencontres sûr et démonstration non sûre de la condition de concurrence ;
- résultats immuables avec positions, temps et rencontres ;
- benchmarks réels avec speedup, efficacité et validation ;
- suites de tests sans dépendance externe, y compris l'API HTTP ;
- frontend React/Vite qui démarre et consomme la route de santé ;
- documentation et scripts de lancement.

L'analyse dédiée du speedup, la visualisation frontend des résultats et la démonstration
d'une version sans barrière restent à développer.

## Vue d'ensemble

```mermaid
flowchart LR
    UI[Frontend React] -->|HTTP JSON| API[ApiServer / Router]
    API --> DTO[DTO JSON]

    subgraph Java["Backend Java SE"]
        API
        DTO
        JOBS[service / JobExecutor]
        SIM[simulation]
        SYNC[synchronization]
        COUNTER[counter]
        VALID[validation]
        ANALYSIS[analysis]
    end

    API --> JOBS
    JOBS --> SIM
    SIM --> SYNC
    SIM --> COUNTER
    JOBS --> VALID
    VALID --> SIM
    JOBS -.-> ANALYSIS
```

Les requêtes HTTP sont découplées du calcul : `service` crée un job, `JobExecutor`
l'exécute et le client consulte le statut puis les résultats.

## Moteur d'exécution

```text
SimulationConfig
      |
      v
Simulation
      |
      +-- SequentialSimulation
      +-- SimpleParallelSimulation
      +-- PersistentParallelSimulation
                |
                +-- Worker
                +-- Barrier
                      +-- MonitorBarrier
                      +-- LockBarrier
      |
      v
SimulationResult
```

## Séparation des responsabilités

| Couche | Responsabilité | Interdit |
| --- | --- | --- |
| `simulation` | Physique, état des particules, versions séquentielles et parallèles | Accès HTTP |
| `synchronization` | Barrières et mécanismes de rendez-vous | Calcul physique |
| `counter` | Compteur de rencontres sûr et démonstration non sûre | Formatage JSON |
| `benchmark` | Orchestration des runs, chronométrage | Rendu UI |
| `validation` | Écart avec la référence, répétabilité | Mesure de performance |
| `analysis` | Speedup, efficacité, lecture des résultats | Physique |
| `server` | Routage HTTP, CORS, codes de statut | Calcul scientifique |
| `dto` | Contrats de transfert | Accès aux tableaux internes |
| `frontend` | Présentation, interactions, visualisation | Formules physiques |

## Flux scientifique

```text
SimulationConfig.defaults() = (2000 particules, 100 pas, seed 42)
  |
  +-- pour chaque pas de 0 a 99 :
        |
        +-- computeAccelerations(start, end)
        |
        +-- BARRIERE A
        |
        +-- updatePositions(start, end)
        |
        +-- BARRIERE B
  |
  +-- resultat : positions finales, temps, rencontres
```

La barrière A garantit que toutes les positions ont été lues avant d'écrire. La
barrière B garantit que toutes les écritures sont terminées avant le pas suivant.
Sans ces rendez-vous, les workers peuvent lire des positions partiellement mises à
jour, ce qui produit des résultats faux et variables.

Après le chronométrage, les rencontres sont comptées. La version persistante répartit
ce comptage entre les workers : chaque worker produit un total local, puis l'ajoute une
seule fois à un `Compteur` protégé par `ReentrantLock`. `UnsafeCounter` illustre la
condition de course quand le compteur n'est pas protégé.

## Frontières techniques

- Backend : Java SE, `Thread`, `Runnable`, `synchronized`, `wait`, `notifyAll`,
  `ReentrantLock`, `Condition`, `HttpServer`.
- Aucun Spring Boot, aucun framework backend.
- Frontend : React, Vite, TypeScript, Tailwind, Framer Motion, Recharts, Lucide,
  Canvas HTML.
- Le frontend ne recalcule jamais la physique.
- Les données affichées doivent venir du backend ou des constantes documentées du
  sujet.

## Configuration de référence

- `n = 2000`
- `pas = 100`
- `seed = 42`
- `DT = 0.01`
- `EPS2 = 0.01`
- `SEUIL = 0.5`
- `m = 1`
- `G = 1`

## Déploiement local

```text
http://localhost:5173  ->  Vite dev server
        |
        | proxy /api
        v
http://localhost:8080  ->  HttpServer Java
```

Le proxy évite les problèmes CORS en développement. Le serveur ajoute néanmoins des
en-têtes CORS explicites pour les tests directs.
