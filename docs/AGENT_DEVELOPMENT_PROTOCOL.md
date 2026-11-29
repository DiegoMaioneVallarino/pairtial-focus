# Agent Development — intercambio local v1

Introducido en v0.31.0. Esta especificación describe un intercambio de archivos, no un servicio de ejecución, ni una API de red, ni un conector de Pairtial Core. El usuario exporta una solicitud para un agente propio y puede importar lotes de eventos de ese agente. Todos los estados del agente son declarados, no verificados por Focus.

## Solicitud

Desde Desarrollo → Agent Development, escribe una intención y pulsa Preparar solicitud. Focus escanea la carpeta vinculada para comprobar la referencia, registra la solicitud localmente y descarga `agent-request-<runId>.json`. No hay formularios de versión, roles o archivos. Se puede descargar de nuevo si la referencia y la raíz vinculada no han cambiado. La solicitud no contiene código, documentos, rutas absolutas ni credenciales extraídas del disco; la intención y los nombres de archivos pueden incluir información sensible. Compártela solo con agentes de confianza.

Campos: `format: "pairtial-agent-request"`, `schemaVersion: 1`, `runId` (UUID), `projectId`, `contextId` (igual a `runId`), `createdAt`, `intent`, `reference` (fingerprint, exclusiones e inventario de rutas relativas, tamaños en bytes y SHA-256), `roles`, `delivery`, `meaning`. El agente debe disponer de una copia aislada del proyecto; cotejar los hashes de los archivos de base antes de trabajar. No debe escribir en la carpeta de destino vinculada a Focus. Si necesita documentación o código, se puede utilizar el AI Context Builder existente de forma explícita. La huella incluye el inventario ordenado, las exclusiones de la referencia y un identificador de raíz nulo para el intercambio; no sustituye la verificación de cada archivo. El identificador privado de la raíz se conserva solo en el registro local.

## Eventos

El agente puede exportar uno o más eventos mediante un archivo JSON. Ejemplo ilustrativo de un primer lote; utiliza los identificadores exactos de tu solicitud y las fechas reales (UTC):

```json
{
  "format": "pairtial-agent-events",
  "schemaVersion": 1,
  "projectId": "project-id-from-request",
  "runId": "12345678-1234-4234-8234-123456789abc",
  "events": [
    {"seq": 1, "role": "architect", "state": "running", "at": "2026-11-28T20:01:00Z", "detail": "Inspeccionando la copia del proyecto."},
    {"seq": 2, "role": "architect", "state": "completed", "at": "2026-11-28T20:03:00Z", "detail": "Estrategia técnica preparada."}
  ]
}
```

Importa el lote en el inspector de la solicitud correspondiente. No se ejecuta su contenido. Cada lote es validado en su totalidad antes de persistir cambios; no se admiten propiedades adicionales. Secuencia entera estrictamente ascendente dentro del lote, empieza en 1 y continúa sin huecos. Un prefijo de eventos previamente importados puede repetirse únicamente si coincide exactamente; no se duplica. Fechas UTC no decrecientes desde la creación. El detalle es texto plano de hasta 2048 bytes UTF-8. Límite de 128 KiB y 64 eventos por lote/solicitud (la máquina de estados v1 admite como máximo dos transiciones por rol). No se verifican firmas ni la autenticidad del emisor.

Roles: `architect`, `engineer`, `quality`, `supervisor`. Todos empiezan en espera sin eventos. Architect inicia primero. Engineer y Quality pueden iniciar en paralelo después de que Architect termine; Supervisor puede iniciar cuando ambos terminen. Cada rol transiciona de espera a `running`, y de ahí a `completed` o `failed`. Un fallo termina el seguimiento de ejecución y no permite más transiciones; los reintentos y decisiones estructuradas corresponden a versiones futuras. Supervisor completado significa candidato declarado, no validación técnica ni humana. Cerrar seguimiento es local: no cancela un proceso externo.

## Entrega candidata

El agente devuelve un ZIP compatible con [DELIVERY_PROTOCOL.md](DELIVERY_PROTOCOL.md), con el `contextId` y `projectId` de la solicitud y un `deliveryId` nuevo. El botón Incorporar ZIP abre el pipeline existente. Las entregas registradas con esos identificadores aparecen en el estudio de agentes como correlaciones declaradas. Esta v1 no exige que los eventos sean importados antes de recibir un ZIP ni autentica la correlación. El importador y Safe Apply verifican de forma independiente los hashes base, rutas y contenido entrante; las pruebas autorizadas, el diagnóstico, el commit y la validación humana conservan sus mecanismos previos.

## Persistencia y alcance

Hasta 40 solicitudes y 256 KiB de historial de agentes por proyecto en el store persistente existente; intención de hasta 8 KiB. Un seguimiento activo a la vez por proyecto. No se descarta historial al alcanzar límites. No hay streaming, ejecución de agentes, autoasignación, acceso a APIs, presupuesto, validación de planes, escritura directa de agentes ni bucle de correcciones en esta entrega. La persistencia real en navegador y la conexión con Pairtial Core deben verificarse en versiones posteriores.
