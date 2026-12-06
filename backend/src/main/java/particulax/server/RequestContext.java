package particulax.server;

import com.sun.net.httpserver.HttpExchange;
import particulax.dto.ErrorResponse;
import particulax.json.Json;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public final class RequestContext {

    private static final int MAX_BODY_BYTES = 1_048_576;

    private final HttpExchange exchange;
    private final Map<String, String> pathParams = new HashMap<>();
    private boolean responded;

    RequestContext(HttpExchange exchange) {
        this.exchange = exchange;
    }

    public String method() {
        return exchange.getRequestMethod();
    }

    public String path() {
        return exchange.getRequestURI().getPath();
    }

    public String pathParam(String name) {
        String value = pathParams.get(name);
        if (value == null) {
            throw new IllegalStateException("Missing path parameter '" + name + "'");
        }
        return value;
    }

    void pathParams(Map<String, String> params) {
        pathParams.clear();
        pathParams.putAll(params);
    }

    public Map<String, Object> readJsonObject() throws IOException {
        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        if (contentType != null) {
            String normalized = contentType.toLowerCase(Locale.ROOT);
            if (!normalized.startsWith("application/json") && !normalized.startsWith("text/json")) {
                throw ApiException.unsupportedMediaType("Content-Type must be application/json");
            }
        }

        byte[] body;
        try (InputStream input = exchange.getRequestBody()) {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > MAX_BODY_BYTES) {
                    throw ApiException.payloadTooLarge("Request body exceeds " + MAX_BODY_BYTES + " bytes");
                }
                output.write(buffer, 0, read);
            }
            body = output.toByteArray();
        }

        String text = new String(body, StandardCharsets.UTF_8).trim();
        if (text.isEmpty()) {
            throw ApiException.badRequest("Request body is required");
        }
        try {
            return Json.parseObject(text);
        } catch (IllegalArgumentException exception) {
            throw ApiException.badRequest("Invalid JSON: " + exception.getMessage());
        }
    }

    public void setHeader(String name, String value) {
        exchange.getResponseHeaders().set(name, value);
    }

    public void sendJson(int status, String body) throws IOException {
        if (responded) {
            return;
        }
        byte[] payload = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.sendResponseHeaders(status, payload.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(payload);
        } finally {
            responded = true;
            exchange.close();
        }
    }

    public void sendNoContent() throws IOException {
        if (responded) {
            return;
        }
        responded = true;
        try {
            exchange.sendResponseHeaders(204, -1);
        } finally {
            exchange.close();
        }
    }

    public void sendError(int status, String code, String message) throws IOException {
        sendJson(status, ErrorResponse.of(code, message).toJson());
    }

    boolean responded() {
        return responded;
    }

    void close() {
        exchange.close();
    }
}
