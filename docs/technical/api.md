# API HTTP ParticulaX

## Vue d'ensemble

Le backend utilise uniquement Java SE et `com.sun.net.httpserver.HttpServer`. Aucun
framework backend n'est utilisé. Les routes sont déclarées dans `ApiRoutes`, le routage
et les erreurs HTTP dans `Router`, les contrats JSON dans `particulax.dto` et les
traitements dans `particulax.service`.

```text
HTTP request
  -> HttpServer (pool HTTP)
  -> Router
  -> ApiRoutes / RequestContext
  -> SimulationService | BenchmarkService | ValidationService
  -> JobExecutor (pool de calcul)
  -> moteur Java
```

Les requêtes HTTP ne lancent jamais le calcul directement. Elles créent un job, le
soumettent au `JobExecutor` et retournent immédiatement un identifiant. Le client
consulte ensuite le statut et les résultats.

## Conventions

- URL de base locale : `http://localhost:8080`.
- Les corps de requête `POST` doivent utiliser `Content-Type: application/json`.
- Limite du corps : `1 048 576` octets.
- Les réponses sont en `application/json; charset=utf-8`.
- Les dates sont au format ISO-8601 (`Instant.toString()`).
- CORS : `Access-Control-Allow-Origin: *`, méthodes `GET, POST, OPTIONS`.
- `OPTIONS` renvoie `204`.
- Une méthode incorrecte renvoie `405` avec l'en-tête `Allow`.

### Format d'erreur

```json
{
  "error": {
    "code": "invalid_request",
    "message": "Field 'particleCount' must be greater than zero"
  }
}
```

Codes utilisés :

| Code | Statut | Signification |
| --- | --- | --- |
| `invalid_request` | 400 | JSON invalide, paramètre invalide ou configuration refusée |
| `not_found` | 404 | Route, simulation, benchmark ou validation inconnu |
| `method_not_allowed` | 405 | Méthode HTTP non supportée par la route |
| `conflict` | 409 | Résultats indisponibles car le job a échoué ou été annulé |
| `payload_too_large` | 413 | Corps supérieur à 1 Mio |
| `unsupported_media_type` | 415 | `Content-Type` différent de JSON |
| `results_unavailable` | 500 | Résultat interne manquant |
| `snapshot_unavailable` | 500 | Snapshot interne manquant pour un job terminé |
| `validation_missing` | 500 | Rapport de validation interne manquant |
| `service_unavailable` | 503 | Exécuteur de jobs en cours d'arrêt |
| `internal_error` | 500 | Erreur serveur inattendue |

## Statuts et progression

Statuts possibles : `queued`, `running`, `completed`, `failed`, `cancelled`.

Un job expose sa progression sous la forme :

```json
{
  "progress": {
    "completed": 37,
    "total": 100,
    "percent": 37.0,
    "unit": "steps"
  }
}
```

- Simulation : `unit = "steps"`.
- Benchmark : `unit = "runs"`.

Les routes `/results` renvoient `202` avec le statut courant tant que le job n'est pas
terminé, puis `200` avec les résultats finaux. Un job `failed` ou `cancelled` renvoie
`409`.

## Health

### `GET /api/health`

État du serveur et version du backend.

Réponse `200` :

```json
{
  "status": "ok",
  "service": "ParticulaX",
  "version": "0.1.0",
  "javaVersion": "21.0.3"
}
```

## Simulations

### `POST /api/simulation/start`

Crée un job de simulation asynchrone.

Champs acceptés :

| Champ | Type | Défaut | Règle |
| --- | --- | --- | --- |
| `mode` | string | `sequential` | `sequential`, `simple-parallel`, `persistent-monitor`, `persistent-lock` |
| `threads` | integer | `1` | entre `1` et `particleCount`; `1` obligatoire pour `sequential` |
| `particleCount` | integer | `2000` | `> 0` |
| `steps` | integer | `100` | `> 0` |
| `seed` | integer | `42` | valeur `long` |
| `dt` | number | `0.01` | fini, `> 0` |
| `softeningSquared` | number | `0.01` | fini, `> 0` |
| `neighborThreshold` | number | `0.5` | fini, `> 0` |

La configuration peut être envoyée à plat ou dans un objet `config` :

```json
{
  "mode": "persistent-lock",
  "threads": 4,
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  }
}
```

Réponse `202` :

```json
{
  "id": "<uuid>",
  "status": "queued",
  "mode": "persistent-lock",
  "threads": 4,
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  },
  "progress": {
    "completed": 0,
    "total": 100,
    "percent": 0.0,
    "unit": "steps"
  },
  "createdAt": "<iso-8601>",
  "startedAt": null,
  "finishedAt": null,
  "error": null
}
```

En-tête retourné : `Location: /api/simulation/<uuid>`.

### `GET /api/simulation/{id}`

Retourne l'état, la progression et la configuration utilisée.

```json
{
  "id": "<uuid>",
  "status": "running",
  "mode": "persistent-lock",
  "threads": 4,
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  },
  "progress": {
    "completed": 37,
    "total": 100,
    "percent": 37.0,
    "unit": "steps"
  },
  "createdAt": "<iso-8601>",
  "startedAt": "<iso-8601>",
  "finishedAt": null,
  "error": null
}
```

`404` si l'identifiant est inconnu.

### `GET /api/simulation/{id}/results`

Retourne les résultats finaux réels produits par le moteur.

Réponse `200` :

```json
{
  "id": "<uuid>",
  "status": "completed",
  "mode": "persistent-lock",
  "strategy": "persistent-lock",
  "threads": 4,
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  },
  "elapsedNanos": 123456789,
  "elapsedMillis": 123.456789,
  "particleCount": 2000,
  "meetingCount": 830,
  "statistics": {
    "meetingRate": 0.415,
    "meanX": 50.0,
    "meanY": 50.0,
    "minX": 0.0,
    "maxX": 100.0,
    "minY": 0.0,
    "maxY": 100.0
  },
  "particles": [
    {
      "index": 0,
      "x": 0.0,
      "y": 0.0,
      "vx": 0.0,
      "vy": 0.0,
      "ax": 0.0,
      "ay": 0.0
    }
  ]
}
```

Réponses alternatives :

- `202` : job encore `queued` ou `running`, corps = statut courant.
- `409` : job `failed` ou `cancelled`.
- `404` : identifiant inconnu.

### `GET /api/simulation/{id}/snapshot`

Retourne la dernière frame de particules réellement produite par le moteur. Le snapshot
est conservé en mémoire et remplacé après chaque pas terminé ; l'API ne conserve pas
l'historique complet des frames. Pour tracer des trajectoires, le client doit accumuler
les snapshots qu'il reçoit.

Réponse `200` :

```json
{
  "id": "<uuid>",
  "status": "running",
  "mode": "persistent-lock",
  "threads": 4,
  "step": 37,
  "totalSteps": 100,
  "particleCount": 2000,
  "particles": [
    {
      "index": 0,
      "x": 12.34,
      "y": 56.78,
      "vx": -0.12,
      "vy": 0.34
    }
  ]
}
```

Champs :

| Champ | Signification |
| --- | --- |
| `step` | Nombre de pas terminés au moment du snapshot |
| `totalSteps` | Nombre total de pas demandés |
| `particleCount` | Nombre de particules dans la frame |
| `particles` | Positions et vitesses réelles de la frame |

Réponses alternatives :

- `202` : job `queued` ou `running` mais aucune frame disponible ; corps = statut
  courant, avec `Retry-After: 1`.
- `409` : job `failed` ou `cancelled`.
- `404` : identifiant inconnu.
- `500` avec `snapshot_unavailable` : job `completed` sans frame interne.

Recommandation client : interroger cette route toutes les `200` à `250 ms`, ignorer un
`202`, et conserver au maximum quelques dizaines de frames pour borner la mémoire. Ne pas
interpoler ces positions comme une physique calculée côté client.

## Benchmarks

### `POST /api/benchmark/run`

Crée un job de benchmark asynchrone.

Champs acceptés :

| Champ | Type | Défaut | Règle |
| --- | --- | --- | --- |
| `threads` | integer[] | `[1, 2, 4]` | valeurs entre `1` et `particleCount`, dédupliquées et triées |
| `modes` | string[] | tous les modes | valeurs de mode de simulation |
| champs de configuration | | mêmes défauts | identiques à la simulation |

Le benchmark exécute toujours une référence séquentielle (`sequential`, 1 thread), puis
chaque mode non séquentiel pour chaque valeur de `threads`. Si `modes` contient
`sequential`, la référence n'est pas dupliquée.

Nombre de runs :

```text
totalRuns = 1 + nombre_de_threads * nombre_de_modes_non_séquentiels
```

Exemple de requête :

```json
{
  "particleCount": 2000,
  "steps": 100,
  "seed": 42,
  "threads": [1, 2, 4],
  "modes": ["sequential", "simple-parallel", "persistent-monitor", "persistent-lock"]
}
```

Réponse `202` :

```json
{
  "id": "<uuid>",
  "status": "queued",
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  },
  "threads": [1, 2, 4],
  "modes": ["sequential", "simple-parallel", "persistent-monitor", "persistent-lock"],
  "progress": {
    "completed": 0,
    "total": 10,
    "percent": 0.0,
    "unit": "runs"
  },
  "createdAt": "<iso-8601>",
  "startedAt": null,
  "finishedAt": null,
  "error": null
}
```

En-tête retourné : `Location: /api/benchmark/<uuid>`.

### `GET /api/benchmark/{id}`

Retourne le statut et la progression du benchmark. Le format est celui de la réponse
`202` ci-dessus, avec `status` et `progress` mis à jour. `404` si inconnu.

### `GET /api/benchmark/{id}/results`

Retourne les runs réels et la validation associée.

```json
{
  "id": "<uuid>",
  "status": "completed",
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  },
  "threads": [1, 2, 4],
  "modes": ["sequential", "simple-parallel", "persistent-monitor", "persistent-lock"],
  "runs": [
    {
      "mode": "sequential",
      "strategy": "sequential",
      "threads": 1,
      "elapsedNanos": 123456789,
      "elapsedMillis": 123.456789,
      "meetingCount": 830,
      "ecartMax": 0.0,
      "speedup": 1.0,
      "efficiency": 1.0,
      "reference": true
    }
  ],
  "validation": {
    "id": "<uuid>",
    "kind": "benchmark",
    "status": "completed",
    "config": {
      "particleCount": 2000,
      "steps": 100,
      "seed": 42,
      "dt": 0.01,
      "softeningSquared": 0.01,
      "neighborThreshold": 0.5
    },
    "checks": [
      {
        "name": "positionsMatchReference",
        "passed": true,
        "details": "max ecart=0.0"
      }
    ],
    "ecartMax": 0.0,
    "allPassed": true,
    "generatedAt": "<iso-8601>"
  }
}
```

Champs d'un run :

| Champ | Signification |
| --- | --- |
| `mode` | Mode demandé |
| `strategy` | Stratégie effectivement exécutée par le moteur |
| `threads` | Nombre de threads |
| `elapsedNanos` / `elapsedMillis` | Temps réel mesuré |
| `meetingCount` | Rencontres calculées pour ce run |
| `ecartMax` | Écart maximal de positions avec la référence |
| `speedup` | `temps(référence) / temps(run)` |
| `efficiency` | `speedup / threads` |
| `reference` | `true` pour la référence séquentielle |

Réponses alternatives : `202` si en cours, `409` si échec/annulation, `404` si inconnu.

## Validation

### `GET /api/validation/{id}`

Retourne le rapport de validation associé à une simulation ou à un benchmark. Le même
identifiant que le job est utilisé.

- Pour une simulation : vérifie la cohérence structurelle et numérique du résultat
  (nombre de particules, indices, valeurs finies, rencontres, temps).
- Pour un benchmark : vérifie en plus que chaque run correspond exactement à la
  référence séquentielle (`ecartMax = 0`) et que les compteurs de rencontres sont
  identiques.

Réponse `200` :

```json
{
  "id": "<uuid>",
  "kind": "benchmark",
  "status": "completed",
  "config": {
    "particleCount": 2000,
    "steps": 100,
    "seed": 42,
    "dt": 0.01,
    "softeningSquared": 0.01,
    "neighborThreshold": 0.5
  },
  "checks": [
    {
      "name": "runsPresent",
      "passed": true,
      "details": "10 runs recorded"
    },
    {
      "name": "positionsMatchReference",
      "passed": true,
      "details": "max ecart=0.0"
    }
  ],
  "ecartMax": 0.0,
  "allPassed": true,
  "generatedAt": "<iso-8601>"
}
```

- `202` si le job associé est encore `queued` ou `running`.
- `409` si le job a échoué ou a été annulé.
- `404` si aucun job ni rapport ne correspond à l'identifiant.

## Arrêt propre

`ApiServer.close()` :

1. arrête l'acceptation des requêtes avec `HttpServer.stop(0)` ;
2. arrête le pool HTTP ;
3. ferme `ParticulaXServices`, qui arrête le `JobExecutor` ;
4. les jobs en cours reçoivent une interruption et passent à `cancelled` ;
5. `Main` installe un shutdown hook qui appelle `ApiServer.close()`.

## Garanties

- Aucun résultat n'est généré sans exécution réelle du moteur.
- Les temps, compteurs de rencontres et écarts sont calculés à partir des résultats du
  moteur.
- Les jobs partagent uniquement l'infrastructure d'exécution ; chaque simulation possède
  sa propre instance de `Simulation` et sa propre configuration.
- Les calculs lourds ne s'exécutent pas sur les threads HTTP.
