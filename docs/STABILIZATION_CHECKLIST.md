# Checklist de estabilización — reprogramada a v0.32.0

La revisión de UX acordada tras v0.29.3 sustituye la estabilización originalmente prevista para v0.30.0. Se conservan los criterios pendientes; no son resultados de pruebas.

Estado: pendiente. La v0.29.3 cierra las 32 entregas del roadmap funcional, no certifica estabilidad. Ejecutar primero sobre un proyecto descartable y conservar copias independientes.

## Compilación y pruebas
- [ ] `npm ci` con red habilitada y una versión Node compatible con el lockfile.
- [ ] `npm run build` (TypeScript y Vite); corregir todos los errores de compilación.
- [ ] `npm run lint`; clasificar y resolver los errores reales antes de publicar.
- [ ] Ejecutar las suites Node de `tests/` (excepto los generadores `*-browser.cjs`, que requieren el navegador); repetir las pruebas HTTP en Windows.
- [ ] Ejecutar comprobadores IndexedDB en Chrome/Edge, comprobar recarga, permisos, cuota, recuperación y persistencia de adjuntos/snapshots.

## Recorrido integral de aceptación
- [ ] Crear proyecto, importar los tres documentos, revisar contexto y vincular carpeta.
- [ ] Preparar contexto selectivo, importar entrega ZIP tradicional y otra con protocolo v1, revisar diferencias.
- [ ] Respaldar y aplicar archivos en copia de proyecto; verificar hashes y restauración.
- [ ] Simular interrupción del agente y recuperar el original; comprobar bloqueo y respaldo.
- [ ] Resolver conflicto con cambios locales y confirmar snapshot resultante.
- [ ] Ejecutar una prueba correcta y una fallida mediante comandos autorizados; cancelar y revisar evidencias.
- [ ] Vincular requisitos/capacidades y verificar cobertura, arquitectura y regresiones.
- [ ] Revisar Git, stage/unstage, commit y cambio de rama sobre repositorio descartable.
- [ ] Revisar eventos, analítica, Sense y modelo causal con registros vacíos, parciales e históricos.
- [ ] Validar Dashboard, Agenda, navegación, layouts, teclado y gestos; probar recarga y cambio de proyecto.

## Criterio de publicación
- [ ] Sin bloqueos de compilación, pérdida de datos ni operaciones destructivas inesperadas.
- [ ] Recorrido integral y recuperación comprobados en Windows con navegador real.
- [ ] Limitaciones parciales documentadas (push/pull, restauración histórica manual, recuperación de rollback interrumpido, entre otras).
- [ ] Etiqueta estable solo después de pruebas de aceptación; registrar resultados reales y fallos pendientes.

## Glass Desktop v0.32.0 — requisitos adicionales

- [ ] Instalar Electron 45.5.0 y generar/revisar el lockfile independiente; compilar y abrir en Windows.
- [ ] Confirmar el origen persistente, aislamiento del renderer, rechazo de navegación externa e IPC real, y ciclo de vida integrado sin tokens manuales.
- [ ] Transferir un perfil de prueba real del navegador (snapshots, evidencias, historial); probar fallo/interrupción, rechazo de destino no vacío y permisos de carpetas externos.
- [ ] Generar una plantilla oficial Vite con npm real, importar ZIP, aplicar, probar y recuperar después de reiniciar.
- [ ] Verificar descargas, portapapeles, apertura loopback y cierre durante operaciones. No eliminar datos originales durante las pruebas.
