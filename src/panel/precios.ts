import { ErrorPanel } from "./acceso";
import { clientePanel } from "./supabase";

// De dónde vino un precio
export type Origen = "prueba" | "manual" | "excel" | "erp";

// Una fila de la pantalla: un motor o un accesorio con su precio
export type FilaPrecio = {
  tipo: "modelo" | "accesorio";
  id: number;
  nombre: string; // código del modelo o nombre del accesorio
  detalle: string; // potencia o el sistema del accesorio
  pies: number | null; // largo del accesorio, para lo que se vende por pie
  porPie: boolean;
  erpId: string | null;
  precio: number | null; // soles con IGV
  stock: number | null;
  origen: Origen | null;
  actualizadoEn: string | null;
};

// Una carga de precios (a mano, Excel o prueba)
export type Carga = {
  id: number;
  origen: Origen;
  archivo: string | null;
  creadoEn: string;
  guardados: number;
  deshechoEn: string | null;
  creadoPor: string | null;
};

export type Pestana =
  | "todos"
  | "motores"
  | "accesorios"
  | "sin-precio"
  | "sin-erp"
  | "a-mano";

const SISTEMAS: Record<string, string> = {
  propulsion: "Sistema de propulsión",
  control: "Sistema de control",
  electrico: "Sistema eléctrico",
  alimentacion: "Sistema de alimentación",
  otros: "Otros accesorios",
};
const ORDEN_SISTEMA = ["propulsion", "control", "electrico", "alimentacion", "otros"];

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
  tipo: "modelo" | "accesorio";
  producto_id: number;
  nombre: string;
  detalle: string | null;
  erp_id: string | null;
  activo: boolean;
  precio: number | null;
  stock: number | null;
  origen: Origen | null;
  actualizado_en: string | null;
};

type CargaBase = {
  id: number;
  origen: Origen;
  archivo: string | null;
  creado_en: string;
  guardados: number;
  deshecho_en: string | null;
  creado_por: string | null;
};

// Pide la lista de precios y las últimas cargas, las dos a la vez
export async function cargarPrecios(): Promise<{
  filas: FilaPrecio[];
  cargas: Carga[];
}> {
  const supabase = cliente();
  const [lista, cargas, largos] = await Promise.all([
    supabase.rpc("precios_panel"),
    supabase.rpc("precios_cargas", { p_limite: 10 }),
    supabase.from("accesorios").select("id, pies, por_pie").not("pies", "is", null),
  ]);
  if (lista.error)
    throw errorDeLaBase(lista.error, "No se pudieron cargar los precios.");
  if (cargas.error)
    throw errorDeLaBase(cargas.error, "No se pudieron cargar los precios.");

  if (largos.error)
    throw errorDeLaBase(largos.error, "No se pudieron cargar los precios.");

  const largoDe = new Map(
    (
      largos.data as { id: number; pies: number | string; por_pie: boolean }[]
    ).map((a) => [a.id, { pies: Number(a.pies), porPie: a.por_pie }]),
  );

  const filas = (lista.data as FilaBase[])
    // Los modelos y accesorios archivados no se cotizan: no se muestran aquí
    .filter((f) => f.activo)
    .map(
      (f): FilaPrecio => ({
        tipo: f.tipo,
        id: f.producto_id,
        nombre: f.nombre,
        detalle:
          f.tipo === "accesorio"
            ? (SISTEMAS[f.detalle ?? "otros"] ?? SISTEMAS.otros)
            : (f.detalle ?? ""),
        pies:
          f.tipo === "accesorio"
            ? (largoDe.get(f.producto_id)?.pies ?? null)
            : null,
        porPie:
          f.tipo === "accesorio" &&
          (largoDe.get(f.producto_id)?.porPie ?? false),
        erpId: f.erp_id,
        precio: f.precio === null ? null : Number(f.precio),
        stock: f.stock,
        origen: f.origen,
        actualizadoEn: f.actualizado_en,
      }),
    )
    .sort(compararFilas);

  return {
    filas,
    cargas: (cargas.data as CargaBase[]).map((c) => ({
      id: c.id,
      origen: c.origen,
      archivo: c.archivo,
      creadoEn: c.creado_en,
      guardados: c.guardados,
      deshechoEn: c.deshecho_en,
      creadoPor: c.creado_por,
    })),
  };
}

// Motores primero (por tipo y potencia) luego accesorios por sistema y nombre
function compararFilas(a: FilaPrecio, b: FilaPrecio): number {
  if (a.tipo !== b.tipo) return a.tipo === "modelo" ? -1 : 1;
  if (a.tipo === "modelo")
    return (
      a.detalle.localeCompare(b.detalle, "es", { numeric: true }) ||
      a.nombre.localeCompare(b.nombre, "es", { numeric: true })
    );
  const sa = ORDEN_SISTEMA.indexOf(claveSistema(a.detalle));
  const sb = ORDEN_SISTEMA.indexOf(claveSistema(b.detalle));
  return sa - sb || a.nombre.localeCompare(b.nombre, "es", { numeric: true });
}

function claveSistema(titulo: string): string {
  return Object.keys(SISTEMAS).find((k) => SISTEMAS[k] === titulo) ?? "otros";
}

// Guarda el precio (y si se escribió, el stock) de un producto. Devuelve la carga creada
export async function guardarPrecio(
  fila: FilaPrecio,
  precio: number,
  stock: number | null,
): Promise<{ lote: number | null; cambio: boolean }> {
  const supabase = cliente();
  const datos: Record<string, number> = { precio };
  datos[fila.tipo === "modelo" ? "modelo_id" : "accesorio_id"] = fila.id;
  if (stock !== null) datos.stock = stock;

  const { data, error } = await supabase.rpc("guardar_precios", {
    p_filas: [datos],
    p_origen: "manual",
    p_archivo: `A mano: ${fila.nombre}`,
  });
  if (error)
    throw errorDeLaBase(
      error,
      "No se pudo guardar el precio. Inténtalo de nuevo.",
    );
  const r = data as { lote: number | null; guardados: number };
  return { lote: r.lote, cambio: r.guardados > 0 };
}

// Guarda de una vez los precios y el stock que salieron de un Excel
// Es una sola carga y se puede deshacer completa
export async function guardarCargaExcel(
  filas: Record<string, number>[],
  nombreArchivo: string,
): Promise<{ lote: number | null; guardados: number }> {
  const supabase = cliente();
  const { data, error } = await supabase.rpc("guardar_precios", {
    p_filas: filas,
    p_origen: "excel",
    p_archivo: nombreArchivo,
  });
  if (error)
    throw errorDeLaBase(
      error,
      "No se pudo guardar la carga. Inténtalo de nuevo.",
    );
  const r = data as { lote: number | null; guardados: number };
  return { lote: r.lote, guardados: r.guardados };
}

// Deshace una carga: sus precios vuelven a como estaban
export async function deshacerCarga(
  id: number,
): Promise<{ vueltos: number; omitidos: number }> {
  const supabase = cliente();
  const { data, error } = await supabase.rpc("deshacer_precios", {
    p_lote: id,
  });
  if (error)
    throw errorDeLaBase(
      error,
      "No se pudo deshacer la carga. Inténtalo de nuevo.",
    );
  return data as { vueltos: number; omitidos: number };
}

// ---------- Filtros ----------

function sinTildes(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cumple(f: FilaPrecio, pestana: Pestana): boolean {
  switch (pestana) {
    case "todos":
      return true;
    case "motores":
      return f.tipo === "modelo";
    case "accesorios":
      return f.tipo === "accesorio";
    case "sin-precio":
      return f.precio === null;
    case "sin-erp":
      return f.erpId === null;
    case "a-mano":
      return f.origen === "manual";
  }
}

export function filtrarPrecios(
  filas: FilaPrecio[],
  pestana: Pestana,
  busqueda: string,
): FilaPrecio[] {
  const texto = sinTildes(busqueda.trim());
  return filas.filter(
    (f) =>
      cumple(f, pestana) &&
      (texto === "" ||
        sinTildes(f.nombre).includes(texto) ||
        sinTildes(f.erpId ?? "").includes(texto)),
  );
}

export function contarPestanas(filas: FilaPrecio[]): Record<Pestana, number> {
  const cuenta = (p: Pestana) => filas.filter((f) => cumple(f, p)).length;
  return {
    todos: filas.length,
    motores: cuenta("motores"),
    accesorios: cuenta("accesorios"),
    "sin-precio": cuenta("sin-precio"),
    "sin-erp": cuenta("sin-erp"),
    "a-mano": cuenta("a-mano"),
  };
}

// ---------- Textos y números ----------

const SOLES = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
});

export function soles(monto: number): string {
  return SOLES.format(monto);
}

export const TEXTO_ORIGEN: Record<Origen, string> = {
  prueba: "Prueba",
  manual: "A mano",
  excel: "Excel",
  erp: "ERP",
};

// Lee lo que la persona escribió como precio
export function leerPrecio(texto: string): number | null {
  let t = texto.replace(/s\/|\s/gi, "");
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t))
    t = t.replace(/,/g, ""); // 2,350.50
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(",", "."); // 2350,50
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

// Lee el stock: vacío (no se cambia) o un número entero desde 0
export function leerStock(texto: string): number | null | "mal" {
  const t = texto.trim();
  if (t === "") return null;
  return /^\d{1,7}$/.test(t) ? Number(t) : "mal";
}