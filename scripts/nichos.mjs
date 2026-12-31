import { z } from "zod";
export const ideas = [
  [
    "cartas",
    "Cartas digitales",
    "Plato",
    "pedido",
    "mensual",
    "fotos,qr,whatsapp,stock",
    "Pedidos por mesa y control de existencias",
  ],
  [
    "bodas",
    "Invitaciones de boda",
    "Invitación",
    "asistencia",
    "evento",
    "fotos,qr,stock",
    "Respuestas de invitados y límites de aforo",
  ],
  [
    "canchas",
    "Alquiler de canchas",
    "Cancha",
    "reserva",
    "mensual",
    "qr,fotos,whatsapp",
    "Reservas por hora y bloqueo de cruces",
  ],
  [
    "salones",
    "Barberías y salones",
    "Servicio",
    "reserva",
    "mensual",
    "fotos,whatsapp",
    "Agenda de servicios con cita",
  ],
  [
    "cursos",
    "Academias y talleres",
    "Taller",
    "asistencia",
    "mensual",
    "stock,qr",
    "Inscripción por grupo y cupos",
  ],
  [
    "tours",
    "Experiencias turísticas",
    "Salida",
    "asistencia",
    "mensual",
    "fotos,stock,whatsapp",
    "Inscripción de viajeros por salida",
  ],
  [
    "equipos",
    "Alquiler de equipos",
    "Equipo",
    "consulta",
    "anual",
    "fotos,whatsapp",
    "Solicitudes de cotización con fechas",
  ],
  [
    "coworking",
    "Salas de trabajo",
    "Sala",
    "reserva",
    "mensual",
    "qr,whatsapp",
    "Turnos por sala",
  ],
  [
    "fotografia",
    "Estudios de fotografía",
    "Sesión",
    "reserva",
    "anual",
    "fotos,whatsapp",
    "Reserva de sesiones por hora",
  ],
  [
    "reposteria",
    "Pastelerías por encargo",
    "Producto",
    "pedido",
    "mensual",
    "fotos,stock,whatsapp",
    "Pedidos con referencias y cantidades",
  ],
  [
    "inmuebles",
    "Inmobiliarias",
    "Inmueble",
    "consulta",
    "mensual",
    "fotos,qr,whatsapp",
    "Consultas por propiedad y visitas",
  ],
].map(([id, titulo, unidad, flujo, modelo, modulos, objetivo]) => ({
  id,
  titulo,
  unidad,
  flujo,
  modelo,
  modulos: modulos.split(","),
  objetivo,
}));

const texto = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[\p{L}\p{M}\p{N} .&'¡!¿?()-]+$/u);
export const producto = z
  .object({
    nombre: texto,
    nicho: z.string().regex(/^[a-z0-9-]{2,42}$/),
    unidad: texto,
    flujo: z.enum(["pedido", "reserva", "asistencia", "consulta"]),
    modelo: z.enum(["gratis", "mensual", "anual", "evento"]),
    moneda: z.enum(["USD", "EUR", "PEN", "MXN", "COP", "ARS", "BRL"]),
    precio: z.number().min(0).max(999999).multipleOf(0.01),
    prueba: z.number().int().min(0).max(90),
    modulos: z
      .array(z.enum(["qr", "whatsapp", "stock", "fotos", "push"]))
      .transform((a) => [...new Set(a)]),
  })
  .strict()
  .refine(
    (p) => (p.modelo === "gratis" ? p.precio === 0 : p.precio > 0),
    "Usa 0 solo para el modelo gratuito.",
  )
  .refine(
    (p) =>
      !p.modulos.includes("stock") ||
      ["pedido", "asistencia"].includes(p.flujo),
    "El stock se aplica a pedidos o asistencia. Las reservas controlan turnos.",
  );
const linea = z
  .string()
  .trim()
  .min(2)
  .max(240)
  .regex(/^[^<>\r\n]+$/);
export const respuestas = z
  .object({
    producto,
    cliente: linea,
    problema: linea,
    metrica: linea,
    pendientes: z.array(linea).max(12).default([]),
  })
  .strict();

export function plan(d) {
  const p = d.producto;
  return [
    "# " + p.nombre,
    "",
    "## Hipótesis del producto",
    "",
    "Quien paga es " + d.cliente + ".",
    d.problema,
    "La primera señal de valor será " + d.metrica + ".",
    "",
    "## Primera entrega",
    "",
    "- Cada titular administra su espacio privado y publica su oferta.",
    "- La unidad de oferta se llama «" +
      p.unidad +
      "». El flujo elegido es «" +
      p.flujo +
      "».",
    "- El modelo es " +
      p.modelo +
      " (" +
      p.precio +
      " " +
      p.moneda +
      "). El periodo de prueba es de " +
      p.prueba +
      " días.",
    "- Módulos configurados en la aplicación · " +
      (p.modulos.join(", ") || "solo el flujo básico") +
      ".",
    "- Verifica que dos negocios distintos solo puedan editar sus propios datos.",
    "- Crea una solicitud desde un navegador sin sesión y confírmala en el panel.",
    "",
    "## Desarrollo pendiente",
    "",
    ...(d.pendientes.length
      ? d.pendientes.map((s) => "- [ ] " + s)
      : [
          "- [ ] Probar la primera versión con tres usuarios y anotar dónde se detienen.",
        ]),
    "",
    "Para cada módulo pendiente, define primero un caso de aceptación, los permisos y los datos necesarios. Actualiza el plan al terminar cada prueba.",
    "",
  ].join("\n");
}
