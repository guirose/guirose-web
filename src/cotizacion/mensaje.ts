import { soloDigitos, type DatosCliente, type TipoDocumento } from "./datosCliente";
import type { LineaResumen, ResumenCotizacion } from "@/cotizacion/resolver";
import type { Ubicacion } from "./ubigeo";

// una linea por item elegido
function lineaDe(l: LineaResumen): string {
  if (l.porConsultar) return `- ${l.nombre}: por definir con el asesor`;
  if (l.lista)
    return `- ${l.nombre}: ${l.lista.map((m) => `${m.texto} x${m.cantidad}`).join(" + ")}`;
  const texto = [l.nombre, l.detalle].filter(Boolean).join(" - ");
  const cantidad =
    l.cantidad !== undefined && l.cantidad > 1 ? ` (x${l.cantidad})` : "";
  return `- ${texto}${cantidad}`;
}

// un título con su lista. Si no hay nada, no se escribe
function seccion(titulo: string, lista: string[]): string[] {
  if (lista.length === 0) return [];
  const cantidad = `${lista.length} ${lista.length === 1 ? "ítem" : "ítems"}`;
  return ["", `*${titulo} (${cantidad}):*`, ...lista.map((n) => `- ${n}`)];
}

// documento
const NOMBRE_DOCUMENTO: Record<TipoDocumento, string> = {
  dni: "DNI",
  ce: "Carné de extranjería",
}

// mensaje que se envía al asesor
export function armarMensaje(r: ResumenCotizacion, d: DatosCliente, ubicacion?: Ubicacion): string {
  const celular = soloDigitos(d.celular).replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
  const correo = d.correo.trim();
  const comentario = d.comentario.trim();
  const ciudad = d.ciudadPuerto.trim();

  const partes = [
    "Hola GUIROSE, quiero una cotización.",
    "",
    `*Motor:* ${r.nombreMotor}`,
    `*Modelo:* ${r.variante.codigo}`,
    `*Configuración:* ${r.caracteristicas.join(" - ")}`,
    ...(r.uso ? [`*Actividad:* ${r.uso}`] : []),
    "",
    ...(r.sinEquipamiento
      ? ["*Accesorios:* solo el motor, sin accesorios."]
      : [
          "*Lo que elegí:*",
          ...[...r.medidas, ...r.extensiones, ...r.opcionales].map(lineaDe),
          ...seccion("Incluido con el motor", r.listaIncluidos),
          ...seccion(
            "Necesario para el motor, se cotiza aparte",
            r.listaNecesarios,
          ),
        ]),
    "",
    "*Mis datos:*",
    `Nombre: ${d.nombres.trim()} ${d.apellidos.trim()}`,
    `Celular: ${celular}`,
    `${NOMBRE_DOCUMENTO[d.tipoDocumento]}: ${d.documento.trim()}`,
  ];
  if (correo) partes.push(`Correo: ${correo}`);
  if (ciudad) partes.push(`Ciudad o puerto: ${ciudad}`);
  if (d.comoEmpresa) {
    partes.push(
      "",
      "*Empresa:*",
      `Razón social: ${d.empresaRazonSocial.trim()}`,
      `RUC: ${d.empresaRuc.trim()}`,
    );
    if (d.empresaTelefono.trim())
      partes.push(`Teléfono: ${d.empresaTelefono.trim()}`);
    if (d.empresaDireccion.trim())
      partes.push(`Dirección: ${d.empresaDireccion.trim()}`);
    if (ubicacion)
      partes.push(
        `Ubicación: ${ubicacion.departamento} / ${ubicacion.provincia} / ${ubicacion.distrito}`,
      );
  }
  if (comentario) partes.push("", "*Comentario:*", comentario);

  return partes.join("\n");
}

export const enlaceWhatsApp = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;