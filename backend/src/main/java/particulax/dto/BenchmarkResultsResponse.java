package particulax.dto;

import particulax.json.JsonArray;
import particulax.json.JsonObject;

import java.util.List;

public record BenchmarkResultsResponse(
        String id,
        String status,
        SimulationConfigDto config,
        List<Integer> threads,
        List<String> modes,
        int repetitions,
        List<BenchmarkRunResult> runs,
        ValidationResponse validation
) {

    public String toJson() {
        JsonArray threadsJson = new JsonArray();
        for (int thread : threads) {
            threadsJson.add(thread);
        }
        JsonArray modesJson = new JsonArray();
        for (String mode : modes) {
            modesJson.add(mode);
        }
        JsonArray runsJson = new JsonArray();
        for (BenchmarkRunResult run : runs) {
            runsJson.add(run.toJsonObject());
        }

        JsonObject json = new JsonObject()
                .put("id", id)
                .put("status", status)
                .put("config", config.toJsonObject())
                .put("threads", threadsJson)
                .put("modes", modesJson)
                .put("repetitions", repetitions)
                .put("runs", runsJson)
                .put("validation", validation.toJsonObject());
        return json.toJson();
    }
}
