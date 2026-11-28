# Pairtial Delivery Protocol v1

Formato local de intercambio entre AI Context Builder, un agente desarrollador y Pairtial Focus. No es una API de red, firma digital ni prueba de procedencia. Los IDs de contexto son correlaciones declaradas: Focus todavía no mantiene un registro durable de solicitudes emitidas que pueda autenticar esa relación.

## Solicitud

Exportar un contexto desde AI Context Builder. `manifest.json` incluye `contextId`, `project.id`, archivos seleccionados y sus hashes SHA-256. `TASK.md` describe el objetivo y el contrato de devolución. Para reemplazar archivos que no estén incluidos, solicitar al usuario sus bytes o hash de referencia; no adivinar el hash. Un contexto anterior a v0.28.3 no tiene ID de correlación; exportar uno nuevo.

## Respuesta

ZIP sin carpeta envolvente (también se admite la carpeta extraída):

```text
pairtial-delivery.json
files/
  src/example.txt
```

El siguiente ejemplo es ilustrativo. Sustituye los identificadores y el proyecto por los de la solicitud, y calcula los hashes de los bytes reales. Para este ejemplo `files/src/example.txt` contiene exactamente los tres bytes ASCII `abc`, sin salto final:

```json
{
  "format": "pairtial-delivery",
  "schemaVersion": 1,
  "deliveryId": "11111111-1111-4111-8111-111111111111",
  "contextId": "22222222-2222-4222-8222-222222222222",
  "projectId": "project-example",
  "version": "v0.1.0",
  "intention": "Añadir archivo de ejemplo",
  "files": [
    {
      "path": "src/example.txt",
      "size": 3,
      "sha256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      "before": null
    }
  ],
  "requirementIds": ["REQ-001"],
  "tests": [{"name": "Compilación", "status": "not-run", "note": "Pendiente de ejecución local"}],
  "commitMessage": "feat: add example file"
}
```

### Campos

- `deliveryId`: UUID nuevo por intento; duplicados registrados del mismo proyecto se rechazan, incluso tras descartar la entrega.
- `contextId`: UUID de la solicitud. Se conserva como dato declarado, no se verifica su emisión.
- `projectId`: debe coincidir exactamente con el proyecto de destino.
- `version`, `intention`: versión objetivo (máximo 100 caracteres, una línea) y descripción (2000 caracteres). El importador las obtiene del manifiesto; no se remapean.
- `files`: entre 1 y 100 archivos completos. `path` es relativo a la raíz, no contiene el prefijo de transporte `files/`; `size` es tamaño exacto en bytes; `sha256` es SHA-256 hexadecimal minúsculo; `before` es el hash de la referencia anterior, o `null` exclusivamente si no existe. Se conserva cualquier ruta no incluida. No hay comandos de eliminación, parches ni renombres.
- `requirementIds`: hasta 100 identificadores REQ válidos y únicos. Son sugerencias del remitente, no crean vínculos automáticamente.
- `tests`: hasta 40 declaraciones (`passed`, `failed`, `not-run`), nombre de hasta 200 caracteres y nota de hasta 1000. No son ejecuciones verificadas ni modifican Test Center.
- `commitMessage`: sugerencia de hasta 1000 caracteres, puede estar vacía. No ejecuta Git.
- No se admiten campos adicionales. Manifiesto UTF-8 de hasta 64 KiB, payload total de hasta 32 MiB. No se admiten rutas protegidas, colisiones, archivos extra, ausentes o con hashes distintos. El nombre del manifiesto está reservado.

## Flujo humano

1. Importar ZIP o carpeta desde Versiones. El protocolo se detecta automáticamente; un manifiesto presente pero inválido no se importa como ZIP tradicional.
2. Revisar objetivo, requisitos declarados, pruebas y mensaje de commit. Comparar diferencias usando el importador normal; los destinos no se pueden remapear.
3. Registrar explícitamente. Se vuelven a comprobar base registrada y payload; el manifiesto normalizado y su hash quedan en el historial de entrega. Solo los archivos bajo `files/` se guardan como snapshot entrante; no el manifiesto de transporte.
4. Aplicar con Safe Apply Engine si se desea. La comprobación del inventario físico, conflictos locales, respaldo, autorización, aplicación y verificación siguen siendo independientes.
5. Ejecutar pruebas reales y registrar resultados/evidencias; revisar y aplicar cambios de requisitos, documentos y Git por separado.

Un hash correcto acredita coincidencia de bytes, no autenticidad, seguridad del código ni funcionamiento. La recepción no ejecuta nada. El formato no incluye secretos ni evidencia binaria por defecto, pero no analiza semánticamente los archivos: revisar contenido antes de compartir o aplicar. La persistencia hereda los límites de cuota del navegador. No hay transporte automático, registro durable de solicitudes, firma, negociación de versiones ni conexión directa a servicios de IA.
