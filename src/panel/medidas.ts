import { interpretarPdf, type DatosPdf } from "@/cotizacion/cotizacionPdf";
import { CONSULTAR } from "@/cotizacion/seleccion";
import { ErrorPanel } from "./acceso";
import { cliente, errorDeLaBase } from "./kits";

export type Valor = string | Record<string, number>;
export type Cambios = Record<string, Valor>;

export type OpcionMedida = {
  clave: string;
  texto: string;
  precio: number | null;
};

export type GrupoMedida = {
  grupo: string; // los opcionales sueltos empiezan con "agregado:"
  nombre: string;
  cantidad: number;
  opcional: boolean;
  valor: Valor;
  texto: string;
  pendiente: boolean;
  importe: number | null; // lo que cuesta en la cotización guardada
  cambio: { antes: string; por: string | null; en: string } | null;
  opciones: OpcionMedida[];
};

export type Medidas = {
  version: string;
  vencioEl: string | null; // vacío si todavía es válida
  grupos: GrupoMedida[];
};

type GrupoBase = Omit<GrupoMedida, "opciones" | "importe"> & {
  importe: number | string | null;
  opciones: { clave: string; texto: string; precio: number | string | null }[];
};

// Las medidas y los opcionales que el asesor puede cambiar en esta cotización
export async function cargarMedidas(id: string): Promise<Medidas> {
  const { data, error } = await cliente().rpc("cotizacion_medidas", {
    p_id: id,
  });
  if (error) throw errorDeLaBase(error, "No se pudieron cargar las medidas.");
  const d = data as {
    version: string;
    valida_hasta: string;
    grupos: GrupoBase[];
  };
  return {
    version: d.version,
    vencioEl:
      new Date(d.valida_hasta).getTime() < Date.now() ? d.valida_hasta : null,
    grupos: d.grupos.map((g) => ({
      ...g,
      importe: g.importe === null ? null : Number(g.importe),
      opciones: g.opciones.map((o) => ({
        ...o,
        precio: o.precio === null ? null : Number(o.precio),
      })),
    })),
  };
}

export async function pedirPdf(
  id: string,
  cambios: Cambios,
): Promise<DatosPdf> {
  const { data, error } = await cliente().rpc("cotizacion_medidas_previa", {
    p_id: id,
    p_cambios: cambios,
  });
  if (error) throw errorDeLaBase(error, "No se pudo preparar el PDF.");
  const datos = interpretarPdf(data);
  if (!datos) throw new ErrorPanel("Esta cotización no tiene un PDF.");
  return datos;
}

// El PDF para enviar al cliente: trae su documento completo y la base anota quién lo descargó
export async function pedirPdfCompleto(id: string): Promise<DatosPdf> {
  const { data, error } = await cliente().rpc("cotizacion_pdf_panel", {
    p_id: id,
  });
  if (error) throw errorDeLaBase(error, "No se pudo preparar el PDF.");
  const datos = interpretarPdf(data);
  if (!datos) throw new ErrorPanel("Esta cotización no tiene un PDF.");
  return datos;
}

export async function guardarMedidas(
  id: string,
  cambios: Cambios,
  version: string,
): Promise<void> {
  const { error } = await cliente().rpc("guardar_medidas", {
    p_id: id,
    p_cambios: cambios,
    p_version: version,
  });
  if (error) throw errorDeLaBase(error, "No se pudieron guardar los cambios.");
}

export const esAgregado = (g: GrupoMedida) => g.grupo.startsWith("agregado:");

export const estaPendiente = (valor: Valor) => valor === CONSULTAR;

export const contarExtensiones = (valor: Valor) =>
  typeof valor === "string"
    ? 0
    : Object.values(valor).reduce((suma, n) => suma + n, 0);

// Compara dos valores sin importar el orden de las extensiones
export function sonIguales(a: Valor, b: Valor): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...claves].every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}

// Lo que cuesta hoy lo elegido, vacío si falta elegir o si esa opción no tiene precio
export function importeDe(g: GrupoMedida, valor: Valor): number | null {
  if (typeof valor === "string") {
    if (estaPendiente(valor)) return null;
    if (valor === "sin") return 0;
    const precio = g.opciones.find((o) => o.clave === valor)?.precio ?? null;
    return precio === null ? null : precio * g.cantidad;
  }
  let suma = 0;
  for (const [clave, cantidad] of Object.entries(valor)) {
    if (cantidad === 0) continue;
    const precio = g.opciones.find((o) => o.clave === clave)?.precio ?? null;
    if (precio === null) return null;
    suma += precio * cantidad;
  }
  return suma;
}

export const enFrase = (texto: string) =>
  /^(por|no|sí) /i.test(texto) ? texto.toLowerCase() : texto;