import { ErrorPanel } from "./acceso";
import { cargarPiezas, type Pieza } from "./equipamiento";
import { aplicarLote, type Accion, type Disponibilidad } from "./loteModelos";
import {
  ARRANQUE,
  DISPONIBILIDAD,
  ELEVACION,
  MANDO,
  leerFaltas,
  textoConfiguracion,
  tituloTipo,
  type EstadoModelo,
  type FilaModelo,
} from "./modelos";
import { REGLAS, subirArchivo, type CualFoto } from "./fotosPotencia";
import { mensajeDeBase, type TipoPotencia } from "./potencias";
import { clientePanel } from "./supabase";

// ---------- Tipos ----------

export type NivelUso = "recomendado" | "posible" | "ninguno";

export type UsoDelModelo = {
  id: number;
  nombre: string;
  activo: boolean; // el rubro está encendido en la web
  nivel: NivelUso;
};

// Lo que se escribe en el formulario
export type DatosModelo = {
  erp: string;
  peso: string;
  pesoPorConfirmar: boolean;
  disponibilidad: Disponibilidad;
  nota: string;
  sinEquipamiento: boolean;
};

type ParDeFotos = { foto: string | null; fotoLancha: string | null };

export type FotosDelModelo = ParDeFotos & {
  tipo: TipoPotencia;
  hp: number;
  dePotencia: ParDeFotos;
};

export type DetalleModelo = {
  fila: FilaModelo; // el mismo formato de la lista: así se reusan las acciones
  titulo: string; // "Mercury SeaPro - 115 HP - 4 tiempos"
  configuracion: { etiqueta: string; valor: string }[];
  datos: DatosModelo;
  usos: UsoDelModelo[];
  accesorios: number;
  piezas: Pieza[];
  fotos: FotosDelModelo;
};

export type Errores = Partial<Record<"erp" | "peso" | "nota", string>>;

// ---------- Lectura ----------

type Crudo = {
  id: number;
  codigo: string;
  erp_id: string | null;
  peso_kg: number | null;
  peso_por_confirmar: boolean;
  disponibilidad: string;
  nota_interna: string | null;
  sin_equipamiento: boolean;
  activo: boolean;
  ofrecido: boolean;
  arranque: string;
  cola: number;
  mando: string;
  elevacion: string;
  actualizado_en: string;
  foto: string | null;
  foto_lancha: string | null;
  motores: {
    tipo: TipoPotencia;
    hp: number;
    linea: string;
    foto: string | null;
    foto_lancha: string | null;
  } | null;
};

export async function cargarDetalle(id: number): Promise<DetalleModelo> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );

  // Cinco consultas a la vez: el modelo, todos los usos, los usos de este modelo lo que le falta y cuántos accesorios tiene
  const [modelo, usos, delModelo, estado, piezas] = await Promise.all([
    supabase
      .from("modelos")
      .select(
        "id, codigo, erp_id, peso_kg, peso_por_confirmar, disponibilidad, nota_interna, sin_equipamiento, activo, ofrecido, arranque, cola, mando, elevacion, actualizado_en, foto, foto_lancha, motores(tipo, hp, linea, foto, foto_lancha)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("usos").select("id, nombre, activo, orden").order("orden"),
    supabase.from("modelo_usos").select("uso_id, nivel").eq("modelo_id", id),
    supabase
      .from("modelos_estado")
      .select("faltan, listo")
      .eq("id", id)
      .maybeSingle(),
    cargarPiezas(id),
  ]);
  if (
    modelo.error ||
    usos.error ||
    delModelo.error ||
    estado.error
  )
    throw new ErrorPanel(
      "No se pudo cargar el modelo. Revisa tu conexión e inténtalo de nuevo.",
    );

  const m = modelo.data as unknown as Crudo | null;
  if (!m || !m.motores)
    throw new ErrorPanel("No se encontró este modelo. Puede que ya no exista.");

  const nivelPorUso = new Map<number, NivelUso>();
  for (const f of delModelo.data as { uso_id: number; nivel: string }[])
    nivelPorUso.set(
      f.uso_id,
      f.nivel === "recomendado" ? "recomendado" : "posible",
    );

  const listaUsos: UsoDelModelo[] = (
    usos.data as { id: number; nombre: string; activo: boolean }[]
  ).map((u) => ({
    id: u.id,
    nombre: u.nombre,
    activo: u.activo,
    nivel: nivelPorUso.get(u.id) ?? "ninguno",
  }));

  const faltas = leerFaltas(
    (estado.data as { faltan: string[] | null } | null)?.faltan ?? [],
  );
  const disponibilidad = (
    m.disponibilidad in DISPONIBILIDAD ? m.disponibilidad : "consultar"
  ) as Disponibilidad;

  const fila: FilaModelo = {
    id: m.id,
    codigo: m.codigo,
    erpId: m.erp_id,
    tipo: m.motores.tipo,
    hp: m.motores.hp,
    linea: m.motores.linea,
    configuracion: textoConfiguracion(m.arranque, m.cola, m.mando, m.elevacion),
    cola: m.cola,
    estado: !m.activo ? "archivado" : m.ofrecido ? "web" : "borrador",
    disponibilidad: DISPONIBILIDAD[disponibilidad],
    disponibilidadClave: disponibilidad,
    pesoPorConfirmar: m.peso_por_confirmar,
    motivos: faltas.motivos,
    otros: faltas.otros,
    listo: (estado.data as { listo: boolean } | null)?.listo ?? false,
    usosApagados: listaUsos
      .filter((u) => u.nivel === "recomendado" && !u.activo)
      .map((u) => u.nombre)
      .sort(),
    actualizadoEn: m.actualizado_en,
  };

  return {
    fila,
    titulo: `Mercury ${m.motores.linea} - ${m.motores.hp} HP - ${tituloTipo(m.motores.tipo)}`,
    configuracion: [
      { etiqueta: "Potencia", valor: `${m.motores.hp} HP` },
      { etiqueta: "Arranque", valor: ARRANQUE[m.arranque] ?? m.arranque },
      { etiqueta: "Cola", valor: `${m.cola}″` },
      { etiqueta: "Mando", valor: MANDO[m.mando] ?? m.mando },
      { etiqueta: "Elevación", valor: ELEVACION[m.elevacion] ?? m.elevacion },
    ],
    datos: {
      erp: m.erp_id ?? "",
      peso: m.peso_kg === null ? "" : String(m.peso_kg),
      pesoPorConfirmar: m.peso_por_confirmar,
      disponibilidad,
      nota: m.nota_interna ?? "",
      sinEquipamiento: m.sin_equipamiento,
    },
    usos: listaUsos,
    accesorios: piezas.length,
    piezas,
    fotos: {
      tipo: m.motores.tipo,
      hp: m.motores.hp,
      foto: m.foto,
      fotoLancha: m.foto_lancha,
      dePotencia: {
        foto: m.motores.foto,
        fotoLancha: m.motores.foto_lancha,
      },
    },
  };
}

// ---------- Validación (funciones puras) ----------

// "mpe 115 elpt " -> "MPE115ELPT": mayúsculas y sin espacios, como pide la base
export function normalizarErp(texto: string): string {
  return texto.replace(/\s+/g, "").toUpperCase();
}

// Devuelve el número, null si está vacío o undefined si no se entiende
export function leerPeso(texto: string): number | null | undefined {
  const t = texto.trim().replace(",", ".");
  if (t === "") return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 ? n : undefined;
}

export function validar(datos: DatosModelo, estado: EstadoModelo): Errores {
  const errores: Errores = {};
  const erp = normalizarErp(datos.erp);
  if (erp !== "" && (erp.length < 3 || erp.length > 30))
    errores.erp = "Debe tener entre 3 y 30 caracteres.";
  const peso = leerPeso(datos.peso);
  if (peso === undefined)
    errores.peso = "Escribe un número mayor que 0, por ejemplo 168 o 168,5.";
  if (estado === "web") {
    if (erp === "" && !errores.erp)
      errores.erp = "Este modelo está en la web: necesita su código ERP.";
    if (peso === null)
      errores.peso = "Este modelo está en la web: necesita su peso.";
  }
  if (datos.nota.length > 1000)
    errores.nota = "La nota puede tener hasta 1000 caracteres.";
  return errores;
}

export function mismosDatos(a: DatosModelo, b: DatosModelo): boolean {
  return (
    normalizarErp(a.erp) === normalizarErp(b.erp) &&
    leerPeso(a.peso) === leerPeso(b.peso) &&
    a.pesoPorConfirmar === b.pesoPorConfirmar &&
    a.disponibilidad === b.disponibilidad &&
    a.nota.trim() === b.nota.trim() &&
    a.sinEquipamiento === b.sinEquipamiento
  );
}

export function usosCambiados(
  antes: UsoDelModelo[],
  despues: UsoDelModelo[],
): UsoDelModelo[] {
  const nivelAntes = new Map(antes.map((u) => [u.id, u.nivel]));
  return despues.filter((u) => nivelAntes.get(u.id) !== u.nivel);
}

// Lo que le falta a lo que está escrito en pantalla (sin guardar todavía)
export type PasoLista = { texto: string; hecho: boolean };

export function listaParaLaWeb(d: DetalleModelo): PasoLista[] {
  return [
    { texto: "Código ERP", hecho: d.fila.erpId !== null },
    { texto: "Peso", hecho: d.datos.peso.trim() !== "" },
    {
      texto: "Al menos un uso recomendado en un rubro encendido",
      hecho: d.usos.some((u) => u.nivel === "recomendado" && u.activo),
    },
    {
      texto: "Equipamiento (o marcar «sin equipamiento»)",
      hecho: d.datos.sinEquipamiento || d.accesorios > 0,
    },
  ];
}

// ---------- Guardar ----------

function mensajeDeError(error: { code?: string; message: string }): string {
  if (error.code === "P0001") return error.message;
  if (error.code === "23505") return "Ese código ERP ya lo usa otro modelo.";
  if (error.code === "23514")
    return "Revisa el código ERP y el peso: la base no los aceptó.";
  return "No se pudo guardar.";
}

export type ResultadoGuardado = "guardado" | "conflicto";

export async function guardarModelo(
  original: DetalleModelo,
  datos: DatosModelo,
  usos: UsoDelModelo[],
): Promise<ResultadoGuardado> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );

  if (!mismosDatos(original.datos, datos)) {
    const erp = normalizarErp(datos.erp);
    const { data, error } = await supabase
      .from("modelos")
      .update({
        erp_id: erp === "" ? null : erp,
        peso_kg: leerPeso(datos.peso),
        peso_por_confirmar: datos.pesoPorConfirmar,
        disponibilidad: datos.disponibilidad,
        nota_interna: datos.nota.trim() === "" ? null : datos.nota.trim(),
        sin_equipamiento: datos.sinEquipamiento,
      })
      .eq("id", original.fila.id)
      .eq("actualizado_en", original.fila.actualizadoEn)
      .select("id");
    if (error) throw new ErrorPanel(mensajeDeError(error));
    // Sin filas devueltas: otra persona lo cambió antes y el candado frenó el guardado
    if (!data || data.length === 0) return "conflicto";
  }

  const cambios = usosCambiados(original.usos, usos);
  const aQuitar = cambios.filter((u) => u.nivel === "ninguno").map((u) => u.id);
  const aGuardar = cambios
    .filter((u) => u.nivel !== "ninguno")
    .map((u) => ({
      modelo_id: original.fila.id,
      uso_id: u.id,
      nivel: u.nivel,
    }));

  if (aQuitar.length > 0) {
    const { error } = await supabase
      .from("modelo_usos")
      .delete()
      .eq("modelo_id", original.fila.id)
      .in("uso_id", aQuitar);
    if (error)
      throw new ErrorPanel(
        "Los datos se guardaron, pero no se pudieron guardar los usos. Inténtalo de nuevo.",
      );
  }
  if (aGuardar.length > 0) {
    const { error } = await supabase
      .from("modelo_usos")
      .upsert(aGuardar, { onConflict: "modelo_id,uso_id" });
    if (error)
      throw new ErrorPanel(
        "Los datos se guardaron, pero no se pudieron guardar los usos. Inténtalo de nuevo.",
      );
  }
  return "guardado";
}

// ---------- Fotos propias ----------

async function guardarRuta(
  original: DetalleModelo,
  cual: CualFoto,
  ruta: string | null,
): Promise<ResultadoGuardado> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  const { data, error } = await supabase
    .from("modelos")
    .update({ [REGLAS[cual].columna]: ruta })
    .eq("id", original.fila.id)
    // Candado: si otra persona lo cambió antes, no se guarda nada
    .eq("actualizado_en", original.fila.actualizadoEn)
    .select("id");
  if (error) throw new ErrorPanel(mensajeDeBase(error));
  return !data || data.length === 0 ? "conflicto" : "guardado";
}

export async function subirFotoModelo(
  original: DetalleModelo,
  cual: CualFoto,
  archivo: File,
): Promise<ResultadoGuardado> {
  const ruta = await subirArchivo(`modelo-${original.fila.id}`, cual, archivo);
  return guardarRuta(original, cual, ruta);
}

export function quitarFotoModelo(
  original: DetalleModelo,
  cual: CualFoto,
): Promise<ResultadoGuardado> {
  return guardarRuta(original, cual, null);
}

// ---------- Cambiar el estado (mostrar, quitar, archivar, restaurar) ----------

export type ResultadoAccion =
  | { tipo: "hecho" }
  | { tipo: "conflicto" }
  | { tipo: "fallo"; mensaje: string };

export async function cambiarEstado(
  detalle: DetalleModelo,
  accion: Accion,
): Promise<ResultadoAccion> {
  const r = await aplicarLote([detalle.fila], accion);
  if (r.conflictos.length > 0) return { tipo: "conflicto" };
  if (r.fallos.length > 0)
    return { tipo: "fallo", mensaje: r.fallos[0].mensaje };
  return { tipo: "hecho" };
}