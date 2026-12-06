package particulax.server;

@FunctionalInterface
public interface ApiHandler {
    void handle(RequestContext context) throws Exception;
}
