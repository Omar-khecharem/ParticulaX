package particulax.dto;

import particulax.json.JsonObject;
import particulax.simulation.Particle;
import particulax.simulation.SimulationResult;

public record SimulationStatistics(
        double meetingRate,
        double meanX,
        double meanY,
        double minX,
        double maxX,
        double minY,
        double maxY
) {

    public static SimulationStatistics from(SimulationResult result) {
        double sumX = 0;
        double sumY = 0;
        double minX = Double.POSITIVE_INFINITY;
        double maxX = Double.NEGATIVE_INFINITY;
        double minY = Double.POSITIVE_INFINITY;
        double maxY = Double.NEGATIVE_INFINITY;
        for (Particle particle : result.particles()) {
            sumX += particle.x();
            sumY += particle.y();
            minX = Math.min(minX, particle.x());
            maxX = Math.max(maxX, particle.x());
            minY = Math.min(minY, particle.y());
            maxY = Math.max(maxY, particle.y());
        }
        int count = result.config().particleCount();
        return new SimulationStatistics(
                (double) result.meetingCount() / count,
                sumX / count,
                sumY / count,
                minX,
                maxX,
                minY,
                maxY
        );
    }

    public void writeTo(JsonObject json) {
        json.put("meetingRate", meetingRate)
                .put("meanX", meanX)
                .put("meanY", meanY)
                .put("minX", minX)
                .put("maxX", maxX)
                .put("minY", minY)
                .put("maxY", maxY);
    }
}
