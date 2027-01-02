import { ErrorPanel } from "./acceso";
import { clientePanel } from "./supabase";

// ---------- Tipos ----------

// En qué situación está un modelo
export type EstadoModelo = "web" | "borrador" | "archivado";

// Los tres datos que pueden faltarle a un modelo para mostrarse en la web
export type Motivo = "erp" | "equipamiento" | "uso";

export type FilaModelo = {
  id: number;
  codigo: string;
  erpId: string | null;
  tipo: string; // "4-tiempos" o "2-tiempos"
  hp: number;
  linea: string;
  configuracion: string; // "Manual - 15″ - Popero - Manual"
  cola: number;
  estado: EstadoModelo;
  disponibilidad: string;
  disponibilidadClave: string;
  pesoPorConfirmar: boolean;
  motivos: Motivo[]; // lo que falta y ya sabemos nombrar
  otros: string[]; // lo que falta y no reconocemos (se muestra tal cual)
  listo: boolean;
  usosApagados: string[]; // usos recomendados, pero de rubros apagados
  actualizadoEn: string;
};

export type Pestana = "todos" | "web" | "borrador" | "faltantes" | "archivados";
export type Falta = "listos" | "erp" | "equipamiento" | "uso";

// ---------- Textos ----------

export const ARRANQUE: Record<string, string> = { M: "Manual", E: "Eléctrico" };
export const MANDO: Record<string, string> = { popero: "Popero", remoto: "Remoto" };
export const ELEVACION: Record<string, string> = {
  manual: "Manual",
  gas: "Gas",
  electrica: "Eléctrica",
};
export const DISPONIBILIDAD: Record<string, string> = {
  disponible: "Disponible",
  consultar: "Consultar",
  agotado: "Agotado",
};

const NOMBRE_MOTIVO: Record<Motivo, string> = {
  erp: "código ERP",
  equipamiento: "equipamiento",
  uso: "uso recomendado",
};
const ORDEN_MOTIVOS: Motivo[] = ["erp", "equipamiento", "uso"];

export function textoConfiguracion(
  arranque: string,
  cola: number,
  mando: string,
  elevacion: string,
): string {
  return [
    ARRANQUE[arranque] ?? arranque,
    `${cola}″`,
    MANDO[mando] ?? mando,
    ELEVACION[elevacion] ?? elevacion,
  ].join(" - ");
}

export function tituloTipo(tipo: string): string {
  return tipo.replace("-", " "); // "4-tiempos" -> "4 tiempos"
}

// "4-tiempos" -> "4T"
export function siglaTipo(tipo: string): string {
  return `${tipo.charAt(0)}T`;
}

export function etiquetaModelo(fila: FilaModelo): string {
  return `${fila.codigo} (${siglaTipo(fila.tipo)})`;
}

// Lo que falta, escrito para leerse: ["código ERP", "equipamiento"]
export function nombresDeFaltas(
  fila: Pick<FilaModelo, "motivos" | "otros">,
): string[] {
  const conocidos = ORDEN_MOTIVOS.filter((m) => fila.motivos.includes(m)).map(
    (m) => NOMBRE_MOTIVO[m],
  );
  return [...conocidos, ...fila.otros];
}

// Une una lista con comas y una palabra final: "a, b y c"
export function unir(lista: string[], palabra: "y" | "ni"): string {
  if (lista.length <= 1) return lista.join("");
  return `${lista.slice(0, -1).join(", ")} ${palabra} ${lista[lista.length - 1]}`;
}

// ---------- Lectura de la base de datos ----------

// Así llegan las filas desde Supabase (nombres de columna de la tabla)
type FilaCruda = {
  id: number;
  codigo: string;
  erp_id: string | null;
  arranque: string;
  cola: number;
  mando: string;
  elevacion: string;
  activo: boolean;
  ofrecido: boolean;
  disponibilidad: string;
  peso_por_confirmar: boolean;
  actualizado_en: string;
  motores: { tipo: string; hp: number; linea: string } | null;
};
type EstadoCrudo = { id: number; faltan: string[] | null; listo: boolean };
type UsoCrudo = {
  modelo_id: number;
  usos: { nombre: string; activo: boolean } | null;
};

// Convierte los textos de la vista modelos_estado en motivos que el panel entiende
export function leerFaltas(faltan: string[]): { motivos: Motivo[]; otros: string[] } {
  const motivos = new Set<Motivo>();
  const otros: string[] = [];
  for (const texto of faltan) {
    if (texto.includes("ERP")) motivos.add("erp");
    else if (texto.includes("equipamiento")) motivos.add("equipamiento");
    else if (texto.includes("uso")) motivos.add("uso");
    else otros.push(texto);
  }
  return { motivos: [...motivos], otros };
}

export async function cargarModelos(): Promise<FilaModelo[]> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );

  // Tres consultas a la vez: los modelos, lo que les falta y sus usos recomendados
  const [modelos, estados, usos] = await Promise.all([
    supabase
      .from("modelos")
      .select(
        "id, codigo, erp_id, arranque, cola, mando, elevacion, activo, ofrecido, disponibilidad, peso_por_confirmar, actualizado_en, motores(tipo, hp, linea)",
      ),
    supabase.from("modelos_estado").select("id, faltan, listo"),
    supabase
      .from("modelo_usos")
      .select("modelo_id, usos(nombre, activo)")
      .eq("nivel", "recomendado"),
  ]);
  if (modelos.error || estados.error || usos.error)
    throw new ErrorPanel(
      "No se pudo cargar la lista de modelos. Revisa tu conexión e inténtalo de nuevo.",
    );

  const estadoPorId = new Map<number, EstadoCrudo>();
  for (const e of estados.data as EstadoCrudo[]) estadoPorId.set(e.id, e);

  const apagadosPorId = new Map<number, string[]>();
  for (const u of usos.data as unknown as UsoCrudo[]) {
    if (!u.usos || u.usos.activo) continue;
    const lista = apagadosPorId.get(u.modelo_id) ?? [];
    lista.push(u.usos.nombre);
    apagadosPorId.set(u.modelo_id, lista);
  }

  const filas: FilaModelo[] = [];
  for (const m of modelos.data as unknown as FilaCruda[]) {
    if (!m.motores) continue; // un modelo sin motor no se puede mostrar
    const estado = estadoPorId.get(m.id);
    const { motivos, otros } = leerFaltas(estado?.faltan ?? []);
    filas.push({
      id: m.id,
      codigo: m.codigo,
      erpId: m.erp_id,
      tipo: m.motores.tipo,
      hp: m.motores.hp,
      linea: m.motores.linea,
      configuracion: textoConfiguracion(
        m.arranque,
        m.cola,
        m.mando,
        m.elevacion,
      ),
      cola: m.cola,
      estado: !m.activo ? "archivado" : m.ofrecido ? "web" : "borrador",
      disponibilidad: DISPONIBILIDAD[m.disponibilidad] ?? m.disponibilidad,
      disponibilidadClave: m.disponibilidad,
      pesoPorConfirmar: m.peso_por_confirmar,
      motivos,
      otros,
      listo: estado?.listo ?? false,
      usosApagados: (apagadosPorId.get(m.id) ?? []).sort(),
      actualizadoEn: m.actualizado_en,
    });
  }
  return filas;
}

// ---------- Filtros, conteos y grupos (funciones puras) ----------

export function tieneFaltas(fila: FilaModelo): boolean {
  return fila.motivos.length > 0 || fila.otros.length > 0;
}

// Quita tildes y mayúsculas para que "ELPT" encuentre "elpt"
function simplificar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function cumplePestana(fila: FilaModelo, pestana: Pestana): boolean {
  switch (pestana) {
    case "todos":
      return fila.estado !== "archivado";
    case "web":
      return fila.estado === "web";
    case "borrador":
      return fila.estado === "borrador";
    case "faltantes":
      return fila.estado !== "archivado" && tieneFaltas(fila);
    case "archivados":
      return fila.estado === "archivado";
  }
}

function cumpleFalta(fila: FilaModelo, falta: Falta | null): boolean {
  switch (falta) {
    case null:
      return true;
    case "listos":
      return fila.estado === "borrador" && fila.listo;
    case "erp":
    case "equipamiento":
    case "uso":
      return fila.motivos.includes(falta);
  }
}

export function filtrar(
  filas: FilaModelo[],
  pestana: Pestana,
  falta: Falta | null,
  busqueda: string,
): FilaModelo[] {
  const texto = simplificar(busqueda);
  return filas.filter((f) => {
    if (!cumplePestana(f, pestana) || !cumpleFalta(f, falta)) return false;
    if (!texto) return true;
    return (
      simplificar(f.codigo).includes(texto) ||
      simplificar(f.erpId ?? "").includes(texto)
    );
  });
}

export function contarPestanas(filas: FilaModelo[]): Record<Pestana, number> {
  const cuenta = (p: Pestana) =>
    filas.filter((f) => cumplePestana(f, p)).length;
  return {
    todos: cuenta("todos"),
    web: cuenta("web"),
    borrador: cuenta("borrador"),
    faltantes: cuenta("faltantes"),
    archivados: cuenta("archivados"),
  };
}

// Los conteos de "Lo que falta" se hacen sobre los modelos no archivados
export function contarFaltas(filas: FilaModelo[]): Record<Falta, number> {
  const vivos = filas.filter((f) => f.estado !== "archivado");
  const cuenta = (x: Falta) => vivos.filter((f) => cumpleFalta(f, x)).length;
  return {
    listos: cuenta("listos"),
    erp: cuenta("erp"),
    equipamiento: cuenta("equipamiento"),
    uso: cuenta("uso"),
  };
}

export type Grupo = { tipo: string; titulo: string; filas: FilaModelo[] };

const ORDEN_TIPOS = ["4-tiempos", "2-tiempos"];

// Separa en "4 tiempos" y "2 tiempos" y ordena por potencia y cola
export function agruparPorTipo(filas: FilaModelo[]): Grupo[] {
  const porTipo = new Map<string, FilaModelo[]>();
  for (const f of filas) {
    const lista = porTipo.get(f.tipo) ?? [];
    lista.push(f);
    porTipo.set(f.tipo, lista);
  }
  const lugar = (tipo: string) => {
    const i = ORDEN_TIPOS.indexOf(tipo);
    return i === -1 ? ORDEN_TIPOS.length : i;
  };
  return [...porTipo.entries()]
    .sort(([a], [b]) => lugar(a) - lugar(b) || a.localeCompare(b))
    .map(([tipo, lista]) => ({
      tipo,
      titulo: tituloTipo(tipo),
      filas: [...lista].sort(
        (a, b) =>
          a.hp - b.hp || a.cola - b.cola || a.codigo.localeCompare(b.codigo),
      ),
    }));
}

// Cuántas potencias distintas hay (cada tipo + HP cuenta una vez)
export function contarPotencias(filas: FilaModelo[]): number {
  return new Set(
    filas
      .filter((f) => f.estado !== "archivado")
      .map((f) => `${f.tipo}-${f.hp}`),
  ).size;
}

// El aviso amarillo: modelos que ya están en la web pero tienen datos incompletos.
// Agrupa los que fallan en lo mismo para que se lea como una frase.
export function avisoIncompletos(
  filas: FilaModelo[],
): { cantidad: number; texto: string } | null {
  const enWeb = filas.filter((f) => f.estado === "web" && tieneFaltas(f));
  if (enWeb.length === 0) return null;

  const grupos = new Map<string, FilaModelo[]>();
  for (const f of enWeb) {
    const clave = nombresDeFaltas(f).join("|");
    grupos.set(clave, [...(grupos.get(clave) ?? []), f]);
  }
  // Primero los que solo fallan en una cosa, después los que fallan en más
  const ordenados = [...grupos.values()].sort(
    (a, b) => nombresDeFaltas(a[0]).length - nombresDeFaltas(b[0]).length,
  );
  const frases = ordenados.map((lista) => {
    const codigos = unir(
      lista.map((f) => `${f.codigo} (${siglaTipo(f.tipo)})`),
      "y",
    );
    return `${codigos} sin ${unir(nombresDeFaltas(lista[0]), "ni")}`;
  });
  const cantidad = enWeb.length;
  const inicio =
    cantidad === 1
      ? "1 modelo que ya está en la web tiene datos incompletos"
      : `${cantidad} modelos que ya están en la web tienen datos incompletos`;
  return { cantidad, texto: `${inicio}: ${frases.join("; ")}.` };
}

// Hora Lima
export function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "numeric",
    month: "short",
    timeZone: "America/Lima",
  });
}
