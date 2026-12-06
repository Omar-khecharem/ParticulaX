package particulax.json;

import java.util.ArrayList;
import java.util.List;

public final class JsonArray {

    private final List<String> values = new ArrayList<>();

    public JsonArray add(String value) {
        values.add(Json.quote(value));
        return this;
    }

    public JsonArray add(long value) {
        values.add(Long.toString(value));
        return this;
    }

    public JsonArray add(int value) {
        values.add(Integer.toString(value));
        return this;
    }

    public JsonArray add(double value) {
        values.add(Json.number(value));
        return this;
    }

    public JsonArray add(boolean value) {
        values.add(Boolean.toString(value));
        return this;
    }

    public JsonArray add(JsonObject value) {
        values.add(value.toJson());
        return this;
    }

    public JsonArray add(JsonArray value) {
        values.add(value.toJson());
        return this;
    }

    public JsonArray addNull() {
        values.add("null");
        return this;
    }

    public JsonArray addRaw(String rawJson) {
        values.add(rawJson);
        return this;
    }

    public String toJson() {
        if (values.isEmpty()) {
            return "[]";
        }
        StringBuilder builder = new StringBuilder();
        builder.append('[');
        for (int index = 0; index < values.size(); index++) {
            if (index > 0) {
                builder.append(',');
            }
            builder.append(values.get(index));
        }
        builder.append(']');
        return builder.toString();
    }
}
