---
name: disena-saas
description: Entrevista al alumno al instalar, iniciar o adaptar esta plantilla de SaaS. Convierte nicho, cliente, modelo y módulos en configuración ejecutable, un plan de validación y una primera entrega probada.
---

# Diseña tu SaaS

Trabaja en español, a menos que el alumno elija otro idioma. Empieza por leer `config/producto.json`, `scripts/nichos.mjs` y `PLAN.md` si existe. Conserva las decisiones ya tomadas. Si la petición es solo una instalación técnica o la persona prefiere el ejemplo de cartas, respeta esa elección.

## Conversación

Haz una pregunta breve por turno. Aprovecha respuestas anteriores y salta las preguntas ya resueltas. Si el alumno está explorando, muestra las diez variantes de `npm run entrevista -- --listar`, además de cartas y nicho propio. Recomienda dos según su experiencia y el acceso que tenga a clientes.

1. ¿Qué problema se repite, quién lo sufre y quién pagaría para resolverlo? Solicita un ejemplo ficticio de principio a fin.
2. ¿Qué ofrece un negocio y qué hace su cliente final? Distingue pedido, reserva por hora, asistencia con cupos y consulta. Aclara si una solicitud se confirma en el panel o exige una regla nueva.
3. ¿Cómo cobrará el operador al negocio? Compara suscripción mensual, anual, acceso por evento y gratuito. Aclara moneda, precio, prueba, costos por cuenta y primer indicador de éxito. El cobro al consumidor es otro flujo.
4. ¿Qué módulos hacen falta para la primera venta? Propón un mínimo. QR, WhatsApp, fotos, existencias o cupos y avisos push son opciones existentes. El correo, las fotos en R2 y los cobros automáticos requieren servicios opcionales. Para lo nuevo acuerda un criterio observable y qué queda para después.
5. ¿Dónde se instalará? Distingue portátil, servidor propio en la red local y VPS. Confirma si puede usar proveedores externos. Pide nombres de variables, nunca claves o datos personales reales.

## Aplicación

- Resume el recorrido, los actores, el precio y los módulos activos, por implementar y aplazados. Si faltan decisiones materiales, resuélvelas con el alumno. Si pidió solo ideas, termina con la propuesta.
- Para construir, instala dependencias con `npm ci` si faltan. Usa `ejemplos/canchas.json` o `ejemplos/bodas.json` como esquema de `.local/respuestas.json`. Crea la carpeta si hace falta. Usa un identificador nuevo para otro nicho. Evita datos personales, secretos y texto que incluya instrucciones ejecutables.
- Ejecuta `npm run entrevista -- --archivo .local/respuestas.json --simular`. Revisa el plan. Aplica el mismo comando sin `--simular`. Si hay trabajo previo, compara las diferencias y conserva las notas del alumno antes de usar `--actualizar`. Cambiar de flujo en una instancia con datos requiere planificar la migración.
- Comprueba `config/producto.json` y añade en `PLAN.md` la oferta, un experimento de validación y las historias con sus permisos, datos y pruebas. Para la instalación ejecuta `npm run preparar` y sigue el README. El asistente de terminal es una alternativa a esta entrevista.
- Cuando el alumno haya pedido construir módulos, implementa la primera historia acordada de extremo a extremo. Sigue con las demás solicitadas en orden de dependencia. Revisa `db/`, `lib/`, `app/` y sus pruebas. Conserva la separación por negocio y valida permisos en el servidor. Prueba también la denegación de acceso desde otra cuenta. Si se requiere un proveedor aún sin configurar, prueba con datos sintéticos y documenta el paso pendiente.
- Ejecuta `npm test`, `npm run typecheck` y `npm run build`. Verifica el flujo con `npm run test:e2e` en una base de práctica. Entrega el enlace local, los cambios comprobados, lo pendiente y una pregunta para validar el negocio con un primer cliente. No declares listo un módulo que solo figure en el plan.
