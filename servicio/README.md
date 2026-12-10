# Servicio de Cieloroto (Cloudflare Workers, plan gratis)

- **Avisos** (Web Push) para Gotero: `POST /`
- **Revisión en vivo**: `GET /sala/<id>` (WebSocket, un Durable Object por revisión)

Cloudflare lo publica solo desde esta carpeta (Workers Builds, carpeta raíz `servicio`).
La llave privada de avisos no está aquí: va como Secret `VAPID_PRIVATE_JWK` en Cloudflare.
