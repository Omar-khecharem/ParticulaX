# Documentation technique — Backend

## Environnement

- Java SE 17 ou supérieur.
- Environnement vérifié : JDK 21.0.3.
- Aucun framework, aucun serveur applicatif externe.
- API HTTP : `com.sun.net.httpserver.HttpServer`.
- JSON de base : sérialisation manuelle dans les DTO.
- Gson : non utilisé pour l'instant, ajout uniquement si nécessaire.

## Organisation

```text
backend/
  src/main/java/particulax/
    simulation/
      Simulation.java
      SimulationConfig.java
      SimulationResult.java
      Particle.java
      SimulationEngine.java
      SimulationMode.java
      SequentialSimulation.java
      SimpleParallelSimulation.java
      PersistentParallelSimulation.java
      Worker.java
    synchronization/
      Barrier.java
      BarrierType.java
      MonitorBarrier.java
      LockBarrier.java
    counter/
      Counter.java
      UnsafeCounter.java
      Compteur.java
      CounterDemonstration.java
    service/
      JobExecutor.java
      JobStatus.java
      SimulationJob.java
      SimulationService.java
      BenchmarkJob.java
      BenchmarkService.java
      ValidationService.java
      ParticulaXServices.java
    server/
      ApiServer.java
      ApiRoutes.java
      ApiHandler.java
      ApiException.java
      RequestContext.java
      Router.java
    dto/
      HealthResponse.java
      ErrorResponse.java
      SimulationConfigDto.java
      SimulationRequest.java
      SimulationStatusResponse.java
      SimulationResultsResponse.java
      SimulationStatistics.java
      ParticleDto.java
      JobProgress.java
      BenchmarkRequest.java
      BenchmarkStatusResponse.java
      BenchmarkResultsResponse.java
      BenchmarkRunResult.java
      ValidationCheck.java
      ValidationResponse.java
    json/
      Json.java
      JsonObject.java
      JsonArray.java
    benchmark/
      package-info.java
    validation/
      package-info.java
    analysis/
      package-info.java
    Main.java
  src/test/java/particulax/
    TestSupport.java
    simulation/
      SimulationEngineTest.java
    synchronization/
      SynchronizationTest.java
    counter/
      CounterTest.java
    server/
      HttpApiTest.java
  scripts/
    build.ps1
    run.ps1
    test.ps1
  lib/
  out/
  out-test/
```

`out/` et `out-test/` sont générés et ignorés par Git.

Le détail du moteur est documenté dans
[`docs/technical/engine.md`](engine.md). Les contrats HTTP sont documentés dans
[`docs/technical/api.md`](api.md).

## Compilation

```powershell
cd backend
.\scripts\build.ps1 -Clean
```

Équivalent direct :

```powershell
New-Item -ItemType Directory -Path out -Force | Out-Null
$sources = Get-ChildItem -Path src\main\java -Recurse -Filter *.java | ForEach-Object { $_.FullName }
& "$env:JAVA_HOME\bin\javac.exe" --release 17 -encoding UTF-8 -d out $sources
```

Le script ne dépend pas du `java` du `PATH`, qui peut pointer vers une version
ancienne. Il utilise `JAVA_HOME`.

## Tests

```powershell
cd backend
.\scripts\test.ps1 -Clean
```

Le script compile les sources principales et les tests dans `out-test/`, puis exécute
quatre suites : `SimulationEngineTest`, `SynchronizationTest`, `CounterTest` et
`HttpApiTest`. Aucune dépendance de test externe n'est nécessaire.

`HttpApiTest` démarre un vrai `ApiServer` sur un port éphémère et teste toutes les
routes : santé, CORS, erreurs, simulation, simulations concurrentes, benchmark et
validation.

## Exécution

```powershell
.\scripts\run.ps1
.\scripts\run.ps1 -Port 9090
```

Le port par défaut est `8080`. `PARTICULAX_PORT` peut aussi être utilisé.

## API HTTP

| Méthode | Route | Rôle |
| --- | --- | --- |
| `GET` | `/api/health` | État et versions |
| `POST` | `/api/simulation/start` | Créer un job de simulation |
| `GET` | `/api/simulation/{id}` | Statut et progression |
| `GET` | `/api/simulation/{id}/results` | Résultats finaux |
| `POST` | `/api/benchmark/run` | Créer un job de benchmark |
| `GET` | `/api/benchmark/{id}` | Statut du benchmark |
| `GET` | `/api/benchmark/{id}/results` | Runs et validation |
| `GET` | `/api/validation/{id}` | Rapport de validation |

Les requêtes `POST` créent un job et retournent `202` avec `Location`. Les calculs sont
exécutés par `JobExecutor`, jamais sur les threads HTTP. Les réponses `202` indiquent au
client de consulter le statut. `OPTIONS` renvoie `204` avec CORS ; une méthode
incorrecte renvoie `405` avec `Allow`. Les erreurs utilisent un objet `error` cohérent.

Les contrats complets, les exemples JSON, les statuts et les codes d'erreur sont dans
[`docs/technical/api.md`](api.md).

## Moteur de référence

`particulax.simulation.Simulation` est le seul composant qui applique les formules
fournies par le sujet. Les stratégies séquentielles et parallèles délèguent le calcul
à ce noyau et ne dupliquent aucune formule.

### Initialisation

`Random(seed)` avec `seed = 42` produit les positions initiales :

```text
x[i] = random.nextDouble() * 100
y[i] = random.nextDouble() * 100
```

Les vitesses et accélérations sont initialisées à zéro.

### Phase 1 — `computeAccelerations(start, end)`

Pour chaque particule `i` du bloc :

```text
dx = x[j] - x[i]
dy = y[j] - y[i]
d2 = dx * dx + dy * dy + EPS2
f  = 1.0 / (d2 * sqrt(d2))
ax[i] += dx * f
ay[i] += dy * f
```

Toutes les particules `j` sont lues, sauf `j = i`.

### Phase 2 — `updatePositions(start, end)`

Pour chaque particule `i` du bloc :

```text
vx[i] += ax[i] * DT
vy[i] += ay[i] * DT
x[i]  += vx[i] * DT
y[i]  += vy[i] * DT
```

### Rencontres

Une particule `i` a un voisin proche si :

```text
dx * dx + dy * dy < SEUIL * SEUIL
```

### Comparaison

`ecartMax(autre)` renvoie le plus grand écart absolu de position entre deux
simulations. La cible de validation est `0` avec la graine 42 et 100 pas.

## Concurrence

| Mécanisme | Usage |
| --- | --- |
| `Thread` / `Runnable` | Version parallèle simple et workers persistants |
| `join()` | Attente de fin des workers |
| `synchronized`, `wait()`, `notifyAll()` | `MonitorBarrier` |
| `ReentrantLock`, `Condition`, `signalAll()` | `LockBarrier` |
| `ReentrantLock` | `Compteur` de rencontres sûr |
| `ExecutorService` | Pool HTTP et pool de jobs séparés |
| `ConcurrentHashMap` | Registre des jobs par identifiant |
| Canaux d'interruption | Arrêt propre, abandon des barrières, annulation des jobs |
| `Semaphore` | Bonus de barrière, non implémenté |

Les barrières utilisent un numéro de génération pour éviter les réveils prématurés.
Une interruption ou une erreur provoque l'abandon de la barrière afin d'éviter un
deadlock.

## Compteurs

| Classe | Comportement |
| --- | --- |
| `Counter` | Contrat commun |
| `UnsafeCounter` | `valeur++` sans verrou ; peut perdre des incréments |
| `Compteur` | `ReentrantLock` autour de `valeur` |
| `CounterDemonstration` | Compare 5 essais non sûrs et 1 essai sûr |

`PersistentParallelSimulation.countMeetings()` crée un `Compteur`, répartit les
particules entre les workers de comptage, fait calculer chaque total local, puis ajoute
chaque total une seule fois. Le comptage est hors du temps mesuré pour la simulation.

```powershell
cd backend
& "$env:JAVA_HOME\bin\java.exe" -cp out particulax.counter.CounterDemonstration
```

Le résultat non sûr est variable : il peut être exact ou inférieur au total attendu. Le
résultat sûr doit toujours être exact.

## Contraintes

- Ne pas déplacer la physique dans les DTO ou le serveur.
- Ne pas exécuter de calcul lourd sur les threads HTTP ; passer par `JobExecutor`.
- Ne pas ajouter de dépendance backend sans besoin explicite.
- Ne pas exposer les tableaux internes mutables directement dans les réponses.
- Conserver la reproductibilité et l'ordre des phases.
- Toute mesure doit être produite par le code, jamais simulée.
