# Instala y opera tu servidor

[Volver al inicio](../README.md) · [Conectar servicios](integraciones.md)

## Elige dónde alojarlo

| Lugar | Para qué sirve | Cómo entra el usuario |
| --- | --- | --- |
| Equipo de desarrollo | Aprender y hacer pruebas | El navegador del mismo equipo abre `http://127.0.0.1:3000` |
| Servidor en las instalaciones | Una red propia con control local de datos | Nombre DNS interno, proxy inverso y HTTPS aceptado por los dispositivos |
| VPS | Clientes que necesitan acceso desde internet | Dominio público y HTTPS mediante proxy o túnel |

La primera descarga de dependencias e imágenes necesita internet. En una red sin salida prepara esas imágenes antes de llevarlas al servidor. Para operar solo con recursos locales deja desactivados los proveedores opcionales. La carta y el proceso de confirmación no requieren WhatsApp. Si se configura ese enlace, el visitante decide si abre y envía el mensaje por el servicio externo.

## Topología

```mermaid
flowchart TB
  A[Portátil o móvil] --> B[HTTPS en el proxy o en Cloudflare]
  B --> C[web · puerto 3000]
  subgraph host[Servidor propio]
    C --> D[(db · PostgreSQL 17)]
    C --> E[(Volumen fotos)]
    F[migrar · termina al aplicar cambios] --> D
    G[worker · tareas y limpieza] --> D
    D --> H[(Volumen datos)]
  end
  H --> I[Copia externa cifrada]
  E --> I
```

El contenedor `db` crea el rol de aplicación `aula` al inicializar un volumen vacío. `migrar` aplica en orden los archivos SQL pendientes dentro de una transacción y termina. Después arrancan `web` y `worker`. El contenedor que migra debe salir con código cero. La API `/api/health` consulta la tabla de negocios.

## Instalación con Docker Compose

1. Instala Docker con Compose en el servidor. Parte de una copia propia del repositorio. Elige en `config/producto.json` el producto que vas a operar.
2. En la raíz ejecuta `npm run preparar`. Este comando solo necesita Node.js y genera dos contraseñas aleatorias diferentes en `.env`. También puedes generar el archivo de forma local y transferirlo por un canal privado al servidor. Conserva una copia segura. Nunca compartas los valores por chat.
3. Para una prueba local conserva `APP_URL=http://127.0.0.1:3000`. Para una instalación real usa el origen exacto con HTTPS y sin ruta adicional, por ejemplo `https://app.example.org`. Configura `BUSINESS_TZ` con la zona IANA del negocio. Los turnos usan la hora local de esa zona.
4. Comprueba las variables sin imprimirlas y levanta los servicios.

```bash
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps -a
curl -fsS http://127.0.0.1:3000/api/health
docker compose logs --tail=50 migrar web worker
```

La comprobación debe devolver `{"ok":true}`. Las variables de tu terminal pueden tener prioridad sobre `.env`. Si usas otro puerto del host, añade `WEB_PORT` a tu archivo y corrige `APP_URL` y la URL de comprobación. Entre contenedores se mantiene el puerto 3000.

### Red interna y HTTPS

En el servidor configura un proxy inverso que reciba el dominio y reenvíe a `127.0.0.1:3000`. Conserva el encabezado `Host`, comunica el protocolo original y limita las cargas a 5 MB. Si usas Caddy en el host, un ejemplo para una red privada es el siguiente.

```caddyfile
app.example.org {
    tls internal
    request_body {
        max_size 5MB
    }
    reverse_proxy 127.0.0.1:3000
}
```

Sustituye el nombre, crea el registro en el DNS interno y distribuye el certificado raíz de la autoridad interna solo a los equipos autorizados. Consulta [HTTPS local en Caddy](https://caddyserver.com/docs/automatic-https#local-https). Si el proxy vive en la misma red de Docker usa `web:3000`. Mantén PostgreSQL dentro de la red de Compose.

El registro fuera de localhost está cerrado de forma predeterminada. Para dar de alta negocios configura `ALLOW_SIGNUP=true` y vuelve a crear `web`. En redes privadas puedes limitar el registro a un periodo y cerrarlo después. En internet activa verificación de correo, protección contra automatización, límites por cliente y supervisión antes de abrir altas. Un QR funcionará para los visitantes que puedan resolver el dominio y confiar en su certificado.

### Dokploy y Cloudflare

1. En Dokploy crea un proyecto y un servicio **Docker Compose** conectado a tu copia de GitHub. Selecciona tu rama y `compose.yaml`. Asegúrate de que el despliegue incluya `deploy/rol.sql`.
2. Introduce las variables en la configuración de entorno del servicio. Entre las imprescindibles están `APP_URL`, `PGPASSWORD` y `POSTGRES_PASSWORD`. Usa contraseñas distintas por instalación. En un VPS compartido elige un `WEB_PORT` libre.
3. Publica el dominio a través del servicio `web`, puerto interno 3000, con HTTPS. Para usar un túnel en su lugar, sigue la [guía de integración](integraciones.md#túnel-y-subdominios). Un dominio solo necesita una ruta de entrada.
4. Despliega, revisa los registros de los cuatro servicios y comprueba la salud desde el dominio público. Ensaya una publicación, una confirmación y una cancelación antes de admitir negocios reales.
5. Mantén estables los nombres de los volúmenes entre despliegues. Prueba las migraciones primero en otra instalación.

Consulta las guías de [Compose en Dokploy](https://docs.dokploy.com/docs/core/docker-compose) y [dependencias entre servicios en Docker](https://docs.docker.com/compose/how-tos/startup-order/).

## Desarrollo sin Docker

Para trabajar con PostgreSQL 17 local, crea una base vacía de práctica y un usuario con permisos de creación en esa base. En equipos con las herramientas de PostgreSQL y una sesión administrativa disponible puedes usar estos comandos una vez.

```bash
createuser --pwprompt aula
createdb --owner=aula plantilla
```

Ejecuta `npm ci` y `npm run preparar`. Edita `.env` y asigna a `PGPASSWORD` la contraseña que elegiste. Ajusta `PGHOST`, `PGPORT`, `PGUSER` y `PGDATABASE` al servidor local. Por ejemplo, es habitual usar el puerto 5432 con PostgreSQL instalado directamente. Si tu terminal exporta las mismas variables, corrígelas también.

```bash
npm run migrar
npm run dev
```

En una segunda terminal abre el proyecto y ejecuta `npm run worker`. Para tener solo la base en Docker puedes reemplazar la creación manual del usuario y de la base por `docker compose -f compose.yaml -f deploy/desarrollo.yaml up -d db` y conservar las variables generadas. Ese archivo adicional solo expone la base en el loopback de desarrollo.

## Pruebas

```bash
npm test
npm run typecheck
npm run build
```

Cierra `npm run dev` antes de compilar para evitar que dos procesos escriban en `.next`. Con PostgreSQL local o el archivo de desarrollo, migra primero y ejecuta `npm run test:db`. La prueba usa una transacción que revierte al final. Cubre pertenencia por negocio, doble confirmación, cancelación, turno exclusivo y referencia de pago repetida.

Con la web local en ejecución, las integraciones externas apagadas y el plan gratuito o con prueba, ejecuta lo siguiente en otra terminal.

```bash
npx playwright install chromium
npm run test:e2e
```

La prueba crea una cuenta y una oferta ficticias que quedan en la base de práctica. Comprueba la vista móvil, la publicación y el inicio de sesión. Reserva una instalación para prácticas y otra para producción.

## Copias y restauración

Haz una copia antes de cada actualización y establece una frecuencia según cuántos datos estés dispuesto a perder. Para obtener una copia coherente, pausa las escrituras mientras capturas la base y las fotos. Con los servicios activos ejecuta `sh deploy/respaldo.sh`. El script genera un volcado, un índice de su contenido, el catálogo de configuración y un archivo de fotos locales. La comprobación del índice no sustituye una restauración.

Si usas R2, exporta también el bucket a otro almacenamiento con acceso restringido. Los archivos de la base y las fotos se necesitan mutuamente. Guarda aparte la versión del código y los secretos de esa instalación. Cifra las copias y conserva una fuera del servidor.

**Ensayo en un entorno aislado.** Usa otra carpeta de proyecto, otro nombre de Compose y un `.env` nuevo, sin proveedores. En esa carpeta, copia `producto.json` en `config/` y ajusta `APP_URL` a `http://127.0.0.1:3100` y `WEB_PORT=3100`. Indica con `COPIA` la ruta al respaldo. Usa un nombre de proyecto sin volúmenes previos.

```bash
docker compose -p ensayo-aula up -d --wait db
docker compose -p ensayo-aula exec -T db pg_restore -U postgres --role=aula --no-owner --no-acl --exit-on-error -d plantilla < "$COPIA/base.dump"
docker compose -p ensayo-aula build web
docker compose -p ensayo-aula run --rm --no-deps -T web tar -xzf - -C /workspace/uploads < "$COPIA/fotos.tar.gz"
docker compose -p ensayo-aula up -d --build --wait web
```

Comprueba una cuenta de prueba, una oferta con foto, el estado de una solicitud y una reserva. Para R2 usa un bucket de restauración separado. No habilites tareas ni webhooks reales en el ensayo. Conserva por escrito la fecha, la versión y el tiempo de recuperación.

## Actualiza sin perder datos

Crea migraciones nuevas en `db/` con prefijo numérico creciente. Conserva los archivos ya aplicados. Prueba la copia, revisa las diferencias del código, compila y ejecuta `docker compose up -d --build --wait`. Si la comprobación falla, conserva los volúmenes, inspecciona `docker compose logs migrar web` y vuelve a la versión anterior solo si admite el esquema actual. Evita `docker compose down -v` en una instalación con datos que quieras conservar.
