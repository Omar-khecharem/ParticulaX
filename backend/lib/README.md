# Backend libraries

No external backend dependency is required at the scaffolding stage.

The HTTP server uses the native JDK `com.sun.net.httpserver.HttpServer` API and
JSON responses are serialized manually. Gson will only be added here if a future
feature genuinely needs it.
