package particulax.dto;

import particulax.json.JsonObject;

public record JobProgress(int completed, int total, double percent, String unit) {

    public static JobProgress of(int completed, int total, String unit) {
        int boundedTotal = Math.max(0, total);
        int boundedCompleted = Math.max(0, Math.min(completed, boundedTotal));
        double percent = boundedTotal == 0
                ? 0.0
                : 100.0 * boundedCompleted / boundedTotal;
        return new JobProgress(boundedCompleted, boundedTotal, percent, unit);
    }

    public void writeTo(JsonObject json) {
        json.put("completed", completed)
                .put("total", total)
                .put("percent", percent)
                .put("unit", unit);
    }
}
