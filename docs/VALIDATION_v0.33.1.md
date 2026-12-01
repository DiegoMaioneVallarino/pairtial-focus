# Validación v0.33.1 — Project Workspace

- 52/52 suites del runner `npm test`, ejecutadas con Node 22 y TypeScript global (`NODE_PATH=$(npm root -g)`). El runner excluye las suites browser, tal como en la versión anterior.
- Nueva suite creative-workspace: selección real, historial sin restauración, referencia restaurada/no revisada, requisitos de User Test, entrega pendiente.
- Suite de navegación: versión 0.33.1 y entrada a playground.
- Transpilación sintáctica TS/TSX sin diagnósticos para cinco archivos de implementación nuevos o modificados. No equivale a comprobación completa de tipos.
- Comparación SHA-256 contra v0.33.0-sidebar-restaurado: ningún archivo de dashboard general ni estilos globales cambiado; Sidebar.tsx solo cambia la versión. No hay archivos eliminados.
- No se ejecutó compilación Vite/TypeScript completa ni Electron en este entorno: las dependencias locales no están instaladas. No se verificaron visualmente gestos, capturas, tamaños o el control HoldConfirm. Requieren prueba manual en Windows.
- El lienzo inicial muestra evidencia almacenada o estado vacío; no pretende ser ejecución en vivo. El botón Probar aplicación abre User Test existente cuando elegible; el Application Viewer integrado es v0.33.2. GitHub, autoarranque y restauración de builds históricas son posteriores.
- Prueba manual sugerida: abrir un proyecto sin entregas, seleccionar entrega pendiente/histórica/actual, abrir y cerrar inspector, visitar resumen y requisitos, iniciar User Test elegible y probar pulsación breve, sostenida, cancelada y mediante teclado. Confirmar que no se publica ni modifica rama al aprobar una sesión.
