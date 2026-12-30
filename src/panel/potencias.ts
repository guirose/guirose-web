import { RUBRO_PESCA } from "@/contenido/fotosLancha.mjs";
import { ErrorPanel } from "./acceso";
import type { EstadoModelo } from "./modelos";
import { clientePanel } from "./supabase";

// ---------- Tipos ----------

export type TipoPotencia = "2-tiempos" | "4-tiempos";
export type LineaPotencia = "SeaPro" | "FourStroke" | "TwoStroke";

export type Mando = "popero" | "remoto";
export const MANDOS: readonly Mando[] = ["popero", "remoto"];

type Rubro = { id: number; slug: string; nombre: string; activo: boolean };

// La foto en la embarcación de un rubro
export type FotoDeRubro = Rubro & {
  foto: string | null;
  modelos: string[]; // los que la usan
};

export type FotosDeMando = {
  foto: string | null; // foto 1: el motor con fondo transparente
  lanchas: FotoDeRubro[]; // foto 2: en la embarcación, una por rubro
};

export type FilaPotencia = {
  id: number;
  tipo: TipoPotencia;
  hp: number;
  linea: LineaPotencia;
  descripcion: string;
  datosTipo: string;
  cilindros: string;
  valvulas: string | null;
  cilindrada: string;
  rango: string;
  relacion: string;
  aceite: string | null;
  orden: number;
  activo: boolean;
  fotos: Record<Mando, FotosDeMando>;
  actualizadoEn: string;
  modelos: ModeloDePotencia[];
};

export type ModeloDePotencia = {
  id: number;
  codigo: string;
  mando: Mando;
  estado: EstadoModelo;
};

// ---------- Lectura de la base de datos ----------

type FilaCruda = {
  id: number;
  tipo: TipoPotencia;
  hp: number;
  linea: LineaPotencia;
  descripcion: string;
  datos_tipo: string;
  cilindros: string;
  valvulas: string | null;
  cilindrada: string;
  rango_rpm: string;
  relacion: string;
  aceite: string | null;
  orden: number;
  activo: boolean;
  foto_popero: string | null;
  lancha_popero: string | null;
  foto_remoto: string | null;
  lancha_remoto: string | null;
  actualizado_en: string;
  modelos: {
    id: number;
    codigo: string;
    mando: Mando;
    activo: boolean;
    ofrecido: boolean;
    orden: number;
    modelo_usos: { uso_id: number; nivel: string }[];
  }[];
  motor_fotos_rubro: { uso_id: number; mando: Mando; foto: string }[];
};

const COLUMNAS =
  "id, tipo, hp, linea, descripcion, datos_tipo, cilindros, valvulas, cilindrada, rango_rpm, relacion, aceite, orden, activo, foto_popero, lancha_popero, foto_remoto, lancha_remoto, actualizado_en, modelos(id, codigo, mando, activo, ofrecido, orden, modelo_usos(uso_id, nivel)), motor_fotos_rubro(uso_id, mando, foto)";

export function clientePotencias() {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  return supabase;
}

// Los rubros en los que se ofrece este mando, cada uno con su foto
function lanchasDe(c: FilaCruda, mando: Mando, rubros: Rubro[]): FotoDeRubro[] {
  const lista = rubros.map((r) => ({
    ...r,
    foto:
      (r.slug === RUBRO_PESCA
        ? c[`lancha_${mando}`]
        : c.motor_fotos_rubro.find(
            (f) => f.uso_id === r.id && f.mando === mando,
          )?.foto) ?? null,
    modelos: c.modelos
      .filter(
        (m) =>
          m.activo &&
          m.mando === mando &&
          m.modelo_usos.some(
            (u) => u.uso_id === r.id && u.nivel === "recomendado",
          ),
      )
      .sort((a, b) => a.orden - b.orden)
      .map((m) => m.codigo),
  }));
  const usadas = lista.filter((l) => l.foto !== null || l.modelos.length > 0);
  // sin modelos todavía, se empieza por la de pesca
  return usadas.length > 0
    ? usadas
    : lista.filter((l) => l.slug === RUBRO_PESCA);
}

function filaDe(c: FilaCruda, rubros: Rubro[]): FilaPotencia {
  return {
    id: c.id,
    tipo: c.tipo,
    hp: c.hp,
    linea: c.linea,
    descripcion: c.descripcion,
    datosTipo: c.datos_tipo,
    cilindros: c.cilindros,
    valvulas: c.valvulas,
    cilindrada: c.cilindrada,
    rango: c.rango_rpm,
    relacion: c.relacion,
    aceite: c.aceite,
    orden: c.orden,
    activo: c.activo,
    fotos: {
      popero: { foto: c.foto_popero, lanchas: lanchasDe(c, "popero", rubros) },
      remoto: { foto: c.foto_remoto, lanchas: lanchasDe(c, "remoto", rubros) },
    },
    actualizadoEn: c.actualizado_en,
    modelos: [...c.modelos]
      .sort((a, b) => a.orden - b.orden || a.codigo.localeCompare(b.codigo))
      .map((m) => ({
        id: m.id,
        codigo: m.codigo,
        mando: m.mando,
        estado: !m.activo ? "archivado" : m.ofrecido ? "web" : "borrador",
      })),
  };
}

const pedirRubros = () =>
  clientePotencias()
    .from("usos")
    .select("id, slug, nombre, activo")
    .order("orden");

export async function cargarPotencias(): Promise<FilaPotencia[]> {
  const [{ data, error }, rubros] = await Promise.all([
    clientePotencias()
      .from("motores")
      .select(COLUMNAS)
      .order("tipo")
      .order("hp"),
    pedirRubros(),
  ]);
  if (error || rubros.error)
    throw new ErrorPanel(
      "No se pudo cargar las potencias. Revisa tu conexión e inténtalo de nuevo.",
    );
  return (data as unknown as FilaCruda[]).map((c) => filaDe(c, rubros.data));
}

export async function cargarPotencia(
  id: number | null,
): Promise<FilaPotencia | null> {
  if (id === null) return null;
  const [{ data, error }, rubros] = await Promise.all([
    clientePotencias()
      .from("motores")
      .select(COLUMNAS)
      .eq("id", id)
      .maybeSingle(),
    pedirRubros(),
  ]);
  if (error || rubros.error)
    throw new ErrorPanel(
      "No se pudo cargar la potencia. Revisa tu conexión e inténtalo de nuevo.",
    );
  if (!data) throw new ErrorPanel("No se encontró esa potencia.");
  return filaDe(data as unknown as FilaCruda, rubros.data);
}

export function enLaWeb(p: FilaPotencia): number {
  return p.modelos.filter((m) => m.estado === "web").length;
}

// Los mandos que se muestran en el panel: los de sus modelos sin archivar y los que ya tienen foto
// Una potencia sin modelos muestra los dos, porque todavía no se sabe cuál tendrá
export function mandosDe(p: FilaPotencia): Mando[] {
  const usados = MANDOS.filter(
    (mando) =>
      p.modelos.some((m) => m.mando === mando && m.estado !== "archivado") ||
      p.fotos[mando].foto !== null ||
      p.fotos[mando].lanchas.some((l) => l.foto !== null),
  );
  return usados.length > 0 ? usados : [...MANDOS];
}

export function cuantasFotos(p: FilaPotencia): {
  cargadas: number;
  total: number;
} {
  const rutas = mandosDe(p).flatMap((mando) => [
    p.fotos[mando].foto,
    ...p.fotos[mando].lanchas.filter((l) => l.activo).map((l) => l.foto),
  ]);
  return { cargadas: rutas.filter(Boolean).length, total: rutas.length };
}

// ---------- Formulario ----------

export type DatosPotencia = {
  tipo: TipoPotencia;
  hp: string;
  linea: LineaPotencia;
  descripcion: string;
  datosTipo: string;
  cilindros: string;
  valvulas: string;
  cilindrada: string;
  rango: string;
  relacion: string;
  aceite: string;
};

export type ErroresPotencia = Partial<Record<keyof DatosPotencia, string>>;

export const POTENCIA_VACIA: DatosPotencia = {
  tipo: "4-tiempos",
  hp: "",
  linea: "SeaPro",
  descripcion: "",
  datosTipo: "",
  cilindros: "",
  valvulas: "",
  cilindrada: "",
  rango: "",
  relacion: "",
  aceite: "",
};

export function datosDe(p: FilaPotencia): DatosPotencia {
  return {
    tipo: p.tipo,
    hp: String(p.hp),
    linea: p.linea,
    descripcion: p.descripcion,
    datosTipo: p.datosTipo,
    cilindros: p.cilindros,
    valvulas: p.valvulas ?? "",
    cilindrada: p.cilindrada,
    rango: p.rango,
    relacion: p.relacion,
    aceite: p.aceite ?? "",
  };
}

export function mismosDatos(a: DatosPotencia, b: DatosPotencia): boolean {
  return (Object.keys(a) as (keyof DatosPotencia)[]).every(
    (k) => a[k].trim() === b[k].trim(),
  );
}

export const CAMPOS_FICHA: {
  clave: keyof DatosPotencia;
  etiqueta: string;
  ejemplo: string;
  maximo: number;
  opcional?: boolean;
}[] = [
  {
    clave: "datosTipo",
    etiqueta: "Tipo de motor",
    ejemplo: "4T / inyección / SOHC",
    maximo: 60,
  },
  {
    clave: "cilindros",
    etiqueta: "Cilindros",
    ejemplo: "4 en línea",
    maximo: 40,
  },
  {
    clave: "cilindrada",
    etiqueta: "Cilindrada",
    ejemplo: "2,100 cc",
    maximo: 20,
  },
  {
    clave: "valvulas",
    etiqueta: "Válvulas",
    ejemplo: "8",
    maximo: 20,
    opcional: true,
  },
  {
    clave: "rango",
    etiqueta: "Rango de operación",
    ejemplo: "5,000 - 5,500 rpm",
    maximo: 40,
  },
  {
    clave: "relacion",
    etiqueta: "Relación de transmisión",
    ejemplo: "2.38:1",
    maximo: 20,
  },
  {
    clave: "aceite",
    etiqueta: "Aceite de motor",
    ejemplo: "5,2 L",
    maximo: 20,
    opcional: true,
  },
];

export function validar(d: DatosPotencia): ErroresPotencia {
  const e: ErroresPotencia = {};
  const hp = d.hp.trim();
  if (!/^\d{1,3}$/.test(hp) || Number(hp) < 2 || Number(hp) > 450)
    e.hp = "Escribe un número entero de 2 a 450.";
  const largo = d.descripcion.trim().length;
  if (largo < 20 || largo > 1000)
    e.descripcion = `La descripción debe tener de 20 a 1000 letras (ahora tiene ${largo}).`;
  for (const c of CAMPOS_FICHA) {
    const n = d[c.clave].trim().length;
    if (n === 0 && !c.opcional)
      e[c.clave] = "Completa este dato. Si no lo sabes, escribe Por confirmar.";
    else if (n > c.maximo) e[c.clave] = `Admite hasta ${c.maximo} letras.`;
  }
  return e;
}

// ---------- Guardar ----------

export function mensajeDeBase(error: {
  code?: string;
  message: string;
}): string {
  if (error.code === "P0001") return error.message;
  if (error.code === "23505")
    return "Ya hay una potencia activa con ese tipo y esos HP. Edita esa o archívala primero.";
  if (error.code === "23514")
    return "La base no aceptó alguno de los datos. Revisa los campos y vuelve a intentar.";
  if (error.code === "42501")
    return "Tu sesión no tiene permiso para guardar. Cierra sesión y vuelve a entrar.";
  return "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";
}

const nulo = (t: string) => (t.trim() === "" ? null : t.trim());

function columnas(d: DatosPotencia) {
  return {
    tipo: d.tipo,
    hp: Number(d.hp.trim()),
    linea: d.linea,
    descripcion: d.descripcion.trim(),
    datos_tipo: d.datosTipo.trim(),
    cilindros: d.cilindros.trim(),
    valvulas: nulo(d.valvulas),
    cilindrada: d.cilindrada.trim(),
    rango_rpm: d.rango.trim(),
    relacion: d.relacion.trim(),
    aceite: nulo(d.aceite),
  };
}

export type ResultadoGuardado = "guardado" | "conflicto";

// Todo cambio pasa por aquí: solo guarda si nadie cambió la potencia antes
export async function actualizarPotencia(
  original: FilaPotencia,
  cambios: Record<string, unknown>,
): Promise<ResultadoGuardado> {
  const { data, error } = await clientePotencias()
    .from("motores")
    .update(cambios)
    .eq("id", original.id)
    .eq("actualizado_en", original.actualizadoEn)
    .select("id");
  if (error) throw new ErrorPanel(mensajeDeBase(error));
  return !data || data.length === 0 ? "conflicto" : "guardado";
}

export function guardarPotencia(original: FilaPotencia, d: DatosPotencia) {
  return actualizarPotencia(original, columnas(d));
}

export function cambiarActivo(original: FilaPotencia, activo: boolean) {
  return actualizarPotencia(original, { activo });
}

// El lugar en el catálogo: entre la potencia menor y la mayor más cercanas
export function ordenPara(
  hp: number,
  otras: { hp: number; orden: number }[],
): number {
  const menores = otras.filter((o) => o.hp <= hp).map((o) => o.orden);
  const mayores = otras.filter((o) => o.hp > hp).map((o) => o.orden);
  const antes = menores.length > 0 ? Math.max(...menores) : 0;
  if (mayores.length === 0) return antes + 10;
  return Math.floor((antes + Math.min(...mayores)) / 2);
}

export async function crearPotencia(d: DatosPotencia): Promise<number> {
  const supabase = clientePotencias();
  const otras = await supabase
    .from("motores")
    .select("hp, orden")
    .eq("tipo", d.tipo);
  if (otras.error) throw new ErrorPanel(mensajeDeBase(otras.error));

  const { data, error } = await supabase
    .from("motores")
    .insert({
      ...columnas(d),
      orden: ordenPara(Number(d.hp.trim()), otras.data),
      activo: true,
    })
    .select("id")
    .single();
  if (error) throw new ErrorPanel(mensajeDeBase(error));
  return (data as { id: number }).id;
}