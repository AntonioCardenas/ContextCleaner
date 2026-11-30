<p align="center">
  <img src="media/banner.png" alt="Context Cleaner: libera espacio, reinicia el contexto de IA, conoce tus límites" width="900">
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner"><img src="https://vsmarketplacebadges.dev/version-short/yeoudev.contextcleaner.svg?label=VS%20Marketplace&color=0078d4" alt="Versión en Visual Studio Marketplace"></a>
  <a href="https://open-vsx.org/extension/yeoudev/contextcleaner"><img src="https://img.shields.io/open-vsx/dt/yeoudev/contextcleaner?label=descargas%20Open%20VSX&color=a60ee5" alt="Descargas en Open VSX"></a>
  <a href="LICENSE.md"><img src="https://img.shields.io/github/license/AntonioCardenas/ContextCleaner?color=64748b" alt="Licencia MIT"></a>
</p>

<p align="center">
  <b>Libera espacio en disco, reinicia el contexto de IA, revisa todos tus servidores MCP y sabe exactamente cuánto te queda de tu cuota de Claude Code y Antigravity.</b><br>
  Para VS Code, Cursor, Windsurf, Antigravity y VSCodium. Gratis, open source, sin telemetría.
</p>

<p align="center">
  <a href="#inicio-rápido">Inicio rápido</a> &nbsp;|&nbsp;
  <a href="#limpieza-segura-de-caché">Limpieza</a> &nbsp;|&nbsp;
  <a href="#medidor-de-uso-de-ia">Uso de IA</a> &nbsp;|&nbsp;
  <a href="#mcp-inspector">MCP Inspector</a> &nbsp;|&nbsp;
  <a href="#lo-que-nunca-se-toca">Seguridad</a> &nbsp;|&nbsp;
  <a href="#preguntas-frecuentes">Preguntas</a> &nbsp;|&nbsp;
  <a href="README.md">English</a>
</p>

---

## Por qué Context Cleaner

| Tu editor se llena poco a poco | Tus límites de IA parecen aleatorios | Tus servidores MCP están dispersos |
|---|---|---|
| Cache, Code Cache, GPUCache, código compilado, paquetes viejos de extensiones, logs y volcados de errores se acumulan en cada editor instalado. | Claude Code y Antigravity te cortan, pero ninguno te dice qué tan cerca estás ni cuándo se reinicia la ventana. | VS Code, Cursor, Windsurf, Antigravity, Claude Code y Gemini CLI guardan cada uno su propia configuración MCP. |
| **Escanea, mira los tamaños y borra solo lo que marques.** | **Tokens exactos y tu cuota real, aprendida de tus propios límites.** | **Una sola lista de todos los servidores, con interruptores.** |

## Inicio rápido

1. Instálala desde el [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner) o desde [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner) (Cursor, Windsurf, Antigravity, VSCodium), o ejecuta `ext install yeoudev.contextcleaner` en Quick Open.
2. Presiona **Ctrl+Alt+C** (**Cmd+Alt+C** en macOS) o haz clic en **Cleaner** en la barra de estado.
3. Elige **Clean Current IDE**. No se borra nada hasta que revises la lista y confirmes.

## Limpieza segura de caché

<p align="center"><img src="media/clean-scan.png" alt="Clean Current IDE muestra cada caché con su tamaño antes de borrar nada" width="760"></p>

- **Primero escanea.** Cada caché aparece con su tamaño real. Marcas lo que quieres borrar, confirmas una vez y Context Cleaner te dice cuánto espacio liberó.
- **Clean Current IDE** cubre el editor que estás usando: Cache, Code Cache, GPUCache, CachedData, paquetes de extensiones descargados, logs y reportes de errores.
- **Deep Clean** cubre todos los editores de la familia VS Code instalados, el agente de Antigravity, la caché de GitHub Copilot, las cachés de JetBrains, los modelos descargados de HuggingFace y PyTorch, y tus archivos temporales antiguos.
- **Lo pesado es opcional.** Los modelos descargados, los índices de JetBrains y los temporales aparecen desmarcados.
- **Clear Workspace Context** reinicia el estado guardado de extensiones, las sesiones de chat de IA y la memoria de agentes de un espacio de trabajo o de todos, cuando un asistente sigue trayendo contexto viejo.

## Medidor de uso de IA

<p align="center"><img src="media/ai-usage.png" alt="Panel de uso de IA con la ventana de 5 horas, la semana, el costo diario y el uso por modelo y proyecto" width="760"></p>

- **Números exactos.** El conteo de tokens sale directo de los logs que Claude Code y Antigravity guardan en tu equipo, sin duplicados.
- **Tu cuota real, aprendida automáticamente.** Cuando una herramienta reporta que llegaste a un límite, Context Cleaner registra cuánto habías usado en esa ventana y la hora exacta de reinicio que informó. Desde entonces, los porcentajes se miden contra tu cuota real y no contra una suposición.
- **Claude Code:** ventana actual de 5 horas, la semana, costo equivalente en la API y desglose por día, modelo y proyecto.
- **Antigravity:** modelos Gemini y modelos de terceros (Claude y otros) por separado, cada uno con su cuota, más el número de solicitudes del IDE de Antigravity.
- **De un vistazo:** el medidor de la barra de estado se pone amarillo al 80% y rojo al 95%.

<details>
<summary><b>Cómo se mantienen exactos los números</b></summary>

1. Claude Code guarda el uso de tokens de cada solicitud en `~/.claude/projects`. El agente de Antigravity lo guarda en `~/.gemini/antigravity`. Context Cleaner lee solo las líneas nuevas cada vez.
2. Ambas herramientas también registran cuándo llegas a un límite, por ejemplo "You've hit your 5-hour limit, resets 10pm" o "Individual quota reached. Resets in 4h12m".
3. Lo que usaste desde el inicio de esa ventana hasta el momento del límite es tu cuota real. La hora de reinicio fija la ventana con exactitud.
4. Mientras no se haya visto un límite, Claude Code usa una estimación del plan (marcada como tal) y Antigravity muestra solo los totales de tokens.

No se envía nada a ningún lado. El IDE de Antigravity no guarda el conteo de tokens en disco, así que solo se muestran sus solicitudes.
</details>

## MCP Inspector

<p align="center"><img src="media/mcp-inspector.png" alt="MCP Inspector lista los servidores de todas las herramientas, agrupados por archivo de configuración" width="760"></p>

- **Todas las configuraciones en una lista:** VS Code (usuario y espacio de trabajo), Cursor, Windsurf, Antigravity, Claude Code (usuario y proyecto), Claude Desktop, Gemini CLI, Cline y Roo Code.
- **Activa o desactiva servidores** donde la herramienta lo permite. Los comentarios y el formato de tus archivos JSON y JSONC se conservan tal cual.
- **Salta a la definición** de un servidor o copia su comando de inicio desde cualquier entrada.
- **Sabe en qué proyecto estás:** los servidores que corresponden al proyecto actual (Angular, React, Python, Go y más) aparecen marcados.

## También incluye

| Función | Qué hace |
|---|---|
| Session Manager | Respalda y restaura perfiles de navegador (Chrome, Edge, Brave, Opera), datos de la app de Antigravity y la configuración de los IDE de JetBrains |
| Browser Recordings | Borra las grabaciones del navegador de Antigravity ahora, o cada día o semana |
| Accesos en la barra de estado | Botones de un clic para las acciones que más usas |
| Guía de inicio | Un recorrido guiado en Bienvenida > Tutoriales |

## Lo que nunca se toca

Cada ruta se vuelve a revisar contra una lista protegida justo antes de borrarla.

| Se borra solo si lo marcas | Nunca se toca |
|---|---|
| Cachés del editor: Cache, Code Cache, GPUCache, CachedData, CachedExtensionVSIXs | Configuración, atajos, snippets y perfiles (`User/`) |
| Logs y reportes de errores del editor | Extensiones instaladas |
| Carpetas de caché de macOS de cada editor | Estado del espacio de trabajo, salvo con Clear Workspace Context |
| Caché y logs del agente de Antigravity | Conversaciones, brain, worktrees y knowledge de Antigravity |
| Caché de GitHub Copilot | Archivos de configuración MCP (`mcp.json`, `mcp_config.json`) |
| Cachés e índices de JetBrains (opcional) | Credenciales y tokens (`oauth_creds.json`, `token` de HuggingFace) |
| Modelos descargados de HuggingFace y PyTorch (opcional) | Perfiles de navegador, incluido el de Antigravity |
| Tus temporales de más de 2 días (opcional) | Local History de JetBrains |

## Editores y herramientas compatibles

| Editor o herramienta | Limpieza de caché | Limpiar contexto | Configuración MCP | Uso que se mide |
|---|:---:|:---:|:---:|:---:|
| VS Code y VS Code Insiders | Sí | Sí | Sí | |
| Cursor | Sí | Sí | Sí | |
| Windsurf | Sí | Sí | Sí | |
| Antigravity | Sí | Sí | Sí | Sí |
| VSCodium | Sí | Sí | Sí | |
| IDE de JetBrains | Deep Clean | | | |
| Claude Code | | | Sí | Sí |
| Claude Desktop, Gemini CLI, Cline, Roo Code | | | Sí | |

Todas las funciones, incluido el medidor de uso de IA, funcionan en cualquiera de estos editores en Windows, macOS y Linux (VS Code 1.90 o posterior).

<details>
<summary><b>Comandos</b></summary>

Abre la paleta de comandos y escribe **Context Cleaner**.

| Comando | Qué hace |
|---|---|
| Main Menu (Ctrl+Alt+C / Cmd+Alt+C) | Todas las funciones en un menú |
| Clean Current IDE | Escanea y limpia el editor que estás usando |
| Deep Clean (All IDEs and AI Tools) | Escanea y limpia todo lo compatible |
| Show AI Usage | Abre el panel de uso de IA |
| AI Usage: I Just Hit My Claude Limit | Ajusta tu presupuesto de Claude con el uso actual |
| MCP Inspector | Lista, activa y abre servidores MCP |
| Clear Workspace Context | Reinicia el estado de uno o de todos los espacios de trabajo |
| Session Manager (Backup and Restore) | Respalda o restaura perfiles |
| Browser Recordings | Borra o programa la limpieza de grabaciones de Antigravity |
| Get Started | Abre la guía de inicio |
</details>

<details>
<summary><b>Configuración</b></summary>

| Ajuste | Valor por defecto | Descripción |
|---|---|---|
| `contextcleaner.aiUsage.plan` | `pro` | Plan de Claude para la estimación inicial, hasta que se registre un límite real |
| `contextcleaner.aiUsage.weeklyResetDay` | `auto` | Día en que se reinicia tu límite semanal de Claude (`auto` lo aprende de Claude) |
| `contextcleaner.aiUsage.weeklyResetHour` | `0` | Hora del reinicio semanal |
| `contextcleaner.aiUsage.sessionBudgetUsd` | `0` | Tu propio presupuesto de 5 horas; `0` usa la cuota aprendida |
| `contextcleaner.aiUsage.weeklyBudgetUsd` | `0` | Tu propio presupuesto semanal; `0` usa la cuota aprendida |
| `contextcleaner.aiUsage.includeAntigravity` | `true` | Incluir el uso de Antigravity |
| `contextcleaner.aiUsage.showInStatusBar` | `true` | Mostrar el medidor en la barra de estado |
| `contextcleaner.aiUsage.claudeConfigDir` | | Carpeta de datos de Claude Code personalizada |
| `contextcleaner.aiUsage.refreshIntervalSeconds` | `60` | Cada cuánto se leen las líneas nuevas de los logs |
| `contextcleaner.clean.tempFileMinAgeDays` | `2` | Antigüedad mínima de los temporales que ofrece Deep Clean |
| `contextcleaner.statusBar.*` | | Muestra u oculta cada acceso de la barra de estado |
| `contextcleaner.ratingPrompt.enabled` | `true` | Pedir una valoración de vez en cuando tras una limpieza grande |
</details>

## Privacidad

Sin telemetría, sin cuentas, sin peticiones de red. Todo lo que muestra Context Cleaner se calcula con archivos que ya están en tu computadora.

## Preguntas frecuentes

<details>
<summary><b>¿Es seguro usarlo con el editor abierto?</b></summary>

Sí. Las cachés se reconstruyen solas, y los archivos en uso se omiten y se reportan. Para un resultado más limpio, reinicia el editor después.
</details>

<details>
<summary><b>¿Limpiar me cierra sesión o me quita extensiones?</b></summary>

No. Las credenciales, la configuración y las extensiones están en la lista protegida y nunca se ofrecen para borrar.
</details>

<details>
<summary><b>¿Qué tan preciso es el medidor de uso de IA?</b></summary>

El conteo de tokens es exacto: son los números que cada herramienta registró en cada solicitud. Los porcentajes se vuelven exactos para tu cuenta la primera vez que una herramienta reporta que llegaste a un límite. Antes de eso, Claude Code usa una estimación del plan (marcada como tal) y Antigravity muestra totales de tokens.
</details>

<details>
<summary><b>¿Por qué el IDE de Antigravity muestra solicitudes pero no tokens?</b></summary>

El IDE de Antigravity no guarda el conteo de tokens en disco. El agente y la CLI de Antigravity sí, así que su uso se cuenta con exactitud.
</details>

<details>
<summary><b>¿Funciona sin conexión, o en ventanas remotas y WSL?</b></summary>

Funciona completamente sin conexión. Limpia y mide el equipo donde se ejecuta el host de extensiones.
</details>

## Apoya el proyecto

Si Context Cleaner te liberó espacio o te salvó de un límite inesperado, puedes ayudar a que otros desarrolladores lo encuentren:

- [Dale una estrella en GitHub](https://github.com/AntonioCardenas/ContextCleaner)
- Valóralo en el [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner&ssr=false#review-details) o en [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner)
- Reporta una caché que no detectó o un formato MCP que no lee en [Issues](https://github.com/AntonioCardenas/ContextCleaner/issues), o comparte ideas en [Discussions](https://github.com/AntonioCardenas/ContextCleaner/discussions)

Las contribuciones son bienvenidas. Consulta [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

[MIT](LICENSE.md)
