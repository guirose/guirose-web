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
  grupo: string;
  nombre: string;
  cantidad: number;
  opcional: boolean;
  valor: Valor;
  texto: string;
  pendiente: boolean;
  cambio: { antes: string; por: string | null; en: string } | null;
  opciones: OpcionMedida[];
};

export type Medidas = { version: string; grupos: GrupoMedida[] };

type GrupoBase = Omit<GrupoMedida, "opciones"> & {
  opciones: { clave: string; texto: string; precio: number | string | null }[];
};

// Las medidas que el asesor puede confirmar o cambiar en esta cotización
export async function cargarMedidas(id: string): Promise<Medidas> {
  const { data, error } = await cliente().rpc("cotizacion_medidas", {
    p_id: id,
  });
  if (error) throw errorDeLaBase(error, "No se pudieron cargar las medidas.");
  const d = data as { version: string; grupos: GrupoBase[] };
  return {
    version: d.version,
    grupos: d.grupos.map((g) => ({
      ...g,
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
  if (error) throw errorDeLaBase(error, "No se pudieron guardar las medidas.");
}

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

// Lo que cuesta lo elegido, vacío si falta elegir o si esa opción no tiene precio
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