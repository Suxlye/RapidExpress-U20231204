# RapidExpress

Actividad de Express y MongoDB Atlas con interfaz HTML, CSS y JavaScript. Incluye cuatro CRUD completos (el requisito pide tres), cinco consultas con filtros, validaciones y configuración mediante variables de entorno.

## 1. Preparar el entorno

Instalar Node.js 22 o superior. En la carpeta del proyecto:

```powershell
npm.cmd ci
Copy-Item .env.example .env
```

En Linux:

```bash
npm ci
cp .env.example .env
```

Editar `.env`:

```dotenv
PORT=3000
HOST=0.0.0.0
MONGODB_URI=mongodb+srv://USUARIO:CLAVE@CLUSTER.mongodb.net/RapidExpress
MONGODB_DB=RapidExpress
```

Obtener la URI en Atlas → Connect → Drivers. Usar un usuario de **base de datos** con permiso de lectura/escritura sobre RapidExpress. Codificar los caracteres especiales de usuario y contraseña en la URI (por ejemplo, `@` como `%40`). En Network Access autorizar la IP pública de salida de la máquina que ejecutará la aplicación. No publicar `.env`.

## 2. Ejecutar

```powershell
npm.cmd start
```

En Linux usar `npm start`. Abrir `http://localhost:3000`. Para desarrollo: `npm.cmd run dev`.

La aplicación espera una conexión válida antes de escuchar peticiones; un error inicial de Atlas detiene el proceso con un mensaje sin mostrar credenciales. No necesita otro servidor para el front-end.

## 3. Datos y compatibilidad con la entrega anterior

La carpeta original estaba vacía: este proyecto utiliza el siguiente **modelo propuesto**, sin eliminar ni cargar datos automáticamente. Antes de apuntar a la base anterior, comprobar los nombres, tipos de campos y valores de estado. Si difieren, adaptar `src/models.js`, las consultas de `src/app.js` y los campos de `public/app.js`. Las referencias deben ser ObjectId; cadenas de texto con IDs no producen los mismos resultados en las agregaciones.

| Colección | Campos de negocio |
| --- | --- |
| clientes | nombre, correo, telefono, direccion |
| repartidores | nombre, telefono, disponible (booleano), zonas (arreglo de textos) |
| envios | cliente (ObjectId), repartidor (ObjectId opcional), destinatario, direccion, departamento, costo (número), estado |
| pagos | envio (ObjectId), monto (número), metodo, estado |

MongoDB genera `_id`; la API agrega `createdAt` y `updatedAt`. Estados de envío: `pendiente`, `en_ruta`, `entregado`, `cancelado`. Estados de pago: `pendiente`, `en_revision`, `aprobado`, `rechazado`. Métodos: `efectivo`, `tarjeta`, `transferencia`.

Los CRUD corresponden a `/api/clientes`, `/api/repartidores`, `/api/envios`, `/api/pagos`:

| Operación | Método y ruta |
| --- | --- |
| Crear | `POST /api/coleccion` |
| Listar | `GET /api/coleccion?pagina=1&limite=50` |
| Consultar uno | `GET /api/coleccion/:id` |
| Editar campos | `PUT /api/coleccion/:id` |
| Eliminar | `DELETE /api/coleccion/:id` |

El listado responde `{ datos, total, pagina, limite }`. PUT actualiza los campos enviados y conserva los demás. Límite máximo: 200 por página. Un registro inexistente devuelve 404; datos inválidos, 400; un registro con referencias que impiden eliminarlo, 409. Borrar primero pagos, después envíos y luego clientes/repartidores. La comprobación de referencias es de aplicación y no una restricción transaccional entre escrituras concurrentes.

## 4. Cinco estructuras de búsqueda

| Requisito | Ejemplo de ruta GET |
| --- | --- |
| Envíos pendientes o en ruta, departamento y costo | `/api/busquedas/envios?estado=pendiente&departamento=San%20Salvador&min=2&max=10` |
| Repartidores disponibles y zonas | `/api/busquedas/repartidores?disponible=true&zona=San%20Salvador` |
| Pagos para revisión, monto y método | `/api/busquedas/pagos?estado=en_revision&min=5&max=100&metodo=transferencia` |
| Clientes con más envíos y costo acumulado | `/api/busquedas/clientes?minEnvios=2&minCosto=10` |
| Repartidores con alto volumen de entregas | `/api/busquedas/entregas?minEnvios=5` |

Todos los filtros son opcionales y combinables. Departamento y zona se comparan por texto exacto. Sin estado, la primera consulta considera pendientes y en ruta; pagos considera `en_revision`; repartidores considera disponibles. Rangos inclusivos de 0 a 1,000,000 por defecto. Las búsquedas muestran hasta 200 resultados. Los informes agrupan con `$group`, relacionan con `$lookup` y ordenan por cantidad descendente y costo acumulado descendente. Clientes acumula todos sus envíos; repartidores solo los entregados. Los costos son números para fines académicos; no implementan contabilidad monetaria de precisión decimal.

## 5. Demostración desde el front-end

1. Crear un cliente con correo válido.
2. Crear un repartidor disponible, con zonas separadas por comas.
3. Crear un envío pendiente, seleccionar el cliente y el repartidor y registrar departamento y costo.
4. Crear un pago relacionado con ese envío y estado `en_revision`.
5. Ejecutar las primeras cuatro búsquedas con datos que coincidan.
6. Editar el envío y cambiarlo a `entregado`; consultar el informe de repartidores con mínimo 1.
7. Consultar, editar y eliminar registros de cada colección. El formulario sirve para crear y editar; la tabla permite listar y eliminar. La API también ofrece consulta por ID.

## 6. Implementar en la máquina virtual

Las credenciales de la MV permiten acceder por SSH/RDP; no sustituyen las credenciales de Atlas. Copiar este proyecto a la MV, crear allí `.env` y autorizar la IP de salida de la MV en Atlas. No se requiere instalar MongoDB en la MV.

Con Docker y Docker Compose instalados:

```bash
docker compose up -d --build
docker compose logs --tail=50
```

Abrir `http://20.220.125.231:9031`. El contenedor se llama `U20231204` y publica el puerto 9031 de la MV hacia el puerto 3000 interno. Autorizar TCP 9031 en el firewall de la MV y en las reglas de red del proveedor. Compose fija el puerto interno en 3000. Reinicio automático configurado con `unless-stopped`.

Sin Docker, instalar Node.js, configurar `PORT=9031`, ejecutar los pasos 1 y 2 y configurar un servicio del sistema para mantener el proceso activo. Para detener Docker: `docker compose down`. Diagnóstico: `http://20.220.125.231:9031/api/salud` devuelve `{"conectado":true}` cuando Atlas está conectado.

Esta entrega académica no incluye autenticación; usar una red de evaluación controlada. La publicación para usuarios reales requiere autenticación, HTTPS y controles de acceso.

## 7. Verificar

```powershell
npm.cmd test
```

Las pruebas utilizan una instancia temporal real de MongoDB mediante mongodb-memory-server: no tocan Atlas ni la base anterior. La primera ejecución descarga el binario de MongoDB y requiere conexión a Internet. Comprueban los cuatro CRUD, filtros, agregaciones, referencias, validaciones, respuestas HTTP y servicio del HTML.

La aplicación está desplegada en Ubuntu en el puerto 9031 y su conexión a Atlas está verificada. Se comprobaron los cuatro CRUD y las cinco búsquedas desde la API pública con registros temporales, eliminados al terminar. La base estaba vacía; no se importaron datos de la entrega anterior. Consultar [estado del despliegue](DESPLIEGUE.md).

Referencias técnicas: [Express](https://expressjs.com/en/5x/api/express/) y [conexión de Mongoose](https://mongoosejs.com/docs/connections.html).
