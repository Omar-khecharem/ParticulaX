package particulax.dto;

import particulax.json.JsonObject;

public record ErrorResponse(String code, String message) {

    public static ErrorResponse of(String code, String message) {
        return new ErrorResponse(code, message);
    }

    public String toJson() {
        return new JsonObject()
                .put("error", new JsonObject()
                        .put("code", code)
                        .put("message", message))
                .toJson();
    }
}
