# Pairtial Local Agent — v0.25.0

Requiere Node.js 20+ (pruebas ejecutadas con Node.js 22). Sin dependencias adicionales. No es un servicio remoto ni un agente de IA. Solo ofrece lectura; no hay comandos de shell, escritura, borrado ni instalación automática.

## Windows CMD

En una terminal, desde la raíz de Pairtial Focus:

```cmd
node agent/local-agent.mjs --root "C:\Users\diext\pairtial-focus"
```

Puedes repetir `--root "C:\ruta\otro-proyecto"` para autorizar otras carpetas concretas. No autorices la carpeta de usuario completa ni unidades enteras. El proceso imprime las raíces autorizadas con sus identificadores abreviados y un token aleatorio por arranque. Mantén esa terminal abierta. No compartas el token ni lo guardes en Git. Ctrl+C detiene el servicio y revoca el token.

En una segunda terminal, ejecuta `npm run dev` como siempre. Abre el proyecto en Focus, Archivos → Carpeta de trabajo → Pairtial Local Agent. Introduce puerto 47831 y token. Selecciona una raíz, escanea y confirma el inventario. Si el proyecto ya usa el selector de carpetas del navegador, desvincúlalo explícitamente antes de cambiar al agente; conserva el inventario histórico. Los snapshots antiguos conservan su identidad original (un cambio de proveedor no demuestra equivalencia física para restaurarlos).

El token solo permanece en memoria de la interfaz. Tras recargar o reiniciar el agente, vuelve a conectarlo. El ID de raíz se deriva de la ruta canónica y la identidad del directorio; reemplazar/mover la raíz requiere revalidación. No se crea una autorización de carpetas desde una petición HTTP.

Por defecto se aceptan los orígenes exactos `http://localhost:5173` y `http://127.0.0.1:5173`. Si Vite inicia en otro puerto, reinicia el agente añadiendo `--origin http://localhost:5174` (ajusta al origen exacto que muestra Vite). `--port 47832` cambia el puerto del agente; introdúcelo en la interfaz. No habilites exposición por LAN, túneles o proxies. El navegador puede pedir acceso a la red local; si rechaza la conexión, conserva el flujo anterior con el selector de carpetas.

## API v1 (solo GET autenticado)

- `/v1/roots`: protocolo, modo y raíces autorizadas (ID y nombre, sin ruta absoluta).
- `/v1/entries?root=<id>&path=<ruta relativa>`: directorio; `path=` corresponde a la raíz.
- `/v1/file?root=<id>&path=<ruta relativa>`: bytes, tamaño y fecha de modificación.

El cliente utiliza `Authorization: Bearer <token>`, sin cookies, redirecciones ni caché. Escucha exclusivamente en `127.0.0.1`. Host y orígenes permitidos se validan. Las protecciones permanentes se comprueban en servidor; las exclusiones personalizadas del proyecto se aplican en el cliente antes de descargar cada archivo. No es un detector exhaustivo de secretos. Se rechazan rutas inválidas, nombres incompatibles, enlaces simbólicos/junctions detectables y archivos con múltiples hardlinks. Las lecturas comprueban identidad y cambios; no son un aislamiento contra procesos locales hostiles ni una captura atómica. Archivos de hasta 50 MiB; 10.000 entradas por directorio; el inventario mantiene sus límites de 2.500 archivos y 200 MiB. Los archivos leídos por el agente se transfieren completos (incluso si el visor después los clasifica como grandes). No se guardan snapshots en el agente: se mantienen en IndexedDB.

## Pruebas

`node tests/local-agent.mjs` utiliza TypeScript instalado en el proyecto (como las pruebas existentes). Comprueba el servicio HTTP real y el adaptador de frontend en Node. No equivale a validación de Chrome o de Windows. El ZIP fuente no incluye package.json ni dependencias del frontend.
