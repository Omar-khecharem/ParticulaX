package particulax;

import particulax.server.ApiServer;

import java.io.IOException;

public final class Main {

    private static final int DEFAULT_PORT = 8080;

    private Main() {
    }

    public static void main(String[] args) throws IOException {
        int port = resolvePort(args);
        ApiServer server = new ApiServer(port);
        Runtime.getRuntime().addShutdownHook(new Thread(server::close, "particulax-shutdown"));
        server.start();
        int actualPort = server.port();
        System.out.printf("ParticulaX API listening on http://localhost:%d%n", actualPort);
        System.out.println("Endpoints:");
        System.out.printf("  GET  http://localhost:%d/api/health%n", actualPort);
        System.out.printf("  POST http://localhost:%d/api/simulation/start%n", actualPort);
        System.out.printf("  GET  http://localhost:%d/api/simulation/{id}%n", actualPort);
        System.out.printf("  GET  http://localhost:%d/api/simulation/{id}/results%n", actualPort);
        System.out.printf("  POST http://localhost:%d/api/benchmark/run%n", actualPort);
        System.out.printf("  GET  http://localhost:%d/api/benchmark/{id}%n", actualPort);
        System.out.printf("  GET  http://localhost:%d/api/benchmark/{id}/results%n", actualPort);
        System.out.printf("  GET  http://localhost:%d/api/validation/{id}%n", actualPort);
    }

    private static int resolvePort(String[] args) {
        String configured = args.length > 0
                ? args[0]
                : System.getenv().getOrDefault("PARTICULAX_PORT", Integer.toString(DEFAULT_PORT));
        try {
            int port = Integer.parseInt(configured);
            if (port < 0 || port > 65535) {
                throw new NumberFormatException("port out of range");
            }
            return port;
        } catch (NumberFormatException exception) {
            System.err.printf("Invalid port '%s'. Using %d.%n", configured, DEFAULT_PORT);
            return DEFAULT_PORT;
        }
    }
}
