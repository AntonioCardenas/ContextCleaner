# Context Cleaner

[Read in English](./README.md)

[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/yeoudev.contextcleaner?label=VS%20Code%20Marketplace&logo=visual-studio-code)](https://marketplace.visualstudio.com/items?itemName=yeoudev.contextcleaner)
[![Open VSX](https://img.shields.io/open-vsx/v/yeoudev/contextcleaner?label=Open%20VSX&logo=eclipse-ide)](https://open-vsx.org/extension/yeoudev/contextcleaner)

**Context Cleaner** es una potente extensión para VS Code diseñada para ayudar a los desarrolladores a mantener un entorno de desarrollo limpio y eficiente. Va más allá de la simple eliminación de archivos temporales, ofreciendo herramientas avanzadas para gestionar el contexto del IDE, sesiones de navegador, configuraciones de red y configuración de IA.

## Características

### <img src="resources/icons/broom.svg" width="20" height="20" alt="broom"> System Cleaner (Limpiador del Sistema)
Mantén tu máquina de desarrollo funcionando sin problemas eliminando el desorden innecesario.
*   **Limpieza Específica (Targeted)**: Detecta automáticamente si estás usando VS Code, Cursor o Antigravity y limpia *solo* los archivos relevantes para esa herramienta.
*   **Limpieza Profunda (Deep Clean)**: Opción para realizar una limpieza completa de todos los rastros de herramientas de desarrollo en el sistema.
*   **Alternar Vista (View Mode)**: **¡NUEVO!** Cambia fácilmente entre "Modo Compacto" (solo Barra de Estado) y "Modo Barra Lateral" (Activity Bar) usando el icono `$(layout)` en el encabezado o la barra de estado.
*   **Archivos Temporales**: Limpia los archivos temporales del sistema (se salta en modo "Específico" por seguridad).
*   **Prefetch**: Borra datos de prefetch de Windows para mejorar potencialmente la privacidad/rendimiento.
*   **Rastros de Aplicaciones**: Apunta específicamente a la caché y rastros de herramientas de desarrollo como Antigravity, IDEs de JetBrains, VS Code y Cursor.
*   **Protecciones Inteligentes**: Protege automáticamente archivos de configuración sensibles (como `antigravity/knowledge` y `user_settings`) contra el borrado accidental.
*   **Modo "Solo Analizar" Seguro**: Un verdadero modo de prueba que garantiza cero pérdida de datos mientras te permite previsualizar exactamente qué se limpiará.

### <img src="resources/icons/globe.svg" width="20" height="20" alt="globe"> Browser Recordings (Grabaciones de Navegador)
Gestiona las grabaciones creadas por el navegador interno (Antigravity).
*   **Gestionar**: Visualiza y elimina grabaciones para liberar espacio.
*   **Programar**: Configura la eliminación automática (Diaria o Semanal) de las grabaciones de días anteriores.

### <img src="resources/icons/floppy-disk.svg" width="20" height="20" alt="save"> Session Manager (Gestor de Sesiones)
Gestiona y salvaguarda tus perfiles de navegador y aplicaciones.
*   **Copia de Seguridad**: Crea copias "Ligeras" (Cookies, Datos de Acceso, Preferencias) o "Completas" de tus perfiles de navegador (Chrome, Edge, Brave, Opera). También soporta copias de seguridad de Antigravity Desktop y configuraciones de IDEs JetBrains.
*   **Restauración**: Restaura fácilmente sesiones anteriores a su ubicación correcta.
*   **Enfoque en Privacidad**: Los nombres de archivo son sanitizados e incluyen marca de tiempo.

### <img src="resources/icons/trash.svg" width="20" height="20" alt="trash"> Context Cleaner (Limpiador de Contexto)
Gestiona la "memoria" de tu IDE para arreglar errores de estado o liberar espacio.
*   **Espacio de Trabajo Actual**: Borra datos/estado de extensiones para el proyecto abierto actualmente.
*   **Todos los Espacios de Trabajo**: Realiza un "Restablecimiento de Fábrica" del almacenamiento de extensiones para *todos* los proyectos que se hayan abierto alguna vez.

### <img src="resources/icons/plugs-connected.svg" width="20" height="20" alt="mcp"> MCP Inspector (Inspector MCP)
Depura e inspecciona tu configuración del Protocolo de Contexto de Modelos (MCP).
*   **Lector de Configuración**: Lee configuraciones MCP de Claude Desktop, Antigravity (Gemini CLI) e IDEs de JetBrains.
*   **Gestión Activa**: Habilita o deshabilita servidores MCP directamente desde la interfaz de la extensión. Los cambios se guardan automáticamente en tus archivos de configuración.
*   **Actualización Rápida**: Re-escanea instantáneamente todos tus archivos de configuración con un solo clic desde la barra lateral.
*   **Consciente del Espacio de Trabajo**: Filtra MCPs por relevancia a tu proyecto actual (Angular, React, Python, etc.).
*   **Exportar Comando**: Selecciona un servidor para copiar su comando de lanzamiento al portapapeles para pruebas o ejecución manual.

## IDEs y Herramientas Soportadas

| IDE/Herramienta | Limpiador | Gestor de Sesiones | Inspector MCP |
|-----------------|-----------|-------------------|---------------|
| VS Code | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> |
| Cursor | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> |
| Antigravity (Gemini) | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> |
| WebStorm / JetBrains | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> | <img src="resources/icons/check-circle.svg" width="16" height="16" alt="sí"> |

## Comandos

Accede a estas funciones a través de la Paleta de Comandos (`Ctrl+Shift+P` o `Cmd+Shift+P`):

*   `ContextCleaner: Main Menu` - Abrir el panel central.
*   `ContextCleaner: Clean Current IDE` - **¡NUEVO!** Limpia inteligentemente solo la herramienta que estás usando.
*   `ContextCleaner: Deep Clean` - Borra rastros de TODAS las herramientas de desarrollo instaladas.
*   `ContextCleaner: Toggle View Mode` - Alternar entre modo Compacto y Barra Lateral.
*   `ContextCleaner: Browser Recordings` - Gestionar o programar la eliminación de grabaciones del navegador.
*   `ContextCleaner: System Cleaner` - (Legacy) Ejecutar utilidades de limpieza avanzadas.
*   `ContextCleaner: Session Manager` - Copiar o restaurar perfiles.
*   `ContextCleaner: Clear Workspace Context` - Restablecer almacenamiento del IDE.
*   `ContextCleaner: Show Active MCPs` - Inspeccionar configuraciones de servidores MCP.

## Requisitos

*   **VS Code**: Versión 1.80.0 o superior.
*   **Sistema Operativo**: Windows, macOS o Linux.

## Configuración de la Extensión

Puedes personalizar los atajos de la **Barra de Estado** en la configuración de VS Code:

*   `contextcleaner.statusBar.showMainMenu`: Mostrar/Ocultar el atajo del menú principal (Predeterminado: true)
*   `contextcleaner.statusBar.showCleanCurrent`: Mostrar/Ocultar botón directo de "Limpiar Actual" (Predeterminado: false)
*   `contextcleaner.statusBar.showCleanAll`: Mostrar/Ocultar botón directo de "Limpieza Profunda" (Predeterminado: false)
*   `contextcleaner.statusBar.showBrowserRecordings`: Mostrar/Ocultar botón de "Grabaciones" (Predeterminado: false)
*   `contextcleaner.statusBar.showSessionManager`: Mostrar/Ocultar botón de "Copia de Seguridad" (Predeterminado: false)

---

## Licencia

Este proyecto es de código abierto.

### Atribución de Iconos

Este proyecto utiliza iconos de [Phosphor Icons](https://phosphoricons.com/).

> **Phosphor Icons** - Licencia MIT
> 
> Copyright (c) 2023 Phosphor Icons
> 
> Se concede permiso, de forma gratuita, a cualquier persona que obtenga una copia de este software y los archivos de documentación asociados (el "Software"), para utilizar el Software sin restricciones, incluyendo sin limitación los derechos de usar, copiar, modificar, fusionar, publicar, distribuir, sublicenciar y/o vender copias del Software.

---

**¡Disfruta de un contexto más limpio!**
