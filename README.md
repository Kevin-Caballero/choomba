# choom

CLI interactiva para auditar código fuente usando modelos de IA **locales** vía [Ollama](https://ollama.com), corriendo en Docker. Sin nube, sin telemetría, sin enviar tu código a ningún servidor externo.

> Sitio del proyecto: [`docs/index.html`](docs/index.html). Para publicarlo en GitHub Pages: *Settings → Pages → Source: branch `main`, carpeta `/docs`*.

## Características

- **Multi-lenguaje**: TypeScript, JavaScript, Python, Go, Java, Ruby, PHP, C# (`.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.go`, `.java`, `.rb`, `.php`, `.cs`).
- **3 dimensiones de análisis**:
  - **Code Smells, SOLID y Mantenibilidad** — complejidad, nomenclatura, funciones largas, principios de diseño, comentarios `TODO`/`FIXME` como deuda técnica.
  - **Seguridad y Buenas Prácticas** — secretos/credenciales hardcodeadas, inyecciones, fallos lógicos.
  - **Optimización de Rendimiento** — operaciones bloqueantes, algoritmos ineficientes, mal manejo de recursos.
- **Caché local por archivo**: hash SHA-256 del contenido; re-auditar código sin cambios es instantáneo, no vuelve a llamar al modelo.
- **GPU opcional**: detecta GPU NVIDIA, verifica acceso real desde Docker, y la usa automáticamente si está disponible (acelera ~20-30x sobre CPU).
- **Setup automático**: levanta el contenedor Ollama y descarga el modelo (`qwen2.5-coder:7b`) sin que tengas que tocar Docker a mano.
- **Cancelable**: `Ctrl+C` en cualquier momento corta limpio (cierra procesos hijo, restaura el cursor del terminal).

## Requisitos

- Node.js ≥ 18.18
- Docker (corriendo)
- ~5 GB libres para el modelo (`qwen2.5-coder:7b`)

## Instalación

```bash
npm install -g choomba-audit
```

## Uso

Desde el directorio que querés auditar:

```bash
choom
```

La primera vez:
1. Te pregunta si querés usar tu GPU (si detecta una NVIDIA) y verifica que Docker pueda acceder a ella.
2. Levanta el contenedor Ollama y descarga el modelo.
3. Te pide el directorio a escanear y las dimensiones de análisis.
4. Audita cada archivo, mostrando una barra de progreso en vivo, y al final un resumen con tabla de hallazgos.

Resultados ya cacheados (mismo archivo, mismo hash, misma dimensión) se devuelven al instante sin llamar a Ollama.

### Opciones de línea de comandos

```bash
choom --clear-cache[=<dir>]   # borra .choom-cache.json (por defecto: directorio actual)
choom --reset-config          # borra la preferencia de GPU guardada, vuelve a preguntar
choom --help                  # muestra esta ayuda
```

## Desarrollo

```bash
npm install
npm run dev      # corre con tsx, sin compilar
npm run build     # compila a dist/
npm link          # expone el comando `choom` global apuntando a este repo
```

## Arquitectura

```
src/
├── index.ts              # entry point, flujo interactivo (@clack/prompts)
├── core/
│   ├── types.ts           # tipos compartidos (AnalysisDimension, AuditConfig...)
│   ├── language.ts        # detección de lenguaje + patrón glob multi-extensión
│   ├── scanner.ts          # escaneo de archivos fuente
│   ├── runner.ts           # orquesta el análisis (concurrencia, caché, prompts)
│   ├── cache.ts            # ChoomCache: persistencia + hash SHA-256
│   ├── config.ts           # preferencias del usuario (GPU) en ~/.choomba-audit
│   └── cancellation.ts     # manejo centralizado de Ctrl+C
├── services/
│   ├── ollama.service.ts   # HTTP a Ollama, parseo de respuesta JSON
│   └── docker.service.ts   # levanta/gestiona el contenedor Ollama (GPU/CPU)
├── prompts/
│   └── builder.ts          # construye el prompt dinámico por dimensión + lenguaje
└── ui/
    ├── theme.ts, mascot.ts, progress.ts, report.ts  # estética del CLI
```

## Caché

Cada resultado se guarda en `.choom-cache.json`, en la raíz del directorio analizado, con clave `ruta::dimensión` y el hash SHA-256 del contenido del archivo en el momento del análisis. Si el archivo cambia, el hash no coincide y se vuelve a auditar. Podés borrar ese archivo para forzar una auditoría completa.

## Licencia

MIT
