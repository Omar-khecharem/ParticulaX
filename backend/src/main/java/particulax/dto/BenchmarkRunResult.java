package particulax.dto;

import particulax.json.JsonArray;
import particulax.json.JsonObject;

import java.util.List;

public record BenchmarkRunResult(
        String mode,
        String strategy,
        int threads,
        long elapsedNanos,
        double elapsedMillis,
        int meetingCount,
        double ecartMax,
        double speedup,
        double efficiency,
        boolean reference,
        int repetitions,
        List<Long> sampleElapsedNanos
) {

    public JsonObject toJsonObject() {
        JsonArray samplesJson = new JsonArray();
        for (long sample : sampleElapsedNanos) {
            samplesJson.add(sample);
        }
        return new JsonObject()
                .put("mode", mode)
                .put("strategy", strategy)
                .put("threads", threads)
                .put("elapsedNanos", elapsedNanos)
                .put("elapsedMillis", elapsedMillis)
                .put("meetingCount", meetingCount)
                .put("ecartMax", ecartMax)
                .put("speedup", speedup)
                .put("efficiency", efficiency)
                .put("reference", reference)
                .put("repetitions", repetitions)
                .put("sampleElapsedNanos", samplesJson);
    }
}
