import { ErrorPanel } from "./acceso";
import { textoSistema } from "./equipamiento";
import { clientePanel } from "./supabase";

// ---------- Tipos ----------

export type Material = "aluminio" | "acero-inox";

// Una fila de la tabla accesorios, ya con nombres que el panel entiende
export type FilaAccesorio = {
  id: number;
  erpId: string | null;
  nombre: string;
  descripcion: string; // la del ERP: es la llave del accesorio, no se cambia
  marca: string | null;
  variante: string | null;
  pies: number | null;
  porPie: boolean;
  material: Material | null;
  foto: string | null;
  familia: string;
  sistema: string | null; // null = "Tu motor"
  activo: boolean;
  origen: string;
  notaInterna: string | null;
  enModelos: number;
  actualizadoEn: string;
  texto: string; // el nombre completo, como lo ve el cliente
  duplicado: boolean; // otro accesorio con el mismo nombre y uno de los dos sin código
};

export type Familia = {
  familia: string;
  sistema: string | null;
  orden: number;
};

export type Filtro = "todos" | "activos" | "archivados" | "sinErp" | "sinUso";

export type UsoEnModelo = {
  modeloId: number;
  codigo: string;
  tipo: string;
  categoria: string;
  grupo: string | null;
};

export type DetalleAccesorio = {
  fila: FilaAccesorio | null; // null = accesorio nuevo
  familias: Familia[];
  modelos: UsoEnModelo[];
};

// ---------- Textos ----------

const NOMBRE_FAMILIA: Record<string, string> = {
  "cable-bateria": "Cable de batería",
  "control-remoto": "Control remoto",
  helice: "Hélice",
  "manguera-combustible": "Manguera de combustible",
  bateria: "Batería",
  "cable-aceleracion": "Cable de aceleración",
  filtro: "Filtro",
  "flo-torq": "Flo-Torq",
  "manguera-corrugada": "Manguera corrugada",
  "protector-terminal": "Protector de terminal",
  "barra-union": "Barra de unión",
  chapa: "Chapa de encendido",
  tanque: "Tanque",
  "interruptor-bateria": "Interruptor de batería",
  manual: "Manual",
  extension: "Extensión de arnés",
  bornes: "Bornes",
  abrazadera: "Abrazadera",
  "base-interruptor": "Base del interruptor",
  pernos: "Pernos de anclaje",
  tacometro: "Tacómetro",
  "interruptor-parada": "Interruptor de parada",
  bisel: "Bisel",
  mazo: "Mazo de cables",
  "caja-empalmes": "Caja de empalmes",
  "sensor-presion": "Sensor de presión",
  otro: "Otro",
};

export function nombreFamilia(familia: string): string {
  const conocido = NOMBRE_FAMILIA[familia];
  if (conocido) return conocido;
  const t = familia.replace(/-/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "Tu motor" es lo que el cliente ve cuando la familia no tiene sistema
export function tituloSistema(sistema: string | null): string {
  return sistema === null ? "Tu motor" : textoSistema(sistema);
}

const ORDEN_SISTEMAS: (string | null)[] = [
  null,
  "propulsion",
  "control",
  "electrico",
  "alimentacion",
];

export const NOMBRE_MATERIAL: Record<Material, string> = {
  aluminio: "Aluminio",
  "acero-inox": "Acero inoxidable",
};

export function unaPalabra(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function numeroLimpio(n: number): string {
  return String(Number(n));
}

// Arma el nombre igual que la función texto_accesorio de la base de datos
export function textoAccesorio(
  nombre: string | null,
  descripcion: string,
  marca: string | null,
  variante: string | null,
  pies: number | null,
): string {
  let v = nombre?.trim() ? nombre.trim() : descripcion.trim();
  const m = marca?.trim();
  if (m && !v.toLowerCase().includes(m.toLowerCase())) v += ` ${m}`;
  const va = variante?.trim();
  if (va && !v.toLowerCase().includes(va.toLowerCase())) {
    v += /^(con|sin) /i.test(va) ? ` (${va.toLowerCase()})` : ` ${va}`;
  }
  if (pies !== null) v += `, ${numeroLimpio(pies)} pies`;
  return v;
}

export function enMetros(pies: number): string {
  return `${numeroLimpio(Math.round(pies * 0.3048 * 100) / 100)} m`;
}

// ---------- Lectura de la base de datos ----------

type FilaCruda = {
  id: number;
  erp_id: string | null;
  nombre: string | null;
  descripcion: string;
  marca: string | null;
  variante: string | null;
  pies: number | string | null;
  por_pie: boolean;
  material: Material | null;
  foto: string | null;
  familia: string;
  activo: boolean;
  origen: string;
  nota_interna: string | null;
  actualizado_en: string;
};

const COLUMNAS =
  "id, erp_id, nombre, descripcion, marca, variante, pies, por_pie, material, foto, familia, activo, origen, nota_interna, actualizado_en";

function cliente() {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  return supabase;
}

function filaDe(
  c: FilaCruda,
  familias: Map<string, Familia>,
  enModelos: number,
): FilaAccesorio {
  const pies = c.pies === null ? null : Number(c.pies);
  return {
    id: c.id,
    erpId: c.erp_id,
    nombre: c.nombre ?? c.descripcion,
    descripcion: c.descripcion,
    marca: c.marca,
    variante: c.variante,
    pies,
    porPie: c.por_pie,
    material: c.material,
    foto: c.foto,
    familia: c.familia,
    sistema: familias.get(c.familia)?.sistema ?? null,
    activo: c.activo,
    origen: c.origen,
    notaInterna: c.nota_interna,
    enModelos,
    actualizadoEn: c.actualizado_en,
    texto: textoAccesorio(c.nombre, c.descripcion, c.marca, c.variante, pies),
    duplicado: false,
  };
}

async function leerFamilias(): Promise<Familia[]> {
  const { data, error } = await cliente()
    .from("familias")
    .select("familia, sistema, orden")
    .order("orden");
  if (error)
    throw new ErrorPanel(
      "No se pudo cargar las familias. Revisa tu conexión e inténtalo de nuevo.",
    );
  return data as Familia[];
}

// La base entrega hasta 1000 filas por consulta: se pide por tandas
async function leerUsos(): Promise<number[]> {
  const supabase = cliente();
  const ids: number[] = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from("modelo_accesorios")
      .select("accesorio_id")
      .range(desde, desde + 999);
    if (error)
      throw new ErrorPanel(
        "No se pudo cargar los accesorios. Revisa tu conexión e inténtalo de nuevo.",
      );
    for (const f of data as { accesorio_id: number }[])
      ids.push(f.accesorio_id);
    if (data.length < 1000) return ids;
  }
}

export async function cargarAccesorios(): Promise<{
  filas: FilaAccesorio[];
  familias: Familia[];
}> {
  const [accesorios, familias, usos] = await Promise.all([
    cliente().from("accesorios").select(COLUMNAS),
    leerFamilias(),
    leerUsos(),
  ]);
  if (accesorios.error)
    throw new ErrorPanel(
      "No se pudo cargar los accesorios. Revisa tu conexión e inténtalo de nuevo.",
    );

  const porFamilia = new Map(familias.map((f) => [f.familia, f]));
  const cuantos = new Map<number, number>();
  for (const id of usos) cuantos.set(id, (cuantos.get(id) ?? 0) + 1);

  const filas = (accesorios.data as unknown as FilaCruda[]).map((c) =>
    filaDe(c, porFamilia, cuantos.get(c.id) ?? 0),
  );

  const porNombre = new Map<string, FilaAccesorio[]>();
  for (const f of filas) {
    const lista = porNombre.get(f.texto) ?? [];
    lista.push(f);
    porNombre.set(f.texto, lista);
  }
  for (const lista of porNombre.values())
    if (lista.length > 1 && lista.some((f) => f.erpId === null))
      for (const f of lista) f.duplicado = true;

  return { filas, familias };
}

type UsoCrudo = {
  modelo_id: number;
  categoria: string;
  grupo: string | null;
  modelos: { codigo: string; motores: { tipo: string } | null } | null;
};

export async function cargarAccesorio(
  id: number | null,
): Promise<DetalleAccesorio> {
  const familias = await leerFamilias();
  if (id === null) return { fila: null, familias, modelos: [] };

  const supabase = cliente();
  const [uno, usos] = await Promise.all([
    supabase.from("accesorios").select(COLUMNAS).eq("id", id).maybeSingle(),
    supabase
      .from("modelo_accesorios")
      .select("modelo_id, categoria, grupo, modelos(codigo, motores(tipo))")
      .eq("accesorio_id", id),
  ]);
  if (uno.error || usos.error)
    throw new ErrorPanel(
      "No se pudo cargar el accesorio. Revisa tu conexión e inténtalo de nuevo.",
    );
  if (!uno.data) throw new ErrorPanel("No se encontró ese accesorio.");

  const modelos: UsoEnModelo[] = (usos.data as unknown as UsoCrudo[])
    .filter((u) => u.modelos)
    .map((u) => ({
      modeloId: u.modelo_id,
      codigo: u.modelos!.codigo,
      tipo: u.modelos!.motores?.tipo ?? "",
      categoria: u.categoria,
      grupo: u.grupo,
    }))
    .sort(
      (a, b) =>
        a.tipo.localeCompare(b.tipo) || a.codigo.localeCompare(b.codigo, "es"),
    );

  const porFamilia = new Map(familias.map((f) => [f.familia, f]));
  return {
    fila: filaDe(uno.data as unknown as FilaCruda, porFamilia, modelos.length),
    familias,
    modelos,
  };
}

// ---------- Lista: filtros y grupos ----------

export function contarFiltros(filas: FilaAccesorio[]): Record<Filtro, number> {
  return {
    todos: filas.length,
    activos: filas.filter((f) => f.activo).length,
    archivados: filas.filter((f) => !f.activo).length,
    sinErp: filas.filter((f) => f.erpId === null).length,
    sinUso: filas.filter((f) => f.enModelos === 0).length,
  };
}

export function filtrarAccesorios(
  filas: FilaAccesorio[],
  filtro: Filtro,
  busqueda: string,
): FilaAccesorio[] {
  const q = unaPalabra(busqueda.trim());
  return filas.filter((f) => {
    if (filtro === "activos" && !f.activo) return false;
    if (filtro === "archivados" && f.activo) return false;
    if (filtro === "sinErp" && f.erpId !== null) return false;
    if (filtro === "sinUso" && f.enModelos !== 0) return false;
    if (!q) return true;
    return unaPalabra(
      `${f.texto} ${f.descripcion} ${f.erpId ?? ""} ${nombreFamilia(f.familia)}`,
    ).includes(q);
  });
}

export type GrupoAccesorios = {
  clave: string;
  titulo: string;
  filas: FilaAccesorio[];
};

export function agruparPorSistema(
  filas: FilaAccesorio[],
  familias: Familia[],
): GrupoAccesorios[] {
  const ordenFamilia = new Map(familias.map((f) => [f.familia, f.orden]));
  const grupos: GrupoAccesorios[] = [];
  for (const sistema of ORDEN_SISTEMAS) {
    const delGrupo = filas
      .filter((f) => f.sistema === sistema)
      .sort(
        (a, b) =>
          (ordenFamilia.get(a.familia) ?? 999) -
            (ordenFamilia.get(b.familia) ?? 999) ||
          a.texto.localeCompare(b.texto, "es", { numeric: true }),
      );
    if (delGrupo.length > 0)
      grupos.push({
        clave: sistema ?? "motor",
        titulo: tituloSistema(sistema),
        filas: delGrupo,
      });
  }
  return grupos;
}

// ---------- Formulario ----------

export type DatosAccesorio = {
  descripcion: string;
  nombre: string;
  erp: string;
  familia: string;
  marca: string;
  variante: string;
  pies: string;
  porPie: boolean,
  material: "" | Material;
  nota: string;
};

export type Errores = Partial<Record<keyof DatosAccesorio, string>>;

export const DATOS_VACIOS: DatosAccesorio = {
  descripcion: "",
  nombre: "",
  erp: "",
  familia: "",
  marca: "",
  variante: "",
  pies: "",
  porPie: false,
  material: "",
  nota: "",
};

export function datosDe(f: FilaAccesorio): DatosAccesorio {
  return {
    descripcion: f.descripcion,
    nombre: f.nombre,
    erp: f.erpId ?? "",
    familia: f.familia,
    marca: f.marca ?? "",
    variante: f.variante ?? "",
    pies: f.pies === null ? "" : numeroLimpio(f.pies),
    porPie: f.porPie,
    material: f.material ?? "",
    nota: f.notaInterna ?? "",
  };
}

export function normalizarErp(texto: string): string {
  return texto.trim().toUpperCase();
}

export function leerPies(texto: string): number | null | undefined {
  const t = texto.trim().replace(",", ".");
  if (t === "") return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 ? n : undefined;
}

export function mismosDatos(a: DatosAccesorio, b: DatosAccesorio): boolean {
  return (
    a.nombre.trim() === b.nombre.trim() &&
    normalizarErp(a.erp) === normalizarErp(b.erp) &&
    a.familia === b.familia &&
    a.marca.trim() === b.marca.trim() &&
    a.variante.trim() === b.variante.trim() &&
    a.pies.trim().replace(",", ".") === b.pies.trim().replace(",", ".") &&
    a.porPie === b.porPie &&
    a.material === b.material &&
    a.nota.trim() === b.nota.trim()
  );
}

// Las mismas reglas que la base de datos, para avisar antes de guardar
export function validar(d: DatosAccesorio, esNuevo: boolean): Errores {
  const e: Errores = {};
  if (esNuevo) {
    const largo = d.descripcion.trim().length;
    if (largo < 3 || largo > 200)
      e.descripcion = "Escribe la descripción del ERP (de 3 a 200 letras).";
  }
  const nombre = d.nombre.trim().length;
  if (nombre < 3 || nombre > 80)
    e.nombre = "El nombre debe tener de 3 a 80 letras.";
  const erp = normalizarErp(d.erp);
  if (erp !== "" && (erp.length < 3 || erp.length > 30))
    e.erp = "El código ERP debe tener de 3 a 30 caracteres.";
  if (!d.familia) e.familia = "Elige una familia.";
  if (d.marca.trim().length > 40) e.marca = "La marca admite hasta 40 letras.";
  if (d.variante.trim().length > 60)
    e.variante = "Este dato admite hasta 60 letras.";
  const pies = leerPies(d.pies);
  if (pies === undefined)
    e.pies = "Escribe un número mayor que 0, por ejemplo 12 o 4.92";
  else if (d.porPie && pies === null)
    e.pies = "Se vende por pie: escribe cuántos pies lleva.";
  if (d.nota.trim().length > 1000) e.nota = "La nota admite hasta 1000 letras.";
  return e;
}

// ---------- Guardar ----------

function mensajeDeError(error: { code?: string; message: string }): string {
  if (error.code === "P0001") return error.message;
  if (error.code === "23505") {
    if (error.message.includes("accesorios_sin_erp_idx"))
      return "Ya existe un accesorio sin código con esa misma descripción del ERP.";
    return "Ese código ERP ya lo usa otro accesorio.";
  }
  if (error.code === "23514")
    return "La base no aceptó alguno de los datos. Revisa el nombre, el código ERP y el largo.";
  return "No se pudo guardar.";
}

function columnas(d: DatosAccesorio) {
  const erp = normalizarErp(d.erp);
  return {
    erp_id: erp === "" ? null : erp,
    nombre: d.nombre.trim(),
    marca: d.marca.trim() === "" ? null : d.marca.trim(),
    variante: d.variante.trim() === "" ? null : d.variante.trim(),
    pies: leerPies(d.pies) ?? null,
    por_pie: d.porPie,
    // El material solo existe para hélices
    material: d.familia === "helice" && d.material !== "" ? d.material : null,
    familia: d.familia,
    nota_interna: d.nota.trim() === "" ? null : d.nota.trim(),
  };
}

export type ResultadoGuardado = "guardado" | "conflicto";

export async function guardarAccesorio(
  original: FilaAccesorio,
  datos: DatosAccesorio,
): Promise<ResultadoGuardado> {
  const { data, error } = await cliente()
    .from("accesorios")
    .update(columnas(datos))
    .eq("id", original.id)
    // Candado: si otra persona lo cambió antes, no se guarda nada
    .eq("actualizado_en", original.actualizadoEn)
    .select("id");
  if (error) throw new ErrorPanel(mensajeDeError(error));
  return !data || data.length === 0 ? "conflicto" : "guardado";
}

export async function crearAccesorio(datos: DatosAccesorio): Promise<number> {
  const { data, error } = await cliente()
    .from("accesorios")
    .insert({
      ...columnas(datos),
      descripcion: datos.descripcion.trim(),
      origen: "manual",
      activo: true,
    })
    .select("id")
    .single();
  if (error) throw new ErrorPanel(mensajeDeError(error));
  return (data as { id: number }).id;
}

// Archivar saca el accesorio de la web y de las cotizaciones nuevas no borra nada
export async function cambiarActivo(
  original: FilaAccesorio,
  activo: boolean,
): Promise<ResultadoGuardado> {
  const { data, error } = await cliente()
    .from("accesorios")
    .update({ activo })
    .eq("id", original.id)
    .eq("actualizado_en", original.actualizadoEn)
    .select("id");
  if (error) throw new ErrorPanel(mensajeDeError(error));
  return !data || data.length === 0 ? "conflicto" : "guardado";
}

export async function cambiarFoto(
  id: number,
  foto: string | null,
  actualizadoEn?: string,
): Promise<ResultadoGuardado> {
  const pedido = cliente().from("accesorios").update({ foto }).eq("id", id);
  const { data, error } = await (
    actualizadoEn ? pedido.eq("actualizado_en", actualizadoEn) : pedido
  ).select("id");
  if (error) throw new ErrorPanel(mensajeDeError(error));
  return !data || data.length === 0 ? "conflicto" : "guardado";
}