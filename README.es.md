# Context Cleaner

**Libera espacio en disco, reinicia el contexto de IA, revisa todos tus servidores MCP y controla tu uso de Claude Code y Antigravity, sin salir de VS Code, Cursor, Windsurf o Antigravity.**

[![Visual Studio Marketplace](https://img.shields.io/visual-studio-marketplace/v/yeoudev.contextcleaner?label=VS%20Marketplace)](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
[![Instalaciones](https://img.shields.io/visual-studio-marketplace/i/yeoudev.contextcleaner?label=instalaciones)](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
[![Open VSX](https://img.shields.io/open-vsx/v/yeoudev/contextcleaner?label=Open%20VSX)](https://open-vsx.org/extension/yeoudev/contextcleaner)
[![Descargas en Open VSX](https://img.shields.io/open-vsx/dt/yeoudev/contextcleaner?label=descargas)](https://open-vsx.org/extension/yeoudev/contextcleaner)
[![Estrellas en GitHub](https://img.shields.io/github/stars/AntonioCardenas/ContextCleaner?style=flat&label=estrellas)](https://github.com/AntonioCardenas/ContextCleaner)
[![Licencia: MIT](https://img.shields.io/github/license/AntonioCardenas/ContextCleaner)](LICENSE.md)

![Context Cleaner](media/banner.png)

[Read in English](README.md)

## Instalación

- **VS Code:** [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
- **Cursor, Windsurf, Antigravity, VSCodium:** [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner)
- **Quick Open** (Ctrl+P / Cmd+P): `ext install yeoudev.contextcleaner`

Luego presiona **Ctrl+Alt+C** (**Cmd+Alt+C** en macOS) o haz clic en **Cleaner** en la barra de estado.

## Por qué

Los editores y las herramientas de IA acumulan gigabytes sin avisar: cachés del motor del navegador, código compilado en caché, paquetes de extensiones descargados, logs, volcados de errores, modelos descargados y estado por espacio de trabajo. Muchas veces esa es la verdadera causa de "VS Code ocupa demasiado espacio", "Cursor va lento" o de un asistente de IA que sigue arrastrando contexto viejo.

Context Cleaner encuentra ese desorden, te muestra exactamente cuánto ocupa y elimina solo lo que tú eliges. Nunca toca lo que guarda tu configuración, extensiones, credenciales, historial de chat o memoria de agentes.

## Funciones

### Limpieza de caché que escanea primero

- **Clean Current IDE** mide las cachés del editor que estás usando: Cache, Code Cache, GPUCache, CachedData, paquetes de extensiones descargados, logs y reportes de errores.
- **Deep Clean** cubre todos los editores de la familia VS Code instalados (VS Code, Insiders, VSCodium, Cursor, Windsurf, Antigravity), el agente de Antigravity, la caché de GitHub Copilot, las cachés de JetBrains, los modelos descargados de HuggingFace y PyTorch, y tus archivos temporales antiguos.
- Primero ves los tamaños reales, marcas lo que quieres borrar y confirmas una vez. Al final, Context Cleaner te dice cuánto espacio liberó.
- Lo pesado o lento de reconstruir (modelos descargados, índices de JetBrains, archivos temporales) aparece desmarcado.

### Medidor de uso de IA para Claude Code y Antigravity

![Panel de uso de IA](media/ai-usage.png)

- **Conteo exacto de tokens**, leído de los logs que estas herramientas ya guardan en tu equipo, sin duplicados.
- **Claude Code:** tu ventana actual de 5 horas y tu semana, costo equivalente en la API y desglose por día, modelo y proyecto.
- **Antigravity:** tokens de los modelos Gemini y de los modelos de terceros (Claude y otros), más el número de solicitudes del IDE de Antigravity.
- **Cuotas reales, aprendidas automáticamente.** Cuando Claude Code o Antigravity reportan que llegaste a un límite, Context Cleaner registra cuánto habías usado en ese momento y la hora exacta de reinicio que informó la herramienta. Desde entonces, los porcentajes se calculan contra tu cuota real, no contra una suposición.
- Un medidor compacto en la barra de estado se pone amarillo al 80% y rojo al 95%.

### MCP Inspector

Una sola lista con todos los servidores MCP configurados en tu equipo:

- VS Code (`mcp.json` de usuario y del espacio de trabajo), Cursor, Windsurf, Antigravity
- Claude Code (`~/.claude.json` y `.mcp.json` del proyecto), Claude Desktop, Gemini CLI
- Cline y Roo Code

Activa o desactiva servidores donde la herramienta lo permite. Los comentarios y el formato de tus archivos de configuración se conservan exactamente. Para cualquier servidor puedes saltar a su definición o copiar su comando de inicio. Los servidores relevantes para el proyecto actual (Angular, React, Python, Go y más) aparecen marcados.

### Limpiar el contexto del espacio de trabajo

Reinicia el estado guardado del espacio de trabajo actual, o de todos los espacios de trabajo en todos los editores instalados: datos de extensiones, sesiones de chat de IA y memoria de agentes. Útil cuando un asistente sigue trayendo contexto viejo o una extensión se queda en un estado incorrecto. Tu código y tu configuración global no se tocan.

### Session Manager

Respalda y restaura perfiles de navegador (Chrome, Edge, Brave, Opera), los datos de la app de Antigravity y la configuración de los IDE de JetBrains. Los respaldos "Light" guardan sesiones y preferencias en unos 20 MB.

### Grabaciones del navegador

Borra las grabaciones que guarda el agente de navegador de Antigravity, o programa una limpieza automática diaria o semanal.

## Qué se borra y qué nunca

| Se borra (solo si lo marcas) | Nunca se toca |
|---|---|
| Cachés del editor: Cache, Code Cache, GPUCache, CachedData, CachedExtensionVSIXs | Configuración, atajos, snippets, perfiles (`User/`) |
| Logs y reportes de errores del editor | Extensiones instaladas |
| Carpetas de caché de macOS de cada editor | Estado del espacio de trabajo (salvo con Clear Workspace Context) |
| Caché y logs del agente de Antigravity | Conversaciones, brain, worktrees y knowledge de Antigravity |
| Caché de GitHub Copilot | Archivos de configuración MCP (`mcp.json`, `mcp_config.json`) |
| Cachés e índices de JetBrains (opcional) | Credenciales y tokens (`oauth_creds.json`, `token` de HuggingFace) |
| Modelos descargados de HuggingFace y PyTorch (opcional) | Perfiles de navegador, incluido el de Antigravity |
| Tus archivos temporales de más de 2 días (opcional) | Local History de JetBrains |

Cada ruta se vuelve a revisar contra esta lista protegida justo antes de borrarla.

## Editores y herramientas compatibles

| Editor o herramienta | Limpieza de caché | Limpiar contexto | Configuración MCP | Uso que se mide |
|---|---|---|---|---|
| VS Code y VS Code Insiders | Sí | Sí | Sí | |
| Cursor | Sí | Sí | Sí | |
| Windsurf | Sí | Sí | Sí | |
| Antigravity | Sí | Sí | Sí | Sí |
| VSCodium | Sí | Sí | Sí | |
| IDE de JetBrains | Sí (Deep Clean) | | | |
| Claude Code | | | Sí | Sí |
| Claude Desktop, Gemini CLI, Cline, Roo Code | | | Sí | |

Todas las funciones, incluido el medidor de uso de IA, funcionan en cualquiera de estos editores en Windows, macOS y Linux (VS Code 1.90 o posterior). "Uso que se mide" indica de qué herramientas lee el medidor.

## Comandos

Abre la paleta de comandos y escribe **Context Cleaner**:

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

## Configuración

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
| `contextcleaner.clean.tempFileMinAgeDays` | `2` | Antigüedad mínima de los temporales que ofrece Deep Clean |
| `contextcleaner.statusBar.*` | | Muestra u oculta cada acceso directo de la barra de estado |
| `contextcleaner.ratingPrompt.enabled` | `true` | Pedir una valoración de vez en cuando tras una limpieza grande |

## Privacidad

Context Cleaner no tiene telemetría ni hace peticiones de red. El uso de IA se calcula con archivos que ya están en tu computadora, y no se sube nada a ningún lado.

## Preguntas frecuentes

**¿Es seguro usarlo con el editor abierto?**
Sí. Las cachés se reconstruyen solas. Los archivos en uso se omiten y se reportan. Para un resultado más limpio, reinicia el editor después.

**¿Qué tan preciso es el medidor de uso de IA?**
El conteo de tokens es exacto: son los números que cada herramienta registró en cada solicitud. Ni Claude ni Antigravity guardan tu cuota en disco, así que los porcentajes empiezan como estimación en Claude y como totales de tokens en Antigravity. La primera vez que una herramienta reporta que llegaste a un límite, Context Cleaner aprende tu cuota real y la hora exacta de reinicio a partir de ese evento.

**¿Por qué el IDE de Antigravity muestra solicitudes pero no tokens?**
El IDE de Antigravity no guarda el conteo de tokens en disco. El agente y la CLI de Antigravity sí lo hacen, así que su uso se cuenta con exactitud.

**¿Funciona sin conexión y en ventanas remotas o WSL?**
Funciona completamente sin conexión. Limpia el equipo donde se ejecuta el host de extensiones.

**¿Clean Current IDE me va a cerrar sesión en algo?**
No. Las credenciales, la configuración y las extensiones están en la lista protegida.

## Contribuir

Los issues y pull requests son bienvenidos. Consulta [CONTRIBUTING.md](CONTRIBUTING.md). Las ideas y preguntas van en [Discussions](https://github.com/AntonioCardenas/ContextCleaner/discussions).

Si Context Cleaner te ayudó a liberar espacio, una [estrella en GitHub](https://github.com/AntonioCardenas/ContextCleaner) o una valoración en el [Marketplace](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner&ssr=false#review-details) o en [Open VSX](https://open-vsx.org/extension/yeoudev/contextcleaner) ayuda a que otros desarrolladores la encuentren.

## Licencia

[MIT](LICENSE.md)
