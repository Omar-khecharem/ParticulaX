# Protocole expérimental

## Statut

Le moteur séquentiel, les deux stratégies parallèles et les compteurs de rencontres
sont implémentés et validés par les suites de tests. L'endpoint
`POST /api/benchmark/run` exécute déjà une référence séquentielle puis les modes et
threads demandés, avec speedup, efficacité et validation réels. Le protocole de mesure
officiel répété et l'exposition des résultats dans l'interface restent à développer.
Aucun résultat de performance n'est encore présenté comme mesure officielle.

## Configuration

- `n = 2000`
- `100` pas
- graine `42`
- `DT = 0.01`
- `EPS2 = 0.01`
- `SEUIL = 0.5`
- `m = 1`
- `G = 1`

## Référence séquentielle

1. Créer une `Simulation(2000, 42)`.
2. Exécuter 100 fois `computeAccelerations(0, n)` puis `updatePositions(0, n)`.
3. Mesurer le temps avec `System.nanoTime()`.
4. Conserver la simulation finale comme référence.

Toute version parallèle est comparée avec `ecartMax`, qui doit valoir `0`.

## Version parallèle simple

Pour chaque pas :

1. créer `T` threads ;
2. attribuer un bloc `[t * n / T, (t + 1) * n / T)` à chaque thread ;
3. appeler `computeAccelerations(start, end)` ;
4. attendre tous les threads avec `join()` ;
5. appeler `updatePositions(0, n)` dans le thread principal.

Ce mode recrée les threads à chaque pas et sert de première comparaison.

## Threads persistants et barrières

Chaque worker exécute :

```text
pour chaque pas :
    computeAccelerations(start, end)
    barrier.await()
    updatePositions(start, end)
    barrier.await()
```

La barrière A protège la lecture des positions. La barrière B protège l'écriture avant
le pas suivant.

## Compteur de rencontres

Après le chronométrage des 100 pas, chaque worker compte les particules de son bloc avec
`countMeetings(start, end)`, puis ajoute son total une seule fois à un `Compteur`
partagé.

```powershell
cd backend
.\scripts\build.ps1 -Clean
& "$env:JAVA_HOME\bin\java.exe" -cp out particulax.counter.CounterDemonstration
```

Le programme lance 4 threads × 1 000 000 incréments :

- `UnsafeCounter` est exécuté 5 fois ; le total peut être inférieur à `4 000 000` ;
- `Compteur` est exécuté 1 fois ; le total doit être exactement `4 000 000`.

Une perte d'incréments n'est pas garantie à chaque essai : elle dépend de l'ordonnancement
des threads.

## Vérifications

| Vérification | Critère |
| --- | --- |
| `ecartMax` version parallèle / référence | `0` |
| Trois exécutions consécutives | positions identiques |
| Version sans barrière | `ecartMax != 0` à montrer |
| Compteur non sécurisé | total inférieur à 4 000 000 à montrer |
| Compteur avec verrou | exactement 4 000 000 |
| Fin de programme | aucun thread bloqué |

## Mesures

Version avec threads persistants et barrières, `N = 2000`, `100` pas.

| Threads | Temps (ms) | Accélération |
| --- | --- | --- |
| 1 | à mesurer | 1 |
| 2 | à mesurer | à calculer |
| 4 | à mesurer | à calculer |

Répéter chaque configuration trois fois et conserver le meilleur temps.

## Analyse

- Accélération : `temps(1 thread) / temps(T threads)`.
- Efficacité : `accélération / T`.
- Expliquer l'écart à la linéarité : coût des barrières, contention mémoire, cache,
  surcoût de création ou de réveil des threads, charge non parallélisable.
- Ne jamais remplir le tableau avec des valeurs estimées ou fictives.

## Prochaine étape

Les classes `SequentialSimulation`, `SimpleParallelSimulation`,
`PersistentParallelSimulation`, `Counter` et `Compteur` sont disponibles, ainsi que
`POST /api/benchmark/run` pour exécuter une matrice réelle de runs. Le protocole officiel
répétera ces mesures, conservera les temps et exposera l'analyse dans l'interface.
