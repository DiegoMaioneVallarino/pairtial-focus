# Validación v0.35.0
- `NODE_PATH=$(npm root -g) npm test`: 59/59 suites, 0 fallidas. La prueba nueva cubre aislamiento, orden, selección de portada, decisiones humanas y sintaxis de archivos modificados. No es una prueba de navegador ni de persistencia real.
- `npm run build`: TS2688, faltan definiciones `vite/client` y `node`; no se alcanzó Vite ni Electron.
- Se mantienen los archivos de dashboard, Pearl, menú salvo versión y resto de páginas. Galería no altera archivos del proyecto; usa evidencias históricas verificadas. Pendiente validar interacción real en Electron.
