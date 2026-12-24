import { claveDe } from "@/contenido/armarItems.mjs";
import { ErrorPanel } from "./acceso";
import { clientePanel } from "./supabase";

// ---------- Tipos y textos ----------

// Cómo va un accesorio en un modelo (la columna "categoria" de modelo_accesorios)
export type Categoria = "incluido" | "obligatorio" | "medida" | "opcional";

// Los 5 grupos de opciones que existen en la base
export type Grupo = "helice" | "cable" | "llave" | "extension" | "bateria";

export const TIPOS: { clave: Categoria; texto: string; ayuda: string }[] = [
  {
    clave: "incluido",
    texto: "Incluido",
    ayuda: "Viene con el motor; el cliente no elige.",
  },
  {
    clave: "obligatorio",
    texto: "Obligatorio",
    ayuda: "Se suma siempre a la cotización.",
  },
  {
    clave: "medida",
    texto: "Medida a elegir",
    ayuda: "El cliente elige una de varias medidas.",
  },
  {
    clave: "opcional",
    texto: "Opcional",
    ayuda: "El cliente puede agregarlo o no.",
  },
];

// Cada grupo corresponde a una sola familia del catálogo
export const GRUPOS: { clave: Grupo; texto: string; familia: string }[] = [
  { clave: "bateria", texto: "Batería", familia: "bateria" },
  { clave: "helice", texto: "Hélice", familia: "helice" },
  {
    clave: "cable",
    texto: "Cable de aceleración y cambios",
    familia: "cable-aceleracion",
  },
  { clave: "llave", texto: "Llave (arnés)", familia: "chapa" },
  { clave: "extension", texto: "Extensión de arnés", familia: "extension" },
];

export function textoTipo(categoria: Categoria): string {
  return TIPOS.find((t) => t.clave === categoria)?.texto ?? categoria;
}

export function textoGrupo(grupo: Grupo): string {
  return GRUPOS.find((g) => g.clave === grupo)?.texto ?? grupo;
}

// "bateria" (familia) -> "bateria" (grupo). Las familias sin grupo devuelven null
export function grupoDeFamilia(familia: string): Grupo | null {
  return GRUPOS.find((g) => g.familia === familia)?.clave ?? null;
}

const SISTEMAS: Record<string, string> = {
  propulsion: "Sistema de propulsión",
  control: "Sistema de control",
  electrico: "Sistema eléctrico",
  alimentacion: "Sistema de alimentación",
  otros: "Otros accesorios",
};
const ORDEN_SISTEMA = ["propulsion", "control", "electrico", "alimentacion", "otros"];

export function textoSistema(sistema: string): string {
  return SISTEMAS[sistema] ?? SISTEMAS.otros;
}

// ---------- Lo que lleva un modelo ----------

export type Pieza = {
  accesorioId: number;
  erpId: string | null;
  nombre: string;
  descripcion: string;
  detalle: string | null; // marca, medida o variante
  familia: string;
  sistema: string; // control | electrico | alimentacion | otros
  ordenFamilia: number;
  categoria: Categoria;
  grupo: Grupo | null;
  cantidad: number | null; // vacía = la elige el cliente
  orden: number;
  activo: boolean;
};

type AccesorioCrudo = {
  erp_id: string | null;
  nombre: string | null;
  descripcion: string;
  familia: string;
  marca: string | null;
  variante: string | null;
  pies: number | string | null;
  activo: boolean;
};

type FilaCruda = {
  accesorio_id: number;
  categoria: Categoria;
  grupo: Grupo | null;
  cantidad: number | null;
  orden: number;
  accesorios: AccesorioCrudo | null;
};

type FamiliaCruda = { familia: string; sistema: string | null; orden: number };

function cliente() {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  return supabase;
}

function detalleDe(a: AccesorioCrudo): string | null {
  const partes = [
    a.marca,
    a.variante,
    a.pies !== null && a.pies !== undefined ? `${a.pies} pies` : null,
  ].filter((p): p is string => !!p);
  return partes.length > 0 ? partes.join(" - ") : null;
}

function mapaDeFamilias(familias: FamiliaCruda[]) {
  return new Map(familias.map((f) => [f.familia, f]));
}

// Lee el equipamiento de un modelo, ordenado como lo ve el cliente
export async function cargarPiezas(modeloId: number): Promise<Pieza[]> {
  const supabase = cliente();
  const [filas, familias] = await Promise.all([
    supabase
      .from("modelo_accesorios")
      .select(
        "accesorio_id, categoria, grupo, cantidad, orden, accesorios(erp_id, nombre, descripcion, familia, marca, variante, pies, activo)",
      )
      .eq("modelo_id", modeloId),
    supabase.from("familias").select("familia, sistema, orden"),
  ]);
  if (filas.error || familias.error)
    throw new ErrorPanel(
      "No se pudo cargar el equipamiento. Revisa tu conexión e inténtalo de nuevo.",
    );

  const porFamilia = mapaDeFamilias(familias.data as FamiliaCruda[]);
  const piezas: Pieza[] = [];
  for (const f of filas.data as unknown as FilaCruda[]) {
    if (!f.accesorios) continue;
    const familia = porFamilia.get(f.accesorios.familia);
    piezas.push({
      accesorioId: f.accesorio_id,
      erpId: f.accesorios.erp_id,
      nombre: f.accesorios.nombre ?? f.accesorios.descripcion,
      descripcion: f.accesorios.descripcion,
      detalle: detalleDe(f.accesorios),
      familia: f.accesorios.familia,
      sistema: familia?.sistema ?? "otros",
      ordenFamilia: familia?.orden ?? 100,
      categoria: f.categoria,
      grupo: f.grupo,
      cantidad: f.cantidad,
      orden: f.orden,
      activo: f.accesorios.activo,
    });
  }

  const lugar = (s: string) => {
    const i = ORDEN_SISTEMA.indexOf(s);
    return i === -1 ? ORDEN_SISTEMA.length : i;
  };
  return piezas.sort(
    (a, b) =>
      lugar(a.sistema) - lugar(b.sistema) ||
      a.ordenFamilia - b.ordenFamilia ||
      a.orden - b.orden ||
      a.nombre.localeCompare(b.nombre, "es"),
  );
}

export type GrupoDeSistema = { clave: string; titulo: string; piezas: Pieza[] };

// Junta las piezas por sistema, en el orden de la web
export function agruparPorSistema(piezas: Pieza[]): GrupoDeSistema[] {
  const grupos: GrupoDeSistema[] = [];
  for (const p of piezas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.clave === p.sistema) ultimo.piezas.push(p);
    else
      grupos.push({
        clave: p.sistema,
        titulo: textoSistema(p.sistema),
        piezas: [p],
      });
  }
  return grupos;
}

// Las otras piezas del modelo de la misma familia, vayan como vayan
export function opcionesDelGrupo(
  piezas: Pieza[],
  grupo: Grupo,
  exceptoAccesorioId: number,
): Pieza[] {
  return piezas.filter(
    (p) =>
      grupoDeFamilia(p.familia) === grupo &&
      p.accesorioId !== exceptoAccesorioId,
  );
}

// ---------- Lo que se escribe en la ventana ----------

export type BorradorPieza = {
  categoria: Categoria | "";
  cantidad: string;
};

export type ErroresPieza = Partial<Record<"categoria" | "cantidad", string>>;

// Devuelve el número, null si está vacío o undefined si no se entiende
export function leerCantidad(texto: string): number | null | undefined {
  const t = texto.trim();
  if (t === "") return null;
  if (!/^\d{1,2}$/.test(t)) return undefined;
  const n = Number(t);
  return n >= 1 && n <= 99 ? n : undefined;
}

// Cómo puede ir cada grupo y qué decir cuando no se puede
const PERMITIDO: Record<Grupo, { como: Categoria[]; motivo: string }> = {
  helice: {
    como: ["medida", "incluido"],
    motivo: "El paso depende de la embarcación: el cliente lo elige.",
  },
  cable: {
    como: ["medida"],
    motivo: "El largo depende de la embarcación: el cliente lo elige.",
  },
  llave: {
    como: ["medida"],
    motivo: "El largo depende de la embarcación: el cliente lo elige.",
  },
  extension: {
    como: ["medida"],
    motivo: "El cliente elige cuáles y cuántas necesita.",
  },
  bateria: {
    como: ["obligatorio", "medida", "opcional"],
    motivo: "La batería no va incluida con el motor.",
  },
};

const ELIGE = (c: Categoria) => c === "medida" || c === "opcional";

// Por qué este accesorio no puede ir así en este modelo. null = sí puede
export function motivoNoPuede(
  categoria: Categoria,
  accesorio: { id: number; familia: string; descripcion: string },
  piezas: Pieza[],
): string | null {
  const grupo = grupoDeFamilia(accesorio.familia);

  const igual = piezas.find(
    (p) =>
      p.accesorioId !== accesorio.id &&
      claveDe(p.descripcion) === claveDe(accesorio.descripcion),
  );
  if (igual && (ELIGE(categoria) || ELIGE(igual.categoria)))
    return "Ya hay otro con la misma descripción y el cliente no podría distinguirlos.";

  if (grupo === null)
    return categoria === "medida"
      ? "Este accesorio no tiene medidas para elegir."
      : null;

  if (!PERMITIDO[grupo].como.includes(categoria))
    return PERMITIDO[grupo].motivo;

  const otras = opcionesDelGrupo(piezas, grupo, accesorio.id);
  if (otras.length > 0 && !ELIGE(categoria))
    return "Este modelo ya tiene otra opción: con dos o más, el cliente elige.";
  return null;
}

// Solo "medida" y "opcional con otras opciones" llevan grupo, y el grupo lo dice la familia
export function grupoDe(
  categoria: Categoria | "",
  grupoPosible: Grupo | null,
  hayOtras: boolean,
): Grupo | null {
  return categoria === "medida" || (categoria === "opcional" && hayOtras)
    ? grupoPosible
    : null;
}

// La cantidad con la que empieza un accesorio nuevo
export function cantidadInicial(
  grupo: Grupo | null,
  otras: Pieza[],
): string {
  if (grupo === "extension") return "";
  const deOtra = otras.find((o) => o.cantidad !== null)?.cantidad;
  // el cable va de a dos: uno para la aceleración y otro para los cambios
  return String(deOtra ?? (grupo === "cable" ? 2 : 1));
}

export function validarPieza(
  b: BorradorPieza,
  grupo: Grupo | null,
  motivo: string | null,
): ErroresPieza {
  const errores: ErroresPieza = {};
  if (b.categoria === "") errores.categoria = "Elige cómo va en este modelo.";
  else if (motivo) errores.categoria = motivo;
  // en las extensiones la cantidad la elige el cliente
  if (grupo !== "extension" && !leerCantidad(b.cantidad))
    errores.cantidad = "Escribe la cantidad, un número de 1 a 99.";
  return errores;
}

export type FilaNueva = {
  categoria: Categoria;
  grupo: Grupo | null;
  cantidad: number | null;
};

// Solo se usa después de validar
export function filaDeBorrador(
  b: BorradorPieza,
  grupo: Grupo | null,
): FilaNueva {
  return {
    categoria: b.categoria as Categoria,
    grupo,
    cantidad:
      grupo === "extension" ? null : (leerCantidad(b.cantidad) ?? null),
  };
}

// Las otras opciones que hay que cambiar para que todas vayan igual
export function porIgualar(otras: Pieza[], fila: FilaNueva): Pieza[] {
  return otras.filter(
    (o) => o.categoria !== fila.categoria || o.grupo !== fila.grupo,
  );
}

// ---------- Buscar accesorios para agregar ----------

export type Candidato = {
  id: number;
  erpId: string | null;
  nombre: string;
  descripcion: string;
  detalle: string | null;
  familia: string;
  sistema: string;
  enModelos: number;
  yaEsta: boolean; // ya lo lleva este modelo
};

export async function buscarAccesorios(
  texto: string,
  enElModelo: ReadonlySet<number>,
): Promise<Candidato[]> {
  // Se quitan los signos que el filtro de la base usa para separar condiciones
  const q = texto
    .replace(/[%,()*\\"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (q.length < 2) return [];

  const supabase = cliente();
  const patron = `%${q}%`;
  const [hallados, familias] = await Promise.all([
    supabase
      .from("accesorios")
      .select("id, erp_id, nombre, descripcion, familia, marca, variante, pies")
      .eq("activo", true)
      .or(
        `nombre.ilike.${patron},descripcion.ilike.${patron},erp_id.ilike.${patron}`,
      )
      .order("nombre")
      .limit(12),
    supabase.from("familias").select("familia, sistema, orden"),
  ]);
  if (hallados.error || familias.error)
    throw new ErrorPanel(
      "No se pudo buscar. Revisa tu conexión e inténtalo de nuevo.",
    );

  const lista = hallados.data as unknown as (Omit<AccesorioCrudo, "activo"> & {
    id: number;
  })[];
  if (lista.length === 0) return [];

  const usos = await supabase
    .from("modelo_accesorios")
    .select("accesorio_id")
    .in(
      "accesorio_id",
      lista.map((a) => a.id),
    );
  if (usos.error)
    throw new ErrorPanel(
      "No se pudo buscar. Revisa tu conexión e inténtalo de nuevo.",
    );
  const cuantos = new Map<number, number>();
  for (const u of usos.data as { accesorio_id: number }[])
    cuantos.set(u.accesorio_id, (cuantos.get(u.accesorio_id) ?? 0) + 1);

  const porFamilia = mapaDeFamilias(familias.data as FamiliaCruda[]);
  return lista.map((a) => ({
    id: a.id,
    erpId: a.erp_id,
    nombre: a.nombre ?? a.descripcion,
    descripcion: a.descripcion,
    detalle: detalleDe({ ...a, activo: true }),
    familia: a.familia,
    sistema: porFamilia.get(a.familia)?.sistema ?? "otros",
    enModelos: cuantos.get(a.id) ?? 0,
    yaEsta: enElModelo.has(a.id),
  }));
}

// ---------- Guardar (cada acción se guarda al instante) ----------

export class PiezaAusente extends ErrorPanel {}

const YA_NO_ESTA =
  "Ese accesorio ya no está en este modelo: otra persona lo quitó. Ya se actualizó la lista.";

function mensajeDeError(error: { code?: string; message: string }): string {
  if (error.code === "P0001" || error.code === "42501") return error.message;
  if (error.code === "23505") return "Ese accesorio ya está en este modelo.";
  if (error.code === "23503")
    return "Ese accesorio o ese modelo ya no existe. Recarga la página.";
  if (error.code === "23514")
    return "La base no aceptó esa combinación de tipo, cantidad y grupo. Revísala.";
  return "No se pudo guardar.";
}

export async function igualarOpciones(
  modeloId: number,
  accesorioIds: number[],
  fila: FilaNueva,
): Promise<void> {
  const { error } = await cliente()
    .from("modelo_accesorios")
    .update({ categoria: fila.categoria, grupo: fila.grupo })
    .eq("modelo_id", modeloId)
    .in("accesorio_id", accesorioIds);
  if (error) throw new ErrorPanel(mensajeDeError(error));
}

export async function agregarPieza(
  modeloId: number,
  accesorioId: number,
  orden: number,
  fila: FilaNueva,
): Promise<void> {
  const { error } = await cliente().from("modelo_accesorios").insert({
    modelo_id: modeloId,
    accesorio_id: accesorioId,
    categoria: fila.categoria,
    grupo: fila.grupo,
    cantidad: fila.cantidad,
    orden,
  });
  if (error) throw new ErrorPanel(mensajeDeError(error));
}

export async function cambiarPieza(
  modeloId: number,
  accesorioId: number,
  fila: FilaNueva,
): Promise<void> {
  const { data, error } = await cliente()
    .from("modelo_accesorios")
    .update({
      categoria: fila.categoria,
      grupo: fila.grupo,
      cantidad: fila.cantidad,
    })
    .eq("modelo_id", modeloId)
    .eq("accesorio_id", accesorioId)
    .select("accesorio_id");
  if (error) throw new ErrorPanel(mensajeDeError(error));
  // Sin filas devueltas: otra persona lo quitó antes
  if (!data || data.length === 0) throw new PiezaAusente(YA_NO_ESTA);
}

export async function quitarPieza(
  modeloId: number,
  accesorioId: number,
): Promise<void> {
  const { data, error } = await cliente()
    .from("modelo_accesorios")
    .delete()
    .eq("modelo_id", modeloId)
    .eq("accesorio_id", accesorioId)
    .select("accesorio_id");
  if (error) throw new ErrorPanel(mensajeDeError(error));
  if (!data || data.length === 0) throw new PiezaAusente(YA_NO_ESTA);
}

export type ResultadoMarca = "hecho" | "conflicto";

export async function marcarSinEquipamiento(
  modeloId: number,
  actualizadoEn: string,
): Promise<ResultadoMarca> {
  const { data, error } = await cliente()
    .from("modelos")
    .update({ sin_equipamiento: true })
    .eq("id", modeloId)
    .eq("actualizado_en", actualizadoEn)
    .select("id");
  if (error) throw new ErrorPanel(mensajeDeError(error));
  return !data || data.length === 0 ? "conflicto" : "hecho";
}