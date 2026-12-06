package particulax.dto;

import particulax.json.JsonObject;

public record ValidationCheck(String name, boolean passed, String details) {

    public JsonObject toJsonObject() {
        return new JsonObject()
                .put("name", name)
                .put("passed", passed)
                .put("details", details);
    }
}
