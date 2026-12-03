# Parcial 3 — Elmer Estanley Garcia

| Dato | Valor |
| --- | --- |
| Código / contenedor | U20231204 |
| Usuario Ubuntu | elmeru20231204 |
| Servidor SSH | 20.220.125.231:22 |
| Puerto asignado | 9031 |
| Aplicación | http://20.220.125.231:9031 |
| Salud MongoDB | http://20.220.125.231:9031/api/salud |
| Carpeta remota | /home/elmeru20231204/rapidexpress |
| Repositorio | https://github.com/Suxlye/RapidExpress-U20231204 |

## Estado verificado

- Usuario individual creado con permisos sudo y acceso SSH comprobado.
- Docker y Docker Compose instalados en Ubuntu.
- Regla TCP 9031 registrada; UFW está inactivo y no se ha activado en el servidor compartido.
- Proyecto transferido e imagen Docker construida correctamente en la MV.
- Contenedor `U20231204` iniciado con mapeo `9031:3000` y `.env` transferido por SSH con autorización del propietario. El arranque sigue fallando al conectar desde la MV; debe autorizarse su IP en Atlas.
- Una ejecución temporal del HTML respondió HTTP 200 desde fuera de la MV en el puerto 9031. Esta prueba verifica la red, no la base de datos. La ejecución temporal se retiró después.
- La URI de Atlas se verificó correctamente desde el equipo local. La MV tiene IP de salida `20.220.125.231` y presenta un error de conexión TLS al clúster; revisar la lista IP Access List de Atlas. No hay conexión real ni CRUD remoto verificados todavía. En la base `RapidExpress` no se encontraron colecciones al revisarla desde el equipo local.
- Repositorio creado como privado. El acceso del docente requiere invitación o autorización para hacerlo público.

## Acceder con el usuario individual

```bash
ssh elmeru20231204@20.220.125.231
sudo -v
cd ~/rapidexpress
```

La contraseña individual se entrega en el archivo local `.deploy/acceso.txt`, excluido del repositorio y del contenedor. No usar la contraseña del administrador compartido para este usuario.

## Configurar Atlas y arrancar

```bash
cd ~/rapidexpress
nano .env
```

Colocar la URI real en `MONGODB_URI` y el nombre de la base en `MONGODB_DB`. El proyecto usa Atlas; no crea una base local como sustituto. En Atlas autorizar la IP de salida de la MV y dar permisos de lectura/escritura al usuario de base de datos.

```bash
sudo docker compose up -d --build
sudo docker compose ps
sudo docker logs --tail 30 U20231204
curl --fail http://127.0.0.1:9031/api/salud
```

La aplicación inicia únicamente cuando consigue conectar a MongoDB. `{"conectado":true}` confirma esa conexión. Si la URI es incorrecta, el contenedor termina y su política de reinicio intenta de nuevo.

## Evidencias para evaluación

1. `whoami` e `id`: usuario individual y grupo sudo.
2. `sudo ufw status` y `sudo ufw show added`: regla del puerto 9031. Si UFW está inactivo, la regla está preparada; no activarlo en un servidor compartido sin coordinar las reglas SSH y de los demás estudiantes.
3. `sudo docker ps --filter name=U20231204`: nombre y mapeo del contenedor.
4. Navegador en el puerto 9031, prueba de CRUD y las cinco búsquedas.
5. Respuesta de `/api/salud` con `conectado: true`.
6. Registrar `elmeru20231204 — Elmer Estanley Garcia — U20231204` en la fila del puerto 9031 del documento de puertos y entregar el enlace del repositorio en Canva.

Si funciona con curl dentro de Ubuntu pero no desde fuera, revisar la regla de entrada TCP 9031 del grupo de seguridad de Azure. Esto requiere acceso al portal de Azure; las credenciales SSH no dan acceso al portal.

No se ha recibido acceso al documento de puertos ni a Canva; esos registros deben completarse en sus respectivos espacios de entrega.
