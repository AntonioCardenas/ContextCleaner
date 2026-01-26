# ContextCleaner

**ContextCleaner** es una potente extensión para VS Code diseñada para ayudar a los desarrolladores a mantener un entorno de desarrollo limpio y eficiente. Va más allá de la simple eliminación de archivos temporales, ofreciendo herramientas avanzadas para gestionar el contexto del IDE, sesiones de navegador, configuraciones de red y configuración de IA.

## Características

### <img src="resources/icons/broom.svg" width="20" height="20" alt="broom"> System Cleaner (Limpiador del Sistema)
Mantén tu máquina de desarrollo funcionando sin problemas eliminando el desorden innecesario.
*   **Archivos Temporales**: Limpia los archivos temporales del sistema.
*   **Prefetch**: Borra datos de prefetch de Windows para mejorar potencialmente la privacidad/rendimiento.
*   **Rastros de Aplicaciones**: Apunta específicamente a la caché y rastros de herramientas de desarrollo como Antigravity, IDEs de JetBrains, VS Code y Cursor.
*   **Modo de Prueba (Dry Run)**: Previsualiza lo que se eliminará antes de tomar medidas.

### <img src="resources/icons/floppy-disk.svg" width="20" height="20" alt="save"> Session Manager (Gestor de Sesiones)
Gestiona y salvaguarda tus perfiles de navegador y aplicaciones.
*   **Copia de Seguridad**: Crea copias "Ligeras" (Cookies, Datos de Acceso, Preferencias) o "Completas" de tus perfiles de navegador (Chrome, Edge, Brave, Opera). También soporta copias de seguridad de Antigravity Desktop y configuraciones de IDEs JetBrains.
*   **Restauración**: Restaura fácilmente sesiones anteriores a su ubicación correcta.
*   **Enfoque en Privacidad**: Los nombres de archivo son sanitizados e incluyen marca de tiempo.

### <img src="resources/icons/globe.svg" width="20" height="20" alt="globe"> Region Inspector (Inspector de Región)
Verifica la configuración de tu entorno de navegador y red.
*   **Comprobación de Fugas IP**: Pre-chequeo opcional para verificar tu IP pública y fugas WebRTC.
*   **Verificación de Región**: Lanza perfiles de navegador específicos a la página de asociación de país de Google para verificar cómo los servicios perciben tu ubicación.

### <img src="resources/icons/trash.svg" width="20" height="20" alt="trash"> Context Cleaner (Limpiador de Contexto)
Gestiona la "memoria" de tu IDE para arreglar errores de estado o liberar espacio.
*   **Espacio de Trabajo Actual**: Borra datos/estado de extensiones para el proyecto abierto actualmente.
*   **Todos los Espacios de Trabajo**: Realiza un "Restablecimiento de Fábrica" del almacenamiento de extensiones para *todos* los proyectos que se hayan abierto alguna vez.

### <img src="resources/icons/plugs-connected.svg" width="20" height="20" alt="mcp"> MCP Inspector (Inspector MCP)
Depura e inspecciona tu configuración del Protocolo de Contexto de Modelos (MCP).
*   **Lector de Configuración**: Lee configuraciones MCP de Claude Desktop, Antigravity (Gemini CLI) e IDEs de JetBrains.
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
*   `ContextCleaner: System Cleaner` - Ejecutar utilidades de limpieza de archivos.
*   `ContextCleaner: Session Manager` - Copiar o restaurar perfiles.
*   `ContextCleaner: Region Inspector` - Verificar estado de región/IP.
*   `ContextCleaner: Clear Workspace Context` - Restablecer almacenamiento del IDE.
*   `ContextCleaner: Show Active MCPs` - Inspeccionar configuraciones de servidores MCP.

## Requisitos

*   **VS Code**: Versión 1.80.0 o superior.
*   **Sistema Operativo**: Windows, macOS o Linux (algunas funciones como el Restablecimiento de Red varían según el SO).

## Configuración de la Extensión

No se requiere configuración adicional. La extensión detecta automáticamente los navegadores instalados y las rutas estándar.

## Problemas Conocidos

*   **Restablecimiento de Red en macOS/Linux**: Algunos comandos (como vaciar DNS) pueden requerir `sudo` y no pueden ejecutarse automáticamente desde VS Code. La extensión proporcionará el comando para ejecutar en tu terminal.
*   **Bloqueo de Navegador**: Asegúrate de que los navegadores estén completamente cerrados antes de restaurar un perfil para evitar errores de bloqueo de archivos.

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
