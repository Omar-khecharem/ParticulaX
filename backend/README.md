# ParticulaX Backend

Backend Java SE du projet ParticulaX. Aucun framework backend n'est utilisé.

## Prérequis

- JDK 17 ou supérieur, vérifié avec JDK 21.
- `JAVA_HOME` doit pointer vers le JDK utilisé.

```powershell
& "$env:JAVA_HOME\bin\java.exe" -version
& "$env:JAVA_HOME\bin\javac.exe" -version
```

## Compilation

```powershell
cd backend
.\scripts\build.ps1 -Clean
```

Le script compile toutes les sources de `src/main/java` avec `--release 17` et écrit
les classes dans `out/`.

Compilation directe :

```powershell
New-Item -ItemType Directory -Path out -Force | Out-Null
$sources = Get-ChildItem -Path src\main\java -Recurse -Filter *.java | ForEach-Object { $_.FullName }
& "$env:JAVA_HOME\bin\javac.exe" --release 17 -encoding UTF-8 -d out $sources
```

## Tests

```powershell
.\scripts\test.ps1 -Clean
```

Le script compile `src/main/java` et `src/test/java` dans `out-test/`, puis exécute
quatre suites Java SE sans dépendance externe :

- `particulax.simulation.SimulationEngineTest` ;
- `particulax.synchronization.SynchronizationTest` ;
- `particulax.counter.CounterTest` ;
- `particulax.server.HttpApiTest`.

Elles vérifient notamment :

- les paramètres par défaut du sujet ;
- l'initialisation déterministe avec la graine 42 ;
- les formules physiques fournies ;
- la couverture exacte des partitions pour 1 à 8 threads ;
- les barrières `MonitorBarrier` et `LockBarrier` ;
- la réutilisation des barrières sur 50 générations pour 2, 3, 4 et 8 partis ;
- l'absence de deadlock, l'abandon propre et la propagation d'une interruption ;
- la reproductibilité séquentielle ;
- `ecartMax = 0` entre la référence et toutes les versions parallèles ;
- l'égalité du nombre de rencontres ;
- le traitement de toutes les particules ;
- l'exactitude du `Compteur` sécurisé sous 4 à 8 threads ;
- la possibilité de pertes d'incréments avec `UnsafeCounter` ;
- les routes HTTP, le CORS, les erreurs JSON et les jobs asynchrones ;
- l'isolation de deux simulations concurrentes ;
- les résultats réels de simulation, de benchmark et de validation.

## Exécution du serveur

```powershell
.\scripts\run.ps1
.\scripts\run.ps1 -Port 9090
```

Exécution directe :

```powershell
& "$env:JAVA_HOME\bin\java.exe" -cp out particulax.Main 8080
```

Le port peut aussi être fourni par la variable `PARTICULAX_PORT`.

## API actuelle

| Méthode | Route | Rôle |
| --- | --- | --- |
| `GET` | `/api/health` | État du service et version |
| `POST` | `/api/simulation/start` | Créer un job de simulation asynchrone |
| `GET` | `/api/simulation/{id}` | Statut, progression et configuration |
| `GET` | `/api/simulation/{id}/results` | Résultats finaux et particules |
| `POST` | `/api/benchmark/run` | Créer un job de benchmark asynchrone |
| `GET` | `/api/benchmark/{id}` | Statut et progression du benchmark |
| `GET` | `/api/benchmark/{id}/results` | Runs réels et validation |
| `GET` | `/api/validation/{id}` | Rapport de validation d'une simulation ou d'un benchmark |

Le serveur utilise `com.sun.net.httpserver.HttpServer`. Les réponses JSON sont
sérialisées sans Gson ; `backend/lib` reste vide de dépendance externe. Les calculs
s'exécutent dans un pool de jobs séparé du pool HTTP.

Les contrats complets, les statuts, les erreurs et les exemples sont documentés dans
[`docs/technical/api.md`](../docs/technical/api.md).

## Packages

| Package | Responsabilité | État |
| --- | --- | --- |
| `particulax.simulation` | Moteur physique, résultats, stratégies, modes, worker et progression | Implémenté |
| `particulax.synchronization` | `Barrier`, `MonitorBarrier`, `LockBarrier` | Implémenté |
| `particulax.counter` | `Counter`, `UnsafeCounter`, `Compteur` et démonstration de course | Implémenté |
| `particulax.service` | Jobs asynchrones, simulations, benchmarks et validation | Implémenté |
| `particulax.server` | `HttpServer`, routeur, handlers, CORS et arrêt propre | Implémenté |
| `particulax.dto` | Contrats JSON des requêtes et réponses | Implémenté |
| `particulax.json` | Parser et writer JSON sans dépendance externe | Implémenté |
| `particulax.benchmark` | Emplacement réservé aux benchmarks spécialisés | Réservé |
| `particulax.validation` | Emplacement réservé aux validations spécialisées | Réservé |
| `particulax.analysis` | Analyse du speedup et de l'efficacité | À implémenter |

## Moteur scientifique

### Configuration

`SimulationConfig` contient `particleCount`, `steps`, `seed`, `dt`,
`softeningSquared` et `neighborThreshold`. Les valeurs du sujet sont fournies par
`SimulationConfig.defaults()` :

- `particleCount = 2000`
- `steps = 100`
- `seed = 42`
- `dt = 0.01`
- `softeningSquared = 0.01`
- `neighborThreshold = 0.5`

La masse vaut `m = 1` et la constante gravitationnelle `G = 1`, comme dans le sujet.

### Formules conservées

`Simulation.java` est le seul endroit où la physique est calculée :

- initialisation `x = random.nextDouble() * 100`, `y = random.nextDouble() * 100` ;
- attraction `f = 1 / (d2 * sqrt(d2))` avec
  `d2 = dx * dx + dy * dy + softeningSquared` ;
- accumulation `ax += dx * f`, `ay += dy * f` ;
- mise à jour `v += a * dt`, puis `position += v * dt` ;
- voisin proche si `dx * dx + dy * dy < neighborThreshold²` ;
- `ecartMax` sur les positions finales.

### Stratégies

| Classe | Principe |
| --- | --- |
| `SequentialSimulation` | Référence : une seule exécution des deux phases par pas |
| `SimpleParallelSimulation` | Crée T threads à chaque pas, calcule les accélérations, `join()`, puis déplace les particules dans le thread principal |
| `PersistentParallelSimulation` | Crée T workers une fois, chaque worker fait calcul, barrière, déplacement, barrière pour les 100 pas |
| `Worker` | Exécute les deux phases d'un bloc avec deux `await()` par pas |

`PersistentParallelSimulation` accepte `BarrierType.MONITOR` ou `BarrierType.LOCK`.

### Utilisation

```java
import particulax.simulation.PersistentParallelSimulation;
import particulax.simulation.SequentialSimulation;
import particulax.simulation.SimpleParallelSimulation;
import particulax.simulation.SimulationConfig;
import particulax.simulation.SimulationResult;
import particulax.synchronization.BarrierType;

SimulationConfig config = SimulationConfig.defaults();

SimulationResult reference = new SequentialSimulation(config).run();
SimulationResult simple = new SimpleParallelSimulation(config, 4).run();
SimulationResult persistent = new PersistentParallelSimulation(
        config,
        4,
        BarrierType.LOCK
).run();

double ecartSimple = simple.ecartMax(reference);
double ecartPersistent = persistent.ecartMax(reference);
```

`SimulationResult` contient la stratégie, la configuration, le nombre de threads, le
temps en nanosecondes et en millisecondes, le nombre de rencontres et la liste
immuable des particules finales.

### Répartition

Les indices sont répartis avec :

```text
start = partition * n / T
end   = (partition + 1) * n / T
```

La multiplication est faite en `long` pour éviter tout dépassement. Chaque particule
appartient à exactement un bloc. Une simulation exige `1 <= T <= n`.

### Interruptions et deadlocks

- `joinAll` attend tous les workers, restaure le drapeau d'interruption et propage
  l'`InterruptedException`.
- Lors d'une interruption du thread appelant, les workers sont interrompus.
- `MonitorBarrier` et `LockBarrier` utilisent une génération pour éviter les réveils
  prématurés.
- Une interruption ou une erreur de worker provoque l'abandon de la barrière et
  réveille tous les participants.
- Aucun `Thread.sleep()` n'est utilisé dans le moteur.

### Compteurs de rencontres

Le package `particulax.counter` contient :

| Classe | Rôle |
| --- | --- |
| `Counter` | Contrat `incrementer`, `ajouter`, `valeur`, `reinitialiser` |
| `UnsafeCounter` | `int` nu, volontairement non synchronisé |
| `Compteur` | Implémentation sûre avec `ReentrantLock` |
| `CounterDemonstration` | 4 threads × 1 000 000 incréments, 5 essais non sûrs puis 1 sûr |

`PersistentParallelSimulation` réutilise `countMeetings(start, end)` : chaque worker de
comptage calcule le total de son bloc localement, puis appelle `Compteur.ajouter` une
seule fois. Le comptage est effectué après le chronométrage de la simulation afin de ne
pas fausser les mesures.

```powershell
& "$env:JAVA_HOME\bin\java.exe" -cp out particulax.counter.CounterDemonstration
```

Le compteur non sûr peut afficher un total inférieur à `4 000 000` : la course est
possible, pas systématique. Le compteur sûr doit toujours être exact.

## Prochaines étapes

1. Connecter le frontend aux routes de simulation et de benchmark.
2. Ajouter l'analyse dédiée du speedup et de l'efficacité.
3. Démontrer une version volontairement sans barrière.
4. Ajouter des tests de charge et de fermeture pendant des jobs actifs.
