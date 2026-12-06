package particulax.server;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.Headers;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class Router {

    private final List<Route> routes = new ArrayList<>();

    public void get(String pattern, ApiHandler handler) {
        add("GET", pattern, handler);
    }

    public void post(String pattern, ApiHandler handler) {
        add("POST", pattern, handler);
    }

    public void add(String method, String pattern, ApiHandler handler) {
        String normalizedMethod = method.toUpperCase(Locale.ROOT);
        if (normalizedMethod.isEmpty()) {
            throw new IllegalArgumentException("HTTP method must not be empty");
        }
        List<String> segments = splitPath(pattern);
        int staticSegments = 0;
        for (String segment : segments) {
            if (!isParameter(segment)) {
                staticSegments++;
            }
        }
        routes.add(new Route(normalizedMethod, List.copyOf(segments), staticSegments, handler));
    }

    public void handle(HttpExchange exchange) throws IOException {
        RequestContext context = new RequestContext(exchange);
        applyCors(exchange);
        try {
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                context.sendNoContent();
                return;
            }

            List<String> path = splitPath(exchange.getRequestURI().getPath());
            List<RouteMatch> matches = new ArrayList<>();
            for (Route route : routes) {
                Map<String, String> params = match(route, path);
                if (params != null) {
                    matches.add(new RouteMatch(route, params));
                }
            }

            if (matches.isEmpty()) {
                context.sendError(404, "not_found", "Route not found");
                return;
            }

            String method = exchange.getRequestMethod().toUpperCase(Locale.ROOT);
            int maxStaticSegments = -1;
            for (RouteMatch match : matches) {
                maxStaticSegments = Math.max(maxStaticSegments, match.route.staticSegments);
            }

            Set<String> allowed = new LinkedHashSet<>();
            for (RouteMatch match : matches) {
                if (match.route.staticSegments != maxStaticSegments) {
                    continue;
                }
                allowed.add(match.route.method);
                if (match.route.method.equals(method)) {
                    context.pathParams(match.params);
                    match.route.handler.handle(context);
                    return;
                }
            }

            allowed.add("OPTIONS");
            exchange.getResponseHeaders().set("Allow", String.join(", ", allowed));
            context.sendError(405, "method_not_allowed", "Method not allowed for this route");
        } catch (ApiException exception) {
            if (!context.responded()) {
                context.sendError(exception.status(), exception.code(), exception.getMessage());
            }
        } catch (IllegalArgumentException exception) {
            if (!context.responded()) {
                context.sendError(400, "invalid_request", exception.getMessage());
            }
        } catch (Exception exception) {
            System.err.println("Unhandled API error: " + exception);
            exception.printStackTrace(System.err);
            if (!context.responded()) {
                context.sendError(500, "internal_error", "Unexpected server error");
            }
        } finally {
            if (!context.responded()) {
                context.close();
            }
        }
    }

    private static void applyCors(HttpExchange exchange) {
        Headers headers = exchange.getResponseHeaders();
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type, Accept");
        headers.set("Access-Control-Max-Age", "86400");
    }

    private static Map<String, String> match(Route route, List<String> path) {
        if (route.segments.size() != path.size()) {
            return null;
        }
        Map<String, String> params = new HashMap<>();
        for (int index = 0; index < route.segments.size(); index++) {
            String patternSegment = route.segments.get(index);
            String pathSegment = path.get(index);
            if (isParameter(patternSegment)) {
                if (pathSegment.isEmpty()) {
                    return null;
                }
                params.put(parameterName(patternSegment), pathSegment);
            } else if (!patternSegment.equals(pathSegment)) {
                return null;
            }
        }
        return params;
    }

    private static boolean isParameter(String segment) {
        return segment.length() >= 3
                && segment.charAt(0) == '{'
                && segment.charAt(segment.length() - 1) == '}';
    }

    private static String parameterName(String segment) {
        return segment.substring(1, segment.length() - 1);
    }

    private static List<String> splitPath(String path) {
        String normalized = path == null ? "" : path;
        while (normalized.length() > 1 && normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        if (normalized.isEmpty() || normalized.equals("/")) {
            return List.of();
        }
        String withoutLeadingSlash = normalized.startsWith("/") ? normalized.substring(1) : normalized;
        String[] parts = withoutLeadingSlash.split("/", -1);
        List<String> segments = new ArrayList<>(parts.length);
        for (String part : parts) {
            segments.add(part);
        }
        return segments;
    }

    private record Route(String method, List<String> segments, int staticSegments, ApiHandler handler) {
    }

    private record RouteMatch(Route route, Map<String, String> params) {
    }
}
