# Pairtial Focus · Pearl Experience v0.21.5

Base: entrega v0.21.0. Esta entrega acumula las etapas v0.21.1–v0.21.5, sin reiniciar las claves de almacenamiento persistido.

## Especificación y avance

| Etapa | Cambios | Estado |
|---|---|---|
| 0.21.1 | Dashboard de 12 columnas y 3 filas de tarjetas; 4 métricas, sesión de enfoque, camino, racha, recordatorios, proyectos, actividad, tareas, barras, distribución y enfoque de hoy. | Implementado; revisión visual pendiente |
| 0.21.2 | Paisajes vectoriales originales, portadas parametrizadas por color y tres variantes elegibles, fondos ambientales. | Implementado; revisión visual pendiente |
| 0.21.3 | Controles de enfoque con reproducción, pausa, guardado y objetivo temporal, arrastrar tareas y eventos entre días, estados hover/press y motion reducido. | Implementado; pruebas de dominio aprobadas, interacción en navegador pendiente |
| 0.21.4 | Capa local de materiales Pearl y componentes compartidos, basada en las capturas. | Parcial: código oficial de la biblioteca no disponible; integración de paquete pendiente |
| 0.21.5 | Workspace de proyecto: resumen, entregas, documentos, archivos, tareas, Git y evidencias; mantiene el centro de desarrollo. | Implementado; revisión visual pendiente |

## Arquitectura

- `src/features/pearl/`: `PearlArt` (SVG adaptable), `pearl-data` (parser Git y rango semanal), `DevelopmentActivity` (historial real), `ProjectEvidence` (importación y mosaico).
- `src/styles/pearl-materials.css`: materiales, layout adaptable y respuesta visual. Complementa `pearl-focus.css`. No contiene ni importa el paquete oficial de Pairtial UI; es una implementación local provisional.
- `src/features/dashboard/components/`: métricas reales, camino de etapas, racha basada en actividad de desarrollo, tareas y recordatorios, gráficos y foco diario.
- `src/features/activity/`: campos opcionales `projectId` y `targetMinutes` en el temporizador; `projectId` en sesiones guardadas. Se conserva la firma original de 3 argumentos. Cuenta atrás orientativa: al llegar a cero no termina automáticamente; se guarda el tiempo efectivo al finalizar manualmente.
- `src/features/calendar/`: movimiento de eventos comprobado por Planner. Los eventos completados no se pueden mover. El cambio de fecha de tarea modifica su vencimiento, no reprograma automáticamente los bloques del planificador.
- `src/features/development/`: historial Git opcional y variante de portada, conservando las entregas y documentos. No se ejecutan comandos automáticamente ni se sustituyen archivos de proyecto.
- `src/pages/ProjectDetailPage.tsx`: navegación por secciones, selección de portada, resumen de entregas, sesión vinculada al proyecto.
- `src/pages/ActivityExplorerPage.tsx`: acceso al historial de sesiones anterior y eliminación manual existente.

## Evidencias y semántica

Los commits se importan mediante `git log --format="%H|%aI|%s" > pairtial-git-log.txt` ejecutado en la raíz de cada repositorio; el archivo se selecciona en Git y evidencias. Se deduplican por hash. Sin importación el Dashboard muestra un guion, no un contador ficticio. Las fechas representan la fecha del autor. El tiempo de desarrollo cuenta sesiones de categoría proyecto terminadas dentro de la semana; no se infiere de ZIP ni commits. Racha: días consecutivos con evidencia de sesiones de proyecto, entregas, aplicación, validación o commits importados. La racha personal persistida se conserva; no se modifica su store. El porcentaje de proyectos representa tareas y el porcentaje de la ruta representa etapas del objetivo. El enfoque de hoy muestra la entrega pendiente más reciente o la siguiente etapa del objetivo; el porcentaje de entrega mide pruebas marcadas correctas. Recordatorios derivados de tareas con vencimiento y eventos pendientes. No se han inventado cifras ni precargado proyectos de ejemplo. Sesiones heredadas sin `projectId` no se asignan retrospectivamente a un proyecto. El registro de actividad agrupa por fecha de finalización, no divide sesiones que cruzan medianoche.

## Instalación

Extraer el ZIP en la raíz del proyecto, de forma que `src` del ZIP se fusione con `src` existente. Los archivos `docs` y `tests` son adicionales; no eliminar las carpetas existentes. No requiere nuevas dependencias de ejecución. No limpiar localStorage.

```cmd
npm run build
npm run dev
```

Pruebas de dominio opcionales (requiere TypeScript instalado): `node tests/pearl-smoke.cjs`.

## Registro de validación

- Transpilación sintáctica TypeScript/TSX mediante TypeScript global: aprobada (145 archivos al cierre).
- Parseo CSS mediante PostCSS: aprobado (35 archivos).
- Smoke tests: 9/9 aprobados con adaptador mínimo en memoria de Zustand (no prueba el paquete real, persistencia ni React).
- Integridad ZIP: comprobada al empaquetar.
- Compilación Vite, comprobación semántica completa TypeScript y pruebas visuales: pendientes. La entrega base solo contiene `src`, sin package.json/configuración ni dependencias. El intento de consultar npm falló por DNS. La estética de los SVG es una aproximación vectorial original, no una reproducción píxel a píxel de la imagen conceptual.

## Pruebas manuales pendientes

1. Abrir Dashboard con datos vacíos y con datos existentes; revisar escritorio 1648×928 y ancho menor.
2. Iniciar temporizador de 25 min, pausar, navegar, reanudar, finalizar, verificar duración y proyecto en el ledger.
3. Arrastrar una tarea desde el panel lateral a un día; modificar fecha mediante selector. Mover un evento entre días y comprobar conflicto en Planner.
4. Crear proyecto y personalizar portada; navegar por versiones, documentos, archivos, tareas e importar historial Git.
5. Recargar y comprobar persistencia de proyecto, documentos, commits, portada, sesiones y tareas.
6. Importar ZIP real, verificar hashes, registrar pruebas y exportar el manual maestro; comprobar que las funciones previas siguen operativas.
7. Integrar los archivos oficiales de Pairtial UI Pearl cuando estén disponibles y comparar visualmente los tres paneles con las referencias aprobadas.
