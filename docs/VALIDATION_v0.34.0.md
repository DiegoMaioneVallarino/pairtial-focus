# Validación v0.34.0

- Base: ZIP v0.33.3. 55/55 suites ejecutadas con Node y TypeScript global; la nueva suite comprueba cableado estático y sintaxis TSX, no eventos reales de interfaz. Tras ajustar la comprobación opcional de comandos se repitió esa suite correctamente.
- `npm run build`: bloqueado por TS2688 (faltan tipos `vite/client` y `node`). No se certifica compilación completa ni ejecución Electron.
- Prueba manual pendiente: abrir proyecto vinculado, Nueva build, arrastrar ZIP, revisar rutas y diferencias, soltar antes de 1100 ms (sin escritura), mantener pulsado, comprobar respaldo y hashes, ejecutar suite autorizada y volver al visor. Repetir con proceso activo y referencia obsoleta; verificar bloqueo. Probar cancelación y ausencia de configuración de comandos.
- Cambios acotados a Workspace/importador, estado de operaciones y versiones. Dashboard y Pearl originales intactos; sidebar solo número de versión.
- No es un sandbox: la escritura confirmada afecta la raíz vinculada y conserva respaldo. Sin eliminación de archivos, instalación automática de dependencias, rollback automático ni integración Git remota. Los tests de código importado deben ser de confianza.
