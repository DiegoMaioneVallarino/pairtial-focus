# Validación v0.33.2

- 53/53 suites de dominio, agente y contratos estáticos superadas. Registro adjunto; las últimas correcciones de integración TSX se verificaron sintácticamente y se repitieron las pruebas focalizadas del visor, navegación y bridge.
- `npm ci --offline` bloqueado por ENOTCACHED (zustand 5.0.15); no se completó comprobación de tipos global, build Vite ni ejecución Electron.
- Validación pendiente en Windows: iniciar comando autorizado, verificar URL, interacción dentro del lienzo, cambio de tamaño, scroll/ocultación del visor, captura y miniatura, detener proceso, recuperar sesión y navegar a otra build. Probar también cierre durante carga y errores de conexión. El agente existente limita procesos a 120 segundos y la terminación de árboles de procesos Windows no se ha validado.
- No se añadieron dependencias ni se alteró el diseño del dashboard general o del menú (excepto indicador de versión). No hay capturas de prueba fabricadas.
