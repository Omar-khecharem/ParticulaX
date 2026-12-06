package particulax.dto;

import particulax.json.JsonObject;

public record HealthResponse(String status, String service, String version, String javaVersion) {

    public String toJson() {
        return new JsonObject()
                .put("status", status)
                .put("service", service)
                .put("version", version)
                .put("javaVersion", javaVersion)
                .toJson();
    }
}
