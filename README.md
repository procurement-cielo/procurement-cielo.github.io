# Cieloroto para Android

App Android de https://app.cielorotocr.com/ (Trusted Web Activity: la misma app web a pantalla completa, con el Chrome del teléfono)
más el widget de pantalla de inicio **Cieloroto · Hoy** (mis tareas de Gotero y las reuniones de hoy y mañana).

- La app genera un token al abrirse y abre la web con `?wg=<token>`. La web guarda el token y envía un resumen a
  `servicio` (`POST /wg/put`); el widget lo lee con `GET /wg/get?t=<token>` cada 15 min, al tocar ↻ y poco después de usar la app.
- Esta rama no se publica en el sitio. GitHub Actions compila el APK sin firmar; se firma aparte con la llave del estudio
  (no está en el repositorio).
- Para quitar la barra de dirección, `app.cielorotocr.com/.well-known/assetlinks.json` debe tener la huella SHA-256 de esa llave.
