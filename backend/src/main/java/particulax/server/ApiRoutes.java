package particulax.server;

import particulax.dto.BenchmarkRequest;
import particulax.dto.BenchmarkResultsResponse;
import particulax.dto.BenchmarkStatusResponse;
import particulax.dto.HealthResponse;
import particulax.dto.SimulationRequest;
import particulax.dto.SimulationResultsResponse;
import particulax.dto.SimulationSnapshotResponse;
import particulax.dto.SimulationStatusResponse;
import particulax.dto.ValidationResponse;
import particulax.json.JsonObject;
import particulax.service.BenchmarkService;
import particulax.service.JobStatus;
import particulax.service.ParticulaXServices;
import particulax.service.SimulationService;
import particulax.service.ValidationService;

import java.io.IOException;
import java.util.Optional;

public final class ApiRoutes {

    private static final String SERVICE = "ParticulaX";
    private static final String VERSION = "0.1.0";

    private ApiRoutes() {
    }

    public static void register(Router router, ParticulaXServices services) {
        router.get("/api/health", ApiRoutes::health);
        router.post("/api/simulation/start", context -> startSimulation(context, services));
        router.get("/api/simulation/{id}", context -> simulationStatus(context, services));
        router.get("/api/simulation/{id}/snapshot", context -> simulationSnapshot(context, services));
        router.get("/api/simulation/{id}/results", context -> simulationResults(context, services));
        router.post("/api/benchmark/run", context -> startBenchmark(context, services));
        router.get("/api/benchmark/{id}", context -> benchmarkStatus(context, services));
        router.get("/api/benchmark/{id}/results", context -> benchmarkResults(context, services));
        router.get("/api/validation/{id}", context -> validation(context, services));
    }

    private static void health(RequestContext context) throws IOException {
        HealthResponse response = new HealthResponse(
                "ok",
                SERVICE,
                VERSION,
                System.getProperty("java.version")
        );
        context.sendJson(200, response.toJson());
    }

    private static void startSimulation(RequestContext context, ParticulaXServices services) throws Exception {
        SimulationRequest request = SimulationRequest.fromJson(context.readJsonObject());
        SimulationStatusResponse response;
        try {
            response = services.simulationService().submit(request);
        } catch (IllegalStateException exception) {
            throw ApiException.serviceUnavailable(exception.getMessage());
        }
        context.setHeader("Location", "/api/simulation/" + response.id());
        context.sendJson(202, response.toJson());
    }

    private static void simulationStatus(RequestContext context, ParticulaXServices services) throws Exception {
        String id = context.pathParam("id");
        SimulationStatusResponse response = services.simulationService().status(id)
                .orElseThrow(() -> ApiException.notFound("Simulation not found"));
        context.sendJson(200, response.toJson());
    }

    private static void simulationSnapshot(RequestContext context, ParticulaXServices services) throws Exception {
        String id = context.pathParam("id");
        SimulationService simulationService = services.simulationService();
        JobStatus state = simulationService.state(id)
                .orElseThrow(() -> ApiException.notFound("Simulation not found"));

        if (state == JobStatus.COMPLETED) {
            SimulationSnapshotResponse snapshot = simulationService.snapshot(id)
                    .orElseThrow(() -> ApiException.internalError(
                            "snapshot_unavailable",
                            "Simulation snapshot is missing"
                    ));
            context.sendJson(200, snapshot.toJson());
            return;
        }

        if (state == JobStatus.QUEUED || state == JobStatus.RUNNING) {
            Optional<SimulationSnapshotResponse> snapshot = simulationService.snapshot(id);
            if (snapshot.isPresent()) {
                context.sendJson(200, snapshot.get().toJson());
                return;
            }
            SimulationStatusResponse status = simulationService.status(id)
                    .orElseThrow(() -> ApiException.notFound("Simulation not found"));
            context.setHeader("Retry-After", "1");
            context.sendJson(202, status.toJson());
            return;
        }

        SimulationStatusResponse status = simulationService.status(id)
                .orElseThrow(() -> ApiException.notFound("Simulation not found"));
        throw ApiException.conflict(
                "Simulation " + state.apiName()
                        + (status.error() == null ? "" : ": " + status.error())
        );
    }

    private static void simulationResults(RequestContext context, ParticulaXServices services) throws Exception {
        String id = context.pathParam("id");
        SimulationService simulationService = services.simulationService();
        JobStatus state = simulationService.state(id)
                .orElseThrow(() -> ApiException.notFound("Simulation not found"));

        if (state == JobStatus.COMPLETED) {
            SimulationResultsResponse results = simulationService.results(id)
                    .orElseThrow(() -> ApiException.internalError(
                            "results_unavailable",
                            "Simulation results are missing"
                    ));
            context.sendJson(200, results.toJson());
            return;
        }

        SimulationStatusResponse status = simulationService.status(id)
                .orElseThrow(() -> ApiException.notFound("Simulation not found"));
        if (state == JobStatus.QUEUED || state == JobStatus.RUNNING) {
            context.setHeader("Retry-After", "1");
            context.sendJson(202, status.toJson());
            return;
        }
        throw ApiException.conflict(
                "Simulation " + state.apiName()
                        + (status.error() == null ? "" : ": " + status.error())
        );
    }

    private static void startBenchmark(RequestContext context, ParticulaXServices services) throws Exception {
        BenchmarkRequest request = BenchmarkRequest.fromJson(context.readJsonObject());
        BenchmarkStatusResponse response;
        try {
            response = services.benchmarkService().submit(request);
        } catch (IllegalStateException exception) {
            throw ApiException.serviceUnavailable(exception.getMessage());
        }
        context.setHeader("Location", "/api/benchmark/" + response.id());
        context.sendJson(202, response.toJson());
    }

    private static void benchmarkStatus(RequestContext context, ParticulaXServices services) throws Exception {
        String id = context.pathParam("id");
        BenchmarkStatusResponse response = services.benchmarkService().status(id)
                .orElseThrow(() -> ApiException.notFound("Benchmark not found"));
        context.sendJson(200, response.toJson());
    }

    private static void benchmarkResults(RequestContext context, ParticulaXServices services) throws Exception {
        String id = context.pathParam("id");
        BenchmarkService benchmarkService = services.benchmarkService();
        JobStatus state = benchmarkService.state(id)
                .orElseThrow(() -> ApiException.notFound("Benchmark not found"));

        if (state == JobStatus.COMPLETED) {
            BenchmarkResultsResponse results = benchmarkService.results(id)
                    .orElseThrow(() -> ApiException.internalError(
                            "results_unavailable",
                            "Benchmark results are missing"
                    ));
            context.sendJson(200, results.toJson());
            return;
        }

        BenchmarkStatusResponse status = benchmarkService.status(id)
                .orElseThrow(() -> ApiException.notFound("Benchmark not found"));
        if (state == JobStatus.QUEUED || state == JobStatus.RUNNING) {
            context.setHeader("Retry-After", "1");
            context.sendJson(202, status.toJson());
            return;
        }
        throw ApiException.conflict(
                "Benchmark " + state.apiName()
                        + (status.error() == null ? "" : ": " + status.error())
        );
    }

    private static void validation(RequestContext context, ParticulaXServices services) throws Exception {
        String id = context.pathParam("id");
        ValidationService validationService = services.validationService();
        Optional<ValidationResponse> report = validationService.get(id);
        if (report.isPresent()) {
            context.sendJson(200, report.get().toJson());
            return;
        }

        Optional<JobStatus> simulationState = services.simulationService().state(id);
        if (simulationState.isPresent()) {
            sendPendingValidation(context, id, simulationState.get(), "simulation");
            return;
        }

        Optional<JobStatus> benchmarkState = services.benchmarkService().state(id);
        if (benchmarkState.isPresent()) {
            sendPendingValidation(context, id, benchmarkState.get(), "benchmark");
            return;
        }

        throw ApiException.notFound("Validation report not found");
    }

    private static void sendPendingValidation(
            RequestContext context,
            String id,
            JobStatus state,
            String kind
    ) throws IOException {
        if (state == JobStatus.QUEUED || state == JobStatus.RUNNING) {
            JsonObject body = new JsonObject()
                    .put("id", id)
                    .put("kind", kind)
                    .put("status", state.apiName())
                    .put("message", "Validation is available when the job completes");
            context.setHeader("Retry-After", "1");
            context.sendJson(202, body.toJson());
            return;
        }
        if (state == JobStatus.COMPLETED) {
            throw ApiException.internalError("validation_missing", "Validation report is missing");
        }
        throw ApiException.conflict("Validation is unavailable for a " + state.apiName() + " job");
    }
}
