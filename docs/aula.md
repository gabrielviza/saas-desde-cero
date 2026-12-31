# Laboratorio · De una carta digital a tu SaaS

[Inicio](../README.md) · [Servidor](servidor.md) · [Integraciones](integraciones.md)

## 1. Encuentra un problema por el que alguien pagaría

Entrevista a tres responsables de negocios del mismo sector. Pide que describan su última reserva perdida, pedido equivocado o lista de asistentes desactualizada. Anota la frecuencia y el costo del incidente. Formula una hipótesis que puedas descartar con una prueba.

> Un centro deportivo pagará 49 soles al mes si el encargado logra confirmar los turnos del día sin aceptar dos reservas para la misma cancha y hora.

La persona que alquila la cancha es el consumidor. La persona que opera el centro es quien decide la compra del software. Habla con ambas.

## 2. Elige módulos con un criterio de aceptación

| Necesidad | Activa o reutiliza | Prueba que demuestra valor |
| --- | --- | --- |
| Cambiar un precio sin reimprimir | QR y enlace permanente | El mismo enlace muestra el precio actualizado |
| Evitar reservas simultáneas | Flujo de reserva | Dos solicitudes pueden llegar, solo una se confirma |
| Controlar asistentes | Flujo de asistencia y stock | Al confirmar tres invitados se descuentan tres cupos |
| Pedir varios productos | Pedido y WhatsApp | Si se cierra el chat, el panel conserva la solicitud |
| Cotizar un inmueble | Consulta | La agencia identifica la propiedad y el contacto |
| Revisar actividad fuera del panel | Push | El dispositivo autorizado recibe un aviso sin datos del cliente |

Elige una fila y ejecuta la entrevista. Solicita un módulo adicional en términos verificables. Por ejemplo, «Cada cancha puede tener una hora de apertura diferente. Rechaza en el servidor cualquier solicitud anterior, incluso si el formulario se omite». Discute cómo probarlo con dos negocios.

## 3. Presupuesta el primer año

Valores inventados para practicar en USD. Sustituye las cifras por cotizaciones propias y registra la fecha. La máquina del ejemplo es un VPS. Para equipos propios reemplaza el alquiler por electricidad, conectividad, depreciación y respaldo físico.

| Concepto | Promedio mensual | Total anual |
| --- | ---: | ---: |
| Servidor | 24.00 | 288.00 |
| Copias del servidor | 7.20 | 86.40 |
| Dominio pagado una vez al año | 1.00 | 12.00 |
| Trabajo técnico, 4 horas al mes a 25 | 100.00 | 1,200.00 |
| **Total** | **132.20** | **1,586.40** |

Si la cuota mensual es 15 y cada cuenta genera un gasto variable de 1, quedan 14 por cuenta para cubrir costos fijos. Divide 132.20 entre 14 y redondea hacia arriba. Necesitas **10 cuentas de pago**. Con nueve tendrás un déficit mensual de 6.20 y con diez quedarán 7.80 antes de otros gastos.

Incluye las comisiones de cobro, horas de soporte, correo, almacenamiento y captación cuando correspondan. Si el gasto variable iguala o supera la cuota, vender más cuentas no cubre los costos fijos. Para un plan anual distribuye el ingreso entre doce meses al comparar márgenes. Para un plan por evento calcula cuántos eventos se venden realmente cada mes.

**Ejercicio.** Si otro producto comparte el 50 % de la máquina y de las copias, ¿cuántas cuentas necesitas? El gasto fijo baja a 116.60. Con el mismo margen necesitas nueve cuentas.

## 4. Demuestra tu entrega

| Evidencia | Puntos |
| --- | ---: |
| Problema concreto, comprador y métrica que se puede medir | 2 |
| Flujo completo en navegador desde el alta hasta la confirmación | 3 |
| Dos negocios con datos separados y un caso rechazado | 2 |
| Cálculo de costos y punto de equilibrio | 1 |
| Copia recuperada en un entorno de prueba y documentación sin secretos | 2 |

Cierra la clase con una demostración de tres minutos. Cada equipo explica qué hipótesis probaría primero con un cliente y qué función aplazaría si tuviera la mitad del presupuesto.
