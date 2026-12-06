# Moteur scientifique Java

## Vue d'ensemble

Le moteur est organisé en trois niveaux :

1. `Simulation` contient l'état physique et les formules du sujet.
2. `SimulationEngine` factorise l'orchestration, la partition, les résultats et
   l'attente des threads.
3. `SequentialSimulation`, `SimpleParallelSimulation` et
   `PersistentParallelSimulation` implémentent les stratégies d'exécution.

`Worker` est le corps d'exécution persistant utilisé par la troisième stratégie.

```text
SimulationConfig
      |
      v
Simulation  <---- SimulationEngine
      |                 |
      |                 +-- SequentialSimulation
      |                 +-- SimpleParallelSimulation
      |                 +-- PersistentParallelSimulation
      |                              |
      |                              +-- Worker
      |                              +-- Barrier
      |                              |     +-- MonitorBarrier
      |                              |     +-- LockBarrier
      |                              +-- Compteur
      |                                    +-- UnsafeCounter (démonstration)
      v
SimulationResult -> Particle[]
```

## Configuration

`SimulationConfig` est un record immuable validé :

| Champ | Défaut | Contrainte |
| --- | --- | --- |
| `particleCount` | 2000 | `> 0` |
| `steps` | 100 | `> 0` |
| `seed` | 42 | toute valeur `long` |
| `dt` | 0.01 | fini et `> 0` |
| `softeningSquared` | 0.01 | fini et `> 0` |
| `neighborThreshold` | 0.5 | fini et `> 0` |

## État physique

`Simulation` stocke les particules en tableaux parallèles :

```text
x[], y[]       positions
vx[], vy[]     vitesses
ax[], ay[]     accélérations
```

Cette structure évite les allocations dans les boucles chaudes et permet une
répartition par blocs d'indices sans copie.

L'initialisation utilise `java.util.Random(seed)` :

```text
x[i] = random.nextDouble() * 100
y[i] = random.nextDouble() * 100
vx[i] = vy[i] = ax[i] = ay[i] = 0
```

## Formules du sujet

Pour chaque particule `i` du bloc `[start, end)` :

```text
axi = 0
ayi = 0
pour chaque j != i :
    dx = x[j] - x[i]
    dy = y[j] - y[i]
    d2 = dx * dx + dy * dy + softeningSquared
    f  = 1.0 / (d2 * sqrt(d2))
    axi += dx * f
    ayi += dy * f
ax[i] = axi
ay[i] = ayi
```

Puis :

```text
vx[i] += ax[i] * dt
vy[i] += ay[i] * dt
x[i]  += vx[i] * dt
y[i]  += vy[i] * dt
```

Une particule a un voisin proche si :

```text
dx * dx + dy * dy < neighborThreshold * neighborThreshold
```

Ces formules ne sont jamais dupliquées dans les stratégies ni dans React.

## Phases et synchronisation

Chaque pas comprend deux phases :

1. `computeAccelerations` lit toutes les positions et écrit les accélérations.
2. `updatePositions` lit les accélérations et écrit les positions.

Il faut donc deux rendez-vous par pas :

```text
worker :
    computeAccelerations(start, end)
    barrier.await()
    updatePositions(start, end)
    barrier.await()
```

Le premier `await()` garantit que toutes les lectures sont terminées avant les
écritures. Le second garantit que toutes les écritures sont terminées avant le pas
suivant.

## Progression

`SimulationEngine.setProgressListener(IntConsumer)` reçoit le nombre de pas terminés.
Les stratégies séquentielle et parallèle simple signalent chaque pas. La version
persistante utilise un compteur partagé d'unités de travail : chaque worker signale son
pas après la seconde barrière, et le nombre de pas terminés vaut `unités / threads`.
L'API HTTP utilise ce mécanisme pour exposer une progression réelle sans modifier les
algorithmes physiques.

## Stratégies

### Séquentielle

```text
pour chaque pas :
    computeAccelerations(0, n)
    updatePositions(0, n)
```

### Parallèle simple

```text
pour chaque pas :
    créer T threads
    chaque thread calcule les accélérations de son bloc
    join() sur tous les threads
    le thread principal déplace toutes les particules
```

Cette version correspond à l'étape 2 du sujet.

### Threads persistants

```text
créer T workers une seule fois
chaque worker :
    pour 100 pas :
        calculer
        barrière A
        déplacer
        barrière B
joindre les T workers
```

Cette version évite le coût de création des threads à chaque pas.

## Partition

```text
start = partition * particleCount / threads
end   = (partition + 1) * particleCount / threads
```

Le calcul utilise `long` pour éviter `partition * particleCount` en dépassement.
Les bornes sont validées et chaque indice est couvert exactement une fois.

## Résultat

`SimulationResult` est immuable et contient :

- la stratégie ;
- la configuration ;
- le nombre de threads ;
- le temps en nanosecondes et un accesseur en millisecondes ;
- le nombre de rencontres ;
- la liste immuable des particules finales.

`ecartMax` compare deux résultats sur les positions `x` et `y`. La cible de validation
est `0.0` avec la graine 42.

## Interruptions

- `joinAll` attend tous les workers avant de propager l'interruption.
- L'interruption du thread appelant interrompt les workers.
- Les barrières utilisent une génération pour distinguer les tours.
- Une barrière abandonnée réveille tous les participants et refuse les nouveaux
  appels.
- Un worker qui échoue signale l'erreur et abandonne la barrière.
- Aucun `Thread.sleep()` ni attente active n'est utilisé dans le moteur.

## Comptage des rencontres

`SimulationEngine.run()` sépare le chronométrage de la simulation du comptage :

```text
start = System.nanoTime()
executeSteps()
elapsed = System.nanoTime() - start
rencontres = countMeetings()
```

`countMeetings(start, end)` est l'unique algorithme de comptage. Il parcourt les
particules du bloc et appelle `Simulation.aUnVoisinProche(i)`.

- `SequentialSimulation` et `SimpleParallelSimulation` utilisent le comptage direct sur
  `[0, n)`.
- `PersistentParallelSimulation` remplace `countMeetings()` par une phase de comptage
  parallèle : un `Compteur` partagé, un worker par bloc, un total local par worker, puis
  un seul appel à `Compteur.ajouter(local)` par worker.

```text
Compteur partagé
  worker 0 : countMeetings(start0, end0) -> compteur.ajouter(local0)
  worker 1 : countMeetings(start1, end1) -> compteur.ajouter(local1)
  ...
valeur finale = compteur.valeur()
```

Le compteur sûr utilise un `ReentrantLock`. `UnsafeCounter` illustre la condition de
course : `valeur++` n'est pas atomique, donc des incréments peuvent être perdus.

## Tests

```powershell
cd backend
.\scripts\test.ps1 -Clean
```

La suite de tests exécute trois classes :

- `SimulationEngineTest` vérifie :
  - les paramètres et validations de configuration ;
  - l'initialisation déterministe ;
  - les formules physiques ;
  - la couverture des partitions ;
  - les deux barrières et leur abandon ;
  - la reproductibilité séquentielle ;
  - l'égalité exacte des positions entre référence et versions parallèles ;
  - l'égalité du nombre de rencontres ;
  - l'intégrité des particules retournées.
- `SynchronizationTest` vérifie les barrières pour 2, 3, 4 et 8 partis sur 50
  générations, l'abandon et la rupture sur interruption, sans deadlock.
- `CounterTest` vérifie l'exactitude de `Compteur` sous plusieurs threads et vérifie
  que `UnsafeCounter` ne dépasse jamais le total attendu.

Les temps affichés par la suite de tests servent de diagnostic, pas de benchmark
officiel. Le protocole de mesure reste défini dans `docs/experiments/README.md`.
