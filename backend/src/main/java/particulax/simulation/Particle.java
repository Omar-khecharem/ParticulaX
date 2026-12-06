package particulax.simulation;

public record Particle(
        int index,
        double x,
        double y,
        double vx,
        double vy,
        double ax,
        double ay
) {

    public Particle {
        if (index < 0) {
            throw new IllegalArgumentException("index must not be negative");
        }
    }
}
