# Validación v0.34.1

- `npm test`: 56/56 suites aprobadas, 0 fallidas. La nueva suite prueba detección de cambios de dependencias, requisitos de comandos autorizados, estados de salida, ticket de ejecución único ligado a referencia y sintaxis TSX. No es una prueba de interacción Electron ni de instalación real de dependencias.
- `npm run build`: bloqueado por TS2688 (`vite/client`, `node`) en este entorno sin las dependencias exactas.
- No se ejecutó Electron. Verificar en Windows: importar ZIP con y sin cambios de manifiesto, cancelación, prueba fallida, referencia modificada por instalación, arranque del visor y captura. El límite de 120 s permanece.
- Se conserva el diseño global; el único cambio de Sidebar es el indicador de versión.
