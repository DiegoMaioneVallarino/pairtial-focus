# Glass Desktop Foundation · v0.32.0

## Diseño

Electron 45.5.0, dependencia aislada de la aplicación web. Se abre `glass://studio/` (protocolo estándar y seguro); el origen no cambia al reiniciar. `assets.mjs` sirve exclusivamente archivos de `dist` y permite las rutas internas SPA. El proceso principal aloja el mismo `createAgent` que usa la CLI, en un puerto loopback efímero con token aleatorio retenido en el proceso principal. El renderer aislado usa `glassDesktop.status()` y `glassDesktop.request()` por IPC; el request se restringe a rutas y métodos del protocolo existente, no permite URLs arbitrarias, headers ni ejecución libre. Se valida el emisor y frame principal. El motor revalida raíz, caminos, hashes, autorizaciones y operaciones como antes. La UI web usa el transporte HTTP anterior. No se ha eliminado aún HTTP interno: el bridge directo sin servidor se planifica en v0.32.1.

`BrowserWindow`: `contextIsolation:true`, `sandbox:true`, `nodeIntegration:false`, `webSecurity:true`, `webviewTag:false`. CSP sin scripts inline/eval ni frames remotos; navegación externa bloqueada. Los enlaces de preview loopback se abren en el navegador externo, nunca con el preload de Glass. El proceso rechaza segunda instancia de escritorio y bloquea el cierre normal durante operaciones activas. No protege frente a terminación forzada, ejecución maliciosa de proyectos, ni una CLI iniciada en paralelo. Cierra el agente previo. El proceso principal y los comandos de proyectos no son un sandbox de ejecución.

## Configuración opcional

Copia `desktop/config.example.json` a `glass-desktop.local.json` en la raíz de Glass. No se añade a Git ni se acepta desde ZIP. Ejemplo para un usuario que ya tiene una configuración de comandos externa:

```json
{
  "roots": ["C:\\Users\\usuario\\otro-proyecto"],
  "nodeExecutable": "C:\\Program Files\\nodejs\\node.exe",
  "npmCli": "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js",
  "gitExecutable": "C:\\Program Files\\Git\\cmd\\git.exe",
  "commandConfig": "C:\\Users\\usuario\\pairtial-commands.json",
  "gitWrite": true
}
```

Solo se admiten rutas absolutas y no solapadas, con las reglas del motor anterior. No configures la carpeta padre de `repositories/` como raíz externa. `gitWrite:false` permite lectura Git sin operaciones de escritura de Git; no elimina la autorización de Safe Apply en las raíces configuradas. Los comandos se autorizan por configuración externa como antes; `node` usa el Node detectado, **no Electron**. Las herramientas ausentes generan avisos; los comandos requieren autorización y no se habilitan automáticamente en un proyecto nuevo. El gestor integral de herramientas corresponde a v0.32.2. Si falta el motor por un error de configuración, corrige el archivo y reinicia.

## Datos

Perfil estable en appData/Pairtial Glass (`glass://studio/`), independiente de la antigua página web y del puerto del motor. Transferencia explícita desde la página web actualizada `/profile-transfer` antes de abrir el primer escritorio. Importación únicamente a perfil vacío, claves conocidas, 3 bases IndexedDB con esquema v1, comprobación SHA-256 de blobs, límite 256 MiB y 100000 registros. No se copian permisos File System Access, ni se migran carpetas de proyecto ni se sobrescriben perfiles. Una transferencia interrumpida deja un marcador; la limpieza solo opera sobre la importación al destino inicialmente vacío. No es una transacción atómica entre DB y localStorage; el archivo fuente y perfil anterior permanecen intactos. Cierra las demás pestañas antes de exportar. La migración browser/desktop y permisos nativos todavía requieren pruebas reales. Los datos del perfil no deben compartirse públicamente. Configuración, rutas, repositorios y respaldos permanecen en la ubicación previa, no en el ZIP.

## Verificación manual de aceptación (pendiente)

1. Instalar dependencias y Electron; `npm run desktop` en Windows. Abrir sin tokens, probar modo web anterior y cerrar/reabrir. Comprobar persistencia de datos y rutas SPA.
2. Exportar perfil real de prueba desde el origen web anterior, importar al perfil de escritorio vacío y comprobar fichas, snapshots, evidencias, contexto y permisos. No probar primero con la única copia de datos. Revalidar hashes de snapshots.
3. Generar proyecto Vite desde cero (red y Node compatibles); importar ZIP de confianza; revisar identidad de raíz después de reiniciar; recuperar ficha interrumpida. Aplicar una entrega con backup y ejecutar un comando opt-in; validar User Test y Git.
4. Verificar descargas de blob, acceso a portapapeles, enlaces loopback, navegación, cierre con operación activa y rechazo de frame externo. Confirmar ausencia de recargas Vite provocadas por repositorios internos.
5. Confirmar que no existe dependencia de terminal separada para el motor, revisar rendimiento en hardware de destino, comprobar `npm run build` y `npm run lint`.

No hay instalador ni binario en el ZIP. Las dependencias de escritorio requieren acceso a npm y al distribuidor de Electron. El lockfile independiente debe generarse al instalar, revisarse y versionarse posteriormente. No declarar estable por pasar solo las pruebas Node.

Referencias de implementación: https://www.electronjs.org/docs/latest/tutorial/security y https://www.electronjs.org/docs/latest/api/protocol/ . Versión seleccionada: https://releases.electronjs.org/release/v45.5.0 (estable publicada el 24-11-2026).

## Native Bridge v0.32.1
Esta sección reemplaza la descripción del puerto efímero de v0.32.0 para el escritorio: se invoca el handler compartido en memoria, sin escuchar HTTP. El servidor web antiguo mantiene su protocolo. El launcher `launch.mjs` sanea el entorno hijo y utiliza el CLI Electron instalado. La vista local temporal restringe solicitudes al origen seleccionado, no comparte almacenamiento ni preload del Studio y no es un sandbox del servidor local. La captura y el selector nativo requieren validación real en Electron. El máximo de un ZIP seleccionado es 100 MiB y el de una captura PNG es 10 MiB. Prueba de aplicación dentro del User Test mantiene sus condiciones de entrada anteriores.


## Environment Manager v0.32.2
En Resumen del proyecto, User Test o el motor integrado, pulsa **Comprobar**. Glass consulta Node, npm y Git con argumentos de versión fijos y analiza la raíz vinculada. Los detalles están plegados por defecto. No instala herramientas ni bibliotecas; reinicia Glass tras una instalación externa. La presencia de bibliotecas directas no valida sus versiones ni la ejecución. En User Test se puede probar una aplicación web local ya iniciada en tres tamaños de viewport, sin emulación de hardware. Se mantienen las autorizaciones anteriores y los límites de la vista local.

## Managed Repositories v0.32.3
En Proyectos, «Tu biblioteca local» comprueba los repositorios gestionados al entrar y permite actualizar la lista. Recuperar un repositorio crea su ficha sin sobrescribir archivos. Si el workspace anterior sigue presente y su identidad coincide exactamente, «Recuperar historial» conserva el ID anterior. No se recupera automáticamente un perfil eliminado ni se repara una carpeta trasladada.
