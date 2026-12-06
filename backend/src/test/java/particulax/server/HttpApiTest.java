package particulax.server;

import particulax.TestSupport;
import particulax.json.Json;
import particulax.service.ParticulaXServices;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static particulax.TestSupport.check;

public final class HttpApiTest {

    private HttpApiTest() {
    }

    public static void main(String[] args) throws Exception {
        TestSupport.reset();
        System.out.println("ParticulaX HTTP API tests");

        ParticulaXServices services = new ParticulaXServices(2);
        try (ApiServer server = new ApiServer(0, services)) {
            server.start();
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(5))
                    .build();
            String base = "http://localhost:" + server.port();

            testHealthAndCors(client, base);
            testErrors(client, base);
            testSimulation(client, base);
            testConcurrentSimulations(client, base);
            testBenchmark(client, base);
            testUnknownJobs(client, base);
        }

        System.out.printf("OK - %d HTTP assertions passed%n", TestSupport.checkCount());
    }

    private static void testHealthAndCors(HttpClient client, String base) throws Exception {
        HttpResponse<String> health = get(client, base + "/api/health");
        check(health.statusCode() == 200, "health must return 200");
        check(health.headers().firstValue("Content-Type").orElse("").contains("application/json"),
                "health must return JSON");
        Map<String, Object> body = Json.parseObject(health.body());
        check("ok".equals(body.get("status")), "health status must be ok");
        check("ParticulaX".equals(body.get("service")), "health service must be ParticulaX");
        check(body.get("version") instanceof String, "health must expose the backend version");
        check(body.get("javaVersion") instanceof String, "health must expose the Java version");

        HttpResponse<String> options = send(client, "OPTIONS", base + "/api/simulation/start", null, null);
        check(options.statusCode() == 204, "OPTIONS must return 204");
        check("*".equals(options.headers().firstValue("Access-Control-Allow-Origin").orElse("")),
                "CORS must allow the frontend origin");
        check(options.headers().firstValue("Access-Control-Allow-Methods").orElse("").contains("POST"),
                "CORS must allow POST");
        System.out.println("  health and CORS: ok");
    }

    private static void testErrors(HttpClient client, String base) throws Exception {
        HttpResponse<String> notFound = get(client, base + "/api/unknown");
        check(notFound.statusCode() == 404, "unknown route must return 404");
        check(errorCode(notFound).equals("not_found"), "unknown route must return not_found");

        HttpResponse<String> method = get(client, base + "/api/simulation/start");
        check(method.statusCode() == 405, "wrong method must return 405");
        check(method.headers().firstValue("Allow").orElse("").contains("POST"),
                "405 response must include Allow");
        check(errorCode(method).equals("method_not_allowed"), "wrong method must return method_not_allowed");

        HttpResponse<String> malformed = post(client, base + "/api/simulation/start", "{\"mode\":", "application/json");
        check(malformed.statusCode() == 400, "malformed JSON must return 400");
        check(errorCode(malformed).equals("invalid_request"), "malformed JSON must return invalid_request");

        HttpResponse<String> invalidMode = post(
                client,
                base + "/api/simulation/start",
                "{\"mode\":\"unknown-mode\"}",
                "application/json"
        );
        check(invalidMode.statusCode() == 400, "unknown mode must return 400");

        HttpResponse<String> invalidConfig = post(
                client,
                base + "/api/simulation/start",
                "{\"mode\":\"sequential\",\"particleCount\":0}",
                "application/json"
        );
        check(invalidConfig.statusCode() == 400, "invalid config must return 400");

        HttpResponse<String> invalidType = post(
                client,
                base + "/api/simulation/start",
                "{\"mode\":\"sequential\"}",
                "text/plain"
        );
        check(invalidType.statusCode() == 415, "non-JSON content type must return 415");
        System.out.println("  error handling: ok");
    }

    private static void testSimulation(HttpClient client, String base) throws Exception {
        String request = "{"
                + "\"mode\":\"persistent-lock\","
                + "\"threads\":4,"
                + "\"particleCount\":256,"
                + "\"steps\":8,"
                + "\"seed\":42,"
                + "\"dt\":0.01,"
                + "\"softeningSquared\":0.01,"
                + "\"neighborThreshold\":0.5"
                + "}";
        HttpResponse<String> started = post(client, base + "/api/simulation/start", request, "application/json");
        check(started.statusCode() == 202, "simulation start must return 202");
        Map<String, Object> startedBody = Json.parseObject(started.body());
        String id = Json.requiredString(startedBody, "id");
        check(started.headers().firstValue("Location").orElse("").equals("/api/simulation/" + id),
                "simulation start must return Location");

        Map<String, Object> status = awaitStatus(client, base + "/api/simulation/" + id, Duration.ofSeconds(20));
        check("completed".equals(status.get("status")), "simulation must complete");
        check("persistent-lock".equals(status.get("mode")), "simulation mode must be echoed");
        check(Json.optionalInt(status, "threads", -1) == 4, "simulation threads must be echoed");
        Map<String, Object> progress = Json.asObject(status.get("progress"), "progress");
        check(Json.optionalInt(progress, "total", -1) == 8, "simulation progress total must match steps");
        check(Json.optionalInt(progress, "completed", -1) == 8, "simulation progress must reach 100%");
        check(Json.optionalDouble(progress, "percent", -1) == 100.0, "simulation progress percent must be 100");
        Map<String, Object> config = Json.asObject(status.get("config"), "config");
        check(Json.optionalInt(config, "particleCount", -1) == 256, "status must expose the config");

        HttpResponse<String> results = get(client, base + "/api/simulation/" + id + "/results");
        check(results.statusCode() == 200, "simulation results must return 200");
        Map<String, Object> resultsBody = Json.parseObject(results.body());
        check("completed".equals(resultsBody.get("status")), "results status must be completed");
        check(Json.optionalInt(resultsBody, "particleCount", -1) == 256, "results particle count must match");
        int meetings = Json.optionalInt(resultsBody, "meetingCount", -1);
        check(meetings >= 0 && meetings <= 256, "meeting count must be in range");
        check(Json.optionalDouble(resultsBody, "elapsedMillis", -1) >= 0, "elapsed time must be non-negative");
        List<Object> particles = Json.asArray(resultsBody.get("particles"), "particles");
        check(particles.size() == 256, "results must contain every particle");
        Map<String, Object> firstParticle = Json.asObject(particles.get(0), "particle");
        check(Json.optionalInt(firstParticle, "index", -1) == 0, "particle indexes must be contiguous");
        check(Double.isFinite(Json.optionalDouble(firstParticle, "x", Double.NaN)), "particle x must be finite");
        check(Double.isFinite(Json.optionalDouble(firstParticle, "y", Double.NaN)), "particle y must be finite");
        Map<String, Object> statistics = Json.asObject(resultsBody.get("statistics"), "statistics");
        check(Double.isFinite(Json.optionalDouble(statistics, "meanX", Double.NaN)),
                "statistics must be finite");

        HttpResponse<String> validation = get(client, base + "/api/validation/" + id);
        check(validation.statusCode() == 200, "simulation validation must return 200");
        Map<String, Object> validationBody = Json.parseObject(validation.body());
        check("simulation".equals(validationBody.get("kind")), "simulation validation kind must match");
        check(Boolean.TRUE.equals(validationBody.get("allPassed")), "simulation validation must pass");
        check(!Json.asArray(validationBody.get("checks"), "checks").isEmpty(),
                "simulation validation must contain checks");

        HttpResponse<String> snapshot = get(client, base + "/api/simulation/" + id + "/snapshot");
        check(snapshot.statusCode() == 200, "simulation snapshot must return 200");
        Map<String, Object> snapshotBody = Json.parseObject(snapshot.body());
        check("completed".equals(snapshotBody.get("status")), "snapshot status must be completed");
        check(Json.optionalInt(snapshotBody, "step", -1) == 8, "snapshot step must reach every step");
        check(Json.optionalInt(snapshotBody, "totalSteps", -1) == 8, "snapshot total steps must match");
        List<Object> snapshotParticles = Json.asArray(snapshotBody.get("particles"), "particles");
        check(snapshotParticles.size() == 256, "snapshot must contain every particle");
        Map<String, Object> firstSnapshotParticle = Json.asObject(snapshotParticles.get(0), "particle");
        check(Double.isFinite(Json.optionalDouble(firstSnapshotParticle, "x", Double.NaN)),
                "snapshot x must be finite");
        check(Double.isFinite(Json.optionalDouble(firstSnapshotParticle, "vx", Double.NaN)),
                "snapshot vx must be finite");
        System.out.printf("  simulation: id=%s meetings=%d%n", id, meetings);
    }

    private static void testConcurrentSimulations(HttpClient client, String base) throws Exception {
        String first = startSimulation(
                client,
                base,
                "{\"mode\":\"simple-parallel\",\"threads\":2,\"particleCount\":64,\"steps\":3,\"seed\":7}"
        );
        String second = startSimulation(
                client,
                base,
                "{\"mode\":\"persistent-monitor\",\"threads\":3,\"particleCount\":80,\"steps\":4,\"seed\":9}"
        );
        check(!first.equals(second), "concurrent simulations must have distinct ids");

        Map<String, Object> firstStatus = awaitStatus(
                client,
                base + "/api/simulation/" + first,
                Duration.ofSeconds(20)
        );
        Map<String, Object> secondStatus = awaitStatus(
                client,
                base + "/api/simulation/" + second,
                Duration.ofSeconds(20)
        );
        check("completed".equals(firstStatus.get("status")), "first concurrent simulation must complete");
        check("completed".equals(secondStatus.get("status")), "second concurrent simulation must complete");

        Map<String, Object> firstResults = Json.parseObject(
                get(client, base + "/api/simulation/" + first + "/results").body()
        );
        Map<String, Object> secondResults = Json.parseObject(
                get(client, base + "/api/simulation/" + second + "/results").body()
        );
        check(Json.optionalInt(firstResults, "particleCount", -1) == 64,
                "first simulation must keep its own config");
        check(Json.optionalInt(secondResults, "particleCount", -1) == 80,
                "second simulation must keep its own config");
        System.out.println("  concurrent simulations: isolated");
    }

    private static void testBenchmark(HttpClient client, String base) throws Exception {
        String request = "{"
                + "\"particleCount\":96,"
                + "\"steps\":5,"
                + "\"seed\":42,"
                + "\"threads\":[1,2],"
                + "\"modes\":[\"sequential\",\"simple-parallel\",\"persistent-monitor\",\"persistent-lock\"],"
                + "\"repetitions\":3"
                + "}";
        HttpResponse<String> started = post(client, base + "/api/benchmark/run", request, "application/json");
        check(started.statusCode() == 202, "benchmark start must return 202");
        Map<String, Object> startedBody = Json.parseObject(started.body());
        String id = Json.requiredString(startedBody, "id");
        check(started.headers().firstValue("Location").orElse("").equals("/api/benchmark/" + id),
                "benchmark start must return Location");

        Map<String, Object> status = awaitStatus(client, base + "/api/benchmark/" + id, Duration.ofSeconds(30));
        check("completed".equals(status.get("status")), "benchmark must complete");
        check(Json.optionalInt(status, "repetitions", -1) == 3, "benchmark repetitions must be exposed");
        Map<String, Object> progress = Json.asObject(status.get("progress"), "progress");
        check(Json.optionalInt(progress, "total", -1) == 21, "benchmark total executions must be computed");
        check(Json.optionalInt(progress, "completed", -1) == 21, "benchmark must complete every execution");
        check(Json.optionalDouble(progress, "percent", -1) == 100.0, "benchmark progress must be 100");

        HttpResponse<String> results = get(client, base + "/api/benchmark/" + id + "/results");
        check(results.statusCode() == 200, "benchmark results must return 200");
        Map<String, Object> resultsBody = Json.parseObject(results.body());
        check(Json.optionalInt(resultsBody, "repetitions", -1) == 3,
                "benchmark results must expose repetitions");
        List<Object> runs = Json.asArray(resultsBody.get("runs"), "runs");
        check(runs.size() == 7, "benchmark must return every run");
        Map<String, Object> reference = Json.asObject(runs.get(0), "reference");
        check(Boolean.TRUE.equals(reference.get("reference")), "first run must be the reference");
        check("sequential".equals(reference.get("strategy")), "reference must be sequential");
        double referenceMillis = Json.optionalDouble(reference, "elapsedMillis", -1);
        check(referenceMillis >= 0, "reference time must be real");

        boolean sawPersistentLock = false;
        for (Object item : runs) {
            Map<String, Object> run = Json.asObject(item, "run");
            check(Json.optionalDouble(run, "ecartMax", -1) == 0.0, "every run must match the reference");
            check(Json.optionalInt(run, "meetingCount", -1) == Json.optionalInt(reference, "meetingCount", -2),
                    "meeting counts must match the reference");
            check(Json.optionalDouble(run, "elapsedMillis", -1) >= 0, "run time must be non-negative");
            check(Json.optionalDouble(run, "speedup", -1) > 0, "speedup must be positive");
            check(Json.optionalDouble(run, "efficiency", -1) > 0, "efficiency must be positive");
            check(Json.optionalInt(run, "repetitions", -1) == 3, "run repetitions must be exposed");
            List<Object> samples = Json.asArray(run.get("sampleElapsedNanos"), "sampleElapsedNanos");
            check(samples.size() == 3, "each configuration must keep three measured samples");
            check(samples.stream().allMatch(sample -> sample instanceof Number number && number.longValue() >= 0),
                    "sample times must be measured and non-negative");
            if ("persistent-lock".equals(run.get("strategy"))) {
                sawPersistentLock = true;
            }
        }
        check(sawPersistentLock, "benchmark must include persistent-lock runs");

        Map<String, Object> validation = Json.asObject(resultsBody.get("validation"), "validation");
        check(Boolean.TRUE.equals(validation.get("allPassed")), "benchmark validation must pass");
        check("benchmark".equals(validation.get("kind")), "benchmark validation kind must match");
        check(Json.optionalDouble(validation, "ecartMax", -1) == 0.0,
                "benchmark validation ecartMax must be zero");

        HttpResponse<String> validationEndpoint = get(client, base + "/api/validation/" + id);
        check(validationEndpoint.statusCode() == 200, "benchmark validation endpoint must return 200");
        Map<String, Object> validationBody = Json.parseObject(validationEndpoint.body());
        check(Boolean.TRUE.equals(validationBody.get("allPassed")), "validation endpoint must match results");
        System.out.printf("  benchmark: id=%s runs=%d%n", id, runs.size());
    }

    private static void testUnknownJobs(HttpClient client, String base) throws Exception {
        check(get(client, base + "/api/simulation/missing/results").statusCode() == 404,
                "unknown simulation results must return 404");
        check(get(client, base + "/api/simulation/missing/snapshot").statusCode() == 404,
                "unknown simulation snapshot must return 404");
        check(get(client, base + "/api/benchmark/missing/results").statusCode() == 404,
                "unknown benchmark results must return 404");
        check(get(client, base + "/api/validation/missing").statusCode() == 404,
                "unknown validation must return 404");
        System.out.println("  unknown jobs: 404");
    }

    private static String startSimulation(HttpClient client, String base, String body) throws Exception {
        HttpResponse<String> response = post(client, base + "/api/simulation/start", body, "application/json");
        check(response.statusCode() == 202, "simulation start must return 202");
        return Json.requiredString(Json.parseObject(response.body()), "id");
    }

    private static Map<String, Object> awaitStatus(
            HttpClient client,
            String url,
            Duration timeout
    ) throws Exception {
        Instant deadline = Instant.now().plus(timeout);
        Map<String, Object> last = null;
        while (Instant.now().isBefore(deadline)) {
            HttpResponse<String> response = get(client, url);
            if (response.statusCode() == 200) {
                last = Json.parseObject(response.body());
                String status = String.valueOf(last.get("status"));
                if ("completed".equals(status) || "failed".equals(status) || "cancelled".equals(status)) {
                    return last;
                }
            }
            Thread.sleep(20);
        }
        throw new AssertionError("Timed out waiting for " + url + ", last status: " + last);
    }

    private static HttpResponse<String> get(HttpClient client, String url) throws Exception {
        return send(client, "GET", url, null, null);
    }

    private static HttpResponse<String> post(
            HttpClient client,
            String url,
            String body,
            String contentType
    ) throws Exception {
        return send(client, "POST", url, body, contentType);
    }

    private static HttpResponse<String> send(
            HttpClient client,
            String method,
            String url,
            String body,
            String contentType
    ) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(30));
        if (body == null) {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        } else {
            if (contentType != null) {
                builder.header("Content-Type", contentType);
            }
            builder.method(method, HttpRequest.BodyPublishers.ofString(body));
        }
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String errorCode(HttpResponse<String> response) {
        Map<String, Object> body = Json.parseObject(response.body());
        Map<String, Object> error = Json.asObject(body.get("error"), "error");
        return Json.requiredString(error, "code");
    }
}
