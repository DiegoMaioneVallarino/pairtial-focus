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

Roles: `architect`, `engineer`, `quality`, `supervisor`. Todos empiezan en espera sin eventos. Architect inicia primero. Engineer y Quality pueden iniciar en paralelo después de que Architect termine (y de la aprobación humana en solicitudes nuevas desde v0.31.1); Supervisor puede iniciar cuando ambos terminen. Cada rol transiciona de espera a `running`, y de ahí a `completed` o `failed`. Un fallo termina el seguimiento de ejecución y no permite más transiciones; los reintentos corresponden a versiones futuras; las decisiones estructuradas se describen más abajo. Supervisor completado significa candidato declarado, no validación técnica ni humana. Cerrar seguimiento es local: no cancela un proceso externo.

## Entrega candidata

El agente devuelve un ZIP compatible con [DELIVERY_PROTOCOL.md](DELIVERY_PROTOCOL.md), con el `contextId` y `projectId` de la solicitud y un `deliveryId` nuevo. El botón Incorporar ZIP abre el pipeline existente. Las entregas registradas con esos identificadores aparecen en el estudio de agentes como correlaciones declaradas. Esta v1 no exige que los eventos sean importados antes de recibir un ZIP ni autentica la correlación. El importador y Safe Apply verifican de forma independiente los hashes base, rutas y contenido entrante; las pruebas autorizadas, el diagnóstico, el commit y la validación humana conservan sus mecanismos previos.

## Persistencia y alcance

Hasta 40 solicitudes y 256 KiB de historial de agentes por proyecto en el store persistente existente; intención de hasta 8 KiB. Un seguimiento activo a la vez por proyecto. No se descarta historial al alcanzar límites. No hay streaming, ejecución de agentes, autoasignación, acceso a APIs, presupuesto, validación de planes, escritura directa de agentes ni bucle de correcciones en esta entrega. La persistencia real en navegador y la conexión con Pairtial Core deben verificarse en versiones posteriores.

## Planificación técnica y aprobación (v0.31.1)

Las solicitudes nuevas incorporan `planning.required: true`. Las antiguas sin este campo conservan el protocolo previo. Tras importar los eventos Architect running/completed, importa un archivo `pairtial-technical-plan` (JSON, máximo 64 KiB) en la tarjeta de estrategia. Los roles Engineer y Quality no pueden registrar su inicio hasta que se apruebe la revisión vigente; la fecha de inicio declarada debe ser igual o posterior a la aprobación. El agente externo debe esperar el comprobante: Focus no controla su proceso.

Ejemplo (identificadores y huella ilustrativos; sustituir por los valores exactos de la solicitud y rutas compatibles con su inventario):

```json
{
  "format": "pairtial-technical-plan",
  "schemaVersion": 1,
  "projectId": "project-id-from-request",
  "runId": "12345678-1234-4234-8234-123456789abc",
  "fingerprint": "fingerprint-from-request",
  "revision": 1,
  "summary": "Motor de interpolación",
  "specification": "Aislar la evaluación matemática y reutilizar el modelo de keyframes.",
  "files": [
    {"path": "src/timeline.ts", "action": "modify", "purpose": "Conectar la evaluación"},
    {"path": "src/bezier.ts", "action": "create", "purpose": "Evaluar curvas"}
  ],
  "tests": [{"id": "T1", "description": "Extremos de la curva", "expected": "Coinciden con los puntos inicial y final"}],
  "decisions": [{"id": "D1", "question": "¿Dónde ubicar la evaluación?", "options": [
    {"id": "A", "title": "Módulo independiente", "tradeoff": "Reutilizable y aislado"},
    {"id": "B", "title": "Integración interna", "tradeoff": "Menos abstracciones, más acoplamiento"}
  ], "recommendedId": "A"}]
}
```

Todos los campos son obligatorios y no se aceptan campos extra. `files` (1–100) y `tests` (1–80) describen el alcance común de las alternativas; no son instrucciones ejecutables ni resultados. Rutas relativas exactas, sin colisiones ni exclusiones; `modify` requiere que exista en la referencia y `create` que no exista. Los IDs de tests y decisiones son únicos (1–64 caracteres ASCII alfanuméricos, guion o guion bajo). `decisions` puede estar vacío, hasta 12 decisiones de 2–5 alternativas. Las recomendaciones no se seleccionan automáticamente. Si el agente cambia el alcance, devuelve una revisión completa consecutiva (máximo 8) antes de la aprobación; el historial se conserva. Una vez aprobado no se puede sustituir la estrategia de la misma solicitud: iniciar otra solicitud si cambia la estrategia. No se exige introducir metadatos manualmente.

Al aprobar, Focus vuelve a inspeccionar la carpeta física y comprueba la huella de referencia y revisión. Registra las opciones explícitas (una por decisión) y descarga `agent-approval-<runId>.json`, formato `pairtial-plan-approval`, `schemaVersion: 1`, `projectId`, `runId`, `fingerprint`, `approval` (`revision`, `planHash`, `approvedAt`, `choices` con `decisionId`/`optionId`) y `plan` completo, más `meaning`. El hash corresponde a los bytes UTF-8 de `JSON.stringify(plan)` normalizado con el orden de campos del motor. Si necesitas verificarlo desde otro lenguaje, reproduce exactamente esa serialización y orden; no es una firma. Se puede volver a descargar como registro histórico. El agente verifica la referencia en su copia aislada antes de ejecutar. La aprobación no autentica al remitente, no valida tests y no autoriza escrituras. La aplicación del ZIP sigue teniendo sus propias comprobaciones; en esta versión todavía no se impone el alcance aprobado a los archivos de una entrega entrante. El límite agregado del historial de agentes permanece en 256 KiB por proyecto (incluye planes y aprobaciones).
