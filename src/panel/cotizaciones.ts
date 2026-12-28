import { ErrorPanel } from "./acceso";
import { clientePanel } from "./supabase";

export type EstadoCotizacion =
  | "nueva"
  | "en_atencion"
  | "cerrada"
  | "descartada";
export type EstadoKommo = "pendiente" | "procesando" | "enviado" | "error";

// Una fila de la lista: lo justo para reconocer la cotización
export type FilaCotizacion = {
  id: string;
  codigo: string;
  creadaEn: string;
  cliente: string;
  celular: string;
  ciudad: string | null;
  empresa: string | null;
  empresaRuc: string | null;
  tipoMotor: string;
  modelo: string;
  total: number | null;
  parcial: boolean;
  porConfirmar: boolean;
  medidasFaltan: number,
  medidasCambio: { por: string | null; en: string} | null;
  estado: EstadoCotizacion;
  kommoEstado: EstadoKommo;
  kommoLead: string | null;
  kommoIntentos: number;
};

export type LineaPrecio = {
  nombre: string;
  seccion: string;
  estado: string;
  cantidad: number;
  importe: number | null;
  cambiada: boolean;
};

// El detalle completo de una cotización (el documento viene tapado)
export type Cotizacion = {
  id: string;
  codigo: string;
  creadaEn: string;
  estado: EstadoCotizacion;
  atendidaPor: string | null;
  atendidaEn: string | null;
  nombre: string;
  apellidos: string | null;
  celular: string;
  correo: string | null;
  tipoDocumento: "dni" | "ruc" | "ce";
  documentoTapado: string;
  ciudad: string | null;
  comentario: string | null;
  tipoMotor: string;
  modelo: string;
  uso: string | null;
  extConsultar: boolean;
  sinEquipamiento: boolean;
  precios: {
    total: number | null;
    parcial: boolean;
    pendientes: number;
    preciosAl: string | null;
    lineas: LineaPrecio[];
  } | null;
  empresa: {
    razonSocial: string;
    ruc: string;
    telefono: string | null;
    direccion: string | null;
    distrito: string | null;
    provincia: string | null;
    departamento: string | null;
  } | null;
  kommo: {
    estado: EstadoKommo;
    lead: string | null;
    intentos: number;
    enviadaEn: string | null;
    error: string | null;
  };
};

export type Pestana =
  | "todas"
  | "nuevas"
  | "empresa"
  | "por-confirmar"
  | "kommo";

// Los errores que la persona sí debe leer tal cual vienen de la base
function errorDeLaBase(
  error: { code?: string; message: string },
  porDefecto: string,
): ErrorPanel {
  return new ErrorPanel(
    error.code === "42501" || error.code === "P0001"
      ? error.message
      : porDefecto,
  );
}

function cliente() {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  return supabase;
}

type FilaBase = {
  id: string;
  codigo: string;
  creada_en: string;
  cliente: string;
  celular: string;
  ciudad_puerto: string | null;
  empresa: string | null;
  empresa_ruc: string | null;
  tipo_motor: string;
  modelo: string;
  total: number | string | null;
  parcial: boolean;
  por_confirmar: boolean;
  medidas_faltan: number | null;
  medidas_cambio: { por: string | null; en: string } | null;
  estado: EstadoCotizacion;
  kommo_estado: EstadoKommo;
  kommo_lead_id: number | string | null;
  kommo_intentos: number;
};

// Pide la lista de cotizaciones (las más nuevas primero)
export async function cargarCotizaciones(): Promise<FilaCotizacion[]> {
  const { data, error } = await cliente().rpc("cotizaciones_panel", {
    p_limite: 500,
  });
  if (error)
    throw errorDeLaBase(error, "No se pudieron cargar las cotizaciones.");
  return (data as FilaBase[]).map(
    (f): FilaCotizacion => ({
      id: f.id,
      codigo: f.codigo,
      creadaEn: f.creada_en,
      cliente: f.cliente,
      celular: f.celular,
      ciudad: f.ciudad_puerto,
      empresa: f.empresa,
      empresaRuc: f.empresa_ruc,
      tipoMotor: f.tipo_motor,
      modelo: f.modelo,
      total: f.total === null ? null : Number(f.total),
      parcial: f.parcial,
      porConfirmar: f.por_confirmar,
      medidasFaltan: f.medidas_faltan ?? 0,
      medidasCambio: f.medidas_cambio ?? null,
      estado: f.estado,
      kommoEstado: f.kommo_estado,
      kommoLead: f.kommo_lead_id === null ? null : String(f.kommo_lead_id),
      kommoIntentos: f.kommo_intentos,
    }),
  );
}

// Los datos del detalle tal como llegan de la base
type DetalleBase = {
  id: string;
  codigo: string;
  creada_en: string;
  estado: EstadoCotizacion;
  atendida_por: string | null;
  atendida_en: string | null;
  nombre: string;
  apellidos: string | null;
  celular: string;
  correo: string | null;
  tipo_documento: "dni" | "ruc" | "ce";
  documento_tapado: string;
  ciudad_puerto: string | null;
  comentario: string | null;
  tipo_motor: string;
  modelo: string;
  seleccion: { uso?: string; extConsultar?: boolean } | null;
  sin_equipamiento: boolean | null;
  precios: {
    total?: number | string | null;
    parcial?: boolean;
    pendientes?: number;
    precios_al?: string | null;
    lineas?: {
      nombre: string;
      seccion: string;
      estado: string;
      cantidad: number;
      importe: number | string | null;
      grupo?: string;
    }[];
  } | null;
  empresa: {
    razon_social: string;
    ruc: string;
    telefono: string | null;
    direccion: string | null;
    distrito: string | null;
    provincia: string | null;
    departamento: string | null;
  } | null;
  kommo: {
    estado: EstadoKommo;
    lead: number | string | null;
    intentos: number;
    enviada_en: string | null;
    error: string | null;
  };
};

export async function cargarCotizacion(id: string): Promise<Cotizacion> {
  const { data, error } = await cliente().rpc("cotizacion_panel", {
    p_id: id,
  });
  if (error) throw errorDeLaBase(error, "No se pudo cargar la cotización.");
  const d = data as DetalleBase;
  const p = d.precios;
  return {
    id: d.id,
    codigo: d.codigo,
    creadaEn: d.creada_en,
    estado: d.estado,
    atendidaPor: d.atendida_por,
    atendidaEn: d.atendida_en,
    nombre: d.nombre,
    apellidos: d.apellidos,
    celular: d.celular,
    correo: d.correo,
    tipoDocumento: d.tipo_documento,
    documentoTapado: d.documento_tapado,
    ciudad: d.ciudad_puerto,
    comentario: d.comentario,
    tipoMotor: d.tipo_motor,
    modelo: d.modelo,
    uso: d.seleccion?.uso ?? null,
    extConsultar: d.seleccion?.extConsultar === true,
    sinEquipamiento: d.sin_equipamiento === true,
    precios: p
      ? {
          total: p.total == null ? null : Number(p.total),
          parcial: p.parcial === true,
          pendientes: p.pendientes ?? 0,
          preciosAl: p.precios_al ?? null,
          lineas: (p.lineas ?? []).map((l) => ({
            nombre: l.nombre,
            seccion: l.seccion,
            estado: l.estado,
            cantidad: l.cantidad,
            importe: l.importe == null ? null : Number(l.importe),
            cambiada: l.grupo !== undefined,
          })),
        }
      : null,
    empresa: d.empresa
      ? {
          razonSocial: d.empresa.razon_social,
          ruc: d.empresa.ruc,
          telefono: d.empresa.telefono,
          direccion: d.empresa.direccion,
          distrito: d.empresa.distrito,
          provincia: d.empresa.provincia,
          departamento: d.empresa.departamento,
        }
      : null,
    kommo: {
      estado: d.kommo.estado,
      lead: d.kommo.lead == null ? null : String(d.kommo.lead),
      intentos: d.kommo.intentos,
      enviadaEn: d.kommo.enviada_en,
      error: d.kommo.error,
    },
  };
}

// Pide el documento completo la base anota quién lo pidió
export async function mostrarDocumento(id: string): Promise<string> {
  const { data, error } = await cliente().rpc("cotizacion_documento", {
    p_id: id,
  });
  if (error) throw errorDeLaBase(error, "No se pudo mostrar el documento.");
  return data as string;
}

// Marca la cotización como atendida o la devuelve a nueva
export async function cambiarEstado(
  id: string,
  estado: "nueva" | "cerrada",
): Promise<void> {
  const { error } = await cliente().rpc("cotizacion_estado", {
    p_id: id,
    p_estado: estado,
  });
  if (error) throw errorDeLaBase(error, "No se pudo guardar.");
}

// ---------- Filtros ----------

function sinTildes(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cumple(f: FilaCotizacion, pestana: Pestana): boolean {
  switch (pestana) {
    case "todas":
      return true;
    case "nuevas":
      return f.estado === "nueva";
    case "empresa":
      return f.empresa !== null;
    case "por-confirmar":
      return f.porConfirmar;
    case "kommo":
      return f.kommoEstado === "error";
  }
}

export function filtrarCotizaciones(
  filas: FilaCotizacion[],
  pestana: Pestana,
  busqueda: string,
): FilaCotizacion[] {
  const texto = sinTildes(busqueda.trim());
  return filas.filter(
    (f) =>
      cumple(f, pestana) &&
      (texto === "" ||
        [f.codigo, f.cliente, f.celular, f.modelo, f.empresa, f.empresaRuc]
          .filter((x): x is string => !!x)
          .some((x) => sinTildes(x).includes(texto))),
  );
}

export function contarPestanas(
  filas: FilaCotizacion[],
): Record<Pestana, number> {
  const cuenta = (p: Pestana) => filas.filter((f) => cumple(f, p)).length;
  return {
    todas: filas.length,
    nuevas: cuenta("nuevas"),
    empresa: cuenta("empresa"),
    "por-confirmar": cuenta("por-confirmar"),
    kommo: cuenta("kommo"),
  };
}

const DIA_LIMA = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
});

export function resumir(filas: FilaCotizacion[]) {
  const hoy = DIA_LIMA.format(new Date());
  const hace7 = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return {
    hoy: filas.filter((f) => DIA_LIMA.format(new Date(f.creadaEn)) === hoy)
      .length,
    nuevas: filas.filter((f) => f.estado === "nueva").length,
    cotizado7: filas
      .filter((f) => new Date(f.creadaEn).getTime() >= hace7)
      .reduce((suma, f) => suma + (f.total ?? 0), 0),
    sinKommo: filas.filter((f) => f.kommoEstado === "error").length,
  };
}

// ---------- Textos ----------

export const TEXTO_ESTADO: Record<EstadoCotizacion, string> = {
  nueva: "Nueva",
  en_atencion: "En atención",
  cerrada: "Atendida",
  descartada: "Descartada",
};

export const TEXTO_KOMMO: Record<EstadoKommo, string> = {
  enviado: "Enviada",
  pendiente: "En cola",
  procesando: "En cola",
  error: "Falló",
};

export const TEXTO_SECCION: Record<string, string> = {
  motor: "Motor",
  propulsion: "Sistema de propulsión",
  control: "Sistema de control",
  electrico: "Sistema eléctrico",
  alimentacion: "Sistema de alimentación",
  otros: "Otros accesorios",
  incluido: "Incluido con el motor",
};

export const TEXTO_DOCUMENTO = { dni: "DNI", ruc: "RUC", ce: "CE" } as const;

export function textoMotor(tipo: string): string {
  return tipo === "2-tiempos" ? "2 tiempos" : "4 tiempos";
}
