# Pruebas de `createInscripcion` (POST /sicu/inscripciones)

Ejecuta los 62 casos de prueba de `3_modulo_software_2.docx` con Postman/Newman contra el backend real del proyecto, genera una imagen de evidencia por caso y escribe los resultados en una copia del Word.

## Entorno aislado (no toca producción)

| Pieza | Dónde corre |
|---|---|
| Backend (`Backend/src/server.js`, sin cambios) | `http://localhost:3999`, lanzado por `ejecutar_pruebas.js` |
| Base de datos | PostgreSQL 16 en Docker, contenedor `sicu-pruebas-db`, puerto 55432 |
| Supabase Storage | Simulado en `http://localhost:54321` (`lib/apoyo.js`); los PDF no salen del equipo |
| Correo (Gmail) | Credenciales vacías durante la corrida |

Las variables de entorno de la corrida tienen prioridad sobre `Backend/.env`, porque dotenv no sobrescribe variables existentes. La limpieza solo borra las cédulas que aparecen en los casos (`casos.json`).

## Requisitos

- Docker Desktop en ejecución.
- Node 22 o superior.
- Microsoft Edge, que se usa para renderizar las evidencias.
- Microsoft Word, solo para exportar el PDF de revisión.

## Comandos

```bash
cd pruebas
npm install
npm run todo              # todo lo siguiente, en orden
npm run casos             # Word -> casos.json -> colección Postman + entorno
npm run fixtures          # fixtures/ con tamaños exactos
npm run ejecutar_pruebas  # BD + backend + Newman -> resultados/resultados.json (limpia antes y después)
npm run evidencias        # evidencias/CP-XX.png
npm run word              # word/3_modulo_software_2_con_resultados.docx
```

Para eliminar la base de pruebas: `docker rm -f sicu-pruebas-db`.

## Archivos

- `createInscripcion.postman_collection.json` y `local.postman_environment.json`: 62 requests. Cada una lleva un pre-request que asegura el prerrequisito "no existe inscripción con esa cédula" y tests que comprueban el status, el body y la base de datos.
- `resultados/resultados.json`: por cada CP guarda el request (campos, longitudes, archivos y bytes), el status, el body, el tiempo, lo esperado, lo real, las aserciones, el veredicto, la verificación en BD, los archivos que se subieron al Storage simulado y, en los 500, el error del log del backend.
- `resultados/newman_report.json`, `resultados/cli.txt` y `resultados/servidor.log`: salidas crudas de la corrida.
- `word/3_modulo_software_2_original.docx`: respaldo sin cambios. `word/3_modulo_software_2_con_resultados.docx` (y su `.pdf`): documento con los resultados.

## Criterio de veredicto

- **Caso válido**: debe responder status 201 con `estado = PENDIENTE` y `fecha_solicitud`, y el registro debe existir en la BD con estado PENDIENTE.
- **Caso no válido**: debe responder status 4xx con `msg`, y no debe crearse ningún registro (el total de la tabla no cambia).
  - Si el controlador define un error para ese caso, se exige ese status y ese mensaje: 409 para la cédula duplicada, 400 para el tipo de archivo y 400 para archivos de más de 5 MB.
  - Un 500 cuenta como **Fallido**: no es un mensaje de validación.
- **Exitoso** = todas las aserciones pasan.

## Interpretación de los datos del Word

- `(null)`: el campo no se envía. En multipart no existe null; en la colección aparece como campo deshabilitado.
- `(0 caracteres)`, `(vacío, 0 caracteres)` y `(0 dígitos)`: se envía la cadena vacía `""`.
- `(N caracteres)`: cadena alfanumérica de N caracteres. Para correos de más de 16 caracteres termina en `@unicesar.edu.co`. `(N dígitos)` es una secuencia `1234567890…`.
- Los archivos se envían con el `Content-Type` que mandaría un navegador: `application/pdf`, o el tipo de Office para los `.docx`.
- `dias_semana` se envía tal como está en el Word (`Lun`, `Sáb`…). El frontend real envía `Lunes,Martes,…`.

## Sobre las imágenes de evidencia

Las imágenes **no son capturas de la interfaz de Postman**. Se renderizan (HTML → PNG) a partir de la petición y la respuesta reales que capturó Newman, guardadas en `resultados.json`.

Se pueden tomar capturas reales, pero a mano:
1. Importar la colección y el entorno en Postman Desktop.
2. Tener levantados el backend en el puerto 3999 con las mismas variables que usa `ejecutar_pruebas.js` y el servidor de apoyo de `lib/apoyo.js`.
3. Ejecutar cada request y capturar la pantalla.

Esto no está automatizado: `ejecutar_pruebas` apaga todo al terminar.
