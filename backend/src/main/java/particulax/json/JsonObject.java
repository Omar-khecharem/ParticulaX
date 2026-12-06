package particulax.json;

import java.util.LinkedHashMap;
import java.util.Map;

public final class JsonObject {

    private final Map<String, String> values = new LinkedHashMap<>();

    public JsonObject put(String name, String value) {
        values.put(name, Json.quote(value));
        return this;
    }

    public JsonObject put(String name, long value) {
        values.put(name, Long.toString(value));
        return this;
    }

    public JsonObject put(String name, int value) {
        values.put(name, Integer.toString(value));
        return this;
    }

    public JsonObject put(String name, double value) {
        values.put(name, Json.number(value));
        return this;
    }

    public JsonObject put(String name, boolean value) {
        values.put(name, Boolean.toString(value));
        return this;
    }

    public JsonObject put(String name, JsonObject value) {
        values.put(name, value.toJson());
        return this;
    }

    public JsonObject put(String name, JsonArray value) {
        values.put(name, value.toJson());
        return this;
    }

    public JsonObject putNull(String name) {
        values.put(name, "null");
        return this;
    }

    public JsonObject putRaw(String name, String rawJson) {
        values.put(name, rawJson);
        return this;
    }

    public String toJson() {
        if (values.isEmpty()) {
            return "{}";
        }
        StringBuilder builder = new StringBuilder();
        builder.append('{');
        boolean first = true;
        for (Map.Entry<String, String> entry : values.entrySet()) {
            if (!first) {
                builder.append(',');
            }
            first = false;
            builder.append(Json.quote(entry.getKey()));
            builder.append(':');
            builder.append(entry.getValue());
        }
        builder.append('}');
        return builder.toString();
    }
}
