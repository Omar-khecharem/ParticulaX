package particulax.dto;

import particulax.json.JsonArray;
import particulax.json.JsonObject;

import java.util.List;

public record ValidationResponse(
        String id,
        String kind,
        String status,
        SimulationConfigDto config,
        List<ValidationCheck> checks,
        Double ecartMax,
        boolean allPassed,
        String generatedAt
) {

    public JsonObject toJsonObject() {
        JsonArray checksJson = new JsonArray();
        for (ValidationCheck check : checks) {
            checksJson.add(check.toJsonObject());
        }
        JsonObject json = new JsonObject()
                .put("id", id)
                .put("kind", kind)
                .put("status", status)
                .put("config", config.toJsonObject())
                .put("checks", checksJson)
                .put("allPassed", allPassed)
                .put("generatedAt", generatedAt);
        if (ecartMax == null) {
            json.putNull("ecartMax");
        } else {
            json.put("ecartMax", ecartMax);
        }
        return json;
    }

    public String toJson() {
        return toJsonObject().toJson();
    }
}
