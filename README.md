# Cieloroto · Widgets de escritorio (Windows)

Programa pequeño que pone en el escritorio una ventana con la pila de widgets de la app (https://app.cielorotocr.com/widgets.html).
Lo que muestran los widgets lo decide la página web (wgPanels() en planos/index.html), así que casi todos los cambios son solo web.

- `src/` C# WinForms (.NET Framework 4.8, ya viene en Windows 10/11) + WebView2. Las DLL de WebView2 van dentro del .exe.
- Primera vez: se copia a `%LOCALAPPDATA%\Cieloroto\Widgets`, crea acceso en el menú Inicio y arranca con Windows.
- Se actualiza solo: lee `windows-release/version.json` ({"v":"1.1","url":".../CielorotoWidgets.exe"}) al abrir y cada 6 h.
- GitHub Actions compila en cada push a esta rama y deja el .exe en la rama `windows-build`.
- Nunca fusionar ramas windows-* a main.

Para publicar una versión: subir `Ver` en Program.cs y `<Version>` en el .csproj, esperar el build, copiar el .exe y un version.json nuevo a la rama `windows-release`.
