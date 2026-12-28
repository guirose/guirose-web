import { obtenerCliente } from "./guardar";

export type EstadoLinea =
  | "ok"
  | "incluido"
  | "medida_por_confirmar" // "No estoy seguro" y todas las medidas cuestan igual: suma
  | "a_confirmar" // "No estoy seguro" y el precio cambia con la medida: no suma
  | "sin_precio"; // no hay precio cargado: no suma

export type Seccion =
  | "motor"
  | "propulsion"
  | "control"
  | "electrico"
  | "alimentacion"
  | "otros"
  | "incluido";

export type Sistema = Exclude<Seccion, "motor" | "incluido">;

export type LineaPdf = {
  seccion: Seccion;
  nombre: string;
  cantidad: number | null;
  precio: number | null;
  importe: number | null;
  estado: EstadoLinea;
  foto: string | null;
  sistema: Sistema | null;
};

export type CortesiaPdf = { nombre: string; trae: string[] };

export type DatosPdf = {
  prueba: boolean;
  codigo: string;
  creadaEn: string;
  validaHasta: string;
  cliente: string;
  celular: string | null;
  tipoDocumento: string | null;
  documento: string | null;
  ciudad: string | null;
  empresa: string | null;
  ruc: string | null;
  tipoMotor: string | null;
  fotoMotor: string | null;
  modelo: string;
  motor: number | null;
  equipamiento: number;
  total: number;
  parcial: boolean;
  preciosAl: string | null;
  lineas: LineaPdf[];
  cortesias: CortesiaPdf[];
};

const ESPERA_MAXIMA_MS = 8000;
const SECCIONES: Seccion[] = [
  "motor",
  "propulsion",
  "control",
  "electrico",
  "alimentacion",
  "otros",
  "incluido",
];
const ESTADOS: EstadoLinea[] = [
  "ok",
  "incluido",
  "medida_por_confirmar",
  "a_confirmar",
  "sin_precio",
];

const texto = (v: unknown) => (typeof v === "string" ? v : null);
const numero = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

function leerLinea(valor: unknown): LineaPdf | null {
  if (typeof valor !== "object" || valor === null) return null;
  const l = valor as Record<string, unknown>;
  const seccion = SECCIONES.find((s) => s === l.seccion);
  const estado = ESTADOS.find((s) => s === l.estado);
  const nombre = texto(l.nombre);
  if (!seccion || !estado || !nombre) return null;
  
  const dondeVa = l.sistema ?? (seccion === "incluido" ? "otros" : seccion);

  return {
    seccion,
    estado,
    nombre,
    cantidad: numero(l.cantidad),
    precio: numero(l.precio),
    importe: numero(l.importe),
    foto: texto(l.foto),
    sistema: ORDEN_SISTEMAS.find((s) => s === dondeVa) ?? null,
  };
}

function leerCortesias(valor: unknown): CortesiaPdf[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((v) => {
    const nombre = texto(v?.nombre);
    if (!nombre) return [];
    const trae: unknown[] = Array.isArray(v.trae) ? v.trae : [];
    return [{ nombre, trae: trae.filter((t) => typeof t === "string") }];
  });
}

// revisa todo lo que llega si algo no cuadra devuelve null y la pantalla usa WhatsApp
export function interpretarPdf(valor: unknown): DatosPdf | null {
  if (typeof valor !== "object" || valor === null) return null;
  const d = valor as Record<string, unknown>;
  if (d.visible !== true) return null;
  const p = d.precios as Record<string, unknown> | null;
  if (typeof p !== "object" || p === null || !Array.isArray(p.lineas))
    return null;

  const codigo = texto(d.codigo);
  const creadaEn = texto(d.creada_en);
  const validaHasta = texto(d.valida_hasta);
  const modelo = texto(d.modelo);
  const total = numero(p.total);
  if (!codigo || !creadaEn || !validaHasta || !modelo || total === null)
    return null;

  const lineas = p.lineas.map(leerLinea);
  if (lineas.some((l) => l === null)) return null;

  return {
    prueba: d.prueba !== false,
    codigo,
    creadaEn,
    validaHasta,
    cliente: texto(d.cliente) ?? "",
    celular: texto(d.celular),
    tipoDocumento: texto(d.tipo_documento),
    documento: texto(d.documento),
    ciudad: texto(d.ciudad),
    empresa: texto(d.empresa),
    ruc: texto(d.ruc),
    tipoMotor: texto(d.tipo_motor),
    fotoMotor: texto(d.foto_motor),
    modelo,
    motor: numero(p.motor),
    equipamiento: numero(p.equipamiento) ?? 0,
    total,
    parcial: p.parcial === true,
    preciosAl: texto(p.precios_al),
    lineas: lineas as LineaPdf[],
    cortesias: leerCortesias(d.cortesias),
  };
}

export type Lectura =
  | { estado: "listo"; datos: DatosPdf }
  | { estado: "sin-pdf" };

// pide a la base el PDF de la cotización recién guardada
export async function leerCotizacionPdf(id: string): Promise<Lectura> {
  const supabase = obtenerCliente();
  if (!supabase) return { estado: "sin-pdf" };

  const consulta = supabase.rpc("cotizacion_pdf", { p_id: id });
  const limite = new Promise<"tiempo">((resolver) =>
    setTimeout(() => resolver("tiempo"), ESPERA_MAXIMA_MS),
  );

  try {
    const respuesta = await Promise.race([consulta, limite]);
    if (respuesta === "tiempo" || respuesta.error) return { estado: "sin-pdf" };
    const datos = interpretarPdf(respuesta.data);
    return datos ? { estado: "listo", datos } : { estado: "sin-pdf" };
  } catch {
    return { estado: "sin-pdf" };
  }
}

// --- ayudas para la pantalla y el PDF ---

export const TITULOS: Record<Sistema, string> = {
  propulsion: "Sistema de propulsión",
  control: "Sistema de control",
  electrico: "Sistema eléctrico",
  alimentacion: "Sistema de alimentación",
  otros: "Otros accesorios",
};

export const ORDEN_SISTEMAS = [
  "propulsion",
  "control",
  "electrico",
  "alimentacion",
  "otros",
] as const;

const formatoNumero = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// 2350 -> "2,350.00"
export const numeroPdf = (n: number) => formatoNumero.format(n);
// 2350 -> "S/ 2,350.00"
export const soles = (n: number) => `S/ ${formatoNumero.format(n)}`;

const ZONA = "America/Lima";

// "24 dic. 2026"
export const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: ZONA,
  }).format(new Date(iso));

// "24 de diciembre"
export const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    timeZone: ZONA,
  }).format(new Date(iso));

// "24 dic. 2026, 15:25"
export const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: ZONA,
  }).format(new Date(iso));

export const porConfirmar = (l: LineaPdf) =>
  l.estado === "a_confirmar" || l.estado === "medida_por_confirmar";

// "Arnés de control (medida por confirmar)" -> "Arnés de control"
export const quitarAviso = (nombre: string) =>
  nombre.replace(/\s*\((medida|largo y cantidad) por confirmar\)$/, "");

export const nombreConLargo = (l: LineaPdf) =>
  l.nombre.replace(/ \(por pie\)$/, `, ${l.cantidad} pies`);

// "Arnés de control (medida por confirmar)" -> "arnés de control"
export function nombreSinAviso(nombre: string): string {
  const limpio = quitarAviso(nombre);
  return limpio.charAt(0).toLowerCase() + limpio.slice(1);
}

// los números de la pantalla "Lo que cotizaste" (sin montos): accesorios del PDF e incluidos sin costo
export function resumenPantalla(datos: DatosPdf) {
  const equipo = datos.lineas.filter((l) => l.seccion !== "motor");
  return {
    elegidos: equipo.filter((l) => l.seccion !== "incluido").length,
    incluidos: equipo.filter((l) => l.seccion === "incluido").length,
    porConfirmar: equipo
      .filter(porConfirmar)
      .map((l) => nombreSinAviso(l.nombre)),
  };
}

export function enLista(partes: string[]): string {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

// --- orden y numeración del PDF ---

const ROMANOS = ["I", "II", "III", "IV", "V", "VI"];

export type LineaNumerada = LineaPdf & { n: number };

export type GrupoSistema = {
  sistema: Sistema;
  romano: string;
  titulo: string;
  lineas: LineaNumerada[];
};

export function organizarLineas(datos: DatosPdf): GrupoSistema[] {
  let n = 0;
  const numerar = (lineas: LineaPdf[]): LineaNumerada[] =>
    lineas.map((l) => ({ ...l, n: ++n }));

  return ORDEN_SISTEMAS.map((sistema) => ({
    sistema,
    lineas: datos.lineas.filter((l) => l.sistema === sistema),
  }))
    .filter((s) => s.lineas.length > 0)
    .map((s, i) => ({
      sistema: s.sistema,
      romano: ROMANOS[i] ?? String(i + 1),
      titulo: TITULOS[s.sistema],
      lineas: numerar(s.lineas),
    }));
}

export function textoMotor(nombreMotor: string, modelo: string, detalle: string) {
  const hp = nombreMotor.match(/(\d+)\s*HP/i)?.[1];
  const marca = nombreMotor.replace(/\s*\d+\s*HP\s*$/i, "").trim();
  const partes = detalle.split(" - ");
  const yaTieneHp = partes.some((p) => /\bHP\b/i.test(p));
  if (hp && !yaTieneHp) partes.splice(1, 0, `${hp} HP`);
  return {
    titulo: `Motor ${marca} ${modelo}`,
    detalle: partes.join(" - "),
  };
}