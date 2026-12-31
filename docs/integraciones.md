# Conecta solo los servicios que necesites

[Regresar al README](../README.md) · [Servidor](servidor.md)

Las variables se definen en `.env` o en el gestor de secretos de tu entorno. [La plantilla de variables](../.env.example) contiene nombres y valores locales de configuración. Nunca escribas datos privados en `config/producto.json`, el chat, una captura o un commit. Después de cambiar variables recrea los servicios implicados, por ejemplo con `docker compose up -d --force-recreate web worker`.

## Pagos

**Activación manual.** El titular acuerda un pago fuera del sistema. Después de verificarlo, el operador registra el identificador único del comprobante y el plazo. Para una práctica con el negocio ficticio `mi-cafe` usa el comando siguiente.

```bash
docker compose exec web npm run activar -- mi-cafe 30 practica-001
```

En desarrollo sin Docker omite `docker compose exec web`. Repite el mismo comando y verifica que la segunda ejecución mantiene la vigencia. Esta operación requiere acceso a la consola del servidor. También puedes usar el panel de operador protegido por Access.

**Stripe.** Actívalo primero en una instalación de prueba con una base independiente.

1. Crea un producto y un precio en la moneda y el importe exactos de `config/producto.json`. Usa recurrencia de un mes para `mensual`, un año para `anual` y precio único para `evento`. El plan gratuito no requiere Stripe.
2. Configura `STRIPE_SECRET_KEY` y `STRIPE_PRICE_ID` de prueba. Habilita Checkout con tarjeta y el portal de clientes con cancelación al final del periodo. Usa la versión de API compatible con el SDK fijado en `package-lock.json`.
3. Registra `https://app.example.org/api/stripe` con los eventos `invoice.paid`, `customer.subscription.deleted` y `checkout.session.completed`. Introduce el secreto de firma de ese destino en `STRIPE_WEBHOOK_SECRET`.
4. Completa el pago de prueba. Comprueba que la factura llegue, que cambie la vigencia y que reenviar el mismo evento mantenga la fecha. Prueba una cancelación en el portal y una firma incorrecta. El retorno del navegador por sí solo no activa el servicio.

El servidor comprueba la firma del cuerpo original, el modo de Stripe, el cliente, negocio, precio, importe y moneda. Para suscripciones registra la referencia de la factura y conserva la fecha de vencimiento mayor. Para un evento pagado concede 30 días. Al terminar una suscripción se desvincula el contrato y se conserva el acceso ya concedido. El ejemplo supone un precio fijo sin cupones, recargos, impuestos adicionales ni prorrateos. Añade conciliación, tratamiento de disputas y reembolsos antes de cobrar en producción.

Consulta [eventos de suscripción](https://docs.stripe.com/billing/subscriptions/webhooks) y [verificación de firmas](https://docs.stripe.com/webhooks/signature). El dinero de un pedido de comida o de una reserva queda fuera de este flujo.

## Túnel y subdominios

Configura un túnel con un hostname público que apunte a `http://web:3000` dentro de la red de Compose. Define `CF_TUNNEL_TOKEN` para esa instalación y establece `APP_URL` con el origen HTTPS correspondiente. Arranca el perfil opcional.

```bash
docker compose --profile tunnel up --build -d --wait
```

Para enlaces por negocio, define `PUBLIC_DOMAIN=example.org` y configura los nombres de host, DNS y certificados apropiados. La raíz de `mi-cafe.example.org` redirige a `https://app.example.org/c/mi-cafe`. El panel y las operaciones de escritura se mantienen en el origen principal. No almacenes en caché el panel, la API ni las respuestas con sesión. Consulta [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/).

## Acceso de operadores y formularios

- **Cloudflare Access.** Protege las rutas `/operador` y `/api/activar` con una misma aplicación de Access y una política limitada al operador. Define `ACCESS_TEAM` con el nombre corto del equipo, `ACCESS_AUD` con la audiencia y `ADMIN_EMAIL` con el correo autorizado. La aplicación comprueba el JWT, su firma RS256, emisor, audiencia, caducidad y correo. Si faltan esas variables, el panel queda cerrado. Verifica que una ventana sin autorización no pueda realizar una activación. [Validación de JWT en Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
- **Turnstile.** Autoriza el dominio, define `TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET` y prueba registro e inicio de sesión. La web valida el token y el hostname con [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). Limita también el tráfico de solicitudes públicas en tu proxy.

## Correo y trabajo en segundo plano

Con `RESEND_API_KEY` y `EMAIL_FROM` de un dominio verificado, las nuevas altas pasan por un código de seis dígitos. Caduca en 15 minutos y admite cinco intentos por código. El usuario puede solicitar un recordatorio antes de terminar la prueba y desactivarlo en preferencias. Si dejas el correo apagado, la instalación permite registrar cuentas sin verificar la propiedad del correo. Limita este modo a prácticas o entornos internos controlados.

El proceso `worker` toma trabajos desde PostgreSQL y reintenta los fallidos hasta cinco veces. Elimina sesiones y códigos vencidos. Si no llega un correo revisa el servicio, el dominio remitente y el estado de la cola sin mostrar los datos del mensaje.

```bash
docker compose logs --tail=30 worker
docker compose exec db psql -U postgres -d plantilla -c "SELECT tipo,intentos,count(*) FROM trabajos GROUP BY tipo,intentos"
```

Consulta [la API de envío de Resend](https://resend.com/docs/api-reference/emails/send-email). Las tareas de correo se procesan en el servidor, incluso si se cierra el navegador.

## Fotos en disco o en R2

El módulo `fotos` admite PNG, JPEG o WebP de hasta 4 MB. Sharp limita las dimensiones y guarda WebP. Por defecto, el volumen `fotos` conserva los archivos cuando se reemplaza el contenedor. La aplicación comprueba que la oferta siga publicada y vigente o que el solicitante sea el titular.

Para [Cloudflare R2 con API compatible con S3](https://developers.cloudflare.com/r2/api/s3/api/), crea un bucket privado y una clave de permisos limitados a ese bucket. Configura `R2_ENDPOINT` con el endpoint S3 sin barra final, `R2_BUCKET`, `R2_KEY_ID` y `R2_SECRET`. Sube y vuelve a abrir una imagen de prueba. Si ya tenías archivos en disco, copia y verifica esas claves antes del cambio. Cambiar el backend por sí solo no migra los datos.

**Worker opcional para imágenes.** Copia `deploy/wrangler.example.toml` en `deploy/wrangler.toml`. Configura el binding `FOTOS` con el mismo bucket. El archivo `deploy/media.mjs` verifica enlaces temporales de 90 segundos. Genera una clave aleatoria de al menos 32 bytes y guárdala en `MEDIA_SECRET` tanto en el servidor como en los secretos del Worker. Usa Wrangler desde tu propia cuenta cuando decidas desplegar este componente. Establece `MEDIA_WORKER_URL` con su origen HTTPS sin barra final y verifica que un enlace expirado sea rechazado. Sin Worker, la aplicación sirve las fotos desde R2.

## Web Push y WhatsApp

Para activar `push`, genera un par VAPID con la biblioteca `web-push` en un entorno privado y conserva la clave privada en tu gestor de secretos. Asigna `VAPID_PUBLIC`, `VAPID_PRIVATE` y `VAPID_EMAIL`. Habilita el módulo en la entrevista. Desde el panel por HTTPS pulsa **Activar avisos**, acepta el permiso y envía una solicitud desde otro navegador. La lista de proveedores permitidos está en [la acción de avisos](../app/api/%5Baccion%5D/route.ts). Los mensajes son genéricos para evitar mostrar el contacto del cliente en pantalla bloqueada.

Para WhatsApp activa `whatsapp`, configura un número internacional del negocio en el panel y completa una solicitud. El enlace abre el mensaje preparado. El visitante decide si lo envía. La aplicación ya guardó la solicitud antes de abrir ese enlace.

## Medición opcional

`META_PIXEL_ID` habilita una casilla voluntaria para la medición. Si se acepta, se envía una vista mediante el píxel. Con `META_TOKEN` y `META_API_VERSION`, por ejemplo en el formato `vNN.0` admitido por tu cuenta, el proceso en segundo plano puede comunicar el registro a la API de conversiones con el correo normalizado y procesado con SHA-256. Un hash de correo sigue siendo información sensible para el proyecto. Revisa la información al usuario y tus requisitos de consentimiento antes de habilitarla. Deja vacío el grupo completo si la instancia solo debe operar localmente.
