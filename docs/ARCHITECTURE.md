# Pairtial Glass: Lucid Build — Arquitectura

Revisión vigente: v0.39.1.4 — Build Chain Import (entrega parcial).

## Capas y responsabilidades
- `src/app/App.tsx`: rutas y montaje de AppShell y SenseBubble.
- `src/pages`: páginas React; Dashboard, Agenda y Proyectos conservan su distribución Pearl.
- `src/components/layout`: navegación y shell.
- `src/features/projects`: identidad, tareas vinculadas y asistente Studio. `project-creation.ts` coordina creación en los stores existentes; `ProjectCreationStudio` administra datos temporales antes de crear.
- `src/features/development`: documentos, preparación (`context-setup.ts`), inventario, ZIP, entregas y comprobaciones. `development.store.ts` guarda documentos y metadatos opcionales de preparación.
- `src/features/pearl`: componentes visuales, demo, jornada, evidencia Git y actividad.
- `src/features/sense`, `activity`, `ledger`, `actions`: temporización, historial y modelo causal.
- `src/styles`: tokens y capas Pearl. Los estilos del Studio quedan acotados a sus componentes.
- `tests/pearl-smoke.cjs`: pruebas de dominio con adaptador en memoria.

## Rutas de navegación actuales
`/`, `/goals`, `/calendar`, `/habits`, `/tasks`, `/projects`, `/projects/:projectId`, `/progress`, `/statistics`, `/finances`, `/planner`, `/academy`, `/academy/:courseId`, `/activity-explorer`.

## Flujo de creación
`ProjectsPage` → `ProjectCreationStudio` → `createStudioProject` → `useProjectsStore` + `useDevelopmentStore` → `ProjectDetailPage`.
Contexto y metadatos se mantienen en un único workspace por proyecto; no se copia a un store separado. La lógica de preparación se comparte mediante `context-setup.ts`. La vinculación de lectura se implementa en v0.22.2; snapshots y escritura segura se implementarán en fases independientes.

## Context Foundation (v0.22.1)
- `ContextStudio.tsx` y `context-studio.css`: editor, historial y diferencias, exportación. Borradores en estado React hasta guardar explícitamente.
- `context-history.ts`: historial por documento, fuente y nota, restauración no destructiva, diff LCS con límite y fallback señalado.
- `context-format.ts`: marcadores de secciones generadas; separa texto manual al importar.
- `context-export.ts`: proyección del workspace en Markdown + manifiesto; serialización ZIP STORE y CRC32.
- `development.store.ts`: único punto de actualización de workspace, captura cambios de texto y conserva revisión humana únicamente si los documentos no cambian. Campo opcional `contextHistory` en clave persistente existente.
- Inventario y entregas son fuentes de verdad para los bloques generados; no son copias editables. Historial de documentos no equivale a snapshots de código.

## Workspace Binding (v0.22.2)
- `workspace-policy.ts`: protecciones de lectura, reglas personalizadas, límites e identificación de inventario confirmado aunque esté vacío.
- `workspace-binding.ts`: adaptador de File System Access, permisos de lectura, escaneo recursivo y almacenamiento IndexedDB (`pairtial-workspace-handles/roots`). El handle se referencia mediante ID en metadatos; el navegador controla la autorización.
- `WorkspaceBindingPanel.tsx` / `workspace-binding.css`: vinculación, reescaneo, vista previa, exclusiones, confirmación y desvinculación, sin modificar los archivos originales.
- `archive.ts`: política compartida para carpeta manual, carpeta vinculada y ZIP; SHA-256 del contenido leído. `DevelopmentPanel.tsx`: usa raíz vinculada al verificar, alternativa manual y reautorización. `context-export.ts`: distingue inventario vacío confirmado de inventario inexistente.
- El campo opcional `binding` de `Workspace` mantiene compatibilidad con registros previos. Se conserva localStorage para metadatos; no hay almacenamiento de blobs de código. IndexedDB y localStorage no forman una transacción conjunta; una autorización huérfana puede quedar tras un fallo de persistencia. No hay sincronización entre pestañas ni vigilancia de archivos.
- `tests/workspace-binding.cjs`: pruebas de política, escaneo con handles simulados y coherencia ZIP/carpeta. No prueba IndexedDB ni permisos reales.


## Project Workspace UI (v0.22.3)
- `pages/ProjectDetailPage.tsx`: layout y navegación contextual de siete secciones. Parámetros de búsqueda `tab=overview|versions|docs|files|tests|tasks|git` y `delivery=<id>` en la ruta existente `/projects/:projectId`. El componente se remonta al cambiar el ID del proyecto; los paneles de documentos, archivos y versiones/pruebas conservan su estado React al cambiar de sección del mismo proyecto.
- `pages/ProjectWorkspace.css`: estilos Pearl acotados a workspace, navegación lateral que se transforma en barra desplazable en pantallas estrechas.
- `features/development/workspace-view.ts`: funciones puras para resolver pestañas, entregas, estado y siguiente acción; no escribe en los stores.
- `features/development/WorkspaceOverview.tsx`: resumen y navegación por entregas, contexto, inventario y pruebas; no duplica datos.
- `features/development/DevelopmentPanel.tsx`: vistas controladas `versions`, `files`, `tests`, selección de entrega y comprobaciones declaradas compartidas; `ContextStudio` se presenta directamente desde workspace. Sin nuevas claves ni migraciones.
- `tests/workspace-view.cjs`: pruebas puras de proyecciones y resolución de navegación. No prueba navegación React ni comportamiento de CSS.

## Workspace Explorer (v0.23.0)
- `features/development/workspace-explorer.ts`: proyecciones de árbol/búsqueda, resolución de tipo por extensión y lectura limitada de archivo autorizado mediante DirectoryHandle. Reutiliza safePath, política de exclusiones y SHA-256. No escribe ni guarda contenidos.
- `features/development/WorkspaceExplorer.tsx` / `workspace-explorer.css`: árbol, visor de texto, inspector y estados de error, lectura explícita y cancelación lógica de respuestas obsoletas. En inventario manual, solo metadatos.
- `DevelopmentPanel.tsx`: monta explorador en Archivos, antes del panel de vinculación; `WorkspaceBindingPanel.tsx` conserva lista plana únicamente para vista previa del escaneo. No cambia rutas, stores o claves de persistencia.
- `tests/workspace-explorer.cjs`: pruebas puras con handles simulados. No prueba permisos, React o IndexedDB reales.

## Universal Delivery Importer (v0.23.1)
- `delivery-import.ts`: tipos DeliverySource, DeliveryFile y DeliveryPreview; adaptadores de selección y arrastre; normalización manual, validación de rutas Windows y colisiones, hashing de archivos, comparación con baseline. No escribe archivos.
- `DeliveryImporter.tsx` / `delivery-import.css`: interfaz Pearl de selección, previsualización filtrable y confirmación, con estado temporal. `DevelopmentPanel.tsx` registra únicamente tras revalidar referencia y estado del contexto. `Delivery` incorpora campos opcionales sourceKind, destinationPrefix, full y excludedCount.
- `archive.ts`: escaneo ZIP con verificación CRC y cabeceras, exclusiones informadas y límites compartidos. ZIP sin cifrar STORE/DEFLATE, UTF-8; otros formatos comprimidos requieren extracción externa.
- `tests/delivery-import.cjs`: pruebas de dominio mediante archivos y entradas de directorio simulados.

## Intelligent Path Mapping (v0.23.2)
- `path-mapping.ts`: funciones puras `normalizeMapping`, `mapDeliveryPath`, `commonWrapperDepth`, `validateWrapper` y `suggestMappings`; validación de rutas y colisiones trasladada desde `delivery-import.ts` y reexportada para compatibilidad. Candidatos ordenados por coincidencia con inventario, muestra inicial acotada y validación del conjunto completo de candidatos finalistas.
- `archive.ts`: `inspectZipPaths` reutiliza inspección del directorio central; no verifica bytes/CRC hasta `scanZip`. El análisis admite una transformación de rutas y protege tanto origen como destino. `delivery-import.ts` aplica el mismo mapa a ZIP, carpetas y archivos sueltos, comprobando envoltura compartida.
- `DeliveryImporter.tsx` / `delivery-import.css`: mapeo global editable, sugerencias, vista previa de origen/destino; estado temporal React, sin clave persistente nueva. `Delivery.strippedLevels` opcional junto al prefijo. `DevelopmentPanel.tsx` conserva rutas mapeadas en cambios y metadatos; verifica aplicación manual como antes.
- `tests/path-mapping.cjs`: diez pruebas de dominio. Sin operaciones de escritura, renombres individuales ni dependencia nueva.

## File Diff Studio (v0.23.3)
- `file-diff.ts`: lectura entrante bajo demanda, comprobación contra hash de análisis, lectura local, estados de referencia y LCS acotado con alineación de filas y finales de línea.
- `archive.ts`: `readZipEntry` comparte parser, mapeo y exclusiones; verifica estructura del ZIP y descomprime únicamente la entrada solicitada, comprobando tamaño y CRC. El análisis inicial sigue verificando todas las entradas admitidas.
- `workspace-explorer.ts`: diferencia ruta ausente de error de lectura o estructura y conserva BOM en la vista UTF-8.
- `FileDiffStudio.tsx` / `file-diff.css`: lectura explícita, dos vistas, filtro, paginación y estados de acceso. `DeliveryImporter.tsx`: selección desde cambios analizados, invalida selección con nuevo análisis y no muestra comparación obsoleta si cambia referencia.
- El contenido solo reside temporalmente en memoria. No hay snapshot ni comparación histórica después del registro, escritura de archivos o fusión.
- `tests/file-diff.cjs`: diez pruebas de dominio con archivos y carpetas simulados.

## Snapshot Storage (v0.24.0)
- `snapshot-storage.ts`: manifiesto schema 1 con ID, proyecto, ámbito (`workspace` o `delivery`), fecha, etiqueta, exclusiones, inventario SHA-256 y referencias opcionales de raíz/entrega. La captura utiliza callbacks de `scanDirectory` y `analyzeDelivery`/`scanZip`; los bytes capturados son los mismos usados para generar el hash. Relectura de entrega al registrar y comparación con vista previa.
- IndexedDB `pairtial-snapshot-storage` v1: `manifests` con índice `projectId` y clave `id`; `blobs` con clave compuesta `[projectId, sha256]`. Validación previa de contenido, transacción conjunta de ambos stores y `add` para manifiestos inmutables. `put` de contenido verificado sobre la misma clave no genera una segunda referencia física y permite reparar un blob con bytes válidos. No es cifrado ni una copia externa. No hay GC ni política de borrado de snapshots todavía.
- `SnapshotPanel.tsx` / `snapshot-storage.css`: panel Copias recuperables en Archivos, captura explícita de raíz autorizada, aviso de diferencias con inventario, historial, búsqueda, deduplicación lógica, verificación SHA-256 y descarga por archivo o ZIP. El ZIP lleva manifiesto separado y árbol `files/`; `context-export.ts` generaliza el escritor STORE a bytes binarios y CRC32. No modifica disco ni baseline.
- `DeliveryImporter.tsx` y `DevelopmentPanel.tsx`: registro asíncrono captura y guarda contenido antes de añadir entrega con `snapshotId` opcional. La referencia y contexto se revalidan antes y después de persistir. IndexedDB y Zustand/localStorage no comparten transacción; si falla el registro, la captura queda accesible como entrega sin registro asociado. Las entregas antiguas solo tienen metadatos. Sin cambios en Dashboard ni Agenda.
- Las capturas de workspace son observaciones secuenciales, no snapshots atómicos del filesystem. Las entregas son conjuntos parciales o completos de archivos entrantes y nunca se consideran por sí solas el estado instalado. La creación de snapshot de carpeta antes de aplicar manualmente es explícita; no se hace backup automático de la carpeta. Los archivos excluidos, permisos, symlinks y estructura de carpetas vacías no se restauran. El agente local, restauración, historial de versiones y reconciliación siguen pendientes.
- `tests/snapshot-storage.cjs`: 11 pruebas de dominio; `tests/snapshot-browser.cjs`: generador de harness HTML para comprobación real de IndexedDB en Chromium (ejecución local bloqueada en el entorno de construcción).

## Version History (v0.24.1)
- `version-history.ts`: proyección de grupos por etiqueta normalizada, identidad por primera entrega, intento, base registrada y descarte no destructivo. `Delivery` incorpora campos opcionales; `Workspace.referenceNeedsReview` bloquea nuevas entregas tras descartar hasta confirmar inventario. No se cambia la clave Zustand ni se exige una migración destructiva.
- `VersionHistory.tsx` / `version-history.css`: navegación agrupada y filtros, inspector y acceso al snapshot entrante verificado mediante `snapshot-storage.ts`. El historial mantiene referencias aun si el almacenamiento del navegador se pierde.
- `DevelopmentPanel.tsx`, `DeliveryImporter.tsx`, `WorkspaceBindingPanel.tsx`: registro de correcciones, bloqueo de referencia, confirmación de inventario. `workspace-view.ts` distingue último recibido de última entrega activa; los descartes no bloquean una nueva entrega después de confirmar referencia. `context-export.ts` incluye relaciones de entrega sin incrustar código fuente.

## Restore Engine (v0.24.2)
- `restore-engine.ts`: planificación por manifiesto e inventario observado, modos selectivo/todos/exacto, comparación de hashes, rechazo de rutas incompatibles, validación de respaldo previo, ZIP manual y comprobación de inventario esperado. Base IndexedDB aditiva `pairtial-restore-history`, store `plans` indexado por proyecto. No cambia el esquema de snapshots.
- `RestorePanel.tsx` / `restore-engine.css`: selección y comparación, respaldo automático al preparar, paquete manual, historial y verificación posterior; integrado en `SnapshotPanel.tsx`. La autorización de carpeta sigue siendo solo lectura. `Workspace.lastRestore` y `Delivery.parentRestoreId` opcionales distinguen restauraciones verificadas de aplicaciones previas. Contexto exportado incluye referencias; ninguna revisión histórica de pruebas se revalida automáticamente.
- `tests/restore-engine.cjs`: 11 pruebas de dominio, incluye lectura ZIP e integridad; `tests/version-history.cjs` añade prueba de ascendencia posterior a restauración. IndexedDB real y renderizado React pendientes.

## Version Graph (v0.24.3)
- `version-graph.ts`: proyección pura de entregas, manifiestos y restauraciones; identidades, advertencias, enlaces por referencias explícitas, carriles y geometría de nodos, sin persistencia propia.
- `VersionGraph.tsx` / `version-graph.css`: canvas HTML/SVG con navegación, zoom, filtros de resaltado e inspector. Consulta IndexedDB mediante los motores existentes, conserva lista agrupada como alternativa en `DevelopmentPanel.tsx`. No introduce dependencias ni cambios de esquema.
- `tests/version-graph.cjs`: pruebas de relaciones, estados, referencias faltantes, bifurcaciones, geometría y límites de zoom.

## Local Workspace Agent (v0.25.0)
- `agent/local-agent.mjs`: servicio HTTP de Node sin dependencias, solo 127.0.0.1, raíces autorizadas por CLI, token de sesión en memoria, protocolo GET v1, validación de rutas y lecturas. `agent/README.md`: arranque, reconexión y restricciones. El servicio se distribuye como módulo ES nativo `.mjs` para evitar configuración/compilación adicional.
- `local-agent.ts`: cliente de protocolo y adaptador estructural `DirectoryHandle`. `workspace-binding.ts`: enruta identificadores `agent:<id>` hacia sesión activa, mantiene IndexedDB de handles de navegador para IDs previos. No guarda token ni handle remoto en IndexedDB. `WorkspaceBindingPanel.tsx` y `LocalAgentPanel.tsx`: conexión, autorización, selección y escaneo con confirmación. `DevelopmentPanel.tsx` evita reautorización por selector para raíces del agente.
- El explorador, diff, capturas, restauración manual y verificación reutilizan la misma interfaz de lectura. Almacenamiento de snapshots permanece en navegador. No se modifica la carpeta original. `tests/local-agent.mjs`: integración HTTP y adaptador en Node.

## Safe Apply Engine (v0.25.1)
- `src/features/development/safe-apply.ts`: plan de creación/reemplazo conservador basado en referencia, captura actual y manifiesto de entrega; inventario esperado y límite de bytes. `DevelopmentPanel.tsx`: confirmación, snapshot previo, reescaneo, envío, comprobación posterior y registro. `local-agent.ts`: cliente POST y comprobación de recibo. `Delivery.applyReceipt` opcional, exportado en contexto; sin nuevas claves de persistencia.
- `agent/safe-apply.mjs`: autorización de directorio de respaldos externo, validación del payload, bloqueo por raíz, originales afectados, journal con progreso, temporales y verificación de hashes. `local-agent.mjs`: opt-in `--backup-dir`, POST `/v1/apply` autenticado; lectura por defecto. Lock persistente en la carpeta de respaldo si se interrumpe; revisión manual hasta v0.25.3.
- No elimina archivos del proyecto, no ejecuta comandos ni implementa rollback automático. Las exclusiones personalizadas se aplican en frontend; servidor aplica protecciones permanentes. No es una transacción conjunta disco/IndexedDB/Zustand; si se pierde respuesta, verificar disco y respaldos. Requiere evitar concurrencia externa. Pruebas `tests/safe-apply.mjs` (HTTP real) y `tests/safe-apply-plan.cjs` (dominio).

## Conflict Resolver (v0.25.2)
- `conflict-resolver.ts`: clasificación y planificación por ruta/hash/tamaño de referencia, local y entrega; decisiones por conflicto, contenido manual UTF-8 y resultado esperado; no usa IA ni realiza escritura. `ConflictResolver.tsx` / `conflict-resolver.css`: comparación de tres estados, filtros, selección, edición y autorización. Borradores y captura de análisis en memoria.
- `snapshot-storage.ts`: consulta de contenido histórico verificado por hash limitado al proyecto. `DevelopmentPanel.tsx`: relectura del workspace, comprobación del plan revisado, reutilización de respaldo y agente, captura de resultado resuelto. `Delivery.resolution`: decisiones, hashes y snapshot resultante; se exporta en contexto sin alterar el snapshot entrante. Protocolo HTTP y permisos del agente sin cambios. Escritura no atómica a nivel global; la recuperación de interrupciones queda pendiente.
- `tests/conflict-resolver.cjs`: dominio; `tests/safe-apply.mjs`: integración HTTP adicional del plan resuelto con archivos reales.

## Implementation Recovery (v0.25.3)
- `agent/implementation-recovery.mjs`: inspección de journal/lock, validación de respaldo y rutas, huella de plan, recuperación con guard por raíz, copia de bytes aplicados, restauración de originales o retiro condicionado de archivos creados, verificación terminal y liberación de lock. `safe-apply.mjs` escribe owner.json antes de preparar la operación y registra actividad en memoria. `local-agent.mjs` añade GET/POST `/v1/recovery` autenticados en modo safe-apply y reserva temporales `.pairtial-apply-*`.
- `local-agent.ts`: tipos y cliente de recuperación; `ImplementationRecovery.tsx` / `implementation-recovery.css`: centro de recuperación y revisión por hash. `WorkspaceBindingPanel.tsx` lo integra para raíces de agente y marca referencia pendiente de revisión tras acción o respuesta incierta; `DevelopmentPanel.tsx` enlaza el flujo mediante instrucciones. Sin nuevas claves de persistencia, no modifica automáticamente estado de entrega. Los resultados físicos quedan en journals externos.
- `tests/implementation-recovery.mjs`: HTTP y archivos reales, casos de divergencia, corrupción, obsolescencia, locks antiguos, guard, concurrencia y proceso de aplicación detenido con SIGKILL. No cubre caída durante rollback ni Windows. Recuperación manual offline para bloqueos sin owner/journal verificable o guard residual. No restaura snapshots arbitrarios automáticamente.

## Test Center (v0.26.0)
- `test-center.ts`: catálogo, revisiones de definiciones, planes fijados por entrega, intentos declarados, proyección compatible de checks, validación explícita, límites y rechazo de escrituras obsoletas. `Workspace.testCatalog` y `Delivery.testPlan` son campos opcionales en el store existente; no se modifican claves de persistencia.
- `TestCenter.tsx` y `test-center.css`: catálogo con edición/archivo, búsqueda, selección de entrega, métricas filtrables, instrucciones, evidencia textual e historial de resultados. `DevelopmentPanel.tsx` fija el plan al registrar una entrega y ofrece la vista de pruebas integrada; mantiene la separación entre aplicación y validación. No se invoca el agente para ejecutar comandos.
- `context-export.ts` y `ContextStudio.tsx`: exportación de catálogo, planes y resultados en `tests/test-records.json`; el manifiesto declara su presencia. Los datos antiguos no adquieren fechas ni criterios ficticios. `tests/test-center.cjs`: pruebas de dominio y exportación.
- La persistencia se mantiene en localStorage por compatibilidad; no es durable ni elimina los límites globales. La ejecución automática, evidencia adjunta, comparación de regresiones y vínculo verificable a un estado físico de código se desarrollarán en versiones posteriores.

## Command Runner (v0.26.1)
- `agent/command-runner.mjs`: autorización externa de catálogo por raíz, revisión SHA-256 de definición, ejecución spawn sin shell, estado y salida acotada en memoria, cancelación y timeout. `agent/commands.example.json` es una plantilla Windows que se debe copiar fuera de las raíces y adaptar; no se lee automáticamente. `agent/local-agent.mjs` incorpora GET `/v1/commands`, POST `/v1/command/start` y `/v1/command/cancel` opcionales, con autenticación, CORS y exclusión mutua con aplicación/recuperación de la misma instancia.
- `local-agent.ts`: catálogo y cliente de inicio/inspección/cancelación. `CommandRunner.tsx` y `command-runner.css`: interfaz en pruebas de comando, confirmación, polling, terminal, historial reciente y registro automático si se conserva asociación. El escaneo previo compara referencia y archivos entregados (o snapshot resuelto); el posterior compara inventario admitido y marca revisión requerida si difiere o no se pudo comprobar.
- `command-runner.ts` y `test-center.ts`: guardas de última entrega aplicada, estado pendiente en resultados inciertos, metadatos de ejecución en intentos con procedencia `agent`, extracto opt-in y compatibilidad con intentos manuales. `context-export.ts` conserva exportación existente de registros.
- `tests/command-runner.mjs` prueba HTTP real, comandos autorizados, stdout/stderr, salida, timeout, cancelación y bloqueos; `tests/command-result.cjs` prueba clasificación, procedencia y elegibilidad. Sin persistencia de procesos o logs crudos, sin aislamiento de código ni garantía de cancelación de descendientes en Windows.

## Evidence Manager (v0.26.2)
- `evidence-manager.ts`: registros inmutables con referencias a proyecto/entrega/intento, procedencia manual o agente, tamaño y SHA-256. Base IndexedDB `pairtial-evidence` v1, stores `records` (índice projectId) y `blobs` (ID); transacción conjunta para insertar y verificar presupuesto, sin cambiar el store Zustand ni el agente. Los metadatos se consultan sin cargar adjuntos; la lectura verifica hash y tamaño.
- `EvidenceManager.tsx` / `evidence-manager.css`: pestaña de Test Center con alta, arrastre, filtros, galería de registros, inspector, preview de raster o texto escapado y descarga; exportación de selección por entrega mediante `makeBinaryZip`, manifiesto `evidence-manifest.json` y rutas `files/<id>/<nombre>`. La evidencia no invalida ni certifica pruebas. `CommandRunner.tsx` permite guardar la salida de un job ya asociado explícitamente. `ContextStudio` y `context-export.ts` informan que los adjuntos no forman parte del contexto normal.
- `tests/evidence-manager.cjs`: 11 pruebas de dominio; `tests/evidence-browser.cjs`: harness opcional para IndexedDB real y recarga. Intento de Chromium no completado. No hay eliminación, reimportación ni captura de pantalla automática. La base es local al origen y no cifrada; exportar copias importantes.

## Regression Tracker (v0.26.3)
- `regression-tracker.ts`: proyección pura de entregas aplicadas, celdas por ID estable de caso, revisión y último intento; comparación conservadora de criterios, procedencia y comandos; informe JSON sin adjuntos. No modifica el store ni infiere relaciones causales. Los registros heredados se muestran con claves separadas por entrega.
- `RegressionTracker.tsx` / `regression-tracker.css`: pestaña Regresiones de `TestCenter.tsx`, selección de base/destino, indicadores, matriz paginada (8 columnas), filtros, inspector de resultados y descarga verificada de adjuntos referenciados mediante `evidence-manager.ts`. La comparación es histórica y no comprueba el disco. No se crean nuevas tablas ni estados persistidos.
- `context-export.ts`: agrega `tests/regression-report.json` si existe una comparación predeterminada; mantiene los planes completos en `tests/test-records.json`. `tests/regression-tracker.cjs`: doce casos de dominio.

## Requirements Registry (v0.27.0)
- `requirements-registry.ts`: tipos de requisito y revisión, IDs, extracción de candidatos explícitos del documento guardado, importación selectiva, estados declarados, guardas de revisión, archivado y vínculos a entregas/archivos/pruebas. Preserva revisiones, sin deducir cobertura. Límite de 500 requisitos y 768 KiB por proyecto.
- `RequirementsRegistry.tsx` / `requirements-registry.css`: sección Requisitos del workspace (`tab=requirements`), lista, filtros, editor, inspector de revisiones, sugerencias desde especificaciones y selección de referencias existentes. `development.store.ts`: campo opcional requirements, misma clave de persistencia. `context-export.ts`: archivo `requirements/registry.json` cuando hay registros; no cambia los documentos. `tests/requirements-registry.cjs`: once pruebas de dominio.

## Capability Map (v0.27.1)
- `capability-map.ts`: modelo de capacidades versionadas, validación de pertenencia y ciclos por relación, archivado/reactivación, presupuestos, agregación de requisitos activos únicos por subárbol, layout determinista y reporte sin inferencia de cobertura. La jerarquía organiza capacidades; las dependencias son aristas distintas, declaradas por el usuario.
- `CapabilityMap.tsx` / `capability-map.css`: canvas con botones nativos, SVG de aristas, desplazamiento, zoom, búsqueda, plegado, edición y consulta de revisiones. `ProjectDetailPage.tsx` y `workspace-view.ts`: pestaña Capacidades y navegación URL. `development.store.ts`: campo opcional capabilities, clave existente; `context-export.ts`: mapa JSON opcional. `tests/capability-map.cjs`: doce pruebas de dominio. No se añaden dependencias ni se modifica el agente.

## Coverage Matrix (v0.27.2)
- `coverage-matrix.ts`: motor de consulta puro sobre registro, capacidades, inventario de referencia, entregas, planes e intentos; distingue respaldo documental, histórico, fallos y ausencia de vínculos. No altera datos ni importa Evidence Manager en runtime; acepta metadatos opcionales, no bytes. Agrega requisitos activos únicos por subárbol.
- `CoverageMatrix.tsx` / `coverage-matrix.css`: pestaña Cobertura (`tab=coverage`), selector, búsqueda, filtros, paginación, inspector, consulta de metadatos IndexedDB y verificación individual mediante Evidence Manager. `context-export.ts`: reporte sin consulta asíncrona de evidencias; no incluye adjuntos. Sin campos nuevos en el store ni cambios al agente. `tests/coverage-matrix.cjs`: doce pruebas de dominio.

## Architecture Synchronizer (v0.27.3)
- `features/development/architecture-sync.ts`: auditoría pura de inventario, lectura/validación estricta del bloque revisado, comparación de ámbito, referencias Markdown explícitas, construcción y revalidación de propuestas. El bloque PAIRTIAL:ARCHITECTURE es contenido editable versionado, distinto de PAIRTIAL:GENERATED (solo exportación). No deduce semántica, no escribe disco.
- `ArchitectureSynchronizer.tsx` / `architecture-sync.css`: vista dentro de ContextStudio en Arquitectura; métricas, búsqueda, filtros, paginación, informe y propuesta explícita. Lectura de carpeta con `loadRoot`, `ensureReadPermission`, `scanDirectory`; conserva diferencias en memoria y no modifica baseline. Usa `useDevelopmentStore.update` para crear revisión con nota y preservar historial. Sin campos persistentes nuevos.
- `context-export.ts`: `architecture/sync-report.json` cuando existe documento; fuente registrada, no resultados del escaneo opcional. `tests/architecture-sync.cjs`: doce pruebas puras, incluyendo round-trip y límites; `pearl-smoke.cjs` comprueba nuevo contenido del contexto.

## Git Integration (v0.28.0)
- `agent/git-integration.mjs`: autorización de ejecutable, inspección limitada de repositorios ordinarios, comandos fijos mediante execFile, parseo NUL de estado e historial, verificación de HEAD y raíz. No usa shell. No es sandbox.
- `agent/local-agent.mjs` / `local-agent.ts`: capacidad Git opt-in anunciada en /v1/roots, endpoint GET /v1/git restringido a raíz autorizada, exclusión de operaciones concurrentes del agente y adaptador de sesión.
- `GitIntegration.tsx` / `git-integration.css`: vista Git y evidencias, observación temporal, historial con padres, ramas, cambios, búsqueda/paginación e importación explícita al campo commits existente. Conserva ProjectEvidence y sus estadísticas.
- `tests/git-integration.mjs`: pruebas HTTP con Git y repositorios temporales reales.

## Git Operations (v0.28.1)
- `agent/git-operations.mjs`: operación local por lista permitida, validación de repositorio ordinario y estado, huella de propuesta, revisión de índice y bytes seleccionados, ejecución de argumentos fijos y nueva observación. Sin shell, sin red; hooks y firma automática deshabilitados.
- `local-agent.mjs`: opt-in adicional `--git-write yes`, exige respaldos y Git. POST `/v1/git/preview` y `/v1/git/execute`; bloquea operaciones concurrentes de esta instancia y comprueba lock de recuperación existente. No implementa respaldo de operaciones Git ni exclusión entre procesos externos.
- `GitOperations.tsx` / `git-integration.css` / `local-agent.ts`: selector de operación/rutas, formulario de commit/rama, propuesta y confirmación, resultado de sesión. Switch exige revisar inventario registrado; las operaciones no alteran automáticamente entregas ni estadísticas.
- `tests/git-operations.mjs`: repositorio temporal, API HTTP y verificaciones sobre índice y archivos.

## AI Context Builder (v0.28.2)
- `ai-context.ts`: selección por requisitos vigentes y subárboles, sugerencias de rutas registradas, validación de límites/exclusiones y hashes, composición de entradas de texto, pruebas/regresiones vinculadas, manifiesto y ZIP independiente mediante `makeBinaryZip`.
- `AIContextBuilder.tsx` / `ai-context.css`: formulario de objetivo, selección explícita, lectura autorizada con `loadRoot` / `readWorkspaceFile`, revisión de entradas y confirmación. Context Studio incorpora modo `ai`. Estado temporal React, sin nuevo store ni permisos de escritura; exporta captura puntual revisada, sin acceso a API de IA.
- `tests/ai-context.cjs`: pruebas del motor, integridad UTF-8/CRLF/BOM, filtros, límites y exportación. No modifica el exportador completo ni el agente.

## Pairtial Delivery Protocol (v0.28.3)
- `delivery-protocol.ts`: contrato v1, parser acotado, detección de envoltura ZIP/carpeta, validación estricta de base y payload, transformación a DeliverySource sin manifiesto de transporte.
- `DeliveryImporter.tsx` y `DevelopmentPanel.tsx`: previsualización de declaraciones, rutas fijas, revalidación antes de registro y después de captura, reutilización de snapshots y Safe Apply Engine.
- `development.store.ts` / `VersionHistory.tsx` / `context-export.ts`: recibo opcional con manifiesto normalizado y hash; inspección histórica y referencias exportadas. No altera vínculos ni pruebas automáticamente.
- `ai-context.ts`: UUID de contexto e instrucciones de devolución, sin registro de solicitudes emitidas ni autenticación. `docs/DELIVERY_PROTOCOL.md`: especificación de intercambio. `tests/delivery-protocol.cjs`: pruebas de contrato e integración con importador.

## Development Event Engine (v0.29.0)
- `development-events.ts`: proyección pura de Workspace + metadatos opcionales de IndexedDB y sesiones del ledger; IDs deterministas, categorías, procedencia, enlaces explícitos y disponibilidad. Contrato JSON reutilizable por futuros módulos analíticos; no reemplaza fuentes persistentes ni deduce causalidad.
- `DevelopmentEvents.tsx` / `development-events.css`: pestaña Eventos en `ProjectDetailPage`, consultas independientes de snapshots/restores/evidence mediante Promise.allSettled, recarga explícita, filtros, paginación, inspector de enlaces y exportación independiente. No consulta journals físicos del agente ni adjuntos binarios.
- `AIContextBuilder.tsx` registra un recibo de preparación antes de iniciar descarga; `Workspace.contextDispatches` opcional en el store persistente existente. Hash de manifiesto y UUID permiten correlación declarada, no autenticación. Sin datos de código en recibos. `tests/development-events.cjs` valida la proyección y el registro.

## Development Analytics (v0.29.1)
- `development-analytics.ts`: proyección agregada pura de Development Event Engine y comparaciones de Regression Tracker. No modifica registros.
- `DevelopmentAnalytics.tsx` y `development-analytics.css`: pestaña Analítica dentro de Eventos, gráficos SVG, tabla accesible, filtros temporales y exportación JSON. Reutiliza las fuentes consultadas por `DevelopmentEvents.tsx`.
- `tests/development-analytics.cjs`: límites temporales, muestras, regresiones y reconciliación de agregados.

## ZIP Development Studio (v0.30.0)
- `DeliveryImporter.tsx` y `zip-development.css`: superficie ZIP, lectura automática, alternativas de mapeo, métricas, inspector con diff real, autorización de aplicación y estado por fases. Sin campos obligatorios de metadatos. `zip-development.ts`: etiquetas internas, resumen de diferencias, deduplicación de destinos, comprobación de referencia y límites. `FileDiffStudio.tsx`: lectura automática opcional al seleccionar.
- `ProjectDetailPage` incorpora `develop`; `DevelopmentPanel` monta el flujo sin desmontarlo al navegar dentro del proyecto. Registro y aplicación encadenados en la misma acción, con guardas de referencia y escritura, almacenamiento de snapshot y plan seguro existentes. El agente no cambia. Éxito dirige a Tests con ID exacto. Fallo conserva el intento pendiente cuando ya fue registrado y deja disponible recuperación. Ningún test se ejecuta desde este flujo aún.
- `workspace-view.ts`, `WorkspaceOverview` y `Sidebar`: acceso directo; historial separado. El contexto incompleto deja de bloquear el registro y aplicación de ZIP. `Sense` conserva recomendaciones documentales sin calificarlas de bloqueo. La creación y otros paneles históricos conservan su UI hasta migración posterior.
- `tests/zip-development.cjs`: 10 casos de dominio con ZIP real, mapeos, referencia, etiqueta, clasificación y plan seguro. Las suites previas siguen cubriendo el agente HTTP y recuperación; navegador/Windows no validados.

## Automatic Test Execution (v0.30.1)
- `AutomaticTestExecution.tsx` + `automatic-tests.css`: transición desde `DeliveryImporter` tras apply, polling de job, tarjetas y diagnóstico básico; reintento/cancelación contextual. `DevelopmentPanel` también permite consultar el último resumen desde Pruebas sin iniciar ejecución automática al navegar.
- `automatic-tests.ts`: selección de suite única opt-in, objetivo actual, rutas orientativas, reconciliación del resumen y registro `Delivery.automaticTests`. `command-runner.ts`/`test-center.ts`: estado agregado pendiente si reporte incompleto, sin invalidar historial previo. `context-export.ts` incorpora resúmenes cuando existen. No se modifica catálogo de pruebas de forma automática.
- `agent/command-runner.mjs` añade reporter opt-in fijo para Node; `node-test-reporter.mjs` reduce eventos a NDJSON, `test-report.mjs` los procesa incrementalmente y limita datos. API existente conserva autorización y exclusión de operaciones; el endpoint de inspección del job incluye reporte, el listado no. Comandos y argumentos provienen solo de configuración externa. El proceso no es sandbox.
- `tests/automatic-tests.cjs` y `tests/automatic-tests.mjs`: pruebas de dominio y reporter sobre procesos Node reales.

## Diagnosis & Commit (v0.30.2)
- `diagnosis.ts`: mensaje factual, huella de inventario ligada a raíz/exclusiones, elegibilidad y alcance Git. `DevelopmentDiagnosis.tsx` / `diagnosis.css`: pantalla independiente, commit autorizado, registro y retorno a pruebas.
- `AutomaticTestExecution.tsx` transiciona al guardar el resultado; `automatic-tests.ts` guarda huella opcional compatible con historial. `Delivery.diagnosisReceipt` registra el commit real; exportación de contexto conserva el vínculo. Se reutiliza Git Operations, sin nuevos endpoints. El acceso User Test no acredita aprobación.
- `tests/diagnosis.cjs`: 9 pruebas de dominio; integración de botón en navegador pendiente.

## User Test Studio (v0.30.3)
- `UserTestStudio.tsx` / `user-test.css`: superficie contextual después de `DevelopmentDiagnosis`, inicio/reanudación, lanzamiento autorizado o ventana externa, anotaciones, adjuntos/pegado, cierre y exportación ZIP. Reutiliza `local-agent.ts`, `workspace-binding.ts`, `snapshot-storage.ts`, `evidence-manager.ts` y `context-export.ts`; no endpoints nuevos.
- `user-test.ts`: reglas de sesión, asociación al job y huella, límites, transiciones inmutables y extracción de URLs loopback. `Delivery.userTests` opcional en store persistente existente; no migración de esquemas. `context-export.ts` exporta solo metadatos y conteos. No confundir aprobación con cierre de versión.
- `agent/user-test.example.json`: ejemplo externo opt-in. `tests/user-test.cjs`: 11 pruebas de dominio. React, persistencia real y lanzamiento desde navegador pendientes.

## Automatic Versioning (v0.30.4)
- `automatic-versioning.ts`: cierre por job con puertos de captura, escaneo, snapshots, evidencias, procesos y persistencia; ID determinista de snapshot, comprobación de huella y ámbito, recibo histórico `Delivery.releases`. Reutiliza `diagnosis.ts`, `user-test.ts` y Snapshot Storage.
- `AutomaticVersioning.tsx` / `automatic-versioning.css`: transición automática desde `UserTestStudio`, estado de captura/reintento y pantalla de cierre; exportación verificada de snapshot y documentos vigentes. Sin nuevas bases de datos ni endpoints.
- `DevelopmentDiagnosis.tsx` y `AutomaticTestExecution.tsx`: consulta de cierres previos sin iniciar otra suite. `VersionHistory.tsx`: filtro y exportación de cierres históricos. `context-export.ts`: recibos y manual generado, `development-events.ts`: evento de cierre.
- `tests/automatic-versioning.cjs`: 13 pruebas de lógica con puertos simulados; no prueba IndexedDB, agente o renderizado reales.

## Agent Development Studio (v0.31.0)
- `agent-development.ts`: modelo puro de solicitudes, huella portátil de referencia, eventos ordenados y máquina de estados declarados. `Workspace.agentSessions` opcional en el store existente; no añade base de datos.
- `AgentDevelopmentStudio.tsx` / `agent-development.css`: intención, descarga de solicitud, grafo de roles, historial, inspector, importación de lotes y correlación con entregas. `DevelopmentPanel.tsx` permite alternar modos sin desmontar el importador ZIP.
- `docs/AGENT_DEVELOPMENT_PROTOCOL.md` describe el intercambio; `tests/agent-development.cjs` cubre 12 casos. No hay endpoints ni runtime de agentes nuevos.

## Technical Planning & Decision Engine (v0.31.1)
- `technical-planning.ts`: validación de propuestas, revisiones y alternativas, aprobación vinculada a huella y hash, comprobante JSON. Registro opcional `AgentSession.planning`; no introduce otra base de datos. `agent-development.ts` establece la barrera de aprobación para solicitudes nuevas.
- `TechnicalPlanning.tsx` / `technical-planning.css`: revisión de estrategia, archivos y pruebas en columnas, decisiones mediante tarjetas, historial y descarga. `AgentDevelopmentStudio.tsx` conecta aprobación con inspección física previa y comprobación de concurrencia del store.
- `tests/technical-planning.cjs`: 10 comprobaciones de contrato, revisión, rutas, compatibilidad, referencias, selección y aprobación. El protocolo local se amplía en `docs/AGENT_DEVELOPMENT_PROTOCOL.md`.

## Managed Repositories (v0.31.2)
- `agent/managed-projects.mjs`: autorización de almacenamiento exclusivo, descubrimiento de repositorios directos, staging, creación con npm CLI de confianza, escritura de archivos validados y Git init. POST `/v1/projects` requiere token y autorización.
- `src/features/projects/managed-project.ts`: selección de plantillas, slug portable, lectura ZIP y detección de tecnologías. `ProjectCreationStudio` coordina preparación, lectura de archivos y registro de referencia inicial.
- `createStudioProject` admite inventario y binding iniciales dentro de la actualización del workspace. `setup.managed` distingue la nueva política de los proyectos históricos. `WorkspaceBindingPanel` no permite desvincular o cambiar raíz gestionada.
- `agent/start-glass.cmd`: arranque Windows para `repositories/` y `managed-backups/`, excluidos de Git. El agente rediscover raíces por directorio Git ordinario en el almacenamiento explícitamente autorizado. No se mueve ni migra el contenido histórico.

## Inventario de archivos entregados

```text
.gitignore
README.md
agent/README.md
agent/automatic-tests.example.json
agent/command-runner.mjs
agent/commands.example.json
agent/git-integration.mjs
agent/git-operations.mjs
agent/implementation-recovery.mjs
agent/local-agent.mjs
agent/managed-projects.mjs
agent/node-test-reporter.mjs
agent/safe-apply.mjs
agent/start-glass.cmd
agent/test-report.mjs
agent/user-test.example.json
desktop/README.md
desktop/assets.mjs
desktop/config.example.json
desktop/engine.mjs
desktop/environment.mjs
desktop/launch.mjs
desktop/main.mjs
desktop/native-files.mjs
desktop/native-transport.mjs
desktop/package.json
desktop/preload.cjs
desktop/preview-policy.mjs
desktop/preview.mjs
docs/AGENT_DEVELOPMENT_PROTOCOL.md
docs/ARCHITECTURE.md
docs/DELIVERY_PROTOCOL.md
docs/DEVELOPMENT_PROGRESS.md
docs/PEARL_EXPERIENCE_v0.21.5.md
docs/PEARL_REFINEMENT_v0.21.6.md
docs/PEARL_REFINEMENT_v0.21.7.md
docs/PEARL_REFINEMENT_v0.21.8.md
docs/STABILIZATION_CHECKLIST.md
docs/TECHNICAL_SPECIFICATION.md
eslint.config.js
index.html
package-lock.json
package.json
public/favicon.svg
public/icons.svg
src/app/App.css
src/app/App.tsx
src/components/layout/AppShell.css
src/components/layout/AppShell.tsx
src/components/layout/Header.css
src/components/layout/Header.tsx
src/components/layout/LegacyHeader.tsx
src/components/layout/Sidebar.css
src/components/layout/Sidebar.tsx
src/components/ui/Card.tsx
src/components/ui/ProgressBar.tsx
src/components/ui/StatCard.tsx
src/features/academy/academy.data.ts
src/features/academy/academy.mastery.ts
src/features/academy/academy.store.ts
src/features/academy/academy.types.ts
src/features/academy/academy.utils.ts
src/features/academy/components/CourseCard.tsx
src/features/academy/components/CourseContentEditor.tsx
src/features/academy/components/CourseForm.tsx
src/features/academy/components/CourseMastery.tsx
src/features/academy/components/LearningPath.tsx
src/features/academy/components/LessonEditor.tsx
src/features/academy/components/LessonViewer.tsx
src/features/academy/components/QuestionEditor.tsx
src/features/academy/components/QuizViewer.tsx
src/features/actions/action.store.ts
src/features/actions/action.types.ts
src/features/activity/activity.store.ts
src/features/activity/activity.types.ts
src/features/activity/activity.utils.ts
src/features/activity/components/ActivityHistory.tsx
src/features/activity/components/FocusTimer.css
src/features/activity/components/FocusTimer.tsx
src/features/calendar/calendar.store.ts
src/features/calendar/calendar.types.ts
src/features/calendar/calendar.utils.ts
src/features/calendar/components/AgendaInsights.tsx
src/features/calendar/components/CalendarWeek.tsx
src/features/calendar/components/EventForm.tsx
src/features/dashboard/DashboardPage.css
src/features/dashboard/components/DailyOverview.tsx
src/features/dashboard/components/DailyStreakCard.css
src/features/dashboard/components/DailyStreakCard.tsx
src/features/dashboard/components/DashboardAcademyCard.tsx
src/features/dashboard/components/DashboardFinanceCard.tsx
src/features/dashboard/components/DashboardHabitsCard.tsx
src/features/dashboard/components/DashboardPage.css
src/features/dashboard/components/DashboardProgressCard.tsx
src/features/dashboard/components/DashboardTasksCard.tsx
src/features/dashboard/components/DevelopmentCharts.tsx
src/features/dashboard/components/GoalJourneyCard.tsx
src/features/dashboard/components/ProjectsOverview.tsx
src/features/dashboard/components/TodaySchedule.tsx
src/features/dashboard/components/UpcomingReminders.tsx
src/features/dashboard/data/dashboard.data.ts
src/features/desktop/EnvironmentCard.tsx
src/features/desktop/NativePreview.tsx
src/features/desktop/ProfileTransfer.tsx
src/features/desktop/bridge.ts
src/features/desktop/desktop.css
src/features/desktop/environment.css
src/features/desktop/native-preview.css
src/features/desktop/profile-transfer.ts
src/features/development/AIContextBuilder.tsx
src/features/development/AgentDevelopmentStudio.tsx
src/features/development/ArchitectureSynchronizer.tsx
src/features/development/AutomaticTestExecution.tsx
src/features/development/AutomaticVersioning.tsx
src/features/development/BuildCaptureCompare.tsx
src/features/development/CapabilityMap.tsx
src/features/development/CausalDevelopment.tsx
src/features/development/CommandRunner.tsx
src/features/development/ConflictResolver.tsx
src/features/development/ContextStudio.tsx
src/features/development/CoverageMatrix.tsx
src/features/development/DeliveryImporter.tsx
src/features/development/DevelopmentAnalytics.tsx
src/features/development/DevelopmentDiagnosis.tsx
src/features/development/DevelopmentEvents.tsx
src/features/development/DevelopmentPanel.tsx
src/features/development/EvidenceManager.tsx
src/features/development/FileDiffStudio.tsx
src/features/development/GitIntegration.tsx
src/features/development/GitOperations.tsx
src/features/development/ImplementationRecovery.tsx
src/features/development/LocalAgentPanel.tsx
src/features/development/RegressionTracker.tsx
src/features/development/RequirementsRegistry.tsx
src/features/development/RestorePanel.tsx
src/features/development/SenseDevelopment.tsx
src/features/development/SnapshotPanel.tsx
src/features/development/TechnicalPlanning.tsx
src/features/development/TestCenter.tsx
src/features/development/UserTestStudio.tsx
src/features/development/VersionGraph.tsx
src/features/development/VersionHistory.tsx
src/features/development/WorkspaceBindingPanel.tsx
src/features/development/WorkspaceExplorer.tsx
src/features/development/WorkspaceOverview.tsx
src/features/development/agent-development.css
src/features/development/agent-development.ts
src/features/development/ai-context.css
src/features/development/ai-context.ts
src/features/development/architecture-sync.css
src/features/development/architecture-sync.ts
src/features/development/archive.ts
src/features/development/automatic-tests.css
src/features/development/automatic-tests.ts
src/features/development/automatic-versioning.css
src/features/development/automatic-versioning.ts
src/features/development/capability-map.css
src/features/development/capability-map.ts
src/features/development/capture-comparison.ts
src/features/development/causal-development.css
src/features/development/causal-development.ts
src/features/development/command-runner.css
src/features/development/command-runner.ts
src/features/development/conflict-resolver.css
src/features/development/conflict-resolver.ts
src/features/development/context-export.ts
src/features/development/context-format.ts
src/features/development/context-history.ts
src/features/development/context-setup.ts
src/features/development/context-studio.css
src/features/development/coverage-matrix.css
src/features/development/coverage-matrix.ts
src/features/development/delivery-import.css
src/features/development/delivery-import.ts
src/features/development/delivery-protocol.ts
src/features/development/development-analytics.css
src/features/development/development-analytics.ts
src/features/development/development-events.css
src/features/development/development-events.ts
src/features/development/development.css
src/features/development/development.store.ts
src/features/development/diagnosis.css
src/features/development/diagnosis.ts
src/features/development/evidence-manager.css
src/features/development/evidence-manager.ts
src/features/development/file-diff.css
src/features/development/file-diff.ts
src/features/development/git-integration.css
src/features/development/implementation-recovery.css
src/features/development/local-agent.css
src/features/development/local-agent.ts
src/features/development/path-mapping.ts
src/features/development/regression-tracker.css
src/features/development/regression-tracker.ts
src/features/development/requirements-registry.css
src/features/development/requirements-registry.ts
src/features/development/restore-engine.css
src/features/development/restore-engine.ts
src/features/development/safe-apply.ts
src/features/development/sense-development.css
src/features/development/sense-development.ts
src/features/development/snapshot-storage.css
src/features/development/snapshot-storage.ts
src/features/development/technical-planning.css
src/features/development/technical-planning.ts
src/features/development/test-center.css
src/features/development/test-center.ts
src/features/development/user-test.css
src/features/development/user-test.ts
src/features/development/version-graph.css
src/features/development/version-graph.ts
src/features/development/version-history.css
src/features/development/version-history.ts
src/features/development/workspace-binding.css
src/features/development/workspace-binding.ts
src/features/development/workspace-explorer.css
src/features/development/workspace-explorer.ts
src/features/development/workspace-policy.ts
src/features/development/workspace-view.ts
src/features/development/zip-development.css
src/features/development/zip-development.ts
src/features/finances/components/BudgetPanel.tsx
src/features/finances/components/ExpenseBreakdown.tsx
src/features/finances/components/FinanceOverview.tsx
src/features/finances/components/FinancialGoalCard.tsx
src/features/finances/components/FinancialGoalForm.tsx
src/features/finances/components/FinancialGoalsPanel.tsx
src/features/finances/components/TransactionForm.tsx
src/features/finances/components/TransactionList.tsx
src/features/finances/finances.store.ts
src/features/finances/finances.types.ts
src/features/finances/finances.utils.ts
src/features/finances/financial-goals.store.ts
src/features/finances/financial-goals.types.ts
src/features/finances/financial-goals.utils.ts
src/features/goals/goals.store.ts
src/features/goals/goals.types.ts
src/features/habits/components/HabitCard.tsx
src/features/habits/components/HabitForm.tsx
src/features/habits/components/HabitScheduleButton.css
src/features/habits/components/HabitScheduleButton.tsx
src/features/habits/components/HabitWeek.tsx
src/features/habits/habits.store.ts
src/features/habits/habits.types.ts
src/features/habits/habits.utils.ts
src/features/ledger/ledger.ts
src/features/pearl/CommitMosaic.tsx
src/features/pearl/DemoControl.tsx
src/features/pearl/DevelopmentActivity.tsx
src/features/pearl/PearlArt.tsx
src/features/pearl/ProjectEvidence.tsx
src/features/pearl/development-journey.ts
src/features/pearl/journey-path.ts
src/features/pearl/pearl-data.ts
src/features/pearl/pearl-demo.ts
src/features/planner/components/AcademyScheduleButton.css
src/features/planner/components/AcademyScheduleButton.tsx
src/features/planner/components/PlannerAvailability.css
src/features/planner/components/PlannerAvailability.tsx
src/features/planner/components/PlannerPreferencesPanel.css
src/features/planner/components/PlannerPreferencesPanel.tsx
src/features/planner/components/PlannerPriorityPreview.css
src/features/planner/components/PlannerPriorityPreview.tsx
src/features/planner/components/PlannerSchedulePreview.css
src/features/planner/components/PlannerSchedulePreview.tsx
src/features/planner/components/TaskScheduleButton.css
src/features/planner/components/TaskScheduleButton.tsx
src/features/planner/planner.academy.ts
src/features/planner/planner.availability.ts
src/features/planner/planner.calendar.ts
src/features/planner/planner.candidates.ts
src/features/planner/planner.confirm.ts
src/features/planner/planner.preferences.store.ts
src/features/planner/planner.priorities.ts
src/features/planner/planner.recurrence.ts
src/features/planner/planner.scheduler.ts
src/features/planner/planner.store.ts
src/features/planner/planner.sync.ts
src/features/planner/planner.types.ts
src/features/planner/planner.utils.ts
src/features/progression/components/AchievementCard.tsx
src/features/progression/components/LevelCard.tsx
src/features/progression/components/ProgressionSync.tsx
src/features/progression/components/XPHistory.tsx
src/features/progression/progression.config.ts
src/features/progression/progression.store.ts
src/features/progression/progression.types.ts
src/features/progression/progression.utils.ts
src/features/projects/components/ProjectCard.tsx
src/features/projects/components/ProjectCreationStudio.css
src/features/projects/components/ProjectCreationStudio.tsx
src/features/projects/components/ProjectForm.tsx
src/features/projects/components/ProjectLogo.tsx
src/features/projects/components/ProjectTasks.tsx
src/features/projects/components/RepositoryRecovery.css
src/features/projects/components/RepositoryRecovery.tsx
src/features/projects/managed-project.ts
src/features/projects/project-creation.ts
src/features/projects/projects.store.ts
src/features/projects/projects.types.ts
src/features/projects/projects.utils.ts
src/features/projects/repository-catalog.ts
src/features/sense/components/SenseBubble.css
src/features/sense/components/SenseBubble.tsx
src/features/sense/components/SensePlannerBridge.tsx
src/features/sense/components/SenseSessionPanel.css
src/features/sense/components/SenseSessionPanel.tsx
src/features/sense/sense.constraints.ts
src/features/sense/sense.engine.ts
src/features/sense/sense.recovery.ts
src/features/sense/sense.store.ts
src/features/sense/sense.types.ts
src/features/statistics/components/FocusChart.tsx
src/features/statistics/components/ProductivityBreakdown.tsx
src/features/statistics/components/StatisticsOverview.tsx
src/features/statistics/statistics.types.ts
src/features/statistics/statistics.utils.ts
src/features/streaks/streaks.store.ts
src/features/streaks/streaks.types.ts
src/features/streaks/streaks.utils.ts
src/features/tasks/components/TaskBoard.tsx
src/features/tasks/tasks.store.ts
src/features/tasks/tasks.types.ts
src/index.css
src/main.tsx
src/pages/AcademyPage.css
src/pages/AcademyPage.tsx
src/pages/ActivityExplorerPage.css
src/pages/ActivityExplorerPage.tsx
src/pages/CalendarPage.css
src/pages/CalendarPage.tsx
src/pages/CoursePage.tsx
src/pages/DashboardPage.css
src/pages/DashboardPage.tsx
src/pages/FinancesPage.css
src/pages/FinancesPage.tsx
src/pages/GoalsPage.css
src/pages/GoalsPage.tsx
src/pages/HabitsPage.css
src/pages/HabitsPage.tsx
src/pages/PlannerPage.css
src/pages/PlannerPage.tsx
src/pages/ProgressPage.css
src/pages/ProgressPage.tsx
src/pages/ProjectDetailPage.tsx
src/pages/ProjectWorkspace.css
src/pages/ProjectsPage.css
src/pages/ProjectsPage.tsx
src/pages/StatisticsPage.css
src/pages/StatisticsPage.tsx
src/pages/TasksPage.css
src/pages/TasksPage.tsx
src/styles/global.css
src/styles/pearl-adaptive.css
src/styles/pearl-brand-bridge.css
src/styles/pearl-compact.css
src/styles/pearl-focus.css
src/styles/pearl-materials.css
src/styles/tokens.css
start-glass-desktop.cmd
tests/agent-development.cjs
tests/ai-context.cjs
tests/architecture-sync.cjs
tests/automatic-tests.cjs
tests/automatic-tests.mjs
tests/automatic-versioning.cjs
tests/capability-map.cjs
tests/causal-development.cjs
tests/command-result.cjs
tests/command-runner.mjs
tests/conflict-resolver.cjs
tests/coverage-matrix.cjs
tests/delivery-import.cjs
tests/delivery-protocol.cjs
tests/desktop-engine.mjs
tests/desktop-profile-browser.cjs
tests/desktop-profile.cjs
tests/development-analytics.cjs
tests/development-events.cjs
tests/diagnosis.cjs
tests/environment-manager.mjs
tests/evidence-browser.cjs
tests/evidence-manager.cjs
tests/file-diff.cjs
tests/git-integration.mjs
tests/git-operations.mjs
tests/implementation-recovery.mjs
tests/local-agent.mjs
tests/managed-project.cjs
tests/managed-projects.mjs
tests/managed-watch.cjs
tests/native-bridge.mjs
tests/path-mapping.cjs
tests/pearl-smoke.cjs
tests/regression-tracker.cjs
tests/repository-catalog.cjs
tests/repository-refresh.mjs
tests/requirements-registry.cjs
tests/restore-engine.cjs
tests/run-suites.mjs
tests/safe-apply-plan.cjs
tests/safe-apply.mjs
tests/sense-development.cjs
tests/snapshot-browser.cjs
tests/snapshot-storage.cjs
tests/technical-planning.cjs
tests/test-center.cjs
tests/user-test.cjs
tests/version-graph.cjs
tests/version-history.cjs
tests/workspace-binding.cjs
tests/workspace-explorer.cjs
tests/workspace-view.cjs
tests/zip-development.cjs
tsconfig.app.json
tsconfig.json
tsconfig.node.json
vite.config.ts
```


## Sense Development (v0.29.2)
- `sense-development.ts`: proyección pura y determinista de `Workspace`, compone funciones de contexto, referencia, historial, Test Center, Regression Tracker, Architecture Synchronizer, Coverage Matrix y Capability Map. No persiste nuevas entidades; las recomendaciones se recalculan cuando cambia el workspace.
- `SenseDevelopment.tsx` / `sense-development.css`: tarjetas por prioridad, búsqueda, referencias expandibles, exportación JSON y enlaces de navegación. `workspace-view.ts` agrega `sense` y `ProjectDetailPage.tsx` monta el panel. `SenseBubble.tsx` ofrece acceso contextual, sin modificar el motor de sesiones.
- `tests/sense-development.cjs`: 13 casos de reglas, aislamiento por workspace, coherencia de referencias, navegación, orden, no mutación y fuentes parciales. No valida renderizado ni persistencia de navegador.


## Causal Development Model (v0.29.3)
- `causal-development.ts`: proyección pura de Workspace, Development Event Engine y Regression Tracker; comprobaciones temporales, candidatos de inspección por vínculos y hashes y cadenas por identidad exacta de intento. No modifica fuentes ni persiste nuevas entidades.
- `CausalDevelopment.tsx` / `causal-development.css`: panel dentro de Eventos, métricas, filtros, paginación, inspector, cadenas, navegación a entregas y eventos de prueba/evidencia, descarga JSON. `DevelopmentEvents.tsx` comparte las fuentes consultadas.
- `tests/causal-development.cjs`: 14 casos de observaciones, límites temporales, ascendencia, vínculos de requisitos/evidencias y resolución de conflictos.
- `docs/STABILIZATION_CHECKLIST.md`: criterios de verificación real pendientes antes de declarar estabilidad.

## Hotfix de repositorios gestionados
- `vite.config.ts`: excluye `repositories/` y `managed-backups/` de vigilancia y servicio de archivos; mantiene HMR de Glass.
- `agent/local-agent.mjs` identifica raíces gestionadas; `local-agent.ts` permite refrescar las raíces autorizadas sin persistir el token.
- `ProjectCreationStudio` recupera mediante lectura e inventario repositorios gestionados sin ficha; excluye las raíces ya vinculadas. No escribe ni regenera los archivos al recuperar.


## Glass Desktop Foundation (v0.32.0)
- `desktop/main.mjs`: ciclo de vida Electron, perfil appData/Pairtial Glass, protocolo estándar y seguro `glass://studio/`, ventana aislada, validación de frame emisor, menú y bloqueo de cierre mientras el motor trabaja. `desktop/assets.mjs` sirve solo `dist` y bloquea redirecciones de archivo; rutas SPA y CSP. No se carga contenido de proyectos en la ventana privilegiada.
- `desktop/preload.cjs`: solo `status` y `request`; IPC restringido, sin exponer el objeto ipcRenderer, Node ni token. `desktop/engine.mjs`: inicio del mismo `createAgent`, token aleatorio privado y puerto efímero en loopback, allowlist de rutas y métodos, límites de cuerpos/respuestas y adaptación binaria. Reutiliza Managed Projects, Safe Apply, Recovery, Command Runner y Git. CLI sin cambios de contrato. `nodeExecutable` explícito evita confundir Electron con Node en npm y tests.
- `src/features/desktop/bridge.ts` y `local-agent.ts`: adaptador IPC/Response en desktop y HTTP legado en web; todos los endpoints existentes se mantienen. `main.tsx`: conexión antes de montar App, avisos no bloqueantes. `ProjectCreationStudio`, `LocalAgentPanel`: el modo escritorio no pide tokens; modo web intacto.
- `profile-transfer.ts`, `ProfileTransfer.tsx`, `desktop.css`: página aislada antes de hidratar stores, exportación de 17 claves conocidas, tres DB de snapshots/evidencias/restauraciones, blobs SHA-256, importación destino vacío y marcador de recuperación. File System Access no portable. No copia archivos de repositorio. No atomicidad global.
- Almacenamiento: conserva `repositories/`, `managed-backups/`, identidad de raíces y claves existentes. Configuración avanzada local opcional `glass-desktop.local.json` (ignorada). No abrir simultáneamente el agente web sobre los mismos repositorios.
- Dependencia Electron independiente en `desktop/package.json` (45.5.0), instalador pendiente. `start-glass-desktop.cmd`, scripts npm y documentación de migración. `tests/desktop-engine.mjs`, `tests/desktop-profile.cjs` y harness de Chromium. Pruebas del motor real y codec, no prueba de Electron/IPC real ni migración IndexedDB real.

## Corrección de compilación v0.32.0-hotfix.1
- `RemoteDirectory` usa propiedades explícitas y constructor con asignaciones compatibles con `erasableSyntaxOnly`; el adaptador y el protocolo permanecen iguales. La vista de resumen sigue la navegación efectiva de `workspaceSummary`, con contexto opcional. El planificador conserva su contrato de entrada sin extraer valores no utilizados. No hay cambios de inventario, almacenamiento o transporte.


## Native Bridge (v0.32.1)
- `agent/local-agent.mjs`: handler común, reutilizado en servidor web o adaptador nativo. `desktop/native-transport.mjs` adapta streams de entrada/salida y cabeceras en memoria; `desktop/engine.mjs` no llama listen, conserva controles y counters de operaciones. Sin token expuesto ni servidor HTTP interno. `desktop/main.mjs` valida emisor y reintenta inicialización fallida; `local-agent.ts` conserva identidad de conexión nativa.
- `desktop/launch.mjs`: ejecuta binario CLI de paquete Electron vía Node local, entorno hijo saneado. `desktop/native-files.mjs`: lectura acotada del ZIP seleccionado en diálogo del proceso principal. `preload.cjs` y `bridge.ts` exponen operaciones específicas, no rutas arbitrarias. Integración en `DeliveryImporter` y `ProjectCreationStudio` conserva ruta de navegador y drag/drop.
- `desktop/preview-policy.mjs` y `preview.mjs`: política de origen y geometría, WebContentsView efímero, sin preload, Node ni permisos. Vista adjunta a ventana principal, cierre al abandonar, navegar o cerrar; captura de contenido real mediante capturePage. No se amplía la CSP privilegiada del Studio para renderizar proyectos.
- `src/features/desktop/NativePreview.tsx`, `native-preview.css`: superficie modal con controles y geometría sincronizada. `UserTestStudio` enlaza captura con evidencia ya existente y muestra miniaturas. `capture-comparison.ts` selecciona sesiones históricas aprobadas anteriores; `BuildCaptureCompare.tsx` presenta comparación opcional de capturas con arrastre y deslizador. Sin nuevo esquema persistente ni duplicación de blobs.
- `tests/native-bridge.mjs`: siete comprobaciones de políticas, transporte, selector y comparación; `tests/desktop-engine.mjs` verifica motor nativo sin puerto. No se ha ejecutado Electron en este entorno. El modo web y sus pruebas se mantienen.


## Environment Manager (v0.32.2)
- `desktop/environment.mjs`: probes fijos de versión de herramientas detectadas por `engine.mjs`, entorno hijo saneado, límite de salida y timeout. Inspección de raíz autorizada, identidad física, manifiesto de máximo 256 KiB con hash y lectura estable, marcadores de proyecto, detección de gestor y conteo de dependencias directas en node_modules (máximo 200). Enlaces, rutas no verificables, exceso de dependencias y gestores alternativos son incertidumbre explícita. No ejecuta scripts de la aplicación, no sigue rutas arbitrarias, no interpreta semver ni instala dependencias.
- `desktop/engine.mjs`: `environment(rootId?)` consulta exclusiva respecto a mutaciones del motor y no inicia trabajos durante operaciones existentes. Cache de versiones por 15 s, consulta de proyecto nueva cada vez. `main.mjs` valida origen y frame, `preload.cjs` solo expone operación específica, `bridge.ts` contrato tipado. No cambia HTTP legado, stores ni formatos de perfiles.
- `EnvironmentCard.tsx`, `environment.css`: estado efímero, consulta manual, evita resultados de otra raíz tras navegación, detalles técnicos plegados. Se integra en WorkspaceOverview, LocalAgentPanel y UserTestStudio. NativePreview agrega presets de dimensiones reales vía ResizeObserver y el puente existente; no agrega APIs privilegiadas al contenido de prueba.
- `tests/environment-manager.mjs`: once casos, incluido endpoint con raíz real y herramientas reales, sin ejecutar código del proyecto. Pendiente prueba UI/Electron real, compatibilidad de versiones y preparación automática.

## Managed Repositories (v0.32.3)
- `refreshManagedRoots` en `agent/managed-projects.mjs`: prepara un mapa de raíces gestionadas verificadas antes de publicarlo, conserva raíces externas. `GET /v1/roots?refresh=1` se serializa respecto de mutaciones/comandos y está admitido por el puente nativo. El cliente comparte una solicitud simultánea.
- `repository-catalog.ts`: proyección pura de identidad, fichas y workspaces. `RepositoryRecovery.tsx` la muestra en Proyectos; recuperación de archivos reutiliza `ProjectCreationStudio`; recuperación de ficha huérfana reutiliza su ID y store existente. No cambia los esquemas de snapshots, evidencias o entregas.
- Límites: las identidades dependen de ruta canónica e identidad de directorio; mover o sustituir la carpeta requiere revisión explícita. No hay vigilancia continua, migración de carpetas o restauración de un perfil eliminado sin respaldo.

## Lucid Build Navigation (v0.33.0)

`features/lucid/navigation.ts` define destinos creativos y técnicos; `LucidMark` dibuja la identidad; `CreativeSpace` conecta stores existentes a rutas de proyecto sin escribir datos. AppShell aplica Pearl a las nuevas rutas. Los motores, claves persistentes y perfil Electron permanecen intactos.

## v0.33.1 — Project Workspace
La ruta de proyecto sin tab abre playground; overview explícito conserva el resumen. CreativeWorkspace proyecta entregas y evidencias, sin modificar disco ni inferir ejecución. creativeSelection distingue referencia actual, restauración e historial y usa userTestTarget para elegibilidad. UserTestStudio conserva verificaciones físicas y autorización. HoldConfirm exige pulsación continua; no altera contratos de persistencia. La navegación global y el dashboard de constancia permanecen intactos. La ejecución directa incrustada, el autoarranque de proyectos y el destino GitHub corresponden a versiones posteriores. El diseño anti-formularios exige tarjetas visuales y confirmación sostenida para decisiones importantes; no se cambia diseño sin aprobación.

## v0.33.2 — Application Viewer

- Lienzo nativo integrado en Project Workspace, comandos `user-test` autorizados, inicio, parada, recuperación, recarga, encuadres PC/tablet/móvil y captura real.
- No se cambia el dashboard general, menú (salvo número de versión), Pearl ni las aprobaciones. Las capturas se asocian a la build solo si el proceso fue iniciado desde su referencia comprobada y se vuelve a verificar el inventario. Los procesos recuperados sin procedencia no generan evidencia de build.
- Vista aislada de Electron, solo origen local; se oculta fuera del área visible. Cerrar el visor conserva el proceso hasta detenerlo o vencer el límite de 120 s. No hay ejecución de builds históricas ni emulación móvil.
- La evaluación humana conserva sus requisitos previos; ejecutar o capturar no equivale a aprobar. Siguiente: v0.33.3 Project Creation.

## v0.33.3 — Project Creation
Selector de cuatro tarjetas visuales (GitHub informativo hasta 0.34.3), creación Vite, importación ZIP, registro de raíces locales previamente autorizadas sin copiar archivos. Confirmación HoldConfirm y navegación directa al Workspace. Referencia inicial sin entrega: visor local, lanzamiento único en memoria tras confirmación si existe user-test autorizado y la referencia coincide. Sin aprobación automática, sin evidencias de entrega inicial ficticias. No se instala software ni se ejecutan scripts importados sin autorización; la preparación automática se abordará en 0.34.1. El límite de 120 s se conserva. Dashboard, menú y Pearl global intactos salvo indicador de versión.


## v0.34.0 — Build Playground

- Nueva build abre el importador ZIP dentro del Workspace, sin cambiar la ruta a Desarrollo. Se reutiliza una única instancia del motor existente de entregas.
- Selector visual aprobado: ilustración vectorial, arrastre o selector nativo, feedback de arrastre, resumen de cambios y diferencias desplegables.
- Confirmación sostenida antes de escribir; verificación de referencia, protocolo, rutas, límites, respaldo, hashes y registro existentes. Se comprueban procesos activos del agente antes de registrar y aplicar desde Playground.
- La aplicación escribe en la raíz local vinculada tras la autorización; no es una build aislada ni un sandbox. No equivale a aceptación humana ni realiza commit/push automático.
- Suite autorizada existente, regreso al visor de la entrega aplicada; si no hay suite configurada el usuario puede regresar igualmente. No hay instalación automática ni lanzamiento nuevo automático en esta versión.
- Dashboard, sidebar (salvo versión), Pearl y pantallas ajenas conservados. Siguiente: v0.34.1 preparación automática y pruebas.


## v0.34.1 — Automatic Build Preparation

Tras aplicar el ZIP con HoldConfirm, el Workspace verifica la referencia física y la copia de respaldo, detecta manifiestos/lockfiles modificados, ejecuta `dependency-install` solo si hay cambios y existe autorización externa, y ejecuta la única suite `node-test` autorizada. Reutiliza automaticTarget, automaticResult, saveAutomaticResult y el fingerprint existente. Si la suite completa pasa y el inventario no cambia, transfiere un ticket efímero de una sola ejecución al Application Viewer, vinculado a la referencia y revisión del comando `user-test`. No se acepta ni se integra automáticamente una build. La detección no comprueba presencia de dependencias excluidas (node_modules), ni descubre comandos arbitrarios; los comandos conservan el límite 120 s y no son sandbox. Una instalación que modifique archivos inventariados bloquea el flujo hasta revisar la referencia. Fallos/cancelación no revierten la escritura ya autorizada. El inicio del visor puede fallar después de preparar la build; se muestran errores existentes. Dashboard, menú (salvo versión) y Pearl global intactos. Siguiente: v0.34.2 evaluación humana.

## v0.34.2 — Human Evaluation

- Tarjetas visuales Conservar, Mejorar y Descartar en User Test desde el Workspace; confirmación sostenida existente para aceptar o solicitar descarte.
- Reutiliza sesiones, capturas, observaciones y cierre local; instrucciones de corrección TXT y exportación ZIP de evidencias existente. No realiza operaciones Git remotas.
- Descarte solicitado es un estado persistente separado de restauración física. Se verifica el snapshot previo exacto, raíz, exclusiones y contenidos; se utiliza el motor de restauración manual con inventario exacto, comprobación de procesos y hashes. No se borran archivos automáticamente.
- Se conserva el dashboard, Pearl global y menú salvo versión. La evaluación requiere suite completa vigente y detener procesos antes de cerrar. Validación Electron y compilación completa pendientes. Siguiente: v0.34.3 GitHub Integration.


## v0.35.2 — Time Travel
Desde Build Gallery o Timeline, el usuario elige recuperar una copia histórica o crear una alternativa. Solo se aceptan snapshots de cierre completos vinculados por ID, proyecto, versión y fingerprint; se comprueban todos los bytes SHA-256. La copia se exporta con rutas originales o se importa mediante el motor de repositorios gestionados en una raíz nueva, con inventario posterior exacto, sin sobrescribir la raíz activa ni alterar sus ramas. Ambas opciones crean un proyecto independiente, no una rama del repositorio original. El proyecto nuevo conserva una referencia textual al origen; no hereda sesiones ni aprobaciones. Requiere Git y repositorios gestionados; límite de importación 32 MiB y política de exclusiones existente. Los paquetes y secretos excluidos no se recuperan. Se abre el Workspace pero no se instala ni ejecuta código automáticamente: los comandos requieren autorización específica. Si falla el registro tras crear la raíz, puede recuperarse mediante el catálogo existente. Hotfix de GitOperations incluido. Dashboard, menú salvo versión y estilos globales conservados.


## v0.36.1 — Experimental Variants
Experiment Lab agrupa proyectos registrados por experimentOrigin (projectId, slotId, createdAt). Reutiliza Time Travel, verificación de snapshots y Managed Repositories para crear copias independientes. Cada alternativa conserva sus propios registros y evidencias; las portadas históricas se identifican como tales. No se fusionan archivos, no se inicia ejecución paralela ni se cambia el proyecto original. Las copias requieren Git y Managed Repositories; mantienen el límite de importación de 32 MiB. Siguiente: v0.36.2 Parallel Experiments, previa aprobación.

## v0.36.2 — Parallel Experiments
Desde Experiment Lab se seleccionan dos variantes del mismo Save Slot y se abren sus Application Viewer independientes. Se reutilizan los controles de inicio, detención, recarga y captura; permite ampliar una vista y solicitar ambas capturas (operaciones independientes, no atómicas). La evaluación se realiza en el Workspace de cada variante, después de detener las ejecuciones. No hay sincronización de gestos ni métricas de CPU/RAM.

El agente permite hasta dos procesos únicamente con solicitud paralela explícita y comandos user-test de Vite autorizados, con host 127.0.0.1, puerto fijo diferente y --strictPort. Comprueba que el puerto esté libre antes de iniciar y reserva raíz y puerto hasta la finalización. No asigna puertos automáticamente ni garantiza que otro proceso externo no tome el puerto después de la comprobación. La vista paralela solo admite la URL anunciada correspondiente al puerto autorizado. Los comandos ordinarios siguen siendo exclusivos; Git, escritura y recuperación permanecen bloqueados durante las ejecuciones. Cada vista Electron conserva su sesión aislada y se limita a su origen. Salir no detiene los procesos; el límite de 120 s permanece. El ejemplo agent/parallel-experiments.example.json muestra dos configuraciones; usar rutas reales y el archivo externo de comandos autorizado, sin sobreescribir autorizaciones existentes. Se necesitan dependencias instaladas y comandos previamente configurados.

Validación: 65/65 suites Node aprobadas, incluida prueba con dos procesos TCP de prueba (no Vite real), puertos repetidos/ocupados, ámbito de raíz y cancelación independiente. Sintaxis TSX comprobada. Compilación bloqueada por tipos vite/client y node ausentes; Electron simultáneo no verificado. Siguiente: v0.36.3 Experiment Selection, previa aprobación.


## v0.36.3 — Experiment Selection
Selección visual de variantes del Save Slot exacto; HoldConfirm prepara un ZIP de cambios de una variante activa aprobada. Comparación de tres inventarios: snapshot de origen verificado, carpeta original actual y captura de la variante. Se conservan cambios exclusivos del original; coincidencias se omiten; conflictos, eliminaciones pendientes, colisiones de rutas y políticas de exclusión incompatibles bloquean exportación. Se comprueban hashes, procesos activos y se repiten escaneos antes de exportar. No se escriben archivos de los proyectos ni se eliminan alternativas. El usuario importa el ZIP manualmente mediante Nueva build (rutas originales, sin prefijo ni recorte) y revisa nuevamente el resultado; el ZIP no bloquea cambios concurrentes posteriores ni garantiza compatibilidad semántica. No hay fusión automática ni registro persistente de ganador.
Validación: 66/66 suites, incluida experiment-selection.cjs. Compilación completa bloqueada por tipos vite/client y node ausentes; Electron pendiente. No se modifican estilos globales ni pantallas ajenas al laboratorio.


## v0.37.0 — Visual Capture & Annotations
Visual Feedback 1/4. Capturar y anotar desde Application Viewer guarda primero la captura real mediante Evidence Manager y abre su copia congelada; también se accede a capturas existentes de la build desde Project Workspace. No detiene el proceso ni altera la imagen original. Selección rectangular por arrastre, marcas numeradas, selección de observaciones, visibilidad y deshacer creación durante la sesión. Coordenadas normalizadas al tamaño de la imagen, persistencia localStorage por proyecto, entrega, evidencia y SHA-256; lectura de imagen verificada por Evidence Manager. Hasta 100 regiones por captura y 2000 caracteres por nota. No cambia evaluaciones humanas existentes ni incluye todavía las marcas en los paquetes User Test; se exportarán en Feedback Package. No hay dibujo libre, flechas, identificación DOM ni sincronización entre ventanas. Los datos permanecen en el perfil local; no se guardan en el repositorio.
Validación: 67/67 suites Node, incluida visual-annotations.cjs (geometría, ámbito, identidad hash, persistencia simulada y sintaxis TSX). npm run build bloqueado por tipos vite/client y node ausentes; arrastre, captura y persistencia en Electron pendientes de validación. Se conserva dashboard, menú salvo versión, Pearl y pantallas ajenas. Siguiente: v0.37.1 Selection & Drawing, previa aprobación.


## v0.37.1 — Selection & Drawing
Visual Feedback 2/4. Se amplía el editor existente con seis herramientas: región rectangular, elipse, lazo poligonal, pincel libre, flecha y texto en región; paleta de seis colores. Modelo vectorial con puntos normalizados (máximo 512 por marca), compatible con las regiones previas. Hasta 100 marcas por captura; notas de 2000 caracteres. Deshacer y rehacer hasta 40 estados durante la sesión, agrupando las ediciones de texto al perder foco. Exportación PNG de la captura original y las marcas visibles mediante Canvas y SVG, máximo 16 millones de píxeles; no modifica la evidencia original. El texto en el lienzo se recorta al área dibujada; la observación completa permanece disponible. No hay edición de vértices, presión de lápiz, selección semántica DOM ni exportación estructurada conjunta de Feedback Package. Se conserva el almacenamiento local existente, sin sincronización entre ventanas.
Validación: 68/68 suites Node aprobadas, incluida selection-drawing.cjs (geometría, seis herramientas, persistencia compatible y sintaxis TSX). npm run build bloqueado por tipos vite/client y node ausentes. No se verificaron los gestos, la composición PNG ni la interfaz real en Electron. Se conserva dashboard, menú salvo versión, Pearl y pantallas ajenas. Siguiente: v0.37.2 Idea Board, previa aprobación de diseño.


## v0.37.2 — Idea Board
Lienzo por proyecto con notas, referencias raster locales, capturas verificadas y anotaciones existentes, conexiones, grupos visuales, arrastre, redimensionado y zoom. Persistencia localStorage con límite de 3,500,000 caracteres por tablero, 80 objetos y 160 conexiones; referencias de hasta 2 MiB. Los grupos son fondos visuales, no contenedores jerárquicos. Las capturas se referencian sin duplicar archivos; las anotaciones se consultan al abrir. No se exporta todavía el tablero en Feedback Package. No se modifican las evidencias originales. Siguiente: v0.37.3 Feedback Package, previa aprobación.

Validación: 69/69 suites Node aprobadas, incluida idea-board.cjs. npm run build bloqueado por los tipos vite/client y node ausentes (TS2688). Interacciones, imágenes y persistencia real en Electron pendientes de validación.

## v0.38.0 — Build Health (partial)

Unified health diagnostics and lockfile inventory, explicit verification commands, restricted desktop status and JSON export in existing Environment Manager. 71/71 suites passed. Full compilation and Windows GUI acceptance blocked by missing local dependencies; see [Build Health](BUILD_HEALTH.md). Core Reliability remains in progress; Discovery and agents remain deferred.


## v0.38.1 — ZIP Engine Hardening (partial)
- The existing import workflow now supports full-project comparison at root and partial delivery mode. Missing paths are informational and always preserved. Protocol v1 stays partial and unmodified.
- ZIP reads use bounded Blob slices and per-entry DEFLATE streams; the complete compressed archive is not copied into a renderer ArrayBuffer by the parser. Central directory capped at 16 MiB. Validate all local/central headers, data descriptors, overlapping ranges, unsupported flags/types, portable paths and directory/file collisions before inflation; excluded contents are not inflated or CRC-checked.
- Display entry-count progress and allow cancellation during analysis, never during a write transaction. Desktop IPC, protocol unpacking, snapshot retention and Base64 apply still have memory costs.
- Existing 100 MiB archive, 50 MiB per-file, 200 MiB inventory, 2500 entries in inventory and 32 MiB write limits remain. ZIP64, encrypted and multipart archives are unsupported.
- Explicit deletion and individual change selection deferred; no deletion is inferred from omission. Recovery must be verified before destructive writes. Build Health compilation and Windows/Electron validation remain open.

## v0.38.2 — Safe Recovery (partial)

Historical recovery now has an explicit direct action in RestorePanel, using the existing snapshot comparison, HoldConfirm, verified historical bytes, pre-restore workspace snapshot, persistent restore record and referenceNeedsReview marker. The dedicated authenticated `/v1/restore` route uses the existing external-backup transaction and per-file before/after hash checks; a null after hash means an explicitly authorized removal, not an omitted ZIP entry. The regular `/v1/apply` route still rejects deletions. The desktop bridge admits the new route. Completed direct recovery verifies the entire admitted inventory before recording lastRestore; on errors the reference remains pending review. Manual ZIP recovery remains available.

Recovery journals understand a removed file as an absent after state and can recreate its verified original during rollback without overwriting a newly appeared file. Protected paths, stale hashes, ambiguous case, hardlinks, symlinks and file/directory collisions remain blocked. This does not guarantee atomic multi-file replacement or immunity from concurrent external filesystem changes. Stop edits and runtime processes before recovery. Interrupted recovery guards or unknown locks still require manual inspection. Empty directories, permissions of historically missing files, Git history, excluded paths and arbitrary ZIP deletion manifests are not restored automatically. Limits remain 32 MiB incoming writes, 200 MiB original backup, 2500 paths.

Validation: 72/72 existing suites passed, including 13 recovery HTTP cases (real create/replace/remove, stale and protected-path rejection, simulated interrupted restore with rollback, and existing real killed-process test). TSX transpilation syntax checks passed. Full production build blocked by missing vite/client and node type definitions. No Windows/Electron runtime or visual certification. Next: v0.38.3 Persistent History; retain the pending Build Health and ZIP hardening items.


## v0.38.3 — Persistent History (partial)

The existing Transferir datos workspace exports profile format v2, with a SHA-256 digest of the serialized payload (excluding the integrity field) and existing per-blob hashes. Version 1 remains readable without a global integrity guarantee. The allowlist covers the 17 existing static keys and dynamic visual annotation/Idea Board keys; these use their original domain validators and identity checks. Unknown storage keys and origin-bound filesystem handles are excluded. The existing three IndexedDB databases retain their schema. Read-only verification reports version, size, key/row counts, annotation sets and boards. Import remains restricted to an empty desktop destination with an interruption marker; recovery includes the dynamic keys. The pending marker also gates browser boot. Backups are manual and timestamped; no automatic retention, repository/agent backup, full schema migration engine or in-place recovery is implemented. Close other windows and avoid edits during transfer. Limit 256 MiB, with JSON/Base64 memory overhead; checksum is not authentication.

Validation: 72/72 automated suites passed, including 7 profile codec tests. Chromium round-trip harness updated but timed out in this environment; full Vite build blocked by missing vite/client and node types. Electron/Windows and physical profile recovery remain unverified.

## v0.39.0 — Runtime Stability (partial)

Existing command runner supports explicit `mode: "server"` in the external trusted command configuration, restricted to Node `user-test` Vite commands on fixed IPv4 loopback ports with `--strictPort`. Legacy commands remain bounded tasks. The configured timeout is the startup deadline for servers; first TCP success removes that deadline. A recurring bounded TCP probe reports readiness or unavailability; this is not an HTTP health check or proof of process ownership. Fixed-port reservation and preflight are shared with parallel experiments; maximum two explicitly parallel jobs, otherwise exclusive execution. Persistent output retains a bounded recent log. Windows cancellation attempts the system taskkill executable with tree and force flags; failures are exposed and direct child kill is attempted. POSIX group cancellation remains. Viewer reuses authorized port and readiness, offers restart with stop confirmation, inventory recheck and command revision validation, and distinguishes server and task modes. Existing authorized task mechanism accepts absolute Lean/Lake executables, no new integration or actual Lean test. The existing mutation and desktop-exit guards remain; stop processes before modifying files or quitting. No orphan adoption, persistent supervisor across restarts, CPU/RAM metrics, or measured resource limits; external processes can survive abrupt exit. No automatic changes to private command configurations.

Validation: 73/73 automated suites passed, including a real TCP fixture for startup deadline, persistent execution, port collision, bounded output and cancel/relaunch. Not a real Vite server. Changed TS/TSX syntax verified separately; full build blocked by missing vite/client and node type definitions. Viewer behavior, extended duration, Windows tree cancellation and Electron remain unverified. Next: v0.39.1 Version Integrity. Prior stabilization debt remains open; no stable certification.

## v0.39.1 — Version Integrity (partial)
- New Version Integrity panel in Version History; derives latest received delivery and historical approved closures from existing records. Two scans of the authorized directory with optional local Git observation; rejects concurrent workspace/inventory changes, reports additions/modifications/absences and hashes. If drift is observed without a pending delivery, sets the existing referenceNeedsReview gate (no source writes). Pending deliveries retain their existing review workflow to avoid blocking verification. Observation is point-in-time, not a watcher.
- Existing inventory fingerprints identify coincident closure metadata and the latest suite; previous records are preserved, not retroactively relabeled as current. Local Git HEAD matching a recorded commit is not proof of publication, nor proof of a full repository tree outside admitted paths. No remote access or push.
- Compares two complete closure snapshots with identical root and exclusion policy, verifies both manifests and contents through existing snapshot storage; exports JSON observations/differences. Incoming delivery ZIPs are not treated as complete snapshots. Evidence IDs are receipt metadata, not fresh evidence-byte verification.
- Build Git destination now rejects duplicate proposal paths and rechecks inventory and local Git after commit before writing a receipt. Commit failures remain recoverable through manual inspection; no automatic rollback.
- Verification: dedicated domain and TS/TSX syntax suite passed. General runner timed out near its end (no FAIL SUITE in captured prefix); remaining three suites passed individually. Full build blocked by missing vite/client and node types. Browser/Windows/Electron acceptance remains pending. Existing limitations and unresolved Core Stable criteria remain. Next: v0.39.2 Desktop Distribution.


## v0.39.1.1 — Project Context
- Selector compacto en la posición del aviso Demo; la acción de demo permanece bajo Más herramientas y la carga inicial automática conserva su condición de visita al dashboard.
- `OperationsProvider` comparte una única selección por ID entre Header y Dashboard. Preferencia local `pairtial-operations-context-v1`, con retorno inmediato a general si desaparece el ID. Es una preferencia de dispositivo, no parte de los respaldos de proyecto.
- Los componentes existentes reciben el contexto sin cambiar la cuadrícula, materiales Pearl, temporizador, camino ni mosaico naranja. Métricas, entregas, tareas, actividad, recordatorios y gráficos se derivan de los stores existentes.
- La tarjeta de versión informa de la última aplicación registrada, de una restauración o de una referencia por revisar; no acredita el inventario físico actual. Las entregas históricas muestran estado registrado.
- Recordatorios de agenda: solamente eventos de categoría proyecto con objetivo vinculado a un único proyecto; eventos ambiguos permanecen en visión general. Tareas y sesiones utilizan su ID explícito.
- FocusTimer usa el proyecto seleccionado como valor inicial de una nueva sesión; las sesiones existentes conservan sus IDs y el estado en el store. Cambiar contexto puede cerrar la configuración aún no aplicada.
- Camino de progreso: utiliza el objetivo ya vinculado; no genera un roadmap ficticio. El desbloqueo automático por entregas corresponde a Progress & Gamification. Las estadísticas siguen las categorías existentes; el refinamiento de agregación y exploración corresponde a Activity & Statistics.
- Numeración visible 0.39.1.1; SemVer npm/Electron `0.39.2-operations.1` (posterior a 0.39.1 y anterior a 0.39.2).
- Pruebas: `tests/operations-context.cjs`, navegación y Pearl. La compilación integral y la validación visual real en Windows/Electron siguen pendientes.


## v0.39.1.2 — Progress & Gamification (entrega parcial)
- Conserva los paneles, posiciones y materiales Pearl del Centro de operaciones. El porcentaje del Camino de progreso y su estado vacío enlazan con `/goals?project=<id>`; no se añade un panel al dashboard.
- Roadmap: reutiliza `silvana-goals`, el vínculo `Project.goalId` y etapas existentes. Crear una ruta de proyecto no cambia el objetivo global. Un objetivo compartido exige crear una ruta independiente, conservando el anterior. Los hitos admiten condición manual o por etiqueta de versión (normalizada igual que Version History), inclusive versiones futuras. Se rechazan duplicados y cruces entre proyectos. Los documentos maestros no se reescriben.
- `project-roadmap.ts` deriva estados consecutivos a partir de las etapas y las entregas, sin persistir un contador duplicado. La última aplicación registrada de la versión debe estar validada con pruebas satisfactorias y evidencia o con cierre histórico consistente con el último User Test aprobado y suite automática. ZIP recibido, aplicación sola, pruebas fallidas, descarte o nueva ejecución incompatible no desbloquean. Reabrir una condición bloquea etapas posteriores hasta satisfacerla; las terminaciones manuales se conservan. No certifica archivos físicos ni publicación remota.
- `use-roadmap.ts` comparte el cálculo entre camino, editor de objetivos y Enfoque de hoy. Los hitos automáticos no se pueden completar mediante clic manual; el clic abre el editor. Respuesta visual discreta al detectar más etapas completadas en la misma sesión de escritorio (respeta reducción de movimiento). `sessionStorage` solo guarda una observación visual, no el progreso.
- `development-progress.ts` contextualiza Enfoque de hoy y racha: sesiones positivas, aplicaciones, aprobaciones y commits registrados (un día cuenta una vez; no cuenta ZIP recibido sin aplicar ni fechas futuras). El temporizador mantiene la atribución original; las nuevas sesiones demo quedan marcadas como tales. La racha sigue vigente hasta terminar el día actual. Se reutiliza el ledger y no se introduce otro registro de tiempo.
- La progresión XP reutiliza IDs existentes por etapa, observa cambios de Development y excluye objetivos demo. Al retirar demo se retiran también sus roadmaps. La aprobación o revocación se refleja en el estado derivado sin acumular XP duplicados. Los logros históricos siguen el comportamiento anterior.
- OP09/10 conservados y vinculados, OP11–15 implementados, OP16 parcial (respuesta visual sin aceptación Electron). No hay análisis automático de documentos Markdown ni criterios arbitrarios de requisitos, solo hitos explícitos. No se certifica la estabilidad.
- Validación: 76/76 suites en ejecución general; tras refinamientos finales se repitieron específicamente project-roadmap y Pearl smoke (31 pruebas), ambas aprobadas. Sintaxis TS/TSX inspeccionada; compilación `npm run build` bloqueada por TS2688 (tipos vite/client y node ausentes). Electron y Windows pendientes. Véase TEST_RESULTS_v0.39.1.2.txt.
- Numeración visible v0.39.1.2; SemVer npm/Electron `0.39.2-operations.2`. Siguiente: v0.39.1.3 Activity & Statistics. Después Desktop Distribution y Release Candidate.


## v0.39.1.3 — Activity & Statistics (entrega parcial)

- OP17–OP20: agregador derivado de Ledger, proyectos y Development Store, con semana local lunes–domingo, 84 celdas de Git, deduplicación por hash normalizado, entrega por proyecto/ID y sesión por ID. Excluye fechas futuras y registros inválidos; distingue historial ausente, registrado y cobertura parcial entre proyectos. Las sesiones se atribuyen al día de finalización; no se inventan categorías ni duración diaria de sesiones que cruzan medianoche. Los porcentajes redondeados suman 100 cuando hay tiempo.
- OP21: celdas naranja seleccionables mediante teclado o ratón, inspector modal nativo con fecha, commits, entregas recibidas y sesiones finalizadas. No incorpora paneles permanentes ni modifica la distribución Pearl.
- OP22–OP23: tarjetas superiores, gráficas, mosaico y actividad reciente comparten las reglas de cálculo. Reactividad desde stores; actualización del calendario cada 30 s y al recuperar foco. Commits locales confirmados desde Glass se registran con fecha y asunto observados en HEAD si están disponibles. Los commits externos siguen requiriendo importar historial; no se afirma cobertura completa del repositorio ni publicación remota.
- OP24: sin nuevo almacenamiento persistente; selector y fuentes existentes conservados. 77/77 suites en la ejecución general; tras el refinamiento de registro Git se repitieron operaciones estadísticas, Pearl smoke (31 pruebas), Build Git y contexto, y se verificó sintaxis de 10 módulos. Compilación bloqueada por TS2688 (vite/client y node ausentes); no se verificó visualmente Electron/Windows ni el flujo de UI real del inspector. Véase TEST_RESULTS_v0.39.1.3.txt.
- Numeración visible v0.39.1.3; SemVer npm/Electron `0.39.2-operations.3`. Siguiente: v0.39.2 Desktop Distribution. No se declara Core Stable.


## v0.39.1.4 — Build Chain Import
- Importador existente: selección múltiple o arrastre de hasta 100 ZIP, orden numérico sugerido por nombre, etiquetas editables, reordenación y retirada antes de empezar. Detecta duplicados por versión y huecos internos cuando comparten prefijo numérico. No presume continuidad real.
- Cada ZIP ordinario se valida y captura secuencialmente con el motor ZIP existente; se conservan exclusiones, límites y hashes. El usuario configura entrega completa/parcial y niveles de envoltura. No elimina archivos ni aplica código. Los ZIP de protocolo requieren importación individual por ahora.
- Cada captura exitosa queda como snapshot de tipo delivery con metadatos chain (ID de cadena, posición, nombre, alcance, envoltura, política), no como entrega aplicada ni aprobada. Reutiliza IndexedDB y respaldo de perfil. Historial accesible en Build Chain y Copias recuperables. No guarda el ZIP original ni reconstruye un árbol de trabajo acumulado.
- Ante error: consultar (reintentar/sustituir ZIP o saltar) o saltar automáticamente y mostrar motivo. Pausa al finalizar el ZIP en curso. La cola y sus errores viven en la sesión abierta; no se persisten todavía. La opción de tests por build se registra por snapshot para el futuro runner; no ejecuta tests del proyecto.
- Numeración visible 0.39.1.4; SemVer npm/Electron 0.39.2-operations.4. No se modifica el dashboard.
- Validación: 8 pruebas de Build Chain (incluye 48 ZIP de ensayo y persistencia simulada mediante adaptador), 8 ZIP Hardening, 11 Snapshot Storage, navegación. No se ejecutó la suite completa ni se verificó IndexedDB en Electron; compilación bloqueada por tipos vite/client y node ausentes.
- Siguiente: v0.39.1.5 Sequential Build Runner: cola persistente, revalidación de base, Safe Apply, tests opcionales, decisiones frente a errores y recuperación. No saltar una escritura de resultado incierto sin recuperar o verificar el disco; una omisión de delta puede invalidar siguientes versiones.

### Sequential Build Runner v0.39.1.5
`chain-runner.ts` coordina estados serializables; `SequentialBuildRunner.tsx` escribe el journal `Workspace.chainRun` antes de efectos laterales; `DevelopmentPanel` reconstruye fuentes desde blobs verificados de snapshots archivados, compara exclusiones y referencia y reutiliza registerAndApply. `chain-tests.ts` reutiliza la autorización y registro de pruebas existentes. Tras una interrupción, el coordinador bloquea la fila activa y exige inspección y reconciliación explícita. La persistencia usa el store de desarrollo actual; no es un lock distribuido entre ventanas ni un journal físico independiente. El motor físico conserva sus propios locks y respaldos. Solo una cadena de aplicación activa por workspace en la interfaz.


## v0.39.1.6 — GitHub Remote Integration (partial)

The existing project Git panel now exposes remote HEAD inspection, fetch and non-force push with a preview fingerprint and HoldConfirm. Only an externally configured `origin` matching `https://github.com/OWNER/REPO.git` is supported; extra local Git configuration keys are rejected. The engine uses the trusted Git executable, isolated Git configuration and the fixed Git Credential Manager helper `manager` (no Glass credential storage, no interactive prompts). Authenticate externally first; availability of the helper depends on the installation. Fetch updates the current branch tracking ref without checkout and verifies it against the remote. Push requires a clean observed tree, an up-to-date fetched remote ancestor for existing divergent HEADs, and publishes the reviewed local commit. No force, tags, pull with physical changes, repository creation or OAuth. Remote status may become stale immediately; network failures can occur after a remote side effect, so inspect before retrying. A push publishes reachable commit history, not just the current diff; inspect history for sensitive data before authorizing.

Validation: eight new tests with real local Git and simulated network, 13 existing Git operation tests, nine integration tests and build Git/navigation suites passed. TS/TSX syntax only; full build fails TS2688 (missing vite/client and node types). No actual GitHub credentials/network publication, Windows Credential Manager or Electron UI validation. Internal SemVer 0.39.2-operations.6; visible version v0.39.1.6. No dashboard changes.

## v0.39.1.7 — Chain Git Integration
- ChainRun conserva configuración Git opcional (rama, HEAD inicial, solicitud de push); cada fila mantiene checkpoint committing/committed/blocked y hash. El HEAD esperado avanza únicamente tras un commit confirmado. La aprobación humana sigue separada.
- El adaptador reutiliza build-commit del agente, comprueba inventario y rutas exactas, hashes, rama, padre y árbol limpio. Los recibos por entrega registran cadena, snapshot, hash, estado de pruebas y publicación observada. Un fallo Git no se puede omitir si dejaría cambios mezclados; un ZIP inválido previo a escritura o tests fallidos siguen la política existente.
- Push final opcional con vista previa y HoldConfirm adicional, origin HTTPS GitHub configurado, sin force. No se publica automáticamente ni se almacena credencial. La comprobación remota es puntual. Si se pierde el recibo de un commit realizado, requiere resolución manual, no reintento ciego. No existe exclusión distribuida entre ventanas o procesos externos.
- Se preserva Pearl. Versión interna SemVer 0.39.2-operations.7. Pruebas específicas aprobadas; simulación de 48 commits, operaciones Git locales reales verificadas por separado, remoto simulado. Build completa bloqueada por TS2688 (vite/client y node), Electron y Windows pendientes.

### Native CMD (v0.39.1.8)
`desktop/engine.mjs` → `agent/native-developer.mjs` (herramientas y acciones fijas) → `agent/local-agent.mjs` → `agent/command-runner.mjs` (autorización, exclusión, PID, TCP, cancelación) → `ApplicationViewer.tsx`. Las acciones se generan al consultar la raíz; no necesitan catálogo estático para los nuevos proyectos Vite. `CommandRunner.tsx` excluye acciones CMD de los resultados de pruebas. La interfaz utiliza las rutas IPC existentes, sin un puente genérico de shell. Se conserva el modelo de recuperación y los tests estructurados.

### Project Entry & Git Setup (v0.39.1.9)
ProjectCreationStudio → explicit overview route → WorkspaceOverview Git card → GitIntegration / GitSetup → local-agent Git preview and execute → git-setup.mjs. First commit reuses git-operations.mjs and observed HEAD ledger; publishing reuses git-remote.mjs. No duplicate Git state persistence. Existing project navigation default remains Playground except explicit creation route.


## v0.39.1.10 — Commit Workflow (DX17–DX24)

- La aplicación individual confirmada registra una solicitud de commit persistente, independiente de las pruebas. Se presenta en el importador; el historial permite retomar la última entrega. No se duplica el diálogo para una cadena.
- Mensaje sugerido por manifiesto válido; si no existe, `Update to v0.0.9` cuando el ZIP contiene esa versión (o `Update to Entrega 0001` si no se identifica una versión). El usuario puede editarlo. La cadena conserva su marcador de identidad y estado de pruebas.
- Git autorizado, comprobación de raíz, inventario y recuperación, rutas exactas (máximo 100), índice limpio respecto a preparación, confirmación prolongada, HEAD y padre verificados. El recibo se mantiene separado de aprobaciones, actualiza el historial Git observado y permite preparar un push opcional con segunda confirmación.
- Aplazar conserva el registro y advierte antes de una aplicación posterior; los cambios ajenos bloquean el commit protegido. Una ejecución incierta se bloquea hasta revisión manual; con árbol limpio puede desbloquearse sin atribuir un commit no comprobado.
- El planificador excluía ya los archivos con mismo tamaño y SHA-256. El agente ahora vuelve a verificar los originales y omite filas idénticas incluso si un cliente las envía; las solicitudes sin cambios se rechazan sin escribir. Se conservan archivos ausentes; no se generan commits vacíos.
- Tests individuales opcionales tras el diálogo; las cadenas conservan su política. Los tests y el lanzamiento siguen siendo acciones distintas. No se modificó el dashboard ni se unificó todavía la interfaz de importación múltiple (DX25–DX32).
- Límites: prueba del componente por sintaxis y reglas de dominio, no navegador/Electron; pruebas Git reales locales y red remota simulada; compilación completa bloqueada por tipos faltantes de Vite/Node. No se certifica Windows ni GitHub real. Los commits manuales externos no se asocian automáticamente. Versión interna SemVer `0.39.2-operations.10`.

## v0.39.1.11 — Unified Build Import (DX25–DX32)

The individual ZIP importer and Build Chain now share the existing ZIP Development surface, permanent heading, history shortcut, Pearl drop styling and inline mode selector (Una build / Varias builds). Multiple files dropped on the individual drop zone open the chain inline. The mounted chain draft is preserved when switching modes; replacing the selection from the individual drop zone requires confirmation. Mode switches are disabled during analysis, picker, commit/test workflow, archive or chain execution, and individual application is prohibited while a persisted chain run exists. Reopen a project with a persisted run to resume in chain mode; close the completed run before returning to single applications. Chain archival and application remain distinct steps within the same surface, using existing policies, optional tests, optional per-build commits, protected final push and error recovery. Single ZIP retains its native Electron picker; multi-ZIP uses the existing multiple file input. No changes to hash comparisons, write engine, CMD, dashboard or Git transport.

Validation: 13 existing selected suites and seven new unified-import checks passed; new interaction checks use a mocked hook/JSX render harness, not real React/Electron. Full compilation attempted; blocked by missing vite/client and node type definitions (TS2688). Real Electron/Windows interaction and complete end-to-end workflow remain pending (DX32 partial). Unarchived queue state remains in memory only, not persisted across closing Glass. Internal SemVer 0.39.2-operations.11; visible version v0.39.1.11.

### v0.39.1.12 — Project Creation Refinement
Creation is isolated from the project list. Individual and multiple ZIP selection share the creation surface. A numbered, gap-free initial chain provisions the first ZIP as the baseline and archives remaining ZIPs sequentially through existing Build Chain snapshots; they are not automatically applied, tested or approved. Retry preserves archived rows in the current session; closing loses unarchived selections. Technology tags are in the identity card. The creation-only hold button uses orange progressive illumination and retains the existing 1100ms guard. Navigation targets the project overview. Internal SemVer: 0.39.2-operations.12. Six selected existing suites and one new static suite passed; full compilation blocked by missing vite/client and node types. Windows/Electron and end-to-end initial chain creation remain unverified.


## v0.39.1.12-hotfix.1 — Git Diagnostics & Initial Commit

- First commit preview and execution resolve only `user.name` and `user.email` from local Git configuration or, if absent, direct global configuration (includes disabled). The effective identity is part of the approval fingerprint and passed only to the commit/identity commands. Global configuration is not copied into the repository. Existing isolation of hooks, external filters and signing is retained.
- Initial HEAD remains optional; review is read-only and no staging occurs without explicit confirmation. No automatic push.
- Failed Git commands now report the subcommand, exit status and bounded local stderr with URL/token redaction; network stderr is deliberately suppressed to reduce credential leakage. Default Git command timeout increased to 15 seconds; Windows index path comparison is case-insensitive.
- Git Setup exposes the authorized absolute project path and native desktop actions to open its folder, open Windows CMD and copy the path. IPC accepts only the root ID and a fixed action, revalidating directory identity.
- Update the existing Glass source folder in place, retaining `repositories`, `managed-backups`, the desktop profile and `.git`. Rebuild and restart, then revisit the existing project's Git panel and review its first commit.
- Validation: real local Git on Linux, simulated remote network, isolated global-identity fixture; Windows CMD/Electron launch and the original Windows failure are not yet reproduced. Full TypeScript/Vite compilation requires local dependencies.

## v0.39.1.12-hotfix.2
Git Integration panels use distinct stable keys per repository to prevent reconciliation duplication.


## v0.40.1 — Project Workspace Visual Foundation

Project-only navigation: Dashboard, Specs, Style, Files, Builds, Branches, Tests, Calendar, Aplicación and Git. Existing URL tabs and legacy tools remain accessible under Más herramientas. Specs, Style, Branches and Calendar are explicitly pending surfaces with links to existing tools; no fabricated data or model integration. Existing Pearl, dashboard and Git operations remain unchanged. Full visual validation in Windows Electron is pending.


## v0.40.2 — Project Dashboard & Roadmap Visualization
Project-only roadmap surface: horizontal selectable milestones, existing project-scoped goal progress, shortcuts to Specs, Style and Files, explicit pending Checklist Log. Existing overview, Git and runtime preserved. No DNA parser or LLM integration yet. Empty or shared goals are not presented as project-specific completion.


## v0.40.3 — Project DNA Cards

- Specs presenta seis tarjetas Pearl con ilustraciones vectoriales, selección y vistas previas individuales.
- La selección se vincula al URL del proyecto; los accesos del dashboard abren su documento correspondiente.
- Catálogo visual independiente; no crea archivos ni interpreta los documentos antiguos. El editor, la persistencia DNA y las APIs se mantienen para sus etapas previstas.
- Contexto anterior disponible mediante Documentos actuales. Dashboard general y Git sin cambios.

### v0.40.4 — DNA Document Workspace
Visual Foundation 04/20. Specs opens a document workspace with read/write modes, a natural-language sheet and optional content guidance. Drafts are held in a non-persisted, project/document-scoped Zustand store for the current application session; switching tabs or projects preserves them, but reload/exit clears them. Read mode renders literal text, including line breaks, without interpreting Markdown or HTML. No repository files, verified checklist entries, commits or API requests are created. The Checklist Log editor is explicitly an unverified draft. Durable persistence and LLM integration remain deferred to their scheduled phases. Existing DNA cards, legacy documents and project navigation remain available.


### v0.40.5 — Style Workspace
Project-only Style surface with current project identity preview and existing identity editor, three interactive drag-return samples, local raster reference gallery (six images per project, 2 MiB each), natural-language exploration notes and a direct link to Visual Alignments. Notes and references are session-only, isolated per project, and never automatically alter DNA or repository files. No LLM calls, file persistence or automatic approval. Motion samples are illustrative, not applied to the project.


### v0.40.6 — File Alignment Workspace

Dual read-only alignment surfaces in Files. Actual paths come from the registered reference, not a live scan. Explicit temporary planned paths are separate from natural-language File List; no semantic parser or automatic DNA updates. Exact path/type comparison, shared search and selection, add/remove planned paths, explicit unknown/excluded states. Empty folders cannot be verified from file inventory. Existing explorer, binding and snapshots retained. Session-only plan; LLM interpretation deferred.


## v0.40.7 — Build Gallery

Builds abre la galería de entregas reales como vista inicial, con tarjetas Pearl, versión en la esquina y capturas vinculadas a la entrega mediante el almacén de evidencias existente. Conserva historial detallado, grafo, comparación y Time Travel. La selección se sincroniza con la entrega del workspace. Añadir build abre el importador existente. No se inventan capturas ni ramas. El stack solapado y las tres superficies de importación se reservan para las siguientes iteraciones.


## v0.40.8 — Glass Build Stack
Dedicated Build Gallery uses a horizontally scrollable, overlapping translucent card stack with backdrop blur, stable selection and keyboard focus. Existing screenshots, timeline, import and comparison remain unchanged. Enhanced drag and stack navigation belong to v0.40.9.

### v0.40.9 — Build Stack Interaction
Dedicated gallery supports mouse drag after a 6 px threshold, bounded scroll, click suppression after drag, pointer cancellation, native touch scrolling and keyboard Arrow/Home/End navigation. No repository writes or new dependencies. Electron visual/pointer validation remains pending.


## v0.40.10 — Build Import Surfaces
Three Pearl import cards below the dedicated Build Gallery: individual and linear route to the existing guarded ZIP importer with an explicit one-shot mode request. Pending commits, active chains and existing import work remain protected. The branched option opens an explicitly non-executing preparation surface and links to Branches. Real branch ingestion remains deferred; no new Git writes or dependencies.


## v0.40.11 — Branch Explorer

Read-only horizontal delivery ancestry based on explicit parentDeliveryId links. Unknown ancestry, missing parents, cycles and restoration bases are not inferred. Select a node and open its delivery; Git branches and merges are not executed. Drag and screenshot previews remain pending.


## v0.40.12 — Branch Navigation & Drag
Branch Explorer reuses the horizontal pointer drag hook with a branch-node selector, a 6 px threshold, click suppression and keyboard navigation. Center view clamps both axes to the selected node; reduced motion uses immediate scrolling. Selection stays independent of scrolling. No Git writes or new ancestry. Real Electron gesture validation pending.

### v0.40.13 — Branch Screenshot Preview
Node hover/focus displays the selected build cover (or latest readable screenshot), scoped to project and delivery. Lazy evidence reads verify integrity; object URLs are revoked on exit. Preview is hidden during drag; no Git mutations. Missing evidence is explicit. Electron rendering remains to be validated.


## v0.40.14 — Verification Pipeline
Superficie Pearl de verificación en importación individual y Tests. Muestra recuentos de cambios locales y progreso real de comparación; las fases semánticas DNA, verificación LLM y contrato están explícitamente pendientes. Sin cambios en ejecución, Git ni importación de cadenas.

## v0.40.15 — Human Build Verifier
Pearl split workspace in Application: existing runtime and capture controls alongside read-only manual criteria from the selected delivery test plan. Tests links directly to the selected delivery in Application. No new approval, semantic interpretation, or changes to runtime permissions. Existing annotation workflow preserved; new editor and checklist interactions are reserved for v0.40.16–17. Native viewport may require scrolling to become fully visible.

### v0.40.16 — Annotation Editor
Visual Feedback now uses five primary tools (pencil, arrow, circle, rectangle, click-to-erase) and three colors; original captures and legacy marks remain intact. Right sidebar shows recorded manual criteria (read-only), build notes stored as evidence, screenshot selection/import/refresh and verified gallery cover assignment. Region notes remain attached to the original capture. Checklist editing is deferred to v0.40.17; semantic analysis is not connected. No automatic Git or DNA changes.


## v0.40.17 — Checklist & Tests
Manual review controls in the live verifier and annotation sidebar use the existing Test Center journal. Results require explicit evidence; no automatic approval, command execution or DNA inference. The live verifier only accepts current, open viewer context; historical screenshots may be manually reviewed with evidence. Existing validation is invalidated on new attempts.

## v0.40.18 — Build Calendar
Project-local monthly calendar derived from retained delivery timestamps, with received/applied/verified/publication filters, unique build counts, local dates and direct gallery navigation. Applied is the default. Missing historical events are not reconstructed. Read-only; no Git or DNA mutations.


## v0.40.19 — Intelligence Center
Global Pearl workspace under Más herramientas. Six provider cards, editable in-page model identifier drafts, a default model and per-operation overrides. Credential Vault is explicitly locked until secure desktop integration; no secret inputs, storage, network requests, model discovery, or provider connections. Drafts reset on leaving the page. No change to project files, Git or the general dashboard.


## v0.40.20 — Visual & Kinesthetic Review
Scoped consolidation of Project Workspace and Intelligence Center: keyboard focus, disabled cursor, hidden navigation, long labels, reduced motion, and container-width responsive layout for review panels, DNA cards and calendar. No global dashboard changes, no provider calls, no Git or persistence changes. Visual Foundation iteration 20/20; real Electron/Windows visual acceptance remains pending. Next: v0.41.1 Connected Interfaces (shared project context).

### v0.40.21 — Runtime Diagnostics & Port Detection
Operational stabilization 1/7. Native Vite selects a free loopback port in 5173–5183 before launching with strictPort; explicitly configured server commands retain their authorized port. A bounded HTTP probe distinguishes unavailable ports, TCP without HTTP, non-2xx HTTP responses and HTTP readiness. The viewer exposes the assigned endpoint, latest response and attachment state. HTTP readiness is not proof of socket ownership, successful rendering or build verification. Port selection has a bind/launch race; strictPort prevents silent fallback. Windows CMD/Electron integration and viewer clipping remain pending. Previous TS7022 and TS2345 hotfixes included. No dependencies changed.

### v0.40.23 — Zero-Copy Local Project Import
Native desktop folder selection authorizes an external directory in place. The private glass-local-projects.json catalog stores path and root identity; restart revalidates identities and does not silently adopt replacement folders. Existing inventory and project registration are reused; no source files, dependencies or Git metadata are copied, installed or initialized. Existing context review and inventory limits remain. Git recovery and deletion are subsequent iterations.

### v0.40.24 — Existing Project Adoption & Git Recovery
Existing authorized folders are inspected using the read-only Git endpoint. Up to 100 HEAD-reachable commits are copied into project statistics, never synthesized as Glass deliveries. Git inspection failure does not prevent local adoption; the Git panel exposes diagnostics. The Git panel includes up to 200 cached remote refs (including symbolic refs), configured remote names and truncation indicators. No fetch, checkout, credential retrieval or source relocation is performed. Ordinary repositories only; remote references may be stale.


### v0.40.26 — Safe Project Deletion
Two explicit deletion modes: remove Glass project data (preserve original code), or move an authorized physical source folder to the OS trash after hold confirmation and a native dialog. A busy engine, pending Git changes, changed folder identity, overlapping roots, or an unauthorized physical source blocks destructive deletion. No GitHub removal or permanent filesystem deletion fallback. Project-scoped workspace, evidence, snapshots, restore records, annotation and idea-board data are cleaned independently; tasks remain detached, historical ledgers and safety backups remain. Local-folder authorization is retained for data-only removal to permit later adoption; full deletion removes its catalog entry after successful trash. Cleanup across browser databases is not atomic; retry data-only if source trash succeeded and later cleanup failed. Actual Electron trash integration and IndexedDB cleanup require Windows verification. Fixed remote symbolic ref naming to preserve origin/HEAD. No new dependencies.
