package particulax.json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class Json {

    private static final int MAX_DEPTH = 64;

    private Json() {
    }

    public static Map<String, Object> parseObject(String input) {
        Object value = new Parser(input).parse();
        if (!(value instanceof Map<?, ?> map)) {
            throw new IllegalArgumentException("JSON body must be an object");
        }
        Map<String, Object> object = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : map.entrySet()) {
            object.put((String) entry.getKey(), entry.getValue());
        }
        return object;
    }

    public static String quote(String value) {
        if (value == null) {
            throw new IllegalArgumentException("JSON string value must not be null");
        }
        StringBuilder builder = new StringBuilder(value.length() + 2);
        builder.append('"');
        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);
            switch (character) {
                case '"' -> builder.append("\\\"");
                case '\\' -> builder.append("\\\\");
                case '\b' -> builder.append("\\b");
                case '\f' -> builder.append("\\f");
                case '\n' -> builder.append("\\n");
                case '\r' -> builder.append("\\r");
                case '\t' -> builder.append("\\t");
                default -> {
                    if (character < 0x20) {
                        builder.append(String.format("\\u%04x", (int) character));
                    } else {
                        builder.append(character);
                    }
                }
            }
        }
        builder.append('"');
        return builder.toString();
    }

    public static String number(double value) {
        if (!Double.isFinite(value)) {
            throw new IllegalArgumentException("JSON numbers must be finite");
        }
        return Double.toString(value);
    }

    public static Map<String, Object> asObject(Object value, String description) {
        if (!(value instanceof Map<?, ?> map)) {
            throw new IllegalArgumentException(description + " must be a JSON object");
        }
        Map<String, Object> object = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : map.entrySet()) {
            object.put((String) entry.getKey(), entry.getValue());
        }
        return object;
    }

    public static List<Object> asArray(Object value, String description) {
        if (!(value instanceof List<?> list)) {
            throw new IllegalArgumentException(description + " must be a JSON array");
        }
        return new ArrayList<>(list);
    }

    public static String requiredString(Map<String, Object> object, String field) {
        Object value = object.get(field);
        if (value == null) {
            throw new IllegalArgumentException("Field '" + field + "' is required");
        }
        if (!(value instanceof String text)) {
            throw new IllegalArgumentException("Field '" + field + "' must be a string");
        }
        String trimmed = text.trim();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("Field '" + field + "' must not be empty");
        }
        return trimmed;
    }

    public static String optionalString(Map<String, Object> object, String field, String defaultValue) {
        Object value = object.get(field);
        if (value == null) {
            return defaultValue;
        }
        if (!(value instanceof String text)) {
            throw new IllegalArgumentException("Field '" + field + "' must be a string");
        }
        return text;
    }

    public static int optionalInt(Map<String, Object> object, String field, int defaultValue) {
        Object value = object.get(field);
        if (value == null) {
            return defaultValue;
        }
        long number = asLongValue(value, field);
        if (number < Integer.MIN_VALUE || number > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Field '" + field + "' is outside the integer range");
        }
        return (int) number;
    }

    public static long optionalLong(Map<String, Object> object, String field, long defaultValue) {
        Object value = object.get(field);
        if (value == null) {
            return defaultValue;
        }
        return asLongValue(value, field);
    }

    public static double optionalDouble(Map<String, Object> object, String field, double defaultValue) {
        Object value = object.get(field);
        if (value == null) {
            return defaultValue;
        }
        if (value instanceof Long number) {
            return number.doubleValue();
        }
        if (value instanceof Double number) {
            if (!Double.isFinite(number)) {
                throw new IllegalArgumentException("Field '" + field + "' must be finite");
            }
            return number;
        }
        throw new IllegalArgumentException("Field '" + field + "' must be a number");
    }

    public static List<String> optionalStringList(
            Map<String, Object> object,
            String field,
            List<String> defaultValue
    ) {
        Object value = object.get(field);
        if (value == null) {
            return defaultValue;
        }
        List<Object> items = asArray(value, "Field '" + field + "'");
        List<String> strings = new ArrayList<>(items.size());
        for (Object item : items) {
            if (!(item instanceof String text)) {
                throw new IllegalArgumentException("Field '" + field + "' must contain strings only");
            }
            strings.add(text);
        }
        return strings;
    }

    public static List<Integer> optionalIntList(
            Map<String, Object> object,
            String field,
            List<Integer> defaultValue
    ) {
        Object value = object.get(field);
        if (value == null) {
            return defaultValue;
        }
        List<Object> items = asArray(value, "Field '" + field + "'");
        List<Integer> numbers = new ArrayList<>(items.size());
        for (Object item : items) {
            long number = asLongValue(item, field);
            if (number < Integer.MIN_VALUE || number > Integer.MAX_VALUE) {
                throw new IllegalArgumentException("Field '" + field + "' contains an out-of-range integer");
            }
            numbers.add((int) number);
        }
        return numbers;
    }

    private static long asLongValue(Object value, String field) {
        if (value instanceof Long number) {
            return number;
        }
        if (value instanceof Double number) {
            if (!Double.isFinite(number) || number != Math.rint(number)) {
                throw new IllegalArgumentException("Field '" + field + "' must be an integer");
            }
            if (number < Long.MIN_VALUE || number > Long.MAX_VALUE) {
                throw new IllegalArgumentException("Field '" + field + "' is outside the long range");
            }
            return number.longValue();
        }
        throw new IllegalArgumentException("Field '" + field + "' must be a number");
    }

    private static final class Parser {

        private final String input;
        private int index;

        private Parser(String input) {
            if (input == null) {
                throw new IllegalArgumentException("JSON input must not be null");
            }
            this.input = input;
        }

        private Object parse() {
            skipWhitespace();
            if (atEnd()) {
                throw error("JSON body is empty");
            }
            Object value = parseValue(0);
            skipWhitespace();
            if (!atEnd()) {
                throw error("Unexpected trailing content");
            }
            return value;
        }

        private Object parseValue(int depth) {
            if (depth > MAX_DEPTH) {
                throw error("JSON nesting is too deep");
            }
            skipWhitespace();
            if (atEnd()) {
                throw error("Unexpected end of JSON");
            }
            char character = input.charAt(index);
            return switch (character) {
                case '{' -> parseObject(depth + 1);
                case '[' -> parseArray(depth + 1);
                case '"' -> parseString();
                case 't' -> parseLiteral("true", Boolean.TRUE);
                case 'f' -> parseLiteral("false", Boolean.FALSE);
                case 'n' -> parseLiteral("null", null);
                default -> {
                    if (character == '-' || (character >= '0' && character <= '9')) {
                        yield parseNumber();
                    }
                    throw error("Unexpected character '" + character + "'");
                }
            };
        }

        private Map<String, Object> parseObject(int depth) {
            expect('{');
            Map<String, Object> object = new LinkedHashMap<>();
            skipWhitespace();
            if (consume('}')) {
                return object;
            }
            while (true) {
                skipWhitespace();
                if (atEnd() || input.charAt(index) != '"') {
                    throw error("Object keys must be strings");
                }
                String key = parseString();
                skipWhitespace();
                expect(':');
                Object value = parseValue(depth);
                object.put(key, value);
                skipWhitespace();
                if (consume('}')) {
                    return object;
                }
                expect(',');
            }
        }

        private List<Object> parseArray(int depth) {
            expect('[');
            List<Object> array = new ArrayList<>();
            skipWhitespace();
            if (consume(']')) {
                return array;
            }
            while (true) {
                array.add(parseValue(depth));
                skipWhitespace();
                if (consume(']')) {
                    return array;
                }
                expect(',');
            }
        }

        private String parseString() {
            expect('"');
            StringBuilder builder = new StringBuilder();
            while (!atEnd()) {
                char character = input.charAt(index++);
                if (character == '"') {
                    return builder.toString();
                }
                if (character == '\\') {
                    if (atEnd()) {
                        throw error("Unterminated escape sequence");
                    }
                    char escaped = input.charAt(index++);
                    switch (escaped) {
                        case '"' -> builder.append('"');
                        case '\\' -> builder.append('\\');
                        case '/' -> builder.append('/');
                        case 'b' -> builder.append('\b');
                        case 'f' -> builder.append('\f');
                        case 'n' -> builder.append('\n');
                        case 'r' -> builder.append('\r');
                        case 't' -> builder.append('\t');
                        case 'u' -> builder.append(parseUnicode());
                        default -> throw error("Invalid escape sequence '\\" + escaped + "'");
                    }
                } else {
                    if (character < 0x20) {
                        throw error("Unescaped control character in string");
                    }
                    builder.append(character);
                }
            }
            throw error("Unterminated string");
        }

        private char parseUnicode() {
            if (index + 4 > input.length()) {
                throw error("Incomplete unicode escape");
            }
            int code = 0;
            for (int offset = 0; offset < 4; offset++) {
                char digit = input.charAt(index++);
                int value = Character.digit(digit, 16);
                if (value < 0) {
                    throw error("Invalid unicode escape");
                }
                code = (code << 4) | value;
            }
            return (char) code;
        }

        private Object parseNumber() {
            int start = index;
            if (consume('-')) {
                if (atEnd()) {
                    throw error("Invalid number");
                }
            }
            if (consume('0')) {
                if (!atEnd() && isDigit(input.charAt(index))) {
                    throw error("Leading zeroes are not allowed");
                }
            } else {
                requireDigits();
            }
            boolean floating = false;
            if (consume('.')) {
                floating = true;
                requireDigits();
            }
            if (consume('e') || consume('E')) {
                floating = true;
                consume('+');
                consume('-');
                requireDigits();
            }
            String token = input.substring(start, index);
            try {
                if (floating) {
                    return Double.parseDouble(token);
                }
                return Long.parseLong(token);
            } catch (NumberFormatException exception) {
                throw error("Invalid number '" + token + "'");
            }
        }

        private void requireDigits() {
            int start = index;
            while (!atEnd() && isDigit(input.charAt(index))) {
                index++;
            }
            if (start == index) {
                throw error("Expected a digit");
            }
        }

        private Object parseLiteral(String literal, Object value) {
            if (!input.startsWith(literal, index)) {
                throw error("Invalid literal");
            }
            index += literal.length();
            return value;
        }

        private void expect(char expected) {
            if (!consume(expected)) {
                throw error("Expected '" + expected + "'");
            }
        }

        private boolean consume(char expected) {
            if (!atEnd() && input.charAt(index) == expected) {
                index++;
                return true;
            }
            return false;
        }

        private void skipWhitespace() {
            while (!atEnd()) {
                char character = input.charAt(index);
                if (character == ' ' || character == '\t' || character == '\n' || character == '\r') {
                    index++;
                } else {
                    return;
                }
            }
        }

        private boolean atEnd() {
            return index >= input.length();
        }

        private IllegalArgumentException error(String message) {
            return new IllegalArgumentException(message + " at position " + index);
        }

        private static boolean isDigit(char character) {
            return character >= '0' && character <= '9';
        }
    }
}
