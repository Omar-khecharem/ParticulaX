package particulax.dto;

import particulax.json.JsonObject;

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
        boolean reference
) {

    public JsonObject toJsonObject() {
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
                .put("reference", reference);
    }
}
