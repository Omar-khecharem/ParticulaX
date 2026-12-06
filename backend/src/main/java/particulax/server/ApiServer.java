package particulax.server;

import com.sun.net.httpserver.HttpServer;
import particulax.service.ParticulaXServices;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

public final class ApiServer implements AutoCloseable {

    private final HttpServer server;
    private final ExecutorService httpExecutor;
    private final ParticulaXServices services;
    private final AtomicBoolean closed = new AtomicBoolean();

    public ApiServer(int port) throws IOException {
        this(port, new ParticulaXServices(), true);
    }

    public ApiServer(int port, ParticulaXServices services) throws IOException {
        this(port, services, false);
    }

    private ApiServer(int port, ParticulaXServices services, boolean ownsServices) throws IOException {
        this.services = services;
        HttpServer createdServer = null;
        ExecutorService createdExecutor = null;
        try {
            createdServer = HttpServer.create(new InetSocketAddress(port), 0);

            AtomicInteger counter = new AtomicInteger();
            int httpThreads = Math.max(4, Runtime.getRuntime().availableProcessors() * 2);
            createdExecutor = Executors.newFixedThreadPool(httpThreads, runnable -> {
                Thread thread = new Thread(runnable, "particulax-http-" + counter.incrementAndGet());
                thread.setDaemon(true);
                return thread;
            });
            createdServer.setExecutor(createdExecutor);

            Router router = new Router();
            ApiRoutes.register(router, services);
            createdServer.createContext("/", router::handle);
        } catch (IOException | RuntimeException exception) {
            if (createdExecutor != null) {
                createdExecutor.shutdownNow();
            }
            if (createdServer != null) {
                createdServer.stop(0);
            }
            if (ownsServices) {
                services.close();
            }
            throw exception;
        }
        this.server = createdServer;
        this.httpExecutor = createdExecutor;
    }

    public void start() {
        server.start();
    }

    public int port() {
        return server.getAddress().getPort();
    }

    @Override
    public void close() {
        if (!closed.compareAndSet(false, true)) {
            return;
        }
        server.stop(0);
        httpExecutor.shutdownNow();
        try {
            httpExecutor.awaitTermination(5, TimeUnit.SECONDS);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
        services.close();
    }
}
