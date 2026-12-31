# SaaS desde cero

**Construye tu primer SaaS en un servidor propio.** Empieza con una carta digital, elige un nicho y adapta el recorrido del cliente con una entrevista guiada en Claude Code, Codex o la terminal.

[Primer arranque](#primer-arranque) · [Entrevista](#diseña-el-producto) · [10 ideas](#diez-ideas-para-tu-saas) · [Infraestructura](#cómo-funciona) · [Despliegue](docs/servidor.md) · [Práctica de clase](docs/aula.md)

![Pantalla de registro de la plantilla de cartas digitales](docs/imagenes/inicio.png)

## Qué vas a construir

Imagina que diez restaurantes necesitan actualizar precios sin imprimir el menú de nuevo. Como operador, instalas una aplicación. Cada restaurante crea su propio espacio, administra su oferta y recibe las solicitudes de sus clientes. Una actualización de la aplicación llega a los diez negocios.

Hay dos relaciones comerciales diferentes. **El negocio paga al operador por el software.** El consumidor acuerda el pago de su comida, servicio o reserva con ese negocio. El ejemplo inicial cobra al negocio un precio ilustrativo de USD 15 al mes después de 14 días de prueba. Los cobros automáticos están desactivados hasta conectar un proveedor.

**On-premise** significa que la organización opera el servidor en sus instalaciones. También puedes autoalojar esta misma aplicación en un VPS alquilado. En ambos casos controlas el código, la base y los archivos. La aplicación básica funciona sin contratar correo, almacenamiento de objetos ni pasarela de pagos.

## Primer arranque

Necesitas Git, Node.js 22.18 o posterior y Docker con Compose v2 o posterior. Si prefieres PostgreSQL instalado directamente, sigue la [ruta sin Docker](docs/servidor.md#desarrollo-sin-docker).

**1. Crea una copia propia.** Pulsa **Use this template** en GitHub para crear tu repositorio y clona su dirección. Para practicar sin publicar cambios puedes clonar esta base.

```bash
git clone https://github.com/gabrielviza/saas-desde-cero.git
cd saas-desde-cero
npm ci
npm run preparar
```

**2. Elige tu ruta.** Para probar cartas digitales sigue con el paso 3. Para construir otra idea, haz la [entrevista](#diseña-el-producto) antes de compilar.

**3. Levanta el entorno.** El primer arranque crea la base, aplica las migraciones y prepara la aplicación y el proceso de tareas.

```bash
docker compose up --build -d --wait
docker compose ps
```

**4. Completa una venta de prueba.**

1. Abre [la aplicación local](http://127.0.0.1:3000). Usa exactamente esa dirección para que coincida con `APP_URL`.
2. Crea un negocio ficticio con el enlace `mi-cafe` y una contraseña nueva. La base arranca vacía.
3. En **Nueva oferta** agrega un café a 5.00 con 10 unidades. Marca **Publicar página** y guarda las preferencias.
4. Abre [la carta de ejemplo](http://127.0.0.1:3000/c/mi-cafe) en una ventana privada. Añade dos cafés y envía la solicitud con un contacto ficticio.
5. Regresa a **Mi panel**, pulsa **Actualizar** y confirma. Deben quedar ocho unidades. Si cancelas la solicitud, volverán a ser diez.

El QR local apunta al ordenador que sirve la página. Para compartirlo con un teléfono configura un dominio accesible con HTTPS. Para detener el entorno conservando los volúmenes, ejecuta `docker compose down`.

![Panel de un negocio ficticio con una solicitud confirmada](docs/imagenes/panel.png)

## Diseña el producto

El repositorio incluye la habilidad **disena-saas** en los formatos de ambos asistentes. Abre la carpeta raíz en el asistente elegido y escribe **«Ayúdame a instalar esta plantilla y entrevístame para definir mi SaaS»**. El asistente empezará por el problema y la persona que pagaría. Clonar el repositorio e instalar dependencias por sí solos no inician una conversación.

| Entorno | Cómo iniciar la entrevista | Instrucciones |
| --- | --- | --- |
| Codex | `$disena-saas` | [Habilidad de Codex](.agents/skills/disena-saas/SKILL.md) y [AGENTS.md](AGENTS.md) |
| Claude Code | `/disena-saas` | [Habilidad de Claude](.claude/skills/disena-saas/SKILL.md) y [CLAUDE.md](CLAUDE.md) |
| Terminal sin asistente | `npm run entrevista` | [Asistente paso a paso](scripts/entrevista.mjs) |

Elige el cliente que paga, el problema, la unidad de oferta, la acción del consumidor, el precio, los módulos y la métrica inicial. La entrevista escribe dos archivos.

- [config/producto.json](config/producto.json) cambia el nombre, la terminología, el flujo, el modelo de cobro, la moneda, el precio y los módulos. Este archivo se versiona y debe contener únicamente información publicable.
- `PLAN.md` recoge la hipótesis, las pruebas y las funciones pendientes. Se guarda en tu equipo. El asistente puede usarlo para implementar y probar las siguientes historias.

Para ensayar una idea sin modificar tu proyecto, ejecuta estos comandos.

```bash
npm run entrevista -- --listar
npm run entrevista -- --archivo ejemplos/canchas.json --simular
npm run entrevista -- --archivo ejemplos/bodas.json --simular
```

Quita `--simular` en **una** de las dos opciones para aplicarla. Si ya existe un plan, guarda tus cambios antes de usar `--actualizar`. Después vuelve a ejecutar `docker compose up -d --build --wait`. Usa una base nueva para ensayar otro sector. Los datos existentes conservan sus cantidades, moneda original implícita y solicitudes.

> La entrevista configura los módulos existentes. Para funciones a medida, pídele al asistente que ejecute el primer punto de `PLAN.md`, pruebe el flujo y explique los cambios. Por ejemplo, «Agrega horarios de apertura por cancha y comprueba que fuera de ese horario se rechace una reserva».

## Diez ideas para tu SaaS

La opción 0 conserva las cartas digitales. Las opciones 1 a 10 cambian la experiencia del cliente. La 11 permite elegir un nicho propio.

| # | Producto | Quién paga | Flujo incluido | Primera mejora para validar |
| ---: | --- | --- | --- | --- |
| 1 | [Invitaciones de boda](ejemplos/bodas.json) | Pareja, por evento | Asistencia y cupos | Invitación privada por familia |
| 2 | [Alquiler de canchas](ejemplos/canchas.json) | Centro deportivo, mensual | Reserva de una hora por cancha | Seña y horarios de apertura |
| 3 | Barberías y salones | Salón, mensual | Reserva por servicio | Agenda por profesional |
| 4 | Academias y talleres | Academia, mensual | Inscripción con cupos | Lista de espera |
| 5 | Experiencias turísticas | Operador, mensual | Asistencia por salida | Punto de encuentro e itinerario |
| 6 | Alquiler de equipos | Empresa, anual | Consulta con nota | Disponibilidad por rango de fechas |
| 7 | Salas de trabajo | Coworking, mensual | Turnos por sala | Bonos de horas por empresa |
| 8 | Estudios de fotografía | Estudio, anual | Reserva por sesión | Galería privada de entrega |
| 9 | Pastelerías por encargo | Pastelería, mensual | Pedido con cantidades y stock | Fecha límite y personalización |
| 10 | Inmobiliarias | Agencia, mensual | Consulta por propiedad | Asignación a un asesor |

Los flujos de reserva y asistencia reciben solicitudes pendientes. El negocio confirma la disponibilidad. Una restricción en PostgreSQL impide confirmar dos veces el mismo recurso y hora. En asistencia, crea una oferta por evento o salida y registra los cupos disponibles.

## Elige el modelo de negocio

Primero consigue una conversación con un posible comprador. Pregunta qué resolvió ayer, cuánto tiempo tomó y qué perdió cuando falló. Elige la unidad que mejor se relaciona con ese problema.

| Modelo | Cuándo probarlo | Qué mide el alumno |
| --- | --- | --- |
| Mensual | El comercio usa el panel cada semana | Cuentas que renuevan y cancelaciones |
| Anual | El comprador planifica por temporada o presupuesto anual | Renovación y costo de incorporación |
| Por evento | El valor se concentra en una ocasión | Margen por evento. El ejemplo concede 30 días por pago |
| Gratuito | Quieres validar uso antes de cobrar | Negocios que publican y reciben solicitudes |

Calcula el punto de equilibrio con [el ejercicio de costos y validación](docs/aula.md). Puedes activar el acceso manualmente tras verificar un pago. [Stripe Checkout y el portal de clientes](docs/integraciones.md#pagos) son opcionales.

## Cómo funciona

```mermaid
flowchart LR
    A[Titular] --> B[Panel privado]
    C[Cliente] --> D[Enlace o QR]
    D --> E[Página pública]
    B --> F[Next.js y Node.js]
    E --> F
    F --> G[(PostgreSQL)]
    F --> H[Archivos locales]
    F -. Fotos opcionales .-> I[R2 y Worker]
    G --> J[Proceso de tareas]
    J -.-> K[Resend y Web Push]
    J -. Con permiso .-> L[Meta]
    F -.-> M[Stripe Checkout]
    M -. Evento firmado .-> F
    O[Operador] --> N[Activación manual]
    N --> G
```

| Componente | Qué aporta | Dónde empezar |
| --- | --- | --- |
| Next.js, React, TypeScript y Zod | Formularios, panel, página pública y validación en el servidor | [Aplicación](app/) · [Acciones](app/api/%5Baccion%5D/route.ts) |
| PostgreSQL y pg | Aparta los datos de cada negocio y actualiza solicitudes dentro de transacciones | [Esquema](db/001_inicial.sql) · [Reglas](lib/negocio.mjs) |
| QR y WhatsApp | Comparte el enlace y prepara un resumen con referencia después de guardar la solicitud | [Página del negocio](app/c/%5Bslug%5D/page.tsx) |
| Sharp, disco o R2 y Workers | Comprime fotos en WebP y controla el acceso a los archivos | [Fotos](lib/fotos.ts) · [Worker](deploy/media.mjs) |
| Stripe y activación manual | Conecta un pago verificado con la vigencia del negocio | [Cobros](lib/stripe.ts) · [Activación](scripts/activar.mjs) |
| Resend, Web Push y Meta | Separa la verificación, los avisos y la medición opcional del recorrido del cliente | [Tareas](scripts/worker.mjs) |
| Cloudflare Tunnel, Turnstile y Access | Permiten conectar el servidor, comprobar formularios y limitar la entrada del operador | [Integraciones](docs/integraciones.md) |
| GitHub, Docker Compose y Dokploy | Permiten repetir una instalación y actualizar desde una versión conocida | [Compose](compose.yaml) · [Servidor](docs/servidor.md) |

## Desarrolla y comprueba tus cambios

```bash
npm test
npm run typecheck
npm run build
```

[Las pruebas con PostgreSQL y navegador](docs/servidor.md#pruebas) comprueban el aislamiento de negocios, la devolución de unidades, las reservas, el cobro manual repetido y el recorrido de un usuario. [El laboratorio](docs/aula.md) propone una práctica para la comunidad y una rúbrica de evaluación.

## Antes de abrir al público

La plantilla es una base docente con un titular por negocio y un plan global por instalación. Los turnos duran una hora, la vista de solicitudes muestra las 100 últimas y la activación manual exige verificar el pago por fuera del sistema. Planifica recuperación de cuentas, moderación, privacidad, retención de datos, límites de tráfico y pruebas de carga antes de aceptar información real.

**Nunca publiques `.env`, datos de clientes, fotos reales, respaldos ni tokens.** El entorno local genera contraseñas aleatorias. El registro fuera de localhost empieza cerrado. Consulta [Operación y restauración](docs/servidor.md) y [Servicios opcionales](docs/integraciones.md) antes de publicar tu instancia.
