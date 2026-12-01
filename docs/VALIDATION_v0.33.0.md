# Validación v0.33.0

- `NODE_PATH=$(npm root -g) npm test`: 51/51 suites, 0 fallos (Linux, Node 22.16.0, TypeScript global). El runner excluye las suites `-browser.cjs`.
- Transpilación sintáctica de siete archivos TS/TSX modificados: correcta. No equivale a comprobación de tipos ni a renderizado.
- `npm ci --offline`: bloqueado por ENOTCACHED (zustand 5.0.15). No se ha ejecutado build Vite, Electron ni pruebas visuales. No se adjuntan capturas simuladas.
- Verificación manual pendiente: abrir cada espacio, comprobar estados activos y navegación atrás/adelante; usar un proyecto real para abrir incorporación, pruebas e historial; verificar perfil existente, vista compacta, teclado y ausencia de regresiones visuales.
- Arte de portadas: Pearl ilustrativo, no screenshots. Studio conserva dashboard hasta v0.33.1.
- Distribución: fuente y desktop, sin node_modules, dist, repositorios de usuario ni respaldos privados. No reemplazar el perfil local.
